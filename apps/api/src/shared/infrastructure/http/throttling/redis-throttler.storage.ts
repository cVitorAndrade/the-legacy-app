import { Injectable, Logger, OnModuleDestroy, Optional } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import type { ThrottlerStorageRecord } from '@nestjs/throttler/dist/throttler-storage-record.interface';
import Redis from 'ioredis';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';

const MAX_MEMORY_BUCKETS = 5_000;

interface MemoryThrottleBucket {
  totalHits: number;
  expiresAtMs: number;
  blockExpiresAtMs: number;
}

const ATOMIC_HTTP_THROTTLE_LUA = `
local hitKey = KEYS[1]
local blockKey = KEYS[2]
local ttlMs = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local blockDurationMs = tonumber(ARGV[3])

local blockTtl = redis.call('PTTL', blockKey)
if blockTtl > 0 then
  local hits = tonumber(redis.call('GET', hitKey) or limit)
  local hitTtl = redis.call('PTTL', hitKey)
  if hitTtl < 0 then hitTtl = ttlMs end
  return {hits, hitTtl, 1, blockTtl}
end

local current = redis.call('INCR', hitKey)
local hitTtl = redis.call('PTTL', hitKey)
if current == 1 or hitTtl < 0 then
  redis.call('PEXPIRE', hitKey, ttlMs)
  hitTtl = ttlMs
end

local isBlocked = 0
local timeToBlockMs = 0
if current > limit then
  isBlocked = 1
  if blockDurationMs > 0 then
    redis.call('SET', blockKey, '1', 'PX', blockDurationMs)
    timeToBlockMs = blockDurationMs
  else
    timeToBlockMs = hitTtl
  end
end

return {current, hitTtl, isBlocked, timeToBlockMs}
`;

