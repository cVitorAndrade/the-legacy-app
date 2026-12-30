import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Queue, Worker, type ConnectionOptions, type Job } from 'bullmq';
import {
  DraftTimerJobHandler,
  DraftTimerScheduler,
  ScheduleAuctionLotCloseJobInput,
  ScheduleTurnTimeoutJobInput,
} from 'src/modules/draft/application/ports/draft-timer-scheduler.port';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';

const DRAFT_TIMERS_QUEUE_NAME = 'draft-timers';
const ACTIVE_SESSION_JOBS_KEY_PREFIX = 'draft-timers:active-jobs:';
const ACTIVE_SESSION_JOBS_TTL_SECONDS = 86_400;
const FALLBACK_DELAYED_SCAN_PAGE_SIZE = 200;

interface RedisSetClientLike {
  sadd?(key: string, ...members: string[]): Promise<unknown>;
  srem?(key: string, ...members: string[]): Promise<unknown>;
  smembers?(key: string): Promise<string[]>;
  expire?(key: string, seconds: number): Promise<unknown>;
  del?(key: string): Promise<unknown>;
}

type DraftTimerJobData =
  | {
      kind: 'turn_timeout';
      federationId: string;
      seasonId: string;
      sessionId: string;
      slotIndex: number;
      correlationId?: string;
    }
  | {
      kind: 'auction_lot_close';
      federationId: string;
      seasonId: string;
      sessionId: string;
      lotId: string;
      correlationId?: string;
    };

function parseRedisConnectionOptions(redisUrl: string): ConnectionOptions {
  const parsed = new URL(redisUrl);
  const dbNum =
    parsed.pathname && parsed.pathname.length > 1
      ? Number.parseInt(parsed.pathname.slice(1), 10)
      : 0;
  return {
    host: parsed.hostname || 'redis',
    port: parsed.port ? Number.parseInt(parsed.port, 10) : 6379,
    username: parsed.username || undefined,
    password: parsed.password || undefined,
    db: Number.isFinite(dbNum) ? dbNum : 0,
    maxRetriesPerRequest: null,
  };
}

/**
 * Agendador BullMQ sobre Redis para timers autoritativos de turno e fechamento de lote de leilão.
 * Os `jobId` incluem timestamp exato (`runAt.getTime()`) e versão do lote (`lotVersion`) para evitar
 * colisão em `pause`/`resume` e anti-sniping; além disso, o worker revalida o estado e relógio sob
 * `FOR UPDATE` no banco, tornando jobs residuais de outras réplicas completamente inofensivos.
 * Em `NODE_ENV=test` ou quando `REDIS_URL` não está configurado, opera em modo no-op seguro.
 * Regras: DRF-TMO-01, AUC-LIQ-01, AUC-SNP-01, consistencia-e-concorrencia.
 */
