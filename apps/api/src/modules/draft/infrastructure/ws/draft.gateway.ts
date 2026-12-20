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
import type { Server, Socket } from 'socket.io';
import { DraftFederationContextPort } from 'src/modules/draft/application/ports/draft-federation-context.port';
import { DraftRoomOrchestratorService } from 'src/modules/draft/application/services/draft-room-orchestrator.service';
import {
  DRAFT_REALTIME_NAMESPACE,
  buildDraftRealtimeRoomKey,
} from 'src/modules/draft/domain/enums/draft.enum';
import { FederationAccessChecker } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import { PlatformRole } from 'src/shared/application/authorization/types/authenticated-user.type';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { RealtimePublisher } from 'src/shared/application/realtime/protocols/realtime-publisher.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { WsRateLimiterService } from 'src/shared/infrastructure/realtime/adapters/ws-rate-limiter.service';

interface DraftSocketData {
  userId: string;
  userName: string;
  federationId: string;
  seasonId: string;
  role: FederationMemberRole;
  clubId: string | null;
}

interface VerifiedJwtPayload {
  sub?: unknown;
  email?: unknown;
  role?: unknown;
  name?: unknown;
}

const VALID_PLATFORM_ROLES = new Set<string>(['ADMIN', 'USER']);

function readHandshakeString(
  source: Record<string, unknown> | undefined,
  key: string,
): string | null {
  const value = source?.[key];
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  return null;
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

function hasValidJwtClaims(
  payload: VerifiedJwtPayload | null | undefined,
): payload is {
  sub: string;
  email: string;
  role: PlatformRole;
  name?: unknown;
} {
  return (
    typeof payload?.sub === 'string' &&
    payload.sub.trim().length > 0 &&
    typeof payload.email === 'string' &&
    payload.email.trim().length > 0 &&
    typeof payload.role === 'string' &&
    VALID_PLATFORM_ROLES.has(payload.role)
  );
}

/**
 * Gateway fino Socket.IO para a Sala de Draft ao Vivo (`/draft`).
 * Autentica JWT no handshake (alinhado ao `JwtAuthGuard`), aplica rate limit na conexão e nos eventos,
 * autoriza via `FederationAccessChecker` (`PLT-TEN-02`) na entrada e no resync (`draft:sync`),
 * e recebe broadcasts pós-commit via `RealtimePublisher`.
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
  server!: Server;

  private readonly logger = new Logger(DraftGateway.name);

  constructor(
    private readonly authTokenProvider: AuthTokenProvider,
    private readonly federationAccessChecker: FederationAccessChecker,
    private readonly contextPort: DraftFederationContextPort,
    private readonly orchestrator: DraftRoomOrchestratorService,
    private readonly realtimePublisher: RealtimePublisher,
    private readonly rateLimiter: WsRateLimiterService,
    private readonly clock: Clock,
  ) {}

  afterInit(): void {
    this.realtimePublisher.registerBroadcaster(
      DRAFT_REALTIME_NAMESPACE,
      (message) => {
        if (!this.server) return;
        this.server.to(message.room).emit(message.event, message.payload);
      },
    );
  }

  onModuleDestroy(): void {
    this.realtimePublisher.unregisterBroadcaster(DRAFT_REALTIME_NAMESPACE);
  }

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = extractSocketToken(client);
      if (!token) {
        client.disconnect(true);
        return;
      }

      const payload =
        this.authTokenProvider.verifyAccessToken<VerifiedJwtPayload>(token);
      if (!hasValidJwtClaims(payload)) {
        client.disconnect(true);
        return;
      }

      const connRate = await this.rateLimiter.consume({
        key: `draft:connect:${payload.sub}`,
        limit: 30,
        windowMs: 60_000,
      });
      if (!connRate.allowed) {
        client.emit('draft:error', { code: 'RATE_LIMITED' });
        client.disconnect(true);
        return;
      }

      const authObj = client.handshake.auth as
        | Record<string, unknown>
        | undefined;
      const queryObj = client.handshake.query as
        | Record<string, unknown>
        | undefined;
      const federationId =
        readHandshakeString(authObj, 'federationId') ??
        readHandshakeString(queryObj, 'federationId');

      if (!federationId) {
        client.disconnect(true);
        return;
      }

      const membership = await this.federationAccessChecker.findMembership(
        payload.sub,
        federationId,
      );
      if (!membership) {
        client.disconnect(true);
        return;
      }

      const requestedSeasonId =
        readHandshakeString(authObj, 'seasonId') ??
        readHandshakeString(queryObj, 'seasonId') ??
        undefined;

      const ctx = await this.contextPort.loadFederationDraftContext({
        federationId: membership.federationId,
        seasonId: requestedSeasonId,
      });
      if (!ctx) {
        client.disconnect(true);
        return;
      }

      const roomKey = buildDraftRealtimeRoomKey(
        membership.federationId,
        ctx.season.id,
      );

      const socketData: DraftSocketData = {
        userId: payload.sub,
        userName:
          typeof payload.name === 'string' && payload.name.trim().length > 0
            ? payload.name.trim()
            : 'Técnico',
        federationId: membership.federationId,
        seasonId: ctx.season.id,
        role: membership.role,
        clubId: membership.clubId,
      };
      client.data = socketData;

      await client.join(roomKey);
      client.emit('draft:connected', {
        federationId: socketData.federationId,
        seasonId: socketData.seasonId,
        room: roomKey,
        serverNowMs: this.clock.nowMs(),
      });
    } catch (error) {
      this.logger.debug(
        `Conexão WS /draft recusada: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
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
    if (!data?.userId) {
      client.disconnect(true);
      return {
        ok: false,
        serverNowMs: this.clock.nowMs(),
        code: 'UNAUTHENTICATED',
      };
    }

    const rate = await this.rateLimiter.consume({
      key: `draft:ping:${data.userId}`,
      limit: 60,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return {
        ok: false,
        serverNowMs: this.clock.nowMs(),
        code: 'RATE_LIMITED',
      };
    }

    return {
      ok: true,
      serverNowMs: this.clock.nowMs(),
    };
  }

  @SubscribeMessage('draft:sync')
  async handleSync(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { afterSequence?: number } | undefined,
  ): Promise<{
    ok: boolean;
    code?: string;
    currentSequence?: number;
    serverNowMs: number;
    events?: unknown[];
  }> {
    const data = client.data as DraftSocketData | undefined;
    if (!data?.userId) {
      client.disconnect(true);
      return {
        ok: false,
        serverNowMs: this.clock.nowMs(),
        code: 'UNAUTHENTICATED',
      };
    }

    const rate = await this.rateLimiter.consume({
      key: `draft:sync:${data.userId}`,
      limit: 30,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return {
        ok: false,
        serverNowMs: this.clock.nowMs(),
        code: 'RATE_LIMITED',
      };
    }

    // Revalida vínculo vivo na federação para não confiar em papel/clube obsoleto no socket
    const freshMembership = await this.federationAccessChecker.findMembership(
      data.userId,
      data.federationId,
    );
    if (!freshMembership) {
      client.disconnect(true);
      return {
        ok: false,
        serverNowMs: this.clock.nowMs(),
        code: 'FEDERATION_NOT_FOUND',
      };
    }
    data.role = freshMembership.role;
    data.clubId = freshMembership.clubId;

    const afterSequence =
      typeof body?.afterSequence === 'number' &&
      Number.isSafeInteger(body.afterSequence) &&
      body.afterSequence >= 0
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
      currentSequence: result.currentSequence,
      serverNowMs: result.serverNowMs,
      events: result.events,
    };
  }
}
