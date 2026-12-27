import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  Optional,
} from '@nestjs/common';
import Redis from 'ioredis';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import {
  RedisHealthIndicator,
  RedisHealthStatus,
} from '../../domain/protocols/redis-health-indicator.protocol';
import { DEFAULT_HEALTH_CHECK_TIMEOUT_MS } from './prisma-database-health.indicator';

export interface RedisPingClient {
  readonly status?: string;
  connect(): Promise<unknown>;
  ping(): Promise<string>;
  quit(): Promise<unknown>;
  disconnect(): void;
  on(event: string, listener: (...args: unknown[]) => void): unknown;
}

export type RedisClientFactory = (
  redisUrl: string,
  timeoutMs: number,
) => RedisPingClient;

export interface RedisHealthIndicatorOptions {
  timeoutMs?: number;
  createClient?: RedisClientFactory;
}

export const REDIS_HEALTH_INDICATOR_OPTIONS = Symbol(
  'REDIS_HEALTH_INDICATOR_OPTIONS',
);

function defaultRedisClientFactory(
  redisUrl: string,
  timeoutMs: number,
): RedisPingClient {
  return new Redis(redisUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: timeoutMs,
    retryStrategy: () => null,
  });
}

@Injectable()
export class RedisHealthIndicatorAdapter
  implements RedisHealthIndicator, OnModuleDestroy
{
  private readonly logger = new Logger(RedisHealthIndicatorAdapter.name);
  private readonly timeoutMs: number;
  private readonly createClient: RedisClientFactory;
  private client: RedisPingClient | null = null;
  private inFlightCheck: Promise<RedisHealthStatus> | null = null;
  private destroyed = false;

  constructor(
    private readonly envConfig: EnvConfig,
    @Optional()
    @Inject(REDIS_HEALTH_INDICATOR_OPTIONS)
    options?: RedisHealthIndicatorOptions,
  ) {
    this.timeoutMs =
      typeof options?.timeoutMs === 'number' && options.timeoutMs > 0
        ? options.timeoutMs
        : DEFAULT_HEALTH_CHECK_TIMEOUT_MS;
    this.createClient = options?.createClient ?? defaultRedisClientFactory;
  }

  check(): Promise<RedisHealthStatus> {
    const redisUrl = this.envConfig.getRedisUrl();
    if (!redisUrl) {
      if (this.envConfig.getNodeEnv() === 'production') {
        this.logger.warn({
          msg: 'Healthcheck Redis falhou: REDIS_URL ausente em produção',
        });
        return Promise.resolve('down');
      }
      return Promise.resolve('not_configured');
    }

    if (this.destroyed) {
      return Promise.resolve('down');
    }

    // Coalesce chamadas concorrentes (single-flight) para evitar `ping()` enquanto `connect()` está em voo
    if (this.inFlightCheck) {
      return this.inFlightCheck;
    }

    const activeCheck = this.runSingleCheck(redisUrl).finally(() => {
      if (this.inFlightCheck === activeCheck) {
        this.inFlightCheck = null;
      }
    });

    this.inFlightCheck = activeCheck;
    return activeCheck;
  }

  async onModuleDestroy(): Promise<void> {
    this.destroyed = true;
    const active = this.client;
    this.client = null;
    this.inFlightCheck = null;
    if (!active) {
      return;
    }

    try {
      await active.quit();
    } catch {
      active.disconnect();
    }
  }

  private async runSingleCheck(redisUrl: string): Promise<RedisHealthStatus> {
    let timeoutHandle: NodeJS.Timeout | undefined;
    let currentClient: RedisPingClient | null = null;

    try {
      currentClient = this.ensureClient(redisUrl);
      const response = await Promise.race([
        this.pingClient(currentClient),
        new Promise<never>((_, reject) => {
          timeoutHandle = setTimeout(() => {
            const timeoutError = new Error('REDIS_HEALTH_TIMEOUT');
            timeoutError.name = 'RedisHealthTimeoutError';
            reject(timeoutError);
          }, this.timeoutMs);
        }),
      ]);

      return response === 'PONG' ? 'up' : 'down';
    } catch (error) {
      this.logger.warn({
        msg: 'Healthcheck Redis falhou',
        reason: error instanceof Error ? error.name : 'UnknownRedisHealthError',
      });
      this.resetClient(currentClient);
      return 'down';
    } finally {
      if (timeoutHandle !== undefined) {
        clearTimeout(timeoutHandle);
      }
    }
  }

  private ensureClient(redisUrl: string): RedisPingClient {
    if (
      this.client &&
      this.client.status !== 'end' &&
      this.client.status !== 'close'
    ) {
      return this.client;
    }

    this.resetClient(this.client);
    const client = this.createClient(redisUrl, this.timeoutMs);
    client.on('error', () => {
      // Erros são tratados explicitamente no fluxo de check(); evita Unhandled 'error' event no processo Node.
    });
    this.client = client;
    return client;
  }

  private async pingClient(client: RedisPingClient): Promise<string> {
    if (client.status === 'wait') {
      await client.connect();
    }
    return client.ping();
  }

  private resetClient(expectedClient?: RedisPingClient | null): void {
    const active = this.client;
    if (!active) {
      return;
    }
    if (expectedClient && active !== expectedClient) {
      return;
    }
    this.client = null;
    try {
      active.disconnect();
    } catch {
      // Desconexão defensiva durante reset de cliente falho.
    }
  }
}