@Injectable()
export class BullMqDraftTimerScheduler
  implements DraftTimerScheduler, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(BullMqDraftTimerScheduler.name);
  private handler: DraftTimerJobHandler | null = null;
  private queue: Queue<DraftTimerJobData> | null = null;
  private worker: Worker<DraftTimerJobData> | null = null;
  // Regra: DRF-TMO-01 / AUC-LIQ-01 (A14-10) — índice determinístico de activeJobIds por sessão
  private readonly activeJobIdsBySession = new Map<string, Set<string>>();

  constructor(
    private readonly envConfig: EnvConfig,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    const redisUrl = this.envConfig.getRedisUrl();
    const nodeEnv = this.envConfig.getNodeEnv();
    if (!redisUrl || nodeEnv === 'test') {
      return;
    }

    try {
      const connection = parseRedisConnectionOptions(redisUrl);
      this.queue = new Queue<DraftTimerJobData>(DRAFT_TIMERS_QUEUE_NAME, {
        connection,
        defaultJobOptions: {
          removeOnComplete: true,
          removeOnFail: 100,
          attempts: 3,
          backoff: { type: 'exponential', delay: 1_000 },
        },
      });
      this.queue.on('error', (err) => {
        this.logger.warn(`BullMQ draft-timers queue error: ${err.message}`);
      });

      this.worker = new Worker<DraftTimerJobData>(
        DRAFT_TIMERS_QUEUE_NAME,
        async (job: Job<DraftTimerJobData>) => {
          let shouldUntrack = false;
          try {
            if (!this.handler) {
              shouldUntrack = true;
              return;
            }
            await this.handler(job.data);
            shouldUntrack = true;
          } catch (error) {
            const maxAttempts =
              typeof job.opts?.attempts === 'number' && job.opts.attempts > 0
                ? job.opts.attempts
                : 1;
            const attemptsMade =
              typeof job.attemptsMade === 'number' ? job.attemptsMade : 0;
            // Só remove do índice ativo se esgotou todas as tentativas; em retry backoff mantém rastreado!
            if (attemptsMade + 1 >= maxAttempts) {
              shouldUntrack = true;
            }
            throw error;
          } finally {
            if (shouldUntrack && job.id && job.data?.sessionId) {
              await this.untrackActiveJobId(
                job.data.sessionId,
                String(job.id),
              ).catch(() => undefined);
            }
          }
        },
        { connection, concurrency: 4 },
      );
      this.worker.on('error', (err) => {
        this.logger.warn(`BullMQ draft-timers worker error: ${err.message}`);
      });
      this.logger.log('BullMQ draft-timers conectado ao Redis.');
    } catch (error) {
      this.logger.warn(
        `Falha ao iniciar BullMQ draft-timers: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      this.queue = null;
      this.worker = null;
    }
  }

  registerHandler(handler: DraftTimerJobHandler): void {
    this.handler = handler;
  }

  private async getRedisSetClient(): Promise<RedisSetClientLike | null> {
    if (!this.queue) return null;
    const rawClient = (this.queue as { client?: Promise<unknown> }).client;
    if (!rawClient) return null;
    try {
      const resolved = await rawClient;
      if (resolved && typeof resolved === 'object') {
        return resolved as RedisSetClientLike;
      }
    } catch {
      return null;
    }
    return null;
  }

  private async trackActiveJobId(
    sessionId: string,
    jobId: string,
  ): Promise<void> {
    let set = this.activeJobIdsBySession.get(sessionId);
    if (!set) {
      set = new Set<string>();
      this.activeJobIdsBySession.set(sessionId, set);
    }
    set.add(jobId);

    const redisClient = await this.getRedisSetClient();
    const key = `${ACTIVE_SESSION_JOBS_KEY_PREFIX}${sessionId}`;
    if (redisClient?.sadd) {
      await redisClient.sadd(key, jobId).catch(() => undefined);
    }
    if (redisClient?.expire) {
      await redisClient
        .expire(key, ACTIVE_SESSION_JOBS_TTL_SECONDS)
        .catch(() => undefined);
    }
  }

  private async untrackActiveJobId(
    sessionId: string,
    jobId: string,
  ): Promise<void> {
    const set = this.activeJobIdsBySession.get(sessionId);
    if (set) {
      set.delete(jobId);
      if (set.size === 0) {
        this.activeJobIdsBySession.delete(sessionId);
      }
    }

    const redisClient = await this.getRedisSetClient();
    const key = `${ACTIVE_SESSION_JOBS_KEY_PREFIX}${sessionId}`;
    if (redisClient?.srem) {
      await redisClient.srem(key, jobId).catch(() => undefined);
    }
  }

  private async removeJobById(jobId: string): Promise<void> {
    if (!this.queue) return;
    if (typeof this.queue.remove === 'function') {
      await this.queue.remove(jobId).catch(() => undefined);
      return;
    }
    if (typeof this.queue.getJob === 'function') {
      const job = await this.queue.getJob(jobId).catch(() => null);
      if (job) {
        await job.remove().catch(() => undefined);
      }
    }
  }

  async scheduleTurnTimeout(input: ScheduleTurnTimeoutJobInput): Promise<void> {
    if (!this.queue) return;
    const jobId = `draft-turn_${input.sessionId}_${input.slotIndex}_${input.runAt.getTime()}`;
    const delay = Math.max(0, input.runAt.getTime() - this.clock.nowMs());
    await this.queue.add(
      'turn_timeout',
      {
        kind: 'turn_timeout',
        federationId: input.federationId,
        seasonId: input.seasonId,
        sessionId: input.sessionId,
        slotIndex: input.slotIndex,
        correlationId: input.correlationId,
      },
      { jobId, delay },
    );
    await this.trackActiveJobId(input.sessionId, jobId);
  }

  async scheduleAuctionLotClose(
    input: ScheduleAuctionLotCloseJobInput,
  ): Promise<void> {
    if (!this.queue) return;
    const jobId = `draft-lot_${input.sessionId}_${input.lotId}_v${input.lotVersion}_${input.runAt.getTime()}`;
    const delay = Math.max(0, input.runAt.getTime() - this.clock.nowMs());
    await this.queue.add(
      'auction_lot_close',
      {
        kind: 'auction_lot_close',
        federationId: input.federationId,
        seasonId: input.seasonId,
        sessionId: input.sessionId,
        lotId: input.lotId,
        correlationId: input.correlationId,
      },
      { jobId, delay },
    );
    await this.trackActiveJobId(input.sessionId, jobId);
  }

  /**
   * Regra: DRF-TMO-01 / AUC-LIQ-01 (A14-10) — cancela jobs pendentes da sessão via índice
   * determinístico de `activeJobIds` (Redis Set + mapa local), com fallback paginado completo
   * quando o índice Redis não está disponível (eliminando o teto frágil `getDelayed(0, 500)`).
   */
  async cancelSessionTimers(sessionId: string): Promise<void> {
    if (!this.queue) return;
    try {
      const trackedIds = new Set<string>(
        this.activeJobIdsBySession.get(sessionId) ?? [],
      );
      const redisClient = await this.getRedisSetClient();
      const key = `${ACTIVE_SESSION_JOBS_KEY_PREFIX}${sessionId}`;
      let hasRedisIndex = false;

      if (redisClient?.smembers) {
        const redisMembers = await redisClient
          .smembers(key)
          .catch(() => [] as string[]);
        if (redisMembers.length > 0) {
          hasRedisIndex = true;
          for (const id of redisMembers) {
            trackedIds.add(id);
          }
        }
      }

      if (trackedIds.size > 0) {
        for (const jobId of trackedIds) {
          await this.removeJobById(jobId);
        }
        this.activeJobIdsBySession.delete(sessionId);
        if (redisClient?.del) {
          await redisClient.del(key).catch(() => undefined);
        }
      }

      // Fallback paginado completo (sem teto de 500) apenas se não havia índice rastreado
      if (
        !hasRedisIndex &&
        trackedIds.size === 0 &&
        typeof this.queue.getDelayed === 'function'
      ) {
        let start = 0;
        const failedRemovalJobIds = new Set<string>();
        const MAX_FALLBACK_PAGES = 1_000;
        for (let page = 0; page < MAX_FALLBACK_PAGES; page += 1) {
          const end = start + FALLBACK_DELAYED_SCAN_PAGE_SIZE - 1;
          const batch = await this.queue.getDelayed(start, end);
          if (batch.length === 0) break;
          let removedInBatch = 0;
          for (const job of batch) {
            const jobKey = job.id !== undefined ? String(job.id) : '';
            if (
              job.data?.sessionId === sessionId &&
              (jobKey === '' || !failedRemovalJobIds.has(jobKey))
            ) {
              try {
                await job.remove();
                removedInBatch += 1;
              } catch {
                if (jobKey !== '') {
                  failedRemovalJobIds.add(jobKey);
                }
              }
            }
          }
          if (batch.length < FALLBACK_DELAYED_SCAN_PAGE_SIZE) break;
          // Se todos os jobs da página foram removidos, o restante deslocou para `start` (evita pular índice 0).
          const retainedInBatch = batch.length - removedInBatch;
          if (retainedInBatch > 0) {
            start += retainedInBatch;
          }
        }
      }
    } catch (error) {
      this.logger.warn(
        `Falha ao cancelar timers da sessão ${sessionId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.activeJobIdsBySession.clear();
    if (this.worker) {
      await this.worker.close().catch(() => undefined);
      this.worker = null;
    }
    if (this.queue) {
      await this.queue.close().catch(() => undefined);
      this.queue = null;
    }
  }
}
