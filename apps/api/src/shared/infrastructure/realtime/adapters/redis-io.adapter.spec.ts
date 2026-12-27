import { INestApplicationContext, Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import Redis from 'ioredis';
import type { Server, ServerOptions } from 'socket.io';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { RedisIoAdapter } from './redis-io.adapter';

function createEnvStub(overrides?: Partial<EnvConfig>): EnvConfig {
  return {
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

  it('desconecta pubClient e subClient sem leak quando connect() falha no boot', async () => {
    const warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const connectSpy = jest
      .spyOn(Redis.prototype, 'connect')
      .mockRejectedValue(new Error('ECONNREFUSED'));
    const quitSpy = jest
      .spyOn(Redis.prototype, 'quit')
      .mockRejectedValue(new Error('not connected'));
    const disconnectSpy = jest
      .spyOn(Redis.prototype, 'disconnect')
      .mockImplementation(() => undefined);

    const appStub = {} as INestApplicationContext;
    const adapter = new RedisIoAdapter(
      appStub,
      createEnvStub({
        getNodeEnv: jest.fn().mockReturnValue('development'),
        getRedisUrl: jest.fn().mockReturnValue('redis://unreachable:6379'),
      }),
    );

    try {
      await expect(adapter.connectToRedisIfConfigured()).resolves.toBe(false);
      // Tanto pubClient quanto subClient foram encerrados no catch (sem leak)
      expect(disconnectSpy).toHaveBeenCalledTimes(2);
    } finally {
      warnSpy.mockRestore();
      connectSpy.mockRestore();
      quitSpy.mockRestore();
      disconnectSpy.mockRestore();
    }
  });

  it('AUC-RT-01 / PLT-TEN-02: configura heartbeat ágil sem connectionStateRecovery em memória e garante cleanup no close', async () => {
    const appStub = {} as INestApplicationContext;
    const adapter = new RedisIoAdapter(appStub, createEnvStub());
    const fakeServer = { adapter: jest.fn() } as unknown as Server;
    const createSpy = jest
      .spyOn(IoAdapter.prototype, 'createIOServer')
      .mockReturnValue(fakeServer);
    const closeSpy = jest
      .spyOn(IoAdapter.prototype, 'close')
      .mockRejectedValueOnce(new Error('close failure'));
    const disconnectSpy = jest.spyOn(adapter, 'disconnectRedis');

    try {
      const server = adapter.createIOServer(0);
      expect(server).toBe(fakeServer);
      const passedOptions = createSpy.mock.calls[0]?.[1] as ServerOptions;
      expect(passedOptions).toEqual(
        expect.objectContaining<Partial<ServerOptions>>({
          pingInterval: 10_000,
          pingTimeout: 8_000,
          connectTimeout: 10_000,
          cors: {
            origin: 'http://localhost:3000',
            credentials: true,
          },
        }),
      );
      expect(passedOptions.connectionStateRecovery).toBeUndefined();

      await expect(
        adapter.close(
          fakeServer as unknown as Parameters<IoAdapter['close']>[0],
        ),
      ).rejects.toThrow('close failure');
      expect(disconnectSpy).toHaveBeenCalledTimes(1);
    } finally {
      createSpy.mockRestore();
      closeSpy.mockRestore();
    }
  });
});
