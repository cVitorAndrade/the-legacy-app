import type { Namespace, Socket } from 'socket.io';
import { DraftSeasonNotFoundError } from 'src/modules/draft/application/errors/draft.errors';
import { DraftFederationContextPort } from 'src/modules/draft/application/ports/draft-federation-context.port';
import { DraftRoomOrchestratorService } from 'src/modules/draft/application/services/draft-room-orchestrator.service';
import { DRAFT_MAX_SEQUENCE_INT4 } from 'src/modules/draft/domain/enums/draft.enum';
import { FederationAccessChecker } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import {
  RealtimeBroadcasterFn,
  RealtimePublisher,
} from 'src/shared/application/realtime/protocols/realtime-publisher.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { WsRateLimiterService } from 'src/shared/infrastructure/realtime/adapters/ws-rate-limiter.service';
import { DraftGateway, extractClientIp } from './draft.gateway';

const VALID_JWT_CLAIMS = {
  sub: 'u-1',
  email: 'tec1@test.local',
  name: 'Tec 1',
  username: 'tec1',
  role: 'USER',
  sessionId: 'auth-sess-1',
};

const envConfigStub: EnvConfig = {
  getAppPort: jest.fn(),
  getNodeEnv: jest.fn().mockReturnValue('test'),
  getDatabaseUrl: jest.fn().mockReturnValue('postgresql://test'),
  getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
  getAccessTokenExpiresInMs: jest.fn().mockReturnValue(900_000),
  getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
  getWebUrl: jest.fn().mockReturnValue('http://localhost:3000'),
  getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
  getRedisUrl: jest.fn().mockReturnValue(null),
  getCookieSameSite: jest.fn().mockReturnValue('lax'),
  getCookieDomain: jest.fn().mockReturnValue(undefined),
  getCorsOrigins: jest.fn().mockReturnValue(['http://localhost:3000']),
  getTrustProxy: jest.fn().mockReturnValue(0),
};

function createSocketMock(params?: {
  auth?: Record<string, unknown>;
  headers?: Record<string, unknown>;
  query?: Record<string, unknown>;
  address?: string;
  remoteAddress?: string;
}) {
  const disconnect = jest.fn();
  const join = jest.fn().mockResolvedValue(undefined);
  const emit = jest.fn();
  const socket = {
    conn: {
      remoteAddress: params?.remoteAddress ?? params?.address ?? '127.0.0.1',
    },
    handshake: {
      auth: params?.auth ?? {},
      headers: params?.headers ?? {},
      query: params?.query ?? {},
      address: params?.address ?? '127.0.0.1',
    },
    disconnect,
    join,
    emit,
    data: {},
  } as unknown as Socket;
  return { socket, disconnect, join, emit };
}

