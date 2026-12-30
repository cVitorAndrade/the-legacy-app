import { Queue, Worker } from 'bullmq';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { BullMqDraftTimerScheduler } from './bullmq-draft-timer.scheduler';

const mockQueueAdd = jest.fn();
const mockQueueRemove = jest.fn();
const mockQueueGetJob = jest.fn();
const mockQueueGetDelayed = jest.fn();
const mockQueueOn = jest.fn();
const mockQueueClose = jest.fn();
const mockWorkerOn = jest.fn();
const mockWorkerClose = jest.fn();
const mockRedisSadd = jest.fn();
const mockRedisSrem = jest.fn();
const mockRedisSmembers = jest.fn();
const mockRedisExpire = jest.fn();
const mockRedisDel = jest.fn();

let capturedWorkerProcessor:
  | ((job: {
      id?: string;
      data: unknown;
      attemptsMade?: number;
      opts?: { attempts?: number };
    }) => Promise<void>)
  | null = null;

jest.mock('bullmq', () => ({
  Queue: jest.fn().mockImplementation(() => ({
    add: mockQueueAdd,
    remove: mockQueueRemove,
    getJob: mockQueueGetJob,
    getDelayed: mockQueueGetDelayed,
    on: mockQueueOn,
    close: mockQueueClose,
    client: Promise.resolve({
      sadd: mockRedisSadd,
      srem: mockRedisSrem,
      smembers: mockRedisSmembers,
      expire: mockRedisExpire,
      del: mockRedisDel,
    }),
  })),
  Worker: jest
    .fn()
    .mockImplementation(
      (
        _name: string,
        processor: (job: {
          id?: string;
          data: unknown;
          attemptsMade?: number;
          opts?: { attempts?: number };
        }) => Promise<void>,
      ) => {
        capturedWorkerProcessor = processor;
        return {
          on: mockWorkerOn,
          close: mockWorkerClose,
        };
      },
    ),
}));

const NOW = new Date('2026-12-15T16:00:00.000Z');

function makeEnvConfig(overrides?: {
  nodeEnv?: 'development' | 'test' | 'production';
  redisUrl?: string | null;
}): EnvConfig {
  return {
    getAppPort: jest.fn(),
    getNodeEnv: jest.fn().mockReturnValue(overrides?.nodeEnv ?? 'test'),
    getDatabaseUrl: jest.fn().mockReturnValue('postgresql://test'),
    getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
    getAccessTokenExpiresInMs: jest.fn().mockReturnValue(900_000),
    getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
    getWebUrl: jest.fn().mockReturnValue('http://localhost:3000'),
    getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
    getRedisUrl: jest.fn().mockReturnValue(overrides?.redisUrl ?? null),
    getCookieSameSite: jest.fn().mockReturnValue('lax'),
    getCookieDomain: jest.fn().mockReturnValue(undefined),
    getCorsOrigins: jest.fn().mockReturnValue(['http://localhost:3000']),
    getTrustProxy: jest.fn().mockReturnValue(0),
  };
}

