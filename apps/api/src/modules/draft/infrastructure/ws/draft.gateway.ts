import { Logger, OnModuleDestroy } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Namespace, Server, Socket } from 'socket.io';
import { DraftFederationContextPort } from 'src/modules/draft/application/ports/draft-federation-context.port';
import { DraftRoomOrchestratorService } from 'src/modules/draft/application/services/draft-room-orchestrator.service';
import {
  DRAFT_MAX_HANDSHAKE_ID_LENGTH,
  DRAFT_MAX_SEQUENCE_INT4,
  DRAFT_REALTIME_NAMESPACE,
  buildDraftRealtimeRoomKey,
} from 'src/modules/draft/domain/enums/draft.enum';
import {
  RawAccessTokenClaims,
  parseAuthenticatedAccessTokenClaims,
} from 'src/shared/application/authorization/helpers/parse-access-token-claims';
import { FederationAccessChecker } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { RealtimePublisher } from 'src/shared/application/realtime/protocols/realtime-publisher.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { ApplicationError } from 'src/shared/domain/errors/application.error';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { WsRateLimiterService } from 'src/shared/infrastructure/realtime/adapters/ws-rate-limiter.service';

export type DraftWsErrorCode =
  | 'UNAUTHENTICATED'
  | 'RATE_LIMITED'
  | 'FEDERATION_NOT_FOUND'
  | 'SEASON_NOT_FOUND'
  | 'HANDSHAKE_FAILED'
  | 'PING_FAILED'
  | 'SYNC_FAILED';

const WS_RATE_WINDOW_MS = 60_000;
const WS_CONNECT_IP_RATE_LIMIT = 120;
const WS_CONNECT_USER_RATE_LIMIT = 40;
const WS_PING_RATE_LIMIT = 90;
const WS_SYNC_RATE_LIMIT = 40;
const WS_PING_MEMBERSHIP_RECHECK_INTERVAL_MS = 60_000;

class DraftWsHandshakeError extends Error {
  constructor(readonly code: DraftWsErrorCode) {
    super(code);
    this.name = 'DraftWsHandshakeError';
  }
}

interface DraftSocketData {
  userId: string;
  userName: string;
  federationId: string;
  seasonId: string;
  role: FederationMemberRole;
  clubId: string | null;
  lastMembershipCheckedAtMs: number;
}

type SocketServerLike = Server | Namespace;

function readHandshakeString(
  source: Record<string, unknown> | undefined,
  key: string,
  maxLength?: number,
): string | null {
  const value = source?.[key];
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (maxLength !== undefined && trimmed.length > maxLength) return null;
  return trimmed;
}

function extractSocketToken(client: Socket): string | null {
  const auth = client.handshake.auth as Record<string, unknown> | undefined;
  const authToken = readHandshakeString(auth, 'token');
  if (authToken) {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }

  const headerAuth = client.handshake.headers?.authorization;
  if (typeof headerAuth === 'string') {
    const match = /^Bearer\s+(.+)$/i.exec(headerAuth.trim());
    if (match?.[1]) return match[1].trim();
  }
  return null;
}

