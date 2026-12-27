import { Logger } from '@nestjs/common';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { WsRateLimiterService } from './ws-rate-limiter.service';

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

describe('WsRateLimiterService', () => {
  it('respeita limite exato na janela em memória e libera após expiração do Clock', async () => {
    let currentMs = 1_765_000_000_000;
    const clock: Clock = {
      now: () => new Date(currentMs),
      nowMs: () => currentMs,
    };
    const limiter = new WsRateLimiterService(envConfigStub, clock);

    const r1 = await limiter.consume({
      key: 'user-1:ping',
      limit: 2,
      windowMs: 5_000,
    });
    const r2 = await limiter.consume({
      key: 'user-1:ping',
      limit: 2,
      windowMs: 5_000,
    });
    const r3 = await limiter.consume({
      key: 'user-1:ping',
      limit: 2,
      windowMs: 5_000,
    });

    expect(r1).toEqual({ allowed: true, remaining: 1, retryAfterMs: 0 });
    expect(r2).toEqual({ allowed: true, remaining: 0, retryAfterMs: 0 });
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterMs).toBe(5_000);

    currentMs += 5_000;
    const r4 = await limiter.consume({
      key: 'user-1:ping',
      limit: 2,
      windowMs: 5_000,
    });
    expect(r4).toEqual({ allowed: true, remaining: 1, retryAfterMs: 0 });
    await limiter.onModuleDestroy();
  });

  it('aplica evicção LRU/FIFO mantendo teto máximo de 5.000 buckets sob flood de chaves distintas', async () => {
    const currentMs = 1_765_000_000_000;
    const clock: Clock = {
      now: () => new Date(currentMs),
      nowMs: () => currentMs,
    };
    const limiter = new WsRateLimiterService(envConfigStub, clock);

    for (let i = 0; i < 5_050; i += 1) {
      await limiter.consume({
        key: `flood-key-${i}`,
        limit: 5,
        windowMs: 60_000,
      });
    }

    expect(limiter.getMemoryBucketCount()).toBeLessThanOrEqual(5_000);
    await limiter.onModuleDestroy();
  });

  it('loga warn e degrada para fallback em memória quando redisClient.eval falha', async () => {
    const warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const clock: Clock = {
      now: () => new Date(1_765_000_000_000),
      nowMs: () => 1_765_000_000_000,
    };
    const limiter = new WsRateLimiterService(envConfigStub, clock);
    const fakeRedis = {
      eval: jest.fn().mockRejectedValue(new Error('READONLY')),
      quit: jest.fn().mockResolvedValue('OK'),
      disconnect: jest.fn(),
    };
    (
      limiter as unknown as { redisClient: unknown; redisReady: boolean }
    ).redisClient = fakeRedis;
    (limiter as unknown as { redisReady: boolean }).redisReady = true;

    try {
      const result = await limiter.consume({
        key: 'user-2:bid',
        limit: 3,
        windowMs: 10_000,
      });

      expect(result.allowed).toBe(true);
      expect(warnSpy).toHaveBeenCalledTimes(1);
    } finally {
      warnSpy.mockRestore();
      await limiter.onModuleDestroy();
    }
  });
});
