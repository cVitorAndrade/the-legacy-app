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
          if (!this.handler) return;
          await this.handler(job.data);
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
  }

  /**
   * Cancela jobs delayed pendentes da sessão consultando diretamente o Redis (funciona entre réplicas e restarts).
   */
  async cancelSessionTimers(sessionId: string): Promise<void> {
    if (!this.queue) return;
    try {
      const delayedJobs = await this.queue.getDelayed(0, 500);
      for (const job of delayedJobs) {
        if (job.data?.sessionId === sessionId) {
          await job.remove().catch(() => undefined);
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