function readNonEmptyIp(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Regra: seguranca-de-aplicacao (A14-12) — resolve IP real do cliente WS sem aceitar
 * spoofing trivial de `X-Forwarded-For`:
 * - `trustProxyHops <= 0`: ignora `X-Forwarded-For` e usa o peer TCP direto (`conn.remoteAddress` / `handshake.address`);
 * - `trustProxyHops = H >= 1`: seleciona o hop confiável à direita (`hops[max(0, hops.length - H)]`),
 *   impedindo que um cliente forje cabeçalhos à esquerda para rotacionar a chave de rate limit.
 */
export function extractClientIp(
  client: Socket,
  trustProxyHops: number,
): string {
  const connRemote = (client as { conn?: { remoteAddress?: unknown } }).conn
    ?.remoteAddress;
  const directIp =
    readNonEmptyIp(connRemote) ??
    readNonEmptyIp(client.handshake?.address) ??
    'unknown';

  const trustedHops =
    Number.isSafeInteger(trustProxyHops) && trustProxyHops > 0
      ? trustProxyHops
      : 0;

  if (trustedHops === 0) {
    return directIp.slice(0, 64);
  }

  const rawForwarded = client.handshake?.headers?.['x-forwarded-for'];
  const forwardedHeader = Array.isArray(rawForwarded)
    ? rawForwarded.join(',')
    : typeof rawForwarded === 'string'
      ? rawForwarded
      : '';

  const hops = forwardedHeader
    .split(',')
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);

  if (hops.length === 0) {
    return directIp.slice(0, 64);
  }

  const selected = hops[Math.max(0, hops.length - trustedHops)] ?? directIp;
  return selected.slice(0, 64);
}

function hasCompleteSocketData(
  data: DraftSocketData | undefined,
): data is DraftSocketData {
  return Boolean(data?.userId && data?.federationId && data?.seasonId);
}

/**
 * Gateway fino Socket.IO para a Sala de Draft ao Vivo (`/draft`).
 * Autentica JWT (mesma validação de `JwtAuthGuard`), aplica rate limit por IP e por usuário,
 * valida vínculo multi-tenant (`PLT-TEN-02`) e resolve o `seasonId` com consulta leve NO MIDDLEWARE
 * DE HANDSHAKE (`server.use`), eliminando corridas de handshake sob múltiplos perfis simultâneos.
 * Regras: AUC-RT-01, PLT-TEN-01, PLT-TEN-02, seguranca-de-aplicacao.
 */
@WebSocketGateway({ namespace: DRAFT_REALTIME_NAMESPACE })
export class DraftGateway
  implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleDestroy
{
  @WebSocketServer()
  server!: SocketServerLike;

  private readonly logger = new Logger(DraftGateway.name);

  constructor(
    private readonly authTokenProvider: AuthTokenProvider,
    private readonly federationAccessChecker: FederationAccessChecker,
    private readonly contextPort: DraftFederationContextPort,
    private readonly orchestrator: DraftRoomOrchestratorService,
    private readonly realtimePublisher: RealtimePublisher,
    private readonly rateLimiter: WsRateLimiterService,
    private readonly clock: Clock,
    private readonly envConfig: EnvConfig,
  ) {}

  afterInit(server?: SocketServerLike): void {
    const activeServer: SocketServerLike | undefined = server ?? this.server;

    if (activeServer && typeof activeServer.use === 'function') {
      activeServer.use((client: Socket, next: (err?: Error) => void) => {
        void this.authenticateHandshake(client)
          .then(() => {
            next();
          })
          .catch((error: unknown) => {
            const code: DraftWsErrorCode =
              error instanceof DraftWsHandshakeError
                ? error.code
                : 'HANDSHAKE_FAILED';
            if (error instanceof DraftWsHandshakeError) {
              this.logger.debug(`Handshake WS /draft recusado (${code}).`);
            } else {
              this.logger.error(
                `Erro inesperado no handshake WS /draft (${code}): ${
                  error instanceof Error ? error.message : String(error)
                }`,
                error instanceof Error ? error.stack : undefined,
              );
            }
            const handshakeErr = new Error(code) as Error & {
              data?: { code: DraftWsErrorCode };
            };
            handshakeErr.data = { code };
            next(handshakeErr);
          });
      });
    }

    this.realtimePublisher.registerBroadcaster(
      DRAFT_REALTIME_NAMESPACE,
      (message) => {
        const emitter: SocketServerLike | undefined =
          this.server ?? activeServer;
        if (!emitter) return;
        emitter.to(message.room).emit(message.event, message.payload);
      },
    );
  }

  onModuleDestroy(): void {
    this.realtimePublisher.unregisterBroadcaster(DRAFT_REALTIME_NAMESPACE);
  }

