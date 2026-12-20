import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';

export interface RateLimitCheckInput {
  key: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

interface MemoryBucket {
  count: number;
  resetAtMs: number;
}

// Script Lua atômico: incrementa contador, garante PEXPIRE na criação e auto-cura chaves sem TTL (-1).
const ATOMIC_RATE_LIMIT_LUA = `
local current = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if current == 1 or ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {current, ttl}
`;

/**
 * Rate limiter por usuário/ação para gateways WebSocket e endpoints realtime.
 * Usa script Lua atômico no Redis (`INCR` + `PEXPIRE`) quando `REDIS_URL` está ativo em dev/prod,
 * e janela em memória limitada em `test` ou quando Redis não está configurado.
 * Regra: seguranca-de-aplicacao / leilao-tempo-real.
 */
@Injectable()
export class WsRateLimiterService implements OnModuleDestroy {
  private readonly logger = new Logger(WsRateLimiterService.name);
  private readonly memoryBuckets = new Map<string, MemoryBucket>();
  private redisClient: Redis | null = null;
  private redisReady = false;

  constructor(
    private readonly envConfig: EnvConfig,
    private readonly clock: Clock,
  ) {
    const redisUrl = this.envConfig.getRedisUrl();
    const nodeEnv = this.envConfig.getNodeEnv();
    if (redisUrl && nodeEnv !== 'test') {
      try {
        this.redisClient = new Redis(redisUrl, {
          maxRetriesPerRequest: 1,
          enableReadyCheck: true,
          lazyConnect: true,
        });
        this.redisClient.on('ready', () => {
          this.redisReady = true;
        });
        this.redisClient.on('error', (err) => {
          this.redisReady = false;
          this.logger.warn(`Redis rate limiter indisponível: ${err.message}`);
        });
        void this.redisClient.connect().catch(() => {
          this.redisReady = false;
        });
      } catch {
        this.redisClient = null;
        this.redisReady = false;
      }
    }
  }

  async consume(input: RateLimitCheckInput): Promise<RateLimitCheckResult> {
    if (this.redisClient && this.redisReady) {
      try {
        const redisKey = `rl:ws:${input.key}`;
        const raw = (await this.redisClient.eval(
          ATOMIC_RATE_LIMIT_LUA,
          1,
          redisKey,
          String(input.windowMs),
        )) as [number | string, number | string];
        const count = Number(raw[0]);
        const ttl = Number(raw[1]);
        const allowed = count <= input.limit;
        return {
          allowed,
          remaining: Math.max(0, input.limit - count),
          retryAfterMs: allowed
            ? 0
            : Math.max(0, ttl > 0 ? ttl : input.windowMs),
        };
      } catch {
        this.redisReady = false;
      }
    }

    const nowMs = this.clock.nowMs();
    if (this.memoryBuckets.size > 5_000) {
      for (const [bucketKey, bucket] of this.memoryBuckets) {
        if (bucket.resetAtMs <= nowMs) {
          this.memoryBuckets.delete(bucketKey);
        }
      }
    }

    const existing = this.memoryBuckets.get(input.key);
    if (!existing || existing.resetAtMs <= nowMs) {
      this.memoryBuckets.set(input.key, {
        count: 1,
        resetAtMs: nowMs + input.windowMs,
      });
      return {
        allowed: true,
        remaining: Math.max(0, input.limit - 1),
        retryAfterMs: 0,
      };
    }

    existing.count += 1;
    const allowed = existing.count <= input.limit;
    return {
      allowed,
      remaining: Math.max(0, input.limit - existing.count),
      retryAfterMs: allowed ? 0 : Math.max(0, existing.resetAtMs - nowMs),
    };
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redisClient) {
      try {
        await this.redisClient.quit();
      } catch {
        this.redisClient.disconnect();
      }
      this.redisClient = null;
      this.redisReady = false;
    }
  }
}
