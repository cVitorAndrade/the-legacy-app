import { Logger } from '@nestjs/common';
import type { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import type { NodeEnv } from 'src/shared/infrastructure/env/schema/env.schema';
import {
  RedisHealthIndicatorAdapter,
  type RedisPingClient,
} from './redis-health.indicator';

function makeEnvConfig(params: {
  redisUrl: string | null;
  nodeEnv: NodeEnv;
}): EnvConfig {
  return {
    getAppPort: jest.fn().mockReturnValue(3001),
    getNodeEnv: jest.fn().mockReturnValue(params.nodeEnv),
    getDatabaseUrl: jest.fn().mockReturnValue('postgresql://test'),
    getAccessTokenSecret: jest.fn().mockReturnValue('secret'),
    getAccessTokenExpiresInMs: jest.fn().mockReturnValue(900_000),
    getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
    getWebUrl: jest.fn().mockReturnValue('http://localhost:3000'),
    getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
    getRedisUrl: jest.fn().mockReturnValue(params.redisUrl),
    getCookieSameSite: jest.fn().mockReturnValue('lax'),
    getCookieDomain: jest.fn().mockReturnValue(undefined),
    getCorsOrigins: jest.fn().mockReturnValue(['http://localhost:3000']),
    getTrustProxy: jest.fn().mockReturnValue(0),
  };
}

interface FakeRedisClientBundle {
  client: RedisPingClient;
  connect: jest.Mock<Promise<unknown>, []>;
  ping: jest.Mock<Promise<string>, []>;
  quit: jest.Mock<Promise<unknown>, []>;
  disconnect: jest.Mock<void, []>;
  on: jest.Mock<unknown, [string, (...args: unknown[]) => void]>;
  setStatus: (status: string) => void;
}

function makeFakeRedisClient(overrides?: {
  status?: string;
  connect?: jest.Mock<Promise<unknown>, []>;
  ping?: jest.Mock<Promise<string>, []>;
  quit?: jest.Mock<Promise<unknown>, []>;
}): FakeRedisClientBundle {
  let currentStatus = overrides?.status ?? 'wait';
  const connect: jest.Mock<Promise<unknown>, []> = overrides?.connect ??
  jest.fn<Promise<unknown>, []>().mockResolvedValue(undefined);
  const ping: jest.Mock<Promise<string>, []> = overrides?.ping ??
  jest.fn<Promise<string>, []>().mockResolvedValue('PONG');
  const quit: jest.Mock<Promise<unknown>, []> = overrides?.quit ??
  jest.fn<Promise<unknown>, []>().mockResolvedValue('OK');
  const disconnect = jest.fn<void, []>();
  const on = jest.fn<unknown, [string, (...args: unknown[]) => void]>();

  const client: RedisPingClient = {
    get status() {
      return currentStatus;
    },
    connect,
    ping,
    quit,
    disconnect,
    on,
  };

  return {
    client,
    connect,
    ping,
    quit,
    disconnect,
    on,
    setStatus: (status: string) => {
      currentStatus = status;
    },
  };
}

describe('RedisHealthIndicatorAdapter', () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each<NodeEnv>(['development', 'test'])(
    'retorna not_configured em %s quando REDIS_URL está ausente',
    async (nodeEnv) => {
      const createClient = jest.fn();
      const sut = new RedisHealthIndicatorAdapter(
        makeEnvConfig({ redisUrl: null, nodeEnv }),
        { createClient },
      );

      const status = await sut.check();

      expect(status).toBe('not_configured');
      expect(createClient).not.toHaveBeenCalled();
    },
  );

  it('retorna down em production quando REDIS_URL está ausente', async () => {
    const createClient = jest.fn();
    const sut = new RedisHealthIndicatorAdapter(
      makeEnvConfig({ redisUrl: null, nodeEnv: 'production' }),
      { createClient },
    );

    const status = await sut.check();

    expect(status).toBe('down');
    expect(createClient).not.toHaveBeenCalled();
  });

  it('conecta sob demanda, reutiliza cliente pronto e retorna up quando PING devolve PONG', async () => {
    const fake = makeFakeRedisClient();
    fake.connect.mockImplementation(() => {
      fake.setStatus('ready');
      return Promise.resolve();
    });
    const createClient = jest.fn().mockReturnValue(fake.client);
    const sut = new RedisHealthIndicatorAdapter(
      makeEnvConfig({ redisUrl: 'redis://redis:6379', nodeEnv: 'production' }),
      { createClient, timeoutMs: 500 },
    );

    const first = await sut.check();
    const second = await sut.check();

    expect(first).toBe('up');
    expect(second).toBe('up');
    expect(createClient).toHaveBeenCalledTimes(1);
    expect(fake.connect).toHaveBeenCalledTimes(1);
    expect(fake.ping).toHaveBeenCalledTimes(2);

    await sut.onModuleDestroy();
    expect(fake.quit).toHaveBeenCalledTimes(1);
  });

  it('coalesce chamadas concorrentes (single-flight) enquanto connect() está em andamento sem derrubar o cliente', async () => {
    let resolveConnect: (() => void) | undefined;
    const fake = makeFakeRedisClient();
    fake.connect.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          fake.setStatus('connecting');
          resolveConnect = () => {
            fake.setStatus('ready');
            resolve();
          };
        }),
    );
    const createClient = jest.fn().mockReturnValue(fake.client);
    const sut = new RedisHealthIndicatorAdapter(
      makeEnvConfig({ redisUrl: 'redis://redis:6379', nodeEnv: 'production' }),
      { createClient, timeoutMs: 500 },
    );

    const p1 = sut.check();
    const p2 = sut.check();
    resolveConnect?.();
    const [r1, r2] = await Promise.all([p1, p2]);

    expect(r1).toBe('up');
    expect(r2).toBe('up');
    expect(createClient).toHaveBeenCalledTimes(1);
    expect(fake.connect).toHaveBeenCalledTimes(1);
    expect(fake.ping).toHaveBeenCalledTimes(1);
    expect(fake.disconnect).not.toHaveBeenCalled();
  });

  it('retorna down quando PING devolve resposta inesperada', async () => {
    const fake = makeFakeRedisClient({
      status: 'ready',
      ping: jest.fn<Promise<string>, []>().mockResolvedValue('UNEXPECTED'),
    });
    const sut = new RedisHealthIndicatorAdapter(
      makeEnvConfig({ redisUrl: 'redis://redis:6379', nodeEnv: 'production' }),
      { createClient: jest.fn().mockReturnValue(fake.client), timeoutMs: 500 },
    );

    const status = await sut.check();

    expect(status).toBe('down');
  });

  it('reseta o cliente após falha e reconecta com sucesso quando Redis se recupera', async () => {
    const failed = makeFakeRedisClient({
      status: 'wait',
      connect: jest
        .fn<Promise<unknown>, []>()
        .mockRejectedValue(new Error('ECONNREFUSED')),
    });
    const healthy = makeFakeRedisClient({
      status: 'ready',
      ping: jest.fn<Promise<string>, []>().mockResolvedValue('PONG'),
    });
    const createClient = jest
      .fn()
      .mockReturnValueOnce(failed.client)
      .mockReturnValueOnce(healthy.client);
    const sut = new RedisHealthIndicatorAdapter(
      makeEnvConfig({ redisUrl: 'redis://redis:6379', nodeEnv: 'production' }),
      { createClient, timeoutMs: 500 },
    );

    const first = await sut.check();
    const second = await sut.check();

    expect(first).toBe('down');
    expect(failed.disconnect).toHaveBeenCalledTimes(1);
    expect(second).toBe('up');
    expect(createClient).toHaveBeenCalledTimes(2);
  });

  it('retorna down e registra RedisHealthTimeoutError quando PING excede o timeout', async () => {
    const fake = makeFakeRedisClient({
      status: 'ready',
      ping: jest.fn<Promise<string>, []>(
        () => new Promise<string>(() => undefined),
      ),
    });
    const sut = new RedisHealthIndicatorAdapter(
      makeEnvConfig({ redisUrl: 'redis://redis:6379', nodeEnv: 'production' }),
      { createClient: jest.fn().mockReturnValue(fake.client), timeoutMs: 25 },
    );

    const status = await sut.check();

    expect(status).toBe('down');
    expect(fake.disconnect).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith({
      msg: 'Healthcheck Redis falhou',
      reason: 'RedisHealthTimeoutError',
    });
  });

  it('encerra com disconnect() caso quit() falhe no onModuleDestroy e responde down após destruição', async () => {
    const fake = makeFakeRedisClient({
      status: 'ready',
      quit: jest
        .fn<Promise<unknown>, []>()
        .mockRejectedValue(new Error('already closed')),
    });
    const sut = new RedisHealthIndicatorAdapter(
      makeEnvConfig({ redisUrl: 'redis://redis:6379', nodeEnv: 'production' }),
      { createClient: jest.fn().mockReturnValue(fake.client), timeoutMs: 500 },
    );

    expect(await sut.check()).toBe('up');

    await sut.onModuleDestroy();
    expect(fake.disconnect).toHaveBeenCalledTimes(1);
    expect(await sut.check()).toBe('down');
  });
});
