import { Injectable } from '@nestjs/common';

export interface DivisionRoundClosedEventPayload {
  readonly federationId: string;
  readonly seasonId: string;
  readonly divisionCompetitionId: string;
  readonly stageId: string;
  readonly roundId: string;
  readonly roundNumber: number;
  readonly closedAt: Date;
}

/**
 * Regra: TRN-EVO-01, FIN-SAL-01 (Onda 8 -> Onda 9)
 * Porta de domínio disparada quando uma rodada de liga/divisão é oficialmente fechada.
 * Na Onda 9, `modules/training` acoplará aqui para avançar e concluir sessões do CT na mesma transação.
 */
export abstract class MatchRoundClosedHookPort {
  abstract onDivisionRoundClosed(
    payload: DivisionRoundClosedEventPayload,
  ): Promise<void>;
}

@Injectable()
export class NoopMatchRoundClosedHook implements MatchRoundClosedHookPort {
  onDivisionRoundClosed(): Promise<void> {
    // Consumido pelo módulo de treinos na Onda 9 (Bloco 9B)
    return Promise.resolve();
  }
}
