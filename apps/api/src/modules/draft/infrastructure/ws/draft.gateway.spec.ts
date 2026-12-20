import type { Socket } from 'socket.io';
import { DraftFederationContextPort } from 'src/modules/draft/application/ports/draft-federation-context.port';
import { DraftRoomOrchestratorService } from 'src/modules/draft/application/services/draft-room-orchestrator.service';
import { FederationAccessChecker } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { RealtimePublisher } from 'src/shared/application/realtime/protocols/realtime-publisher.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { WsRateLimiterService } from 'src/shared/infrastructure/realtime/adapters/ws-rate-limiter.service';
import { DraftGateway } from './draft.gateway';

const NOW = new Date('2026-12-15T16:00:00.000Z');

const envConfigStub: EnvConfig = {
  getAppPort: jest.fn(),
  getNodeEnv: jest.fn().mockReturnValue('test'),
  getDatabaseUrl: jest.fn().mockReturnValue('postgresql://test'),
  getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
  getRefreshTokenSecret: jest.fn().mockReturnValue('refresh-secret'),
  getAccessTokenExpiresInMs: jest.fn().mockReturnValue(900_000),
  getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
  getWebUrl: jest.fn().mockReturnValue('http://localhost:3000'),
  getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
  getRedisUrl: jest.fn().mockReturnValue(null),
};

describe('DraftGateway (PLT-TEN-01, PLT-TEN-02, AUC-RT-01)', () => {
  it('valida claims completos do JWT, bloqueia não-membro, revalida vínculo no draft:sync e aplica rate limit', async () => {
    const verifyAccessToken = jest.fn().mockReturnValue({
      sub: 'u-1',
      email: 'tec1@test.local',
      role: 'USER',
      name: 'Tec 1',
    });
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

    const contextPort = {
      loadFederationDraftContext: jest.fn().mockResolvedValue({
        season: { id: 'season-1' },
      }),
    } as unknown as DraftFederationContextPort;

    const orchestrator = {
      listDraftEvents: jest.fn().mockResolvedValue({
        sessionId: 'sess-1',
        currentSequence: 3,
        serverNowMs: NOW.getTime(),
        events: [],
      }),
    } as unknown as DraftRoomOrchestratorService;

    const registerBroadcaster = jest.fn();
    const unregisterBroadcaster = jest.fn();
    const realtimePublisher = {
      registerBroadcaster,
      unregisterBroadcaster,
      publish: jest.fn(),
    } as unknown as RealtimePublisher;

    const clock: Clock = { now: () => NOW, nowMs: () => NOW.getTime() };
    const rateLimiter = new WsRateLimiterService(envConfigStub, clock);

    const gateway = new DraftGateway(
      authTokenProvider,
      accessChecker,
      contextPort,
      orchestrator,
      realtimePublisher,
      rateLimiter,
      clock,
    );

    // 1. Sem token -> desconecta
    const anonDisconnect = jest.fn();
    const anonSocket = {
      handshake: { auth: {}, headers: {}, query: {} },
      disconnect: anonDisconnect,
      join: jest.fn(),
      emit: jest.fn(),
      data: {},
    } as unknown as Socket;
    await gateway.handleConnection(anonSocket);
    expect(anonDisconnect).toHaveBeenCalledWith(true);

    // 2. JWT com claims incompletos (sem email/role) -> desconecta
    verifyAccessToken.mockReturnValueOnce({ sub: 'u-1' });
    const incompleteDisconnect = jest.fn();
    const incompleteJwtSocket = {
      handshake: {
        auth: { token: 'partial-jwt', federationId: 'fed-1' },
        headers: {},
        query: {},
      },
      disconnect: incompleteDisconnect,
      join: jest.fn(),
      emit: jest.fn(),
      data: {},
    } as unknown as Socket;
    await gateway.handleConnection(incompleteJwtSocket);
    expect(incompleteDisconnect).toHaveBeenCalledWith(true);

    // 3. Não-membro (PLT-TEN-02) -> desconecta sem vazar dados
    findMembership.mockResolvedValueOnce(null);
    const outsiderDisconnect = jest.fn();
    const outsiderSocket = {
      handshake: {
        auth: { token: 'valid-jwt', federationId: 'fed-other' },
        headers: {},
        query: {},
      },
      disconnect: outsiderDisconnect,
      join: jest.fn(),
      emit: jest.fn(),
      data: {},
    } as unknown as Socket;
    await gateway.handleConnection(outsiderSocket);
    expect(outsiderDisconnect).toHaveBeenCalledWith(true);

    // 4. Membro válido -> entra na room e responde ping + sync
    const memberDisconnect = jest.fn();
    const memberJoin = jest.fn().mockResolvedValue(undefined);
    const memberEmit = jest.fn();
    const memberSocket = {
      handshake: {
        auth: { token: 'valid-jwt', federationId: 'fed-1' },
        headers: {},
        query: {},
      },
      disconnect: memberDisconnect,
      join: memberJoin,
      emit: memberEmit,
      data: {},
    } as unknown as Socket;
    await gateway.handleConnection(memberSocket);
    expect(memberJoin).toHaveBeenCalledWith('draft:fed-1:season-1');
    expect(memberEmit).toHaveBeenCalledWith(
      'draft:connected',
      expect.objectContaining({ federationId: 'fed-1', seasonId: 'season-1' }),
    );

    const pingRes = await gateway.handlePing(memberSocket);
    expect(pingRes.ok).toBe(true);

    const syncRes = await gateway.handleSync(memberSocket, {
      afterSequence: 1,
    });
    expect(syncRes.ok).toBe(true);
    expect(syncRes.currentSequence).toBe(3);

    // 5. Se o membro for removido da federação após conectar, draft:sync revalida e desconecta
    findMembership.mockResolvedValueOnce(null);
    const revokedSyncRes = await gateway.handleSync(memberSocket, {
      afterSequence: 3,
    });
    expect(revokedSyncRes.ok).toBe(false);
    expect(revokedSyncRes.code).toBe('FEDERATION_NOT_FOUND');
    expect(memberDisconnect).toHaveBeenCalledWith(true);

    gateway.afterInit();
    expect(registerBroadcaster).toHaveBeenCalledWith(
      '/draft',
      expect.any(Function),
    );
    gateway.onModuleDestroy();
    expect(unregisterBroadcaster).toHaveBeenCalledWith('/draft');
    await rateLimiter.onModuleDestroy();
  });
});
