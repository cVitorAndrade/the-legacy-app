import { Logger } from '@nestjs/common';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { RedisThrottlerStorage } from './redis-throttler.storage';

const testEnvConfig: EnvConfig = {
  getAppPort: jest.fn().mockReturnValue(3333),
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

describe('RedisThrottlerStorage', () => {
  it('contabiliza hits em memória, respeita expiração via Clock e aplica bloqueio quando blockDuration > 0', async () => {
    let nowMs = 1_765_000_000_000;
    const clock: Clock = { now: () => new Date(nowMs), nowMs: () => nowMs };
    const storage = new RedisThrottlerStorage(testEnvConfig, clock);

    const r1 = await storage.increment('ip:1', 10_000, 2, 30_000, 'default');
    const r2 = await storage.increment('ip:1', 10_000, 2, 30_000, 'default');
    const r3 = await storage.increment('ip:1', 10_000, 2, 30_000, 'default');

    expect(r1).toEqual({
      totalHits: 1,
      timeToExpire: 10,
      isBlocked: false,
      timeToBlockExpire: 0,
    });
    expect(r2.totalHits).toBe(2);
    expect(r2.isBlocked).toBe(false);
    expect(r3.totalHits).toBe(3);
    expect(r3.isBlocked).toBe(true);
    expect(r3.timeToBlockExpire).toBe(30);

    // Após expirar bloqueio e janela, volta a aceitar como 1º hit
    nowMs += 31_000;
    const r4 = await storage.increment('ip:1', 10_000, 2, 30_000, 'default');
    expect(r4.totalHits).toBe(1);
    expect(r4.isBlocked).toBe(false);

    await storage.onModuleDestroy();
  });

  it('marca isBlocked=true quando totalHits > limit mesmo com blockDuration = 0 (evita bypass no ThrottlerGuard)', async () => {
    const nowMs = 1_765_000_000_000;
    const clock: Clock = { now: () => new Date(nowMs), nowMs: () => nowMs };
    const storage = new RedisThrottlerStorage(testEnvConfig, clock);

    const r1 = await storage.increment('ip:zero', 10_000, 1, 0, 'default');
    const r2 = await storage.increment('ip:zero', 10_000, 1, 0, 'default');

    expect(r1).toEqual({
      totalHits: 1,
      timeToExpire: 10,
      isBlocked: false,
      timeToBlockExpire: 0,
    });
    expect(r2).toEqual({
      totalHits: 2,
      timeToExpire: 10,
      isBlocked: true,
      timeToBlockExpire: 10,
    });

    await storage.onModuleDestroy();
  });

  it('mantém teto de 5.000 buckets em memória sob flood de chaves distintas', async () => {
    const nowMs = 1_765_000_000_000;
    const clock: Clock = { now: () => new Date(nowMs), nowMs: () => nowMs };
    const storage = new RedisThrottlerStorage(testEnvConfig, clock);

    for (let i = 0; i < 5_040; i += 1) {
      await storage.increment(`flood:${i}`, 60_000, 10, 0, 'default');
    }

    expect(storage.getMemoryBucketCount()).toBeLessThanOrEqual(5_000);
    await storage.onModuleDestroy();
  });

  it('executa script Lua no Redis quando pronto e faz fallback com log warn em caso de falha', async () => {
    const warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const clock: Clock = {
      now: () => new Date(1_765_000_000_000),
      nowMs: () => 1_765_000_000_000,
    };
    const storage = new RedisThrottlerStorage(testEnvConfig, clock);
    const evalMock = jest
      .fn()
      .mockResolvedValueOnce([3, 45_000, 0, 0])
      .mockRejectedValueOnce(new Error('redis transient error'))
      .mockResolvedValueOnce([4, 40_000, 0, 0]);
    const quitMock = jest.fn().mockResolvedValue('OK');

    (
      storage as unknown as {
        redisClient: unknown;
        redisReady: boolean;
      }
    ).redisClient = {
      status: 'ready',
      eval: evalMock,
      quit: quitMock,
      disconnect: jest.fn(),
    };
    (storage as unknown as { redisReady: boolean }).redisReady = true;

    try {
      const redisRecord = await storage.increment(
        'ip:9',
        60_000,
        10,
        0,
        'default',
      );
      expect(redisRecord).toEqual({
        totalHits: 3,
        timeToExpire: 45,
        isBlocked: false,
        timeToBlockExpire: 0,
      });

      const fallbackRecord = await storage.increment(
        'ip:9',
        60_000,
        10,
        0,
        'default',
      );
      expect(fallbackRecord.totalHits).toBe(1);
      expect(warnSpy).toHaveBeenCalledTimes(1);

      // Após erro transitório de eval sem queda do socket, volta a usar o Redis na próxima chamada
      const recoveredRecord = await storage.increment(
        'ip:9',
        60_000,
        10,
        0,
        'default',
      );
      expect(recoveredRecord.totalHits).toBe(4);
      expect(evalMock).toHaveBeenCalledTimes(3);
    } finally {
      warnSpy.mockRestore();
      await storage.onModuleDestroy();
      expect(quitMock).toHaveBeenCalledTimes(1);
    }
  });
});