  /**
   * Executa validação completa de handshake antes de liberar a conexão ao cliente.
   * Popula `client.data` atomicamente para evitar race condition com `draft:ping` / `draft:sync`.
   */
  async authenticateHandshake(client: Socket): Promise<DraftSocketData> {
    // Regra: seguranca-de-aplicacao (A14-12) — rate limit por IP confiável antes de verificar JWT contra flood anônimo
    const clientIp = extractClientIp(client, this.envConfig.getTrustProxy());
    const ipRate = await this.rateLimiter.consume({
      key: `draft:connect:ip:${clientIp}`,
      limit: WS_CONNECT_IP_RATE_LIMIT,
      windowMs: WS_RATE_WINDOW_MS,
    });
    if (!ipRate.allowed) {
      throw new DraftWsHandshakeError('RATE_LIMITED');
    }

    const token = extractSocketToken(client);
    if (!token) {
      throw new DraftWsHandshakeError('UNAUTHENTICATED');
    }

    let payload: RawAccessTokenClaims | null | undefined;
    try {
      payload =
        this.authTokenProvider.verifyAccessToken<RawAccessTokenClaims>(token);
    } catch {
      throw new DraftWsHandshakeError('UNAUTHENTICATED');
    }

    // Regra: fonte-unica-de-regras — mesma validação de claims do JwtAuthGuard
    const user = parseAuthenticatedAccessTokenClaims(payload);
    if (!user) {
      throw new DraftWsHandshakeError('UNAUTHENTICATED');
    }

    const connRate = await this.rateLimiter.consume({
      key: `draft:connect:${user.id}`,
      limit: WS_CONNECT_USER_RATE_LIMIT,
      windowMs: WS_RATE_WINDOW_MS,
    });
    if (!connRate.allowed) {
      throw new DraftWsHandshakeError('RATE_LIMITED');
    }

    const authObj = client.handshake.auth as
      | Record<string, unknown>
      | undefined;
    const queryObj = client.handshake.query as
      | Record<string, unknown>
      | undefined;
    const federationId =
      readHandshakeString(
        authObj,
        'federationId',
        DRAFT_MAX_HANDSHAKE_ID_LENGTH,
      ) ??
      readHandshakeString(
        queryObj,
        'federationId',
        DRAFT_MAX_HANDSHAKE_ID_LENGTH,
      );

    if (!federationId) {
      throw new DraftWsHandshakeError('FEDERATION_NOT_FOUND');
    }

    // Regra: PLT-TEN-02 — isolamento multi-tenant na borda WS (não-membro recebe FEDERATION_NOT_FOUND)
    const membership = await this.federationAccessChecker.findMembership(
      user.id,
      federationId,
    );
    if (!membership) {
      throw new DraftWsHandshakeError('FEDERATION_NOT_FOUND');
    }

    const requestedSeasonId =
      readHandshakeString(authObj, 'seasonId', DRAFT_MAX_HANDSHAKE_ID_LENGTH) ??
      readHandshakeString(
        queryObj,
        'seasonId',
        DRAFT_MAX_HANDSHAKE_ID_LENGTH,
      ) ??
      undefined;

    // Regra: AUC-RT-01 / PLT-TEN-01 — consulta leve de temporada escopada por federationId
    const seasonId = await this.contextPort.resolveActiveSeasonId({
      federationId: membership.federationId,
      seasonId: requestedSeasonId,
    });
    if (!seasonId) {
      throw new DraftWsHandshakeError('SEASON_NOT_FOUND');
    }

    const socketData: DraftSocketData = {
      userId: user.id,
      userName: user.name,
      federationId: membership.federationId,
      seasonId,
      role: membership.role,
      clubId: membership.clubId,
      lastMembershipCheckedAtMs: this.clock.nowMs(),
    };

    client.data = socketData;
    return socketData;
  }