describe('BullMqDraftTimerScheduler (DRF-TMO-01, AUC-LIQ-01, AUC-SNP-01)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedWorkerProcessor = null;
    mockQueueAdd.mockResolvedValue(undefined);
    mockQueueRemove.mockResolvedValue(1);
    mockQueueGetJob.mockResolvedValue(null);
    mockQueueGetDelayed.mockResolvedValue([]);
    mockQueueClose.mockResolvedValue(undefined);
    mockWorkerClose.mockResolvedValue(undefined);
    mockRedisSadd.mockResolvedValue(1);
    mockRedisSrem.mockResolvedValue(1);
    mockRedisSmembers.mockResolvedValue([]);
    mockRedisExpire.mockResolvedValue(1);
    mockRedisDel.mockResolvedValue(1);
  });

  it('opera em modo no-op seguro em ambiente test / sem REDIS_URL sem abrir timers ou conexões TCP', async () => {
    const clock: Clock = { now: () => NOW, nowMs: () => NOW.getTime() };
    const scheduler = new BullMqDraftTimerScheduler(makeEnvConfig(), clock);
    scheduler.onModuleInit();
    scheduler.registerHandler(jest.fn().mockResolvedValue(undefined));

    expect(Queue).not.toHaveBeenCalled();
    expect(Worker).not.toHaveBeenCalled();

    await expect(
      scheduler.scheduleTurnTimeout({
        federationId: 'fed-1',
        seasonId: 'season-1',
        sessionId: 'sess-1',
        slotIndex: 0,
        runAt: new Date(NOW.getTime() + 60_000),
        correlationId: 'corr-1',
      }),
    ).resolves.toBeUndefined();

    await expect(
      scheduler.scheduleAuctionLotClose({
        federationId: 'fed-1',
        seasonId: 'season-1',
        sessionId: 'sess-1',
        lotId: 'lot-1',
        lotVersion: 2,
        runAt: new Date(NOW.getTime() + 45_000),
        correlationId: 'corr-2',
      }),
    ).resolves.toBeUndefined();

    await expect(
      scheduler.cancelSessionTimers('sess-1'),
    ).resolves.toBeUndefined();
    await expect(scheduler.onModuleDestroy()).resolves.toBeUndefined();
  });

  it('DRF-TMO-01 / AUC-LIQ-01 / AUC-SNP-01 (A14-10, A14-18): agenda jobId/delay determinísticos, rastreia activeJobIds no Redis e cancela sem teto de 500', async () => {
    const clock: Clock = { now: () => NOW, nowMs: () => NOW.getTime() };
    const scheduler = new BullMqDraftTimerScheduler(
      makeEnvConfig({
        nodeEnv: 'production',
        redisUrl: 'redis://localhost:6379/2',
      }),
      clock,
    );
    const handler = jest.fn().mockResolvedValue(undefined);
    scheduler.registerHandler(handler);
    scheduler.onModuleInit();

    expect(Queue).toHaveBeenCalledTimes(1);
    expect(Worker).toHaveBeenCalledTimes(1);

    const turnRunAt = new Date(NOW.getTime() + 60_000);
    await scheduler.scheduleTurnTimeout({
      federationId: 'fed-1',
      seasonId: 'season-1',
      sessionId: 'sess-1',
      slotIndex: 3,
      runAt: turnRunAt,
      correlationId: 'corr-turn-3',
    });

    const expectedTurnJobId = `draft-turn_sess-1_3_${turnRunAt.getTime()}`;
    expect(mockQueueAdd).toHaveBeenCalledWith(
      'turn_timeout',
      {
        kind: 'turn_timeout',
        federationId: 'fed-1',
        seasonId: 'season-1',
        sessionId: 'sess-1',
        slotIndex: 3,
        correlationId: 'corr-turn-3',
      },
      { jobId: expectedTurnJobId, delay: 60_000 },
    );
    expect(mockRedisSadd).toHaveBeenCalledWith(
      'draft-timers:active-jobs:sess-1',
      expectedTurnJobId,
    );

    // Data no passado produz delay = 0 (nunca negativo)
    const pastLotRunAt = new Date(NOW.getTime() - 5_000);
    await scheduler.scheduleAuctionLotClose({
      federationId: 'fed-1',
      seasonId: 'season-1',
      sessionId: 'sess-1',
      lotId: 'lot-9',
      lotVersion: 4,
      runAt: pastLotRunAt,
      correlationId: 'corr-lot-9',
    });
    const expectedLotJobId = `draft-lot_sess-1_lot-9_v4_${pastLotRunAt.getTime()}`;
    expect(mockQueueAdd).toHaveBeenLastCalledWith(
      'auction_lot_close',
      expect.objectContaining({
        kind: 'auction_lot_close',
        lotId: 'lot-9',
        correlationId: 'corr-lot-9',
      }),
      { jobId: expectedLotJobId, delay: 0 },
    );

    // Cancelamento determinístico remove todos os activeJobIds (locais + outra réplica via Redis SMEMBERS) sem chamar getDelayed
    mockRedisSmembers.mockResolvedValueOnce([
      expectedTurnJobId,
      'draft-turn_sess-1_remote-replica',
    ]);
    await scheduler.cancelSessionTimers('sess-1');
    expect(mockQueueRemove).toHaveBeenCalledWith(expectedTurnJobId);
    expect(mockQueueRemove).toHaveBeenCalledWith(expectedLotJobId);
    expect(mockQueueRemove).toHaveBeenCalledWith(
      'draft-turn_sess-1_remote-replica',
    );
    expect(mockRedisDel).toHaveBeenCalledWith(
      'draft-timers:active-jobs:sess-1',
    );
    expect(mockQueueGetDelayed).not.toHaveBeenCalled();

    // Fallback paginado completo (quando não há índice rastreado para a sessão) percorre múltiplas páginas
    const page1 = Array.from({ length: 200 }, (_, i) => ({
      data: { sessionId: i === 199 ? 'sess-orphan' : 'other-sess' },
      remove: jest.fn().mockResolvedValue(undefined),
    }));
    const page2 = [
      {
        data: { sessionId: 'sess-orphan' },
        remove: jest.fn().mockResolvedValue(undefined),
      },
    ];
    mockRedisSmembers.mockResolvedValueOnce([]);
    mockQueueGetDelayed
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page2);
    await scheduler.cancelSessionTimers('sess-orphan');
    expect(mockQueueGetDelayed).toHaveBeenCalledTimes(2);
    expect(page1[199]?.remove).toHaveBeenCalledTimes(1);
    expect(page2[0]?.remove).toHaveBeenCalledTimes(1);

    // Fallback paginado quando TODOS os 200 itens da página 1 pertencem à sessão:
    // não pula o índice 0 da página 2 (antigo índice 200) e não trava se um remove() rejeitar!
    const allSessionPage1 = Array.from({ length: 200 }, (_, i) => ({
      id: `full-job-${i}`,
      data: { sessionId: 'sess-full-page' },
      remove: jest.fn().mockResolvedValue(undefined),
    }));
    const fullPage2 = [
      {
        id: 'full-job-200',
        data: { sessionId: 'sess-full-page' },
        remove: jest.fn().mockRejectedValueOnce(new Error('already active')),
      },
      {
        id: 'full-job-201',
        data: { sessionId: 'sess-full-page' },
        remove: jest.fn().mockResolvedValue(undefined),
      },
    ];
    mockRedisSmembers.mockResolvedValueOnce([]);
    mockQueueGetDelayed
      .mockResolvedValueOnce(allSessionPage1)
      .mockResolvedValueOnce(fullPage2);
    await scheduler.cancelSessionTimers('sess-full-page');
    expect(mockQueueGetDelayed).toHaveBeenNthCalledWith(3, 0, 199);
    expect(mockQueueGetDelayed).toHaveBeenNthCalledWith(4, 0, 199);
    expect(fullPage2[1]?.remove).toHaveBeenCalledTimes(1);

    // Worker propaga erro transitório do handler para acionar retries exponenciais do BullMQ
    // e MANTÉM o jobId rastreado durante retry backoff (attemptsMade 0 de 3 -> NÃO chama srem ainda!)
    expect(capturedWorkerProcessor).not.toBeNull();
    mockRedisSrem.mockClear();
    handler.mockRejectedValueOnce(new Error('transient db timeout'));
    await expect(
      capturedWorkerProcessor!({
        id: expectedTurnJobId,
        attemptsMade: 0,
        opts: { attempts: 3 },
        data: {
          kind: 'turn_timeout',
          federationId: 'fed-1',
          seasonId: 'season-1',
          sessionId: 'sess-1',
          slotIndex: 3,
        },
      }),
    ).rejects.toThrow('transient db timeout');
    expect(mockRedisSrem).not.toHaveBeenCalled();

    // Na tentativa final (attemptsMade 2 de 3 -> 2 + 1 >= 3), desrastreia o jobId!
    handler.mockRejectedValueOnce(new Error('permanent failure'));
    await expect(
      capturedWorkerProcessor!({
        id: expectedTurnJobId,
        attemptsMade: 2,
        opts: { attempts: 3 },
        data: {
          kind: 'turn_timeout',
          federationId: 'fed-1',
          seasonId: 'season-1',
          sessionId: 'sess-1',
          slotIndex: 3,
        },
      }),
    ).rejects.toThrow('permanent failure');
    expect(mockRedisSrem).toHaveBeenCalledWith(
      'draft-timers:active-jobs:sess-1',
      expectedTurnJobId,
    );

    await scheduler.onModuleDestroy();
    expect(mockWorkerClose).toHaveBeenCalledTimes(1);
    expect(mockQueueClose).toHaveBeenCalledTimes(1);
  });
});
