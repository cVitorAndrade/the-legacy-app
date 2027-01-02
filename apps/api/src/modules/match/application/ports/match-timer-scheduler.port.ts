export type MatchTimerJobData =
  | {
      readonly kind: 'match_auto_approval';
      readonly federationId: string;
      readonly seasonId: string;
      readonly matchId: string;
      readonly correlationId?: string;
    }
  | {
      readonly kind: 'round_grace_start';
      readonly federationId: string;
      readonly seasonId: string;
      readonly roundId: string;
      readonly correlationId?: string;
    }
  | {
      readonly kind: 'round_expire_eval';
      readonly federationId: string;
      readonly seasonId: string;
      readonly roundId: string;
      readonly correlationId?: string;
    }
  | {
      readonly kind: 'round_extended_expire';
      readonly federationId: string;
      readonly seasonId: string;
      readonly roundId: string;
      readonly correlationId?: string;
    };

export type MatchTimerJobHandler = (job: MatchTimerJobData) => Promise<void>;

/**
 * Regra: MAT-PRZ-01, consistencia-e-concorrencia
 * Porta de agendamento de timers de auto-aprovação de súmulas e fechamento/expiração de rodadas via BullMQ.
 */
export abstract class MatchTimerScheduler {
  abstract registerHandler(handler: MatchTimerJobHandler): void;

  abstract scheduleMatchAutoApproval(input: {
    readonly federationId: string;
    readonly seasonId: string;
    readonly matchId: string;
    readonly runAt: Date;
    readonly correlationId?: string;
  }): Promise<void>;

  abstract cancelMatchAutoApproval(matchId: string): Promise<void>;

  abstract scheduleRoundLifecycleTimer(input: {
    readonly kind:
      | 'round_grace_start'
      | 'round_expire_eval'
      | 'round_extended_expire';
    readonly federationId: string;
    readonly seasonId: string;
    readonly roundId: string;
    readonly runAt: Date;
    readonly correlationId?: string;
  }): Promise<void>;

  abstract cancelRoundTimers(roundId: string): Promise<void>;
}
