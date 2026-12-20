export interface ScheduleTurnTimeoutJobInput {
  federationId: string;
  seasonId: string;
  sessionId: string;
  slotIndex: number;
  runAt: Date;
  correlationId?: string;
}

export interface ScheduleAuctionLotCloseJobInput {
  federationId: string;
  seasonId: string;
  sessionId: string;
  lotId: string;
  lotVersion: number;
  runAt: Date;
  correlationId?: string;
}

export type DraftTimerJobHandler = (
  payload:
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
      },
) => Promise<void>;

/**
 * Porta desacoplada para agendamento autoritativo de timers do Draft (BullMQ sobre Redis).
 * Nunca utiliza `setTimeout` em memória para prazos de negócio.
 * Regras: DRF-TMO-01, AUC-LIQ-01, AUC-SNP-01, consistencia-e-concorrencia.
 */
export abstract class DraftTimerScheduler {
  abstract registerHandler(handler: DraftTimerJobHandler): void;
  abstract scheduleTurnTimeout(
    input: ScheduleTurnTimeoutJobInput,
  ): Promise<void>;
  abstract scheduleAuctionLotClose(
    input: ScheduleAuctionLotCloseJobInput,
  ): Promise<void>;
  abstract cancelSessionTimers(sessionId: string): Promise<void>;
}