  async handleConnection(client: Socket): Promise<void> {
    try {
      const existingData = client.data as DraftSocketData | undefined;
      // Defesa em profundidade caso o socket não tenha passado pelo middleware `server.use`
      const socketData = hasCompleteSocketData(existingData)
        ? existingData
        : await this.authenticateHandshake(client);

      const roomKey = buildDraftRealtimeRoomKey(
        socketData.federationId,
        socketData.seasonId,
      );

      // Regra: AUC-RT-01 — entra na sala ANTES de ler o cursor para não perder eventos em voo
      await client.join(roomKey);

      const cursor = await this.orchestrator.getDraftRealtimeCursor({
        federationId: socketData.federationId,
        seasonId: socketData.seasonId,
      });

      client.emit('draft:connected', {
        federationId: socketData.federationId,
        seasonId: socketData.seasonId,
        sessionId: cursor.sessionId,
        currentSequence: cursor.currentSequence,
        room: roomKey,
        serverNowMs: cursor.serverNowMs,
      });
    } catch (error) {
      const code: DraftWsErrorCode =
        error instanceof DraftWsHandshakeError
          ? error.code
          : 'HANDSHAKE_FAILED';
      const socketData = client.data as Partial<DraftSocketData> | undefined;
      if (error instanceof DraftWsHandshakeError) {
        this.logger.debug(`Conexão WS /draft encerrada (${code}).`);
      } else {
        this.logger.error(
          `Erro inesperado em handleConnection WS /draft (${code}, federationId=${socketData?.federationId ?? 'n/a'}, userId=${socketData?.userId ?? 'n/a'}): ${
            error instanceof Error ? error.message : String(error)
          }`,
          error instanceof Error ? error.stack : undefined,
        );
      }
      client.emit('draft:error', { code });
      client.disconnect(true);
    }
  }

  handleDisconnect(): void {
    // Socket.IO limpa rooms automaticamente na desconexão
  }

  @SubscribeMessage('draft:ping')
  async handlePing(@ConnectedSocket() client: Socket): Promise<{
    ok: boolean;
    serverNowMs: number;
    code?: string;
  }> {
    const data = client.data as DraftSocketData | undefined;
    if (!hasCompleteSocketData(data)) {
      client.emit('draft:error', { code: 'UNAUTHENTICATED' });
      client.disconnect(true);
      return {
        ok: false,
        serverNowMs: this.clock.nowMs(),
        code: 'UNAUTHENTICATED',
      };
    }

    try {
      const rate = await this.rateLimiter.consume({
        key: `draft:ping:${data.userId}`,
        limit: WS_PING_RATE_LIMIT,
        windowMs: WS_RATE_WINDOW_MS,
      });
      if (!rate.allowed) {
        return {
          ok: false,
          serverNowMs: this.clock.nowMs(),
          code: 'RATE_LIMITED',
        };
      }

      // Regra: PLT-TEN-02 — revalidação periódica de vínculo em conexões de longa duração
      const nowMs = this.clock.nowMs();
      if (
        nowMs - data.lastMembershipCheckedAtMs >=
        WS_PING_MEMBERSHIP_RECHECK_INTERVAL_MS
      ) {
        const freshMembership =
          await this.federationAccessChecker.findMembership(
            data.userId,
            data.federationId,
          );
        if (!freshMembership) {
          client.emit('draft:error', { code: 'FEDERATION_NOT_FOUND' });
          client.disconnect(true);
          return {
            ok: false,
            serverNowMs: nowMs,
            code: 'FEDERATION_NOT_FOUND',
          };
        }
        data.role = freshMembership.role;
        data.clubId = freshMembership.clubId;
        data.lastMembershipCheckedAtMs = nowMs;
      }

      return {
        ok: true,
        serverNowMs: this.clock.nowMs(),
      };
    } catch (error) {
      this.logger.error(
        `Erro inesperado em draft:ping (federationId=${data.federationId}, userId=${data.userId}): ${
          error instanceof Error ? error.message : String(error)
        }`,
        error instanceof Error ? error.stack : undefined,
      );
      return {
        ok: false,
        serverNowMs: this.clock.nowMs(),
        code: 'PING_FAILED',
      };
    }
  }

