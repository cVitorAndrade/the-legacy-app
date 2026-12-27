import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import {
  DatabaseHealthIndicator,
  HealthDependencyStatus,
} from '../../../domain/protocols/database-health-indicator.protocol';
import {
  RedisHealthIndicator,
  RedisHealthStatus,
} from '../../../domain/protocols/redis-health-indicator.protocol';
import { CheckHealthUseCase } from './check-health.use-case';

class FakeClock extends Clock {
  constructor(private readonly fixedDate: Date) {
    super();
  }

  now(): Date {
    return new Date(this.fixedDate.getTime());
  }
}

class FakeDatabaseHealthIndicator extends DatabaseHealthIndicator {
  constructor(private readonly handler: () => Promise<HealthDependencyStatus>) {
    super();
  }

  check(): Promise<HealthDependencyStatus> {
    return this.handler();
  }
}

class FakeRedisHealthIndicator extends RedisHealthIndicator {
  constructor(private readonly handler: () => Promise<RedisHealthStatus>) {
    super();
  }

  check(): Promise<RedisHealthStatus> {
    return this.handler();
  }
}

describe('CheckHealthUseCase', () => {
  const fixedDate = new Date('2026-12-27T12:00:00.000Z');

  it('retorna status ok quando PostgreSQL e Redis estão ativos', async () => {
    const sut = new CheckHealthUseCase(
      new FakeDatabaseHealthIndicator(() => Promise.resolve('up')),
      new FakeRedisHealthIndicator(() => Promise.resolve('up')),
      new FakeClock(fixedDate),
    );

    const result = await sut.execute();

    expect(result).toEqual({
      status: 'ok',
      timestamp: '2026-12-27T12:00:00.000Z',
      checks: {
        database: 'up',
        redis: 'up',
      },
    });
  });

  it('retorna status ok quando PostgreSQL está ativo e Redis está not_configured fora de produção', async () => {
    const sut = new CheckHealthUseCase(
      new FakeDatabaseHealthIndicator(() => Promise.resolve('up')),
      new FakeRedisHealthIndicator(() => Promise.resolve('not_configured')),
      new FakeClock(fixedDate),
    );

    const result = await sut.execute();

    expect(result).toEqual({
      status: 'ok',
      timestamp: '2026-12-27T12:00:00.000Z',
      checks: {
        database: 'up',
        redis: 'not_configured',
      },
    });
  });

  it.each<{
    label: string;
    database: () => Promise<HealthDependencyStatus>;
    redis: () => Promise<RedisHealthStatus>;
    expectedChecks: {
      database: HealthDependencyStatus;
      redis: RedisHealthStatus;
    };
  }>([
    {
      label: 'PostgreSQL fora do ar',
      database: () => Promise.resolve('down'),
      redis: () => Promise.resolve('up'),
      expectedChecks: { database: 'down', redis: 'up' },
    },
    {
      label: 'Redis fora do ar',
      database: () => Promise.resolve('up'),
      redis: () => Promise.resolve('down'),
      expectedChecks: { database: 'up', redis: 'down' },
    },
    {
      label: 'ambas dependências fora do ar',
      database: () => Promise.resolve('down'),
      redis: () => Promise.resolve('down'),
      expectedChecks: { database: 'down', redis: 'down' },
    },
    {
      label: 'exceção inesperada lançada por indicador de banco',
      database: () => Promise.reject(new Error('secret://db-connection-error')),
      redis: () => Promise.resolve('up'),
      expectedChecks: { database: 'down', redis: 'up' },
    },
    {
      label: 'exceção inesperada lançada por indicador de Redis',
      database: () => Promise.resolve('up'),
      redis: () => Promise.reject(new Error('redis://:secret@host:6379')),
      expectedChecks: { database: 'up', redis: 'down' },
    },
  ])(
    'retorna status error sem vazar exceções quando $label',
    async ({ database, redis, expectedChecks }) => {
      const sut = new CheckHealthUseCase(
        new FakeDatabaseHealthIndicator(database),
        new FakeRedisHealthIndicator(redis),
        new FakeClock(fixedDate),
      );

      const result = await sut.execute();

      expect(result).toEqual({
        status: 'error',
        timestamp: '2026-12-27T12:00:00.000Z',
        checks: expectedChecks,
      });
    },
  );
});
