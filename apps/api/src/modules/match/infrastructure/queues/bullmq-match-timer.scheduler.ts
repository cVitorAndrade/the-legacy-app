import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import {
  Queue,
  UnrecoverableError,
  Worker,
  type ConnectionOptions,
  type Job,
} from 'bullmq';
import {
  MatchTimerJobData,
  MatchTimerJobHandler,
  MatchTimerScheduler,
} from 'src/modules/match/application/ports/match-timer-scheduler.port';
import { ApplicationError } from 'src/shared/domain/errors/application.error';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';

const MATCH_TIMERS_QUEUE_NAME = 'match-timers';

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
 * Agendador BullMQ sobre Redis para timers autoritativos de auto-aprovação de súmulas
 * e fechamento/tolerância/expiração de rodadas da Fase 5.
 * Em `NODE_ENV=test` ou sem `REDIS_URL`, opera em modo no-op seguro.
 * Regras: MAT-PRZ-01, consistencia-e-concorrencia.
 */
@Injectable()
export class BullMqMatchTimerScheduler
  implements MatchTimerScheduler, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(BullMqMatchTimerScheduler.name);
  private handler: MatchTimerJobHandler | null = null;
  private queue: Queue<MatchTimerJobData> | null = null;
  private worker: Worker<MatchTimerJobData> | null = null;
  private readonly activeJobIdsByEntity = new Map<string, Set<string>>();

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
      this.queue = new Queue<MatchTimerJobData>(MATCH_TIMERS_QUEUE_NAME, {
        connection,
        defaultJobOptions: {
          removeOnComplete: true,
          removeOnFail: 100,
          attempts: 3,
          backoff: { type: 'exponential', delay: 2_000 },
        },
      });
      this.queue.on('error', (err) => {
        this.logger.warn(`BullMQ match-timers queue error: ${err.message}`);
      });

      this.worker = new Worker<MatchTimerJobData>(
        MATCH_TIMERS_QUEUE_NAME,
        async (job: Job<MatchTimerJobData>) => {
          if (!this.handler) return;
          const entityKey =
            job.data.kind === 'match_auto_approval'
              ? `match:${job.data.matchId}`
              : `round:${job.data.roundId}`;
          try {
            await this.handler(job.data);
          } catch (error: unknown) {
            // Regra: observabilidade-e-erros — erros tipados de domínio/aplicação não devem ser retentados 3x
            if (
              error instanceof ApplicationError ||
              error instanceof DomainError
            ) {
              this.logger.warn(
                JSON.stringify({
                  event: 'match_timer_domain_rejection',
                  kind: job.data.kind,
                  federationId: job.data.federationId,
                  correlationId: job.data.correlationId ?? null,
                  code: error.code,
                  message: error.message,
                }),
              );
              throw new UnrecoverableError(error.message);
            }
            throw error;
          } finally {
            if (job.id) {
              this.untrack(entityKey, job.id);
            }
          }
        },
        { connection, concurrency: 4 },
      );
      this.worker.on('error', (err) => {
        this.logger.warn(`BullMQ match-timers worker error: ${err.message}`);
      });
      this.logger.log('BullMQ match-timers conectado ao Redis.');
    } catch (error) {
      this.logger.warn(
        `Falha ao iniciar BullMQ match-timers: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      this.queue = null;
      this.worker = null;
    }
  }

  registerHandler(handler: MatchTimerJobHandler): void {
    this.handler = handler;
  }

  private track(entityKey: string, jobId: string): void {
    let set = this.activeJobIdsByEntity.get(entityKey);
    if (!set) {
      set = new Set<string>();
      this.activeJobIdsByEntity.set(entityKey, set);
    }
    set.add(jobId);
  }

  private untrack(entityKey: string, jobId: string): void {
    const set = this.activeJobIdsByEntity.get(entityKey);
    if (!set) return;
    set.delete(jobId);
    if (set.size === 0) {
      this.activeJobIdsByEntity.delete(entityKey);
    }
  }

  private async cancelTracked(entityKey: string): Promise<void> {
    if (!this.queue) return;
    const ids = this.activeJobIdsByEntity.get(entityKey);
    if (!ids) return;
    for (const jobId of ids) {
      if (typeof this.queue.remove === 'function') {
        await this.queue.remove(jobId).catch(() => undefined);
      } else if (typeof this.queue.getJob === 'function') {
        const job = await this.queue.getJob(jobId).catch(() => null);
        if (job) {
          await job.remove().catch(() => undefined);
        }
      }
    }
    this.activeJobIdsByEntity.delete(entityKey);
  }

  async scheduleMatchAutoApproval(input: {
    readonly federationId: string;
    readonly seasonId: string;
    readonly matchId: string;
    readonly runAt: Date;
    readonly correlationId?: string;
  }): Promise<void> {
    if (!this.queue) return;
    const entityKey = `match:${input.matchId}`;
    await this.cancelTracked(entityKey);
    const jobId = `match-auto-approve_${input.matchId}_${input.runAt.getTime()}`;
    const delay = Math.max(0, input.runAt.getTime() - this.clock.nowMs());
    await this.queue.add(
      'match_auto_approval',
      {
        kind: 'match_auto_approval',
        federationId: input.federationId,
        seasonId: input.seasonId,
        matchId: input.matchId,
        correlationId: input.correlationId,
      },
      { jobId, delay },
    );
    this.track(entityKey, jobId);
  }

  async cancelMatchAutoApproval(matchId: string): Promise<void> {
    await this.cancelTracked(`match:${matchId}`);
  }

  async scheduleRoundLifecycleTimer(input: {
    readonly kind:
      | 'round_grace_start'
      | 'round_expire_eval'
      | 'round_extended_expire';
    readonly federationId: string;
    readonly seasonId: string;
    readonly roundId: string;
    readonly runAt: Date;
    readonly correlationId?: string;
  }): Promise<void> {
    if (!this.queue) return;
    const entityKey = `round:${input.roundId}`;
    const jobId = `round_${input.kind}_${input.roundId}_${input.runAt.getTime()}`;
    const delay = Math.max(0, input.runAt.getTime() - this.clock.nowMs());
    await this.queue.add(
      input.kind,
      {
        kind: input.kind,
        federationId: input.federationId,
        seasonId: input.seasonId,
        roundId: input.roundId,
        correlationId: input.correlationId,
      },
      { jobId, delay },
    );
    this.track(entityKey, jobId);
  }

  async cancelRoundTimers(roundId: string): Promise<void> {
    await this.cancelTracked(`round:${roundId}`);
  }

  async onModuleDestroy(): Promise<void> {
    this.activeJobIdsByEntity.clear();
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
