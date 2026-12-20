import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { WsRateLimiterService } from './ws-rate-limiter.service';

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
});
