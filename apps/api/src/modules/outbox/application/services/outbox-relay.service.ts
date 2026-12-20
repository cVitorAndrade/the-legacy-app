import {
  BeforeApplicationShutdown,
  Injectable,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { OutboxEvent } from 'src/modules/outbox/domain/entities/outbox-event.entity';
import { OutboxEventRepository } from 'src/modules/outbox/domain/repositories/outbox-event.repository';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

export type OutboxEventHandler = (event: OutboxEvent) => Promise<void> | void;

const MAX_RELAY_ATTEMPTS = 5;
const RELAY_BATCH_SIZE = 50;

/**
 * Relay pós-commit da tabela `outbox_events` (`FOR UPDATE SKIP LOCKED`).
 * Garante que broadcasts WebSocket e integrações externas sejam disparados
 * exclusivamente após commit ACID, com drenagem encadeada contra corridas
 * concorrentes (`flushRequestedAgain`) e retry exponencial em falhas transitórias.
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

  constructor(
    private readonly outboxEventRepository: OutboxEventRepository,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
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
   * Se novas chamadas chegarem durante um flush em andamento, agenda imediatamente
   * outro ciclo ao concluir, impedindo que eventos recém-commitados fiquem em `PENDING`.
   * Deve ser chamado sempre FORA / DEPOIS de `transactionManagerService.execute(...)`.
   */
  async flushRegistered(): Promise<number> {
    if (this.handlers.size === 0) {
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
        const batchProcessed = await this.transactionManagerService.execute(
          async () => {
            const now = this.clock.now();
            const events =
              await this.outboxEventRepository.claimPendingForRelay({
                now,
                limit: RELAY_BATCH_SIZE,
                eventTypes: registeredTypes,
              });

            let processedCount = 0;
            for (const event of events) {
              const eventHandlers = this.handlers.get(event.eventType) ?? [];
              if (eventHandlers.length === 0) continue;

              try {
                for (const handler of eventHandlers) {
                  await handler(event);
                }
                event.markProcessed(this.clock.now());
                processedCount += 1;
              } catch (error) {
                const message =
                  error instanceof Error ? error.message : String(error);
                const nextAttempt = event.attempts + 1;
                const retryAt =
                  nextAttempt < MAX_RELAY_ATTEMPTS
                    ? new Date(
                        this.clock.nowMs() +
                          Math.min(30_000, 1_000 * 2 ** nextAttempt),
                      )
                    : undefined;
                event.markFailed(message, retryAt);
                this.logger.warn(
                  `OutboxRelay falha em ${event.eventType} (${event.id}), tentativa ${nextAttempt}: ${message}`,
                );
              }

              await this.outboxEventRepository.save(event);
            }

            // Se o lote encheu, pode haver mais eventos aguardando drenagem imediata.
            if (events.length === RELAY_BATCH_SIZE) {
              this.flushRequestedAgain = true;
            }

            return processedCount;
          },
        );
        totalProcessed += batchProcessed;
      } while (this.flushRequestedAgain);

      return totalProcessed;
    } finally {
      this.isFlushing = false;
    }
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
    this.stopSafetyPolling();
  }

  onModuleDestroy(): void {
    this.stopSafetyPolling();
  }
}