describe('DraftGateway (PLT-TEN-01, PLT-TEN-02, AUC-RT-01)', () => {
  function setupGateway(trustProxyHops = 0) {
    const gatewayEnvConfig: EnvConfig = {
      ...envConfigStub,
      getTrustProxy: jest.fn().mockReturnValue(trustProxyHops),
    };
    let nowMs = new Date('2026-12-15T16:00:00.000Z').getTime();
    const clock: Clock = {
      now: () => new Date(nowMs),
      nowMs: () => nowMs,
    };

    const verifyAccessToken = jest.fn().mockReturnValue(VALID_JWT_CLAIMS);
    const authTokenProvider = {
      verifyAccessToken,
    } as unknown as AuthTokenProvider;

    const findMembership = jest.fn().mockResolvedValue({
      federationId: 'fed-1',
      memberId: 'm-1',
      userId: 'u-1',
      role: FederationMemberRole.MEMBER,
      clubId: 'club-1',
    });
    const accessChecker = {
      findMembership,
    } as unknown as FederationAccessChecker;

    const resolveActiveSeasonId = jest.fn().mockResolvedValue('season-1');
    const loadFederationDraftContext = jest.fn();
    const contextPort = {
      resolveActiveSeasonId,
      loadFederationDraftContext,
    } as unknown as DraftFederationContextPort;

    const getDraftRealtimeCursor = jest.fn().mockImplementation(() =>
      Promise.resolve({
        sessionId: 'sess-1',
        currentSequence: 7,
        serverNowMs: clock.nowMs(),
      }),
    );
    const listDraftEvents = jest.fn().mockImplementation(() =>
      Promise.resolve({
        sessionId: 'sess-1',
        currentSequence: 7,
        serverNowMs: clock.nowMs(),
        events: [],
      }),
    );
    const orchestrator = {
      getDraftRealtimeCursor,
      listDraftEvents,
    } as unknown as DraftRoomOrchestratorService;

    const registerBroadcaster = jest.fn<
      void,
      [string, RealtimeBroadcasterFn]
    >();
    const unregisterBroadcaster = jest.fn<void, [string]>();
    const realtimePublisher = {
      registerBroadcaster,
      unregisterBroadcaster,
      publish: jest.fn(),
    } as unknown as RealtimePublisher;

    const rateLimiter = new WsRateLimiterService(gatewayEnvConfig, clock);

    const gateway = new DraftGateway(
      authTokenProvider,
      accessChecker,
      contextPort,
      orchestrator,
      realtimePublisher,
      rateLimiter,
      clock,
      gatewayEnvConfig,
    );

    return {
      gateway,
      clock,
      advanceMs: (delta: number) => {
        nowMs += delta;
      },
      verifyAccessToken,
      findMembership,
      resolveActiveSeasonId,
      loadFederationDraftContext,
      getDraftRealtimeCursor,
      listDraftEvents,
      registerBroadcaster,
      unregisterBroadcaster,
      rateLimiter,
    };
  }

  it('AUC-RT-01: autentica no middleware server.use usando query leve, elimina corrida com draft:ping e envia cursor em draft:connected', async () => {
    const {
      gateway,
      clock,
      resolveActiveSeasonId,
      loadFederationDraftContext,
      registerBroadcaster,
      unregisterBroadcaster,
      rateLimiter,
    } = setupGateway();

    let registeredMiddleware:
      | ((socket: Socket, next: (err?: Error) => void) => void)
      | null = null;
    const serverEmit = jest.fn();
    const serverStub = {
      use: jest.fn(
        (fn: (socket: Socket, next: (err?: Error) => void) => void) => {
          registeredMiddleware = fn;
        },
      ),
      to: jest.fn().mockReturnValue({ emit: serverEmit }),
    } as unknown as Namespace;

    gateway.afterInit(serverStub);
    expect(registeredMiddleware).not.toBeNull();
    expect(registerBroadcaster).toHaveBeenCalledWith(
      '/draft',
      expect.any(Function),
    );

    const runMiddleware = (socket: Socket) =>
      new Promise<Error | undefined>((resolve) => {
        registeredMiddleware!(socket, (err) => resolve(err));
      });

    // 1. Middleware aprova membro válido (inclusive via header Authorization e query params) e popula client.data ANTES de handleConnection
    const { socket, disconnect, join, emit } = createSocketMock({
      headers: { authorization: 'Bearer valid-jwt' },
      query: { federationId: 'fed-1', seasonId: 'season-1' },
    });
    const mwErr = await runMiddleware(socket);
    expect(mwErr).toBeUndefined();
    expect(resolveActiveSeasonId).toHaveBeenCalledWith({
      federationId: 'fed-1',
      seasonId: 'season-1',
    });
    expect(loadFederationDraftContext).not.toHaveBeenCalled();

    // 2. Regressão exata do bug de corrida: draft:ping imediato ANTES de handleConnection terminar NÃO desconecta!
    const earlyPing = await gateway.handlePing(socket);
    expect(earlyPing).toEqual({ ok: true, serverNowMs: clock.nowMs() });
    expect(disconnect).not.toHaveBeenCalled();

    // 3. handleConnection apenas entra na sala e emite draft:connected com sessionId + currentSequence
    await gateway.handleConnection(socket);
    expect(join).toHaveBeenCalledWith('draft:fed-1:season-1');
    expect(emit).toHaveBeenCalledWith('draft:connected', {
      federationId: 'fed-1',
      seasonId: 'season-1',
      sessionId: 'sess-1',
      currentSequence: 7,
      room: 'draft:fed-1:season-1',
      serverNowMs: clock.nowMs(),
    });

    // 4. Broadcaster registrado usa emitter válido
    const broadcaster = registerBroadcaster.mock.calls[0]?.[1];
    expect(broadcaster).toBeDefined();
    broadcaster({
      namespace: '/draft',
      room: 'draft:fed-1:season-1',
      event: 'draft:state_changed',
      payload: { sequence: 8 },
    });
    expect(serverEmit).toHaveBeenCalledWith('draft:state_changed', {
      sequence: 8,
    });

    gateway.onModuleDestroy();
    expect(unregisterBroadcaster).toHaveBeenCalledWith('/draft');
    await rateLimiter.onModuleDestroy();
  });

  it('PLT-TEN-02 / AUC-RT-01: middleware rejeita token ausente/inválido, claims incompletos, IDs gigantes, não-membro, temporada ausente, rate limit por usuário/IP e falha inesperada', async () => {
    const {
      gateway,
      verifyAccessToken,
      findMembership,
      resolveActiveSeasonId,
      rateLimiter,
    } = setupGateway();

    let registeredMiddleware:
      | ((socket: Socket, next: (err?: Error) => void) => void)
      | null = null;
    gateway.afterInit({
      use: jest.fn(
        (fn: (socket: Socket, next: (err?: Error) => void) => void) => {
          registeredMiddleware = fn;
        },
      ),
      to: jest.fn().mockReturnValue({ emit: jest.fn() }),
    } as unknown as Namespace);

    const runMiddleware = (socket: Socket) =>
      new Promise<(Error & { data?: { code?: string } }) | undefined>(
        (resolve) => {
          registeredMiddleware!(socket, (err) =>
            resolve(err as (Error & { data?: { code?: string } }) | undefined),
          );
        },
      );

    // 1. Sem token -> UNAUTHENTICATED
    const noTokenErr = await runMiddleware(createSocketMock().socket);
    expect(noTokenErr?.data?.code).toBe('UNAUTHENTICATED');

    // 2. JWT expirado / verify lança erro -> UNAUTHENTICATED
    verifyAccessToken.mockImplementationOnce(() => {
      throw new Error('jwt expired');
    });
    const expiredErr = await runMiddleware(
      createSocketMock({
        auth: { token: 'expired-jwt', federationId: 'fed-1' },
      }).socket,
    );
    expect(expiredErr?.data?.code).toBe('UNAUTHENTICATED');

    // 3. JWT sem sessionId/username (mesma regra do JwtAuthGuard) -> UNAUTHENTICATED
    verifyAccessToken.mockReturnValueOnce({
      sub: 'u-1',
      email: 'tec1@test.local',
      role: 'USER',
      name: 'Tec 1',
    });
    const partialErr = await runMiddleware(
      createSocketMock({
        auth: { token: 'partial-jwt', federationId: 'fed-1' },
      }).socket,
    );
    expect(partialErr?.data?.code).toBe('UNAUTHENTICATED');

    // 4. federationId acima do teto (65 chars) -> FEDERATION_NOT_FOUND sem consultar banco
    const oversizedErr = await runMiddleware(
      createSocketMock({
        auth: { token: 'valid-jwt', federationId: 'f'.repeat(65) },
      }).socket,
    );
    expect(oversizedErr?.data?.code).toBe('FEDERATION_NOT_FOUND');

    // 5. Não-membro (PLT-TEN-02) -> FEDERATION_NOT_FOUND
    findMembership.mockResolvedValueOnce(null);
    const outsiderErr = await runMiddleware(
      createSocketMock({
        auth: { token: 'valid-jwt', federationId: 'fed-other' },
      }).socket,
    );
    expect(outsiderErr?.data?.code).toBe('FEDERATION_NOT_FOUND');

    // 6. Temporada inexistente -> SEASON_NOT_FOUND
    resolveActiveSeasonId.mockResolvedValueOnce(null);
    const noSeasonErr = await runMiddleware(
      createSocketMock({
        auth: { token: 'valid-jwt', federationId: 'fed-1' },
      }).socket,
    );
    expect(noSeasonErr?.data?.code).toBe('SEASON_NOT_FOUND');

    // 7. Falha inesperada de infraestrutura no banco -> HANDSHAKE_FAILED
    findMembership.mockRejectedValueOnce(new Error('db connection lost'));
    const infraErr = await runMiddleware(
      createSocketMock({
        auth: { token: 'valid-jwt', federationId: 'fed-1' },
      }).socket,
    );
    expect(infraErr?.data?.code).toBe('HANDSHAKE_FAILED');

    // 8. Rate limit de conexão por usuário excedido (40/min) -> RATE_LIMITED
    for (let i = 0; i < 40; i += 1) {
      await rateLimiter.consume({
        key: 'draft:connect:u-rate',
        limit: 40,
        windowMs: 60_000,
      });
    }
    verifyAccessToken.mockReturnValueOnce({
      ...VALID_JWT_CLAIMS,
      sub: 'u-rate',
    });
    const rateErr = await runMiddleware(
      createSocketMock({
        auth: { token: 'valid-jwt', federationId: 'fed-1' },
      }).socket,
    );
    expect(rateErr?.data?.code).toBe('RATE_LIMITED');

    // 9. Rate limit por IP excedido (120/min) usando remoteAddress direto (TRUST_PROXY=0 ignora X-Forwarded-For forjado — A14-12)
    for (let i = 0; i < 120; i += 1) {
      await rateLimiter.consume({
        key: 'draft:connect:ip:10.0.0.55',
        limit: 120,
        windowMs: 60_000,
      });
    }
    const ipRateErr = await runMiddleware(
      createSocketMock({
        remoteAddress: '10.0.0.55',
        headers: { 'x-forwarded-for': '1.2.3.4, 9.9.9.9' },
      }).socket,
    );
    expect(ipRateErr?.data?.code).toBe('RATE_LIMITED');

    await rateLimiter.onModuleDestroy();
  });

  it.each([
    {
      desc: 'TRUST_PROXY=0 ignora X-Forwarded-For forjado e usa conn.remoteAddress',
      trustProxy: 0,
      remoteAddress: '198.51.100.7',
      headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' },
      expected: '198.51.100.7',
    },
    {
      desc: 'TRUST_PROXY=1 pega o hop confiável mais à direita (bloqueando spoofing à esquerda)',
      trustProxy: 1,
      remoteAddress: '172.18.0.2',
      headers: { 'x-forwarded-for': '1.2.3.4, 203.0.113.9' },
      expected: '203.0.113.9',
    },
    {
      desc: 'TRUST_PROXY=1 com 1 único hop retorna esse hop',
      trustProxy: 1,
      remoteAddress: '172.18.0.2',
      headers: { 'x-forwarded-for': '203.0.113.5' },
      expected: '203.0.113.5',
    },
    {
      desc: 'TRUST_PROXY=2 (CDN + Caddy) pega length - 2 e bloqueia spoofing à esquerda',
      trustProxy: 2,
      remoteAddress: '172.18.0.2',
      headers: { 'x-forwarded-for': '1.2.3.4, 203.0.113.9, 10.0.0.1' },
      expected: '203.0.113.9',
    },
    {
      desc: 'TRUST_PROXY=1 sem cabeçalho X-Forwarded-For faz fallback para conn.remoteAddress',
      trustProxy: 1,
      remoteAddress: '198.51.100.12',
      headers: {},
      expected: '198.51.100.12',
    },
    {
      desc: 'TRUST_PROXY=1 aceita cabeçalho X-Forwarded-For como array de strings',
      trustProxy: 1,
      remoteAddress: '172.18.0.2',
      headers: { 'x-forwarded-for': ['1.2.3.4', '203.0.113.42'] },
      expected: '203.0.113.42',
    },
  ])(
    'seguranca-de-aplicacao (A14-12): extractClientIp — $desc',
    ({ trustProxy, remoteAddress, headers, expected }) => {
      const { socket } = createSocketMock({ remoteAddress, headers });
      expect(extractClientIp(socket, trustProxy)).toBe(expected);
    },
  );

  it('seguranca-de-aplicacao (A14-12): sob TRUST_PROXY=1, rotacionar IP forjado à esquerda de X-Forwarded-For não burla WS_CONNECT_IP_RATE_LIMIT', async () => {
    const { gateway, rateLimiter } = setupGateway(1);

    for (let i = 0; i < 120; i += 1) {
      await rateLimiter.consume({
        key: 'draft:connect:ip:203.0.113.9',
        limit: 120,
        windowMs: 60_000,
      });
    }

    const { socket } = createSocketMock({
      remoteAddress: '172.18.0.2',
      headers: { 'x-forwarded-for': '8.8.8.8, 203.0.113.9' },
      auth: { token: 'valid-jwt', federationId: 'fed-1' },
    });

    await expect(gateway.authenticateHandshake(socket)).rejects.toMatchObject({
      code: 'RATE_LIMITED',
    });

    await rateLimiter.onModuleDestroy();
  });

  it('cobre handlePing e handleSync: proteção INT4, erros sem quebrar ACK, revalidação periódica em ping e rate limits', async () => {
    const { gateway, advanceMs, findMembership, listDraftEvents, rateLimiter } =
      setupGateway();

    // 1. handlePing e handleSync sem client.data -> emite draft:error e desconecta
    const unauth = createSocketMock();
    const unauthPing = await gateway.handlePing(unauth.socket);
    expect(unauthPing.ok).toBe(false);
    expect(unauthPing.code).toBe('UNAUTHENTICATED');
    expect(unauth.disconnect).toHaveBeenCalledWith(true);

    const unauthSync = await gateway.handleSync(unauth.socket, {
      afterSequence: 1,
    });
    expect(unauthSync.ok).toBe(false);
    expect(unauthSync.code).toBe('UNAUTHENTICATED');

    // 2. Conexão direta (defesa em profundidade em handleConnection)
    const member = createSocketMock({
      auth: { token: 'valid-jwt', federationId: 'fed-1' },
    });
    await gateway.handleConnection(member.socket);
    expect(member.join).toHaveBeenCalledWith('draft:fed-1:season-1');

    // 3. afterSequence acima de INT4 (2_147_483_647), negativo ou float vira undefined (nunca estoura Postgres INT4)
    await gateway.handleSync(member.socket, {
      afterSequence: DRAFT_MAX_SEQUENCE_INT4 + 1,
    });
    expect(listDraftEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ afterSequence: undefined }),
    );
    await gateway.handleSync(member.socket, { afterSequence: -5 });
    expect(listDraftEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ afterSequence: undefined }),
    );
    await gateway.handleSync(member.socket, { afterSequence: 3.5 });
    expect(listDraftEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ afterSequence: undefined }),
    );
    await gateway.handleSync(member.socket, {
      afterSequence: DRAFT_MAX_SEQUENCE_INT4,
    });
    expect(listDraftEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ afterSequence: DRAFT_MAX_SEQUENCE_INT4 }),
    );

    // 4. Erro inesperado em listDraftEvents retorna ACK estruturado SYNC_FAILED sem lançar exceção
    listDraftEvents.mockRejectedValueOnce(new Error('db timeout'));
    const failedSync = await gateway.handleSync(member.socket, {
      afterSequence: 2,
    });
    expect(failedSync.ok).toBe(false);
    expect(failedSync.code).toBe('SYNC_FAILED');

    // 5. DraftSeasonNotFoundError em listDraftEvents emite draft:error SEASON_NOT_FOUND e desconecta
    listDraftEvents.mockRejectedValueOnce(new DraftSeasonNotFoundError());
    const missingSeasonSync = await gateway.handleSync(member.socket, {
      afterSequence: 2,
    });
    expect(missingSeasonSync.ok).toBe(false);
    expect(missingSeasonSync.code).toBe('SEASON_NOT_FOUND');
    expect(member.emit).toHaveBeenCalledWith('draft:error', {
      code: 'SEASON_NOT_FOUND',
    });

    // 6. Revalidação periódica de membership em draft:ping após 60s desconecta membro revogado
    advanceMs(60_000);
    findMembership.mockResolvedValueOnce(null);
    const revokedPing = await gateway.handlePing(member.socket);
    expect(revokedPing.ok).toBe(false);
    expect(revokedPing.code).toBe('FEDERATION_NOT_FOUND');
    expect(member.emit).toHaveBeenCalledWith('draft:error', {
      code: 'FEDERATION_NOT_FOUND',
    });

    // 7. Rate limit de ping (90/min) e sync (40/min) retornam RATE_LIMITED
    for (let i = 0; i < 90; i += 1) {
      await rateLimiter.consume({
        key: 'draft:ping:u-1',
        limit: 90,
        windowMs: 60_000,
      });
    }
    const ratePing = await gateway.handlePing(member.socket);
    expect(ratePing.ok).toBe(false);
    expect(ratePing.code).toBe('RATE_LIMITED');

    for (let i = 0; i < 40; i += 1) {
      await rateLimiter.consume({
        key: 'draft:sync:u-1',
        limit: 40,
        windowMs: 60_000,
      });
    }
    const rateSync = await gateway.handleSync(member.socket, {
      afterSequence: 1,
    });
    expect(rateSync.ok).toBe(false);
    expect(rateSync.code).toBe('RATE_LIMITED');

    await rateLimiter.onModuleDestroy();
  });
});
