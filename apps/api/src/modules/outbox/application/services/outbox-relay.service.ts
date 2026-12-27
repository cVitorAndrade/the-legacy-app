import {
  BeforeApplicationShutdown,
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  Optional,
} from '@nestjs/common';
import { OutboxEvent } from 'src/modules/outbox/domain/entities/outbox-event.entity';
import { OutboxEventRepository } from 'src/modules/outbox/domain/repositories/outbox-event.repository';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

export type OutboxEventHandler = (event: OutboxEvent) => Promise<void> | void;

export const OUTBOX_HANDLER_TIMEOUT_MS = 'OUTBOX_HANDLER_TIMEOUT_MS';

const MAX_RELAY_ATTEMPTS = 5;
const RELAY_BATCH_SIZE = 50;
const DEFAULT_HANDLER_TIMEOUT_MS = 5_000;
const FALLBACK_ERROR_MESSAGE = 'Erro desconhecido no processamento do outbox.';

async function runWithTimeout<T>(
  work: () => Promise<T>,
  timeoutMs: number,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      work(),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(
            new Error(
              `Timeout ao processar evento do outbox após ${timeoutMs}ms.`,
            ),
          );
        }, timeoutMs);
        timer.unref();
      }),
    ]);
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

/**
 * Relay pós-commit da tabela `outbox_events` (`FOR UPDATE SKIP LOCKED`).
 * Processa item a item em transações curtas com timeout controlado por handler,
 * drenagem encadeada contra corridas concorrentes (`flushRequestedAgain`) e
 * backoff exponencial com jitter determinístico via `Random`.
 * Regra: consistencia-e-concorrencia / AUC-RT-01.
 */
@Injectable()
export class OutboxRelayService
  implements BeforeApplicationShutdown, OnModuleDestroy
{
  private readonly logger = new Logger(OutboxRelayService.name);
  private readonly handlers = new Map<string, OutboxEventHandler[]>();
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private isFlushing = false;
  private flushRequestedAgain = false;
  private shuttingDown = false;

  constructor(
    private readonly outboxEventRepository: OutboxEventRepository,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
    @Optional()
    @Inject(OUTBOX_HANDLER_TIMEOUT_MS)
    private readonly handlerTimeoutMs: number = DEFAULT_HANDLER_TIMEOUT_MS,
  ) {}

  registerHandler(eventType: string, handler: OutboxEventHandler): void {
    const existing = this.handlers.get(eventType) ?? [];
    existing.push(handler);
    this.handlers.set(eventType, existing);
  }

  startSafetyPolling(intervalMs = 3_000): void {
    if (this.pollTimer !== null) return;
    this.pollTimer = setInterval(() => {
      void this.flushRegistered().catch((err) => {
        this.logger.warn(
          `Erro no ciclo periódico do OutboxRelayService: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      });
    }, intervalMs);
    this.pollTimer.unref();
  }

  /**
   * Drena imediatamente eventos pendentes cujos `eventType` têm handlers registrados.
   * Cada evento é reivindicado e comitado em sua própria transação curta com timeout,
   * evitando rollback em cascata ou transações longas durante I/O externo.
   * Deve ser chamado sempre FORA / DEPOIS de `transactionManagerService.execute(...)`.
   */
  async flushRegistered(): Promise<number> {
    if (this.shuttingDown || this.handlers.size === 0) {
      return 0;
    }

    if (this.isFlushing) {
      this.flushRequestedAgain = true;
      return 0;
    }

    this.isFlushing = true;
    let totalProcessed = 0;

    try {
      do {
        this.flushRequestedAgain = false;
        const registeredTypes = Array.from(this.handlers.keys());
        let attemptedInCycle = 0;

        while (attemptedInCycle < RELAY_BATCH_SIZE && !this.shuttingDown) {
          const itemResult = await this.processNextItem(registeredTypes);
          if (itemResult === 'EMPTY') {
            break;
          }
          attemptedInCycle += 1;
          if (itemResult === 'PROCESSED') {
            totalProcessed += 1;
          }
        }

        if (attemptedInCycle >= RELAY_BATCH_SIZE && !this.shuttingDown) {
          this.flushRequestedAgain = true;
        }
      } while (this.flushRequestedAgain && !this.shuttingDown);

      return totalProcessed;
    } finally {
      this.isFlushing = false;
    }
  }

  private async processNextItem(
    registeredTypes: string[],
  ): Promise<'EMPTY' | 'PROCESSED' | 'FAILED'> {
    return this.transactionManagerService.execute(async () => {
      const now = this.clock.now();
      const events = await this.outboxEventRepository.claimPendingForRelay({
        now,
        limit: 1,
        eventTypes: registeredTypes,
      });

      const event = events[0];
      if (!event) {
        return 'EMPTY';
      }

      const eventHandlers = this.handlers.get(event.eventType) ?? [];
      if (eventHandlers.length === 0) {
        return 'EMPTY';
      }

      let outcome: 'PROCESSED' | 'FAILED' = 'PROCESSED';
      try {
        await runWithTimeout(async () => {
          for (const handler of eventHandlers) {
            await handler(event);
          }
        }, this.handlerTimeoutMs);

        event.markProcessed(this.clock.now());
      } catch (error) {
        outcome = 'FAILED';
        const rawMessage =
          error instanceof Error ? error.message : String(error);
        const message = rawMessage.trim() || FALLBACK_ERROR_MESSAGE;
        const nextAttempt = event.attempts + 1;

        const baseDelayMs = Math.min(30_000, 1_000 * 2 ** nextAttempt);
        const maxJitterMs = Math.min(1_000, Math.floor(baseDelayMs * 0.25));
        const jitterMs = Math.floor(this.random.next() * maxJitterMs);

        const retryAt =
          nextAttempt < MAX_RELAY_ATTEMPTS
            ? new Date(this.clock.nowMs() + baseDelayMs + jitterMs)
            : undefined;

        event.markFailed(message, retryAt);
        this.logger.warn({
          msg: `OutboxRelay falha em ${event.eventType} (${event.id}), tentativa ${nextAttempt}: ${message}`,
          eventId: event.id,
          eventType: event.eventType,
          correlationId: event.correlationId,
          federationId: event.federationId,
          attempt: nextAttempt,
        });
      }

      await this.outboxEventRepository.save(event);
      return outcome;
    });
  }

  private stopSafetyPolling(): void {
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  /**
   * Interrompe o polling antes de `onModuleDestroy` dos gateways WebSocket,
   * evitando reivindicar eventos enquanto broadcasters já estão sendo desregistrados.
   */
  beforeApplicationShutdown(): void {
    this.shuttingDown = true;
    this.stopSafetyPolling();
  }

  onModuleDestroy(): void {
    this.shuttingDown = true;
    this.stopSafetyPolling();
  }
}