  @SubscribeMessage('draft:sync')
  async handleSync(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { afterSequence?: number } | undefined,
  ): Promise<{
    ok: boolean;
    code?: string;
    sessionId?: string | null;
    currentSequence?: number;
    serverNowMs: number;
    events?: unknown[];
  }> {
    const data = client.data as DraftSocketData | undefined;
    if (!hasCompleteSocketData(data)) {
      client.emit('draft:error', { code: 'UNAUTHENTICATED' });
      client.disconnect(true);
      return {
        ok: false,
        serverNowMs: this.clock.nowMs(),
        code: 'UNAUTHENTICATED',
      };
    }

    try {
      const rate = await this.rateLimiter.consume({
        key: `draft:sync:${data.userId}`,
        limit: WS_SYNC_RATE_LIMIT,
        windowMs: WS_RATE_WINDOW_MS,
      });
      if (!rate.allowed) {
        return {
          ok: false,
          serverNowMs: this.clock.nowMs(),
          code: 'RATE_LIMITED',
        };
      }

      // Regra: PLT-TEN-02 — revalida vínculo vivo na federação antes de entregar eventos
      const freshMembership = await this.federationAccessChecker.findMembership(
        data.userId,
        data.federationId,
      );
      if (!freshMembership) {
        client.emit('draft:error', { code: 'FEDERATION_NOT_FOUND' });
        client.disconnect(true);
        return {
          ok: false,
          serverNowMs: this.clock.nowMs(),
          code: 'FEDERATION_NOT_FOUND',
        };
      }
      data.role = freshMembership.role;
      data.clubId = freshMembership.clubId;
      data.lastMembershipCheckedAtMs = this.clock.nowMs();

      // Protege contra overflow INT4 no PostgreSQL (`draft_room_events.sequence`)
      const afterSequence =
        typeof body?.afterSequence === 'number' &&
        Number.isSafeInteger(body.afterSequence) &&
        body.afterSequence >= 0 &&
        body.afterSequence <= DRAFT_MAX_SEQUENCE_INT4
          ? body.afterSequence
          : undefined;

      const result = await this.orchestrator.listDraftEvents({
        federationId: data.federationId,
        seasonId: data.seasonId,
        actorUserId: data.userId,
        actorName: data.userName,
        actorRole: freshMembership.role,
        actorClubId: freshMembership.clubId,
        afterSequence,
      });

      return {
        ok: true,
        sessionId: result.sessionId,
        currentSequence: result.currentSequence,
        serverNowMs: result.serverNowMs,
        events: result.events,
      };
    } catch (error) {
      if (error instanceof ApplicationError || error instanceof DomainError) {
        if (
          error.code === 'DRAFT_FEDERATION_NOT_FOUND' ||
          error.code === 'DRAFT_SEASON_NOT_FOUND'
        ) {
          const wsCode: DraftWsErrorCode =
            error.code === 'DRAFT_SEASON_NOT_FOUND'
              ? 'SEASON_NOT_FOUND'
              : 'FEDERATION_NOT_FOUND';
          client.emit('draft:error', { code: wsCode });
          client.disconnect(true);
          return {
            ok: false,
            serverNowMs: this.clock.nowMs(),
            code: wsCode,
          };
        }
        return {
          ok: false,
          serverNowMs: this.clock.nowMs(),
          code: error.code,
        };
      }

      this.logger.error(
        `Erro inesperado em draft:sync (federationId=${data.federationId}, userId=${data.userId}): ${
          error instanceof Error ? error.message : String(error)
        }`,
        error instanceof Error ? error.stack : undefined,
      );
      return {
        ok: false,
        serverNowMs: this.clock.nowMs(),
        code: 'SYNC_FAILED',
      };
    }
  }
}