@Injectable()
export class RedisThrottlerStorage
  implements ThrottlerStorage, OnModuleDestroy
{
  private readonly logger = new Logger(RedisThrottlerStorage.name);
  private readonly memoryBuckets = new Map<string, MemoryThrottleBucket>();
  private redisClient: Redis | null = null;
  private redisReady = false;

  constructor(
    @Optional() private readonly envConfig?: EnvConfig,
    @Optional() private readonly clock?: Clock,
  ) {
    const redisUrl = this.envConfig?.getRedisUrl() ?? null;
    const nodeEnv = this.envConfig?.getNodeEnv() ?? 'test';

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
        this.redisClient.on('close', () => {
          this.redisReady = false;
        });
        this.redisClient.on('end', () => {
          this.redisReady = false;
        });
        this.redisClient.on('error', (err) => {
          this.redisReady = false;
          this.logger.warn(
            `Redis HTTP throttler indisponível (fallback memória): ${err.message}`,
          );
        });
        void this.redisClient.connect().catch(() => {
          this.redisReady = false;
        });
      } catch (error) {
        this.logger.warn(
          `Falha ao inicializar Redis HTTP throttler: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        this.redisClient = null;
        this.redisReady = false;
      }
    }
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const scopedKey = `${throttlerName}:${key}`;

    if (
      this.redisClient &&
      this.redisReady &&
      (this.redisClient.status === undefined ||
        this.redisClient.status === 'ready')
    ) {
      try {
        const hitKey = `rl:http:${scopedKey}:hits`;
        const blockKey = `rl:http:${scopedKey}:block`;
        const raw = (await this.redisClient.eval(
          ATOMIC_HTTP_THROTTLE_LUA,
          2,
          hitKey,
          blockKey,
          String(ttl),
          String(limit),
          String(blockDuration),
        )) as [
          number | string,
          number | string,
          number | string,
          number | string,
        ];

        const totalHits = Number(raw[0]);
        const hitTtlMs = Math.max(0, Number(raw[1]));
        const isBlocked = Number(raw[2]) === 1;
        const blockTtlMs = Math.max(0, Number(raw[3]));

        return {
          totalHits,
          timeToExpire: Math.max(1, Math.ceil(hitTtlMs / 1000)),
          isBlocked,
          timeToBlockExpire: isBlocked
            ? Math.max(1, Math.ceil(blockTtlMs / 1000))
            : 0,
        };
      } catch (error) {
        this.logger.warn(
          `Erro ao executar rate limit HTTP no Redis (fallback memória): ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    return this.incrementInMemory(scopedKey, ttl, limit, blockDuration);
  }

  private incrementInMemory(
    scopedKey: string,
    ttl: number,
    limit: number,
    blockDuration: number,
  ): ThrottlerStorageRecord {
    const nowMs = this.clock ? this.clock.nowMs() : Date.now();
    this.evictMemoryBucketsIfNeeded(nowMs);

    const existing = this.memoryBuckets.get(scopedKey);
    if (existing) {
      // Atualiza posição para manter ordem LRU
      this.memoryBuckets.delete(scopedKey);

      if (existing.blockExpiresAtMs > nowMs) {
        this.memoryBuckets.set(scopedKey, existing);
        const hitTtlMs = Math.max(0, existing.expiresAtMs - nowMs);
        const blockTtlMs = Math.max(0, existing.blockExpiresAtMs - nowMs);
        return {
          totalHits: existing.totalHits,
          timeToExpire: Math.max(1, Math.ceil(hitTtlMs / 1000)),
          isBlocked: true,
          timeToBlockExpire: Math.max(1, Math.ceil(blockTtlMs / 1000)),
        };
      }

      if (existing.expiresAtMs > nowMs) {
        existing.totalHits += 1;
        if (existing.totalHits > limit && blockDuration > 0) {
          existing.blockExpiresAtMs = nowMs + blockDuration;
        }
        this.memoryBuckets.set(scopedKey, existing);

        const hitTtlMs = Math.max(0, existing.expiresAtMs - nowMs);
        const hasExplicitBlock = existing.blockExpiresAtMs > nowMs;
        const isBlocked = hasExplicitBlock || existing.totalHits > limit;
        const blockTtlMs = hasExplicitBlock
          ? Math.max(0, existing.blockExpiresAtMs - nowMs)
          : isBlocked
            ? hitTtlMs
            : 0;

        return {
          totalHits: existing.totalHits,
          timeToExpire: Math.max(1, Math.ceil(hitTtlMs / 1000)),
          isBlocked,
          timeToBlockExpire: isBlocked
            ? Math.max(1, Math.ceil(blockTtlMs / 1000))
            : 0,
        };
      }
    }

    const bucket: MemoryThrottleBucket = {
      totalHits: 1,
      expiresAtMs: nowMs + ttl,
      blockExpiresAtMs:
        1 > limit && blockDuration > 0 ? nowMs + blockDuration : 0,
    };
    this.memoryBuckets.set(scopedKey, bucket);

    const hasExplicitBlock = bucket.blockExpiresAtMs > nowMs;
    const isBlocked = hasExplicitBlock || bucket.totalHits > limit;
    const blockTtlMs = hasExplicitBlock ? blockDuration : isBlocked ? ttl : 0;
    return {
      totalHits: bucket.totalHits,
      timeToExpire: Math.max(1, Math.ceil(ttl / 1000)),
      isBlocked,
      timeToBlockExpire: isBlocked
        ? Math.max(1, Math.ceil(blockTtlMs / 1000))
        : 0,
    };
  }

  private evictMemoryBucketsIfNeeded(nowMs: number): void {
    if (this.memoryBuckets.size < MAX_MEMORY_BUCKETS) {
      return;
    }

    for (const [bucketKey, bucket] of this.memoryBuckets) {
      if (bucket.expiresAtMs <= nowMs && bucket.blockExpiresAtMs <= nowMs) {
        this.memoryBuckets.delete(bucketKey);
      }
    }

    while (this.memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
      const oldestEntry = this.memoryBuckets.keys().next();
      if (oldestEntry.done) {
        break;
      }
      this.memoryBuckets.delete(oldestEntry.value);
    }
  }

  getMemoryBucketCount(): number {
    return this.memoryBuckets.size;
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
