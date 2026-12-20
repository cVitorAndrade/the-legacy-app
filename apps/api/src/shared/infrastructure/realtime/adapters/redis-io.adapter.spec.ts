import { INestApplicationContext } from '@nestjs/common';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { RedisIoAdapter } from './redis-io.adapter';

function createEnvStub(overrides?: Partial<EnvConfig>): EnvConfig {
  return {
    getAppPort: jest.fn().mockReturnValue(3333),
    getNodeEnv: jest.fn().mockReturnValue('test'),
    getDatabaseUrl: jest.fn().mockReturnValue('postgresql://test'),
    getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
    getRefreshTokenSecret: jest.fn().mockReturnValue('refresh-secret'),
    getAccessTokenExpiresInMs: jest.fn().mockReturnValue(900_000),
    getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
    getWebUrl: jest.fn().mockReturnValue('http://localhost:3000'),
    getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
    getRedisUrl: jest.fn().mockReturnValue(null),
    ...overrides,
  };
}

describe('RedisIoAdapter', () => {
  it('não tenta conectar ao Redis em ambiente test ou sem REDIS_URL e encerra com segurança', async () => {
    const appStub = {} as INestApplicationContext;
    const adapter = new RedisIoAdapter(appStub, createEnvStub());

    const connected = await adapter.connectToRedisIfConfigured();
    expect(connected).toBe(false);

    await expect(adapter.disconnectRedis()).resolves.toBeUndefined();
  });

  it('degrada com segurança para modo local quando REDIS_URL está vazio em development', async () => {
    const appStub = {} as INestApplicationContext;
    const adapter = new RedisIoAdapter(
      appStub,
      createEnvStub({
        getNodeEnv: jest.fn().mockReturnValue('development'),
        getRedisUrl: jest.fn().mockReturnValue(null),
      }),
    );

    await expect(adapter.connectToRedisIfConfigured()).resolves.toBe(false);
    await adapter.disconnectRedis();
  });
});
