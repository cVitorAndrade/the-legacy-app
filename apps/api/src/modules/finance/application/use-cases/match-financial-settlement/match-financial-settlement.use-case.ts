import {
  WO_FINE_LEDGER_CATEGORY,
  type ContractMatchOutcomeKind,
} from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { FinancialLedgerRepository } from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import {
  parseFederationFinancePolicy,
  resolveCompetitionMatchBonuses,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { ListFederationSeasonsUseCase } from 'src/modules/season/application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FinanceFederationReadPort } from '../../ports/finance-federation-read.port';
import {
  PostLedgerEntriesUseCase,
  PostLedgerLineInput,
} from '../post-ledger-entries/post-ledger-entries.use-case';

export interface SettleMatchFinancialsRequest {
  readonly federationId: string;
  readonly seasonId: string;
  readonly competitionId: string;
  readonly competitionKind: 'league' | 'cup';
  readonly competitionName: string;
  readonly matchId: string;
  readonly roundNumber: number | null;
  /** Incrementado em cada retificação para gerar idempotencyKeys determinísticas sem colidir com a liquidação original. */
  readonly settlementRevision: number;
  readonly outcomeKind: ContractMatchOutcomeKind;
  readonly homeClubId: string;
  readonly awayClubId: string;
  readonly homeClubName: string;
  readonly awayClubName: string;
  readonly homeClubFrozen: boolean;
  readonly awayClubFrozen: boolean;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly penaltiesHome: number | null;
  readonly penaltiesAway: number | null;
  readonly actorUserId: string | null;
  readonly actorRole: 'owner' | 'admin' | 'commissioner' | 'member' | 'system';
  readonly ipAddress?: string | null;
}

export interface SettleMatchFinancialsResponse {
  readonly economyEnabled: boolean;
  readonly idempotentHit: boolean;
  readonly postedEntriesCount: number;
  readonly entryIds: string[];
}

export interface ReverseMatchFinancialsRequest {
  readonly federationId: string;
  readonly seasonId: string;
  readonly matchId: string;
  readonly rectificationRevision: number;
  readonly reason: string;
  readonly actorUserId: string | null;
  readonly actorRole: 'owner' | 'admin' | 'system';
  readonly ipAddress?: string | null;
}

export interface ReverseMatchFinancialsResponse {
  readonly reversedCount: number;
  readonly reversalEntryIds: string[];
}

function buildMatchCauseRef(matchId: string): string {
  return `match:${matchId}`;
}

/**
 * Liquidação financeira ACID e idempotente de uma partida homologada.
 * Regras: MAT-WO-01, FED-MEM-07, FIN-CAP-01, FIN-LED-01, FIN-LED-03, FIN-LED-04, FIN-LED-06, T04-02.
 */
@Injectable()
export class SettleMatchFinancialsUseCase {
  constructor(
    private readonly financeFederationReadPort: FinanceFederationReadPort,
    private readonly listFederationSeasonsUseCase: ListFederationSeasonsUseCase,
    private readonly postLedgerEntriesUseCase: PostLedgerEntriesUseCase,
  ) {}

  async execute(
    request: SettleMatchFinancialsRequest,
  ): Promise<SettleMatchFinancialsResponse> {
    if (request.outcomeKind === 'not_played') {
      return {
        economyEnabled: true,
        idempotentHit: false,
        postedEntriesCount: 0,
        entryIds: [],
      };
    }

    const [meta, seasons] = await Promise.all([
      this.financeFederationReadPort.findFederationMeta(request.federationId),
      this.listFederationSeasonsUseCase.execute(request.federationId),
    ]);
    if (!meta) {
      return {
        economyEnabled: false,
        idempotentHit: false,
        postedEntriesCount: 0,
        entryIds: [],
      };
    }

    const season = seasons.find((s) => s.id === request.seasonId) ?? null;
    if (!season) {
      return {
        economyEnabled: false,
        idempotentHit: false,
        postedEntriesCount: 0,
        entryIds: [],
      };
    }

    const policy = parseFederationFinancePolicy({
      federationId: request.federationId,
      currencySymbol: meta.currencySymbol,
      economyModel: meta.economyModel,
      financesConfig: season.financesConfig,
      operationsConfig: season.operationsConfig,
    });

    if (!policy.economyEnabled) {
      return {
        economyEnabled: false,
        idempotentHit: false,
        postedEntriesCount: 0,
        entryIds: [],
      };
    }

    const bonuses = resolveCompetitionMatchBonuses(
      policy,
      request.competitionId,
      request.competitionKind,
    );

    const causeRef = buildMatchCauseRef(request.matchId);
    const keyPrefix = `match-fin:${request.federationId}:${request.matchId}:r${request.settlementRevision}`;
    const lines: PostLedgerLineInput[] = [];

    const pushLine = (params: {
      clubId: string;
      direction: 'credit' | 'debit';
      amount: bigint;
      category: 'match_bonus' | 'match_penalty' | 'fine';
      code: string;
      description: string;
      counterpartyLabel: string;
    }) => {
      if (params.amount <= 0n) return;
      lines.push({
        clubId: params.clubId,
        seasonId: request.seasonId,
        direction: params.direction,
        amount: params.amount,
        category: params.category,
        description: params.description.slice(0, 240),
        causeRef,
        counterpartyLabel: params.counterpartyLabel.slice(0, 120),
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        idempotencyKey: `${keyPrefix}:${params.clubId}:${params.code}`,
        roundNumber: request.roundNumber,
        metadata: {
          matchId: request.matchId,
          competitionId: request.competitionId,
          outcomeKind: request.outcomeKind,
          settlementRevision: request.settlementRevision,
          lineCode: params.code,
        },
        // Regra: FIN-CAP-01 — bônus/penalidades/multas automáticas de partida são compulsórios (sem piso de saldo)
      });
    };

    // Regra: MAT-WO-01 (T04-02, Decisão #1) — W.O. duplo: apenas woFineAmount na categoria 'fine' para clubes não congelados
    if (request.outcomeKind === 'wo_double') {
      if (policy.woFineEnabled && policy.woFineAmount > 0n) {
        if (!request.homeClubFrozen) {
          pushLine({
            clubId: request.homeClubId,
            direction: 'debit',
            amount: policy.woFineAmount,
            category: WO_FINE_LEDGER_CATEGORY as 'fine',
            code: 'wo_fine',
            description: `Multa por W.O. duplo — ${request.competitionName} (${request.homeClubName} x ${request.awayClubName})`,
            counterpartyLabel: 'Tesouraria da Federação (Multa W.O.)',
          });
        }
        if (!request.awayClubFrozen) {
          pushLine({
            clubId: request.awayClubId,
            direction: 'debit',
            amount: policy.woFineAmount,
            category: WO_FINE_LEDGER_CATEGORY as 'fine',
            code: 'wo_fine',
            description: `Multa por W.O. duplo — ${request.competitionName} (${request.homeClubName} x ${request.awayClubName})`,
            counterpartyLabel: 'Tesouraria da Federação (Multa W.O.)',
          });
        }
      }
    } else if (
      request.outcomeKind === 'wo_home' ||
      request.outcomeKind === 'wo_away'
    ) {
      // Regra: MAT-WO-01 — W.O. unilateral: vencedor recebe apenas winBonus (sem gols/clean sheet); infrator paga apenas woFineAmount em 'fine' (sem lossPenalty)
      const homeWon = request.outcomeKind === 'wo_home';
      const winnerClubId = homeWon ? request.homeClubId : request.awayClubId;
      const winnerFrozen = homeWon
        ? request.homeClubFrozen
        : request.awayClubFrozen;
      const loserClubId = homeWon ? request.awayClubId : request.homeClubId;
      const loserFrozen = homeWon
        ? request.awayClubFrozen
        : request.homeClubFrozen;
      const opponentNameForWinner = homeWon
        ? request.awayClubName
        : request.homeClubName;
      const opponentNameForLoser = homeWon
        ? request.homeClubName
        : request.awayClubName;

      if (
        !winnerFrozen &&
        bonuses.winBonusEnabled &&
        bonuses.winBonusAmount > 0n
      ) {
        pushLine({
          clubId: winnerClubId,
          direction: 'credit',
          amount: bonuses.winBonusAmount,
          category: 'match_bonus',
          code: 'win_bonus',
          description: `Bônus de vitória por W.O. vs ${opponentNameForWinner} — ${request.competitionName}`,
          counterpartyLabel: `Premiação de Partida (${request.competitionName})`,
        });
      }

      if (!loserFrozen && policy.woFineEnabled && policy.woFineAmount > 0n) {
        pushLine({
          clubId: loserClubId,
          direction: 'debit',
          amount: policy.woFineAmount,
          category: WO_FINE_LEDGER_CATEGORY as 'fine',
          code: 'wo_fine',
          description: `Multa por W.O. vs ${opponentNameForLoser} — ${request.competitionName}`,
          counterpartyLabel: 'Tesouraria da Federação (Multa W.O.)',
        });
      }
    } else {
      // Partida efetivamente jogada (normal | extra_time | penalties)
      const homeScore = request.homeScore ?? 0;
      const awayScore = request.awayScore ?? 0;

      let homeResult: 'win' | 'draw' | 'loss';
      if (homeScore > awayScore) {
        homeResult = 'win';
      } else if (awayScore > homeScore) {
        homeResult = 'loss';
      } else if (
        request.outcomeKind === 'penalties' &&
        request.penaltiesHome !== null &&
        request.penaltiesAway !== null &&
        request.penaltiesHome !== request.penaltiesAway
      ) {
        homeResult =
          request.penaltiesHome > request.penaltiesAway ? 'win' : 'loss';
      } else {
        homeResult = 'draw';
      }

      const sides: Array<{
        clubId: string;
        opponentName: string;
        frozen: boolean;
        goalsFor: number;
        goalsAgainst: number;
        result: 'win' | 'draw' | 'loss';
      }> = [
        {
          clubId: request.homeClubId,
          opponentName: request.awayClubName,
          frozen: request.homeClubFrozen,
          goalsFor: homeScore,
          goalsAgainst: awayScore,
          result: homeResult,
        },
        {
          clubId: request.awayClubId,
          opponentName: request.homeClubName,
          frozen: request.awayClubFrozen,
          goalsFor: awayScore,
          goalsAgainst: homeScore,
          result:
            homeResult === 'win'
              ? 'loss'
              : homeResult === 'loss'
                ? 'win'
                : 'draw',
        },
      ];

      for (const side of sides) {
        // Regra: FED-MEM-07 — clube vago congelado não recebe bônus nem penalidades
        if (side.frozen) continue;

        if (
          side.result === 'win' &&
          bonuses.winBonusEnabled &&
          bonuses.winBonusAmount > 0n
        ) {
          pushLine({
            clubId: side.clubId,
            direction: 'credit',
            amount: bonuses.winBonusAmount,
            category: 'match_bonus',
            code: 'win_bonus',
            description: `Bônus de vitória vs ${side.opponentName} (${homeScore}x${awayScore}) — ${request.competitionName}`,
            counterpartyLabel: `Premiação de Partida (${request.competitionName})`,
          });
        } else if (
          side.result === 'draw' &&
          bonuses.drawBonusEnabled &&
          bonuses.drawBonusAmount > 0n
        ) {
          pushLine({
            clubId: side.clubId,
            direction: 'credit',
            amount: bonuses.drawBonusAmount,
            category: 'match_bonus',
            code: 'draw_bonus',
            description: `Bônus de empate vs ${side.opponentName} (${homeScore}x${awayScore}) — ${request.competitionName}`,
            counterpartyLabel: `Premiação de Partida (${request.competitionName})`,
          });
        } else if (
          side.result === 'loss' &&
          bonuses.lossPenaltyEnabled &&
          bonuses.lossPenaltyAmount > 0n
        ) {
          pushLine({
            clubId: side.clubId,
            direction: 'debit',
            amount: bonuses.lossPenaltyAmount,
            category: 'match_penalty',
            code: 'loss_penalty',
            description: `Penalidade por derrota vs ${side.opponentName} (${homeScore}x${awayScore}) — ${request.competitionName}`,
            counterpartyLabel: `Penalidade de Partida (${request.competitionName})`,
          });
        }

        if (
          bonuses.goalScoredBonusEnabled &&
          bonuses.goalScoredBonusAmount > 0n &&
          side.goalsFor > 0
        ) {
          pushLine({
            clubId: side.clubId,
            direction: 'credit',
            amount: bonuses.goalScoredBonusAmount * BigInt(side.goalsFor),
            category: 'match_bonus',
            code: 'goals_bonus',
            description: `Bônus por ${side.goalsFor} gol(s) marcado(s) vs ${side.opponentName} — ${request.competitionName}`,
            counterpartyLabel: `Premiação de Partida (${request.competitionName})`,
          });
        }

        if (
          bonuses.cleanSheetBonusEnabled &&
          bonuses.cleanSheetBonusAmount > 0n &&
          side.goalsAgainst === 0
        ) {
          pushLine({
            clubId: side.clubId,
            direction: 'credit',
            amount: bonuses.cleanSheetBonusAmount,
            category: 'match_bonus',
            code: 'clean_sheet_bonus',
            description: `Bônus de saldo zerado (Clean Sheet) vs ${side.opponentName} — ${request.competitionName}`,
            counterpartyLabel: `Premiação de Partida (${request.competitionName})`,
          });
        }
      }
    }

    if (lines.length === 0) {
      return {
        economyEnabled: true,
        idempotentHit: false,
        postedEntriesCount: 0,
        entryIds: [],
      };
    }

    const posted = await this.postLedgerEntriesUseCase.execute({
      federationId: request.federationId,
      lines,
      audit: {
        action: 'FINANCE_MATCH_SETTLED',
        entityType: 'match',
        entityId: request.matchId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        ipAddress: request.ipAddress ?? null,
        metadata: {
          competitionId: request.competitionId,
          outcomeKind: request.outcomeKind,
          settlementRevision: request.settlementRevision,
          entriesCount: lines.length,
        },
      },
    });

    return {
      economyEnabled: true,
      idempotentHit: posted.idempotentHit,
      postedEntriesCount: posted.entries.length,
      entryIds: posted.entries.map((entry) => entry.id),
    };
  }
}

/**
 * Estorno compensatório append-only de todos os lançamentos financeiros ativos de uma partida retificada.
 * Regras: MAT-RET-01, FIN-LED-01, FIN-LED-02, FIN-LED-04, FIN-LED-06, PLT-AUD-01.
 */
@Injectable()
export class ReverseMatchFinancialsUseCase {
  constructor(
    private readonly ledgerRepository: FinancialLedgerRepository,
    private readonly postLedgerEntriesUseCase: PostLedgerEntriesUseCase,
    private readonly transactionManagerService: TransactionManagerService,
  ) {}

  async execute(
    request: ReverseMatchFinancialsRequest,
  ): Promise<ReverseMatchFinancialsResponse> {
    const trimmedReason = request.reason.trim();
    const causeRef = buildMatchCauseRef(request.matchId);

    return this.transactionManagerService.execute(async () => {
      const activeEntries =
        await this.ledgerRepository.findActiveEntriesByCauseRef(
          request.federationId,
          causeRef,
        );

      if (activeEntries.length === 0) {
        return {
          reversedCount: 0,
          reversalEntryIds: [],
        };
      }

      const lines: PostLedgerLineInput[] = activeEntries.map((entry) => ({
        clubId: entry.clubId,
        seasonId: request.seasonId,
        direction: entry.direction === 'credit' ? 'debit' : 'credit',
        amount: entry.amount,
        escrowDelta: -entry.escrowDelta,
        category: 'reversal',
        description:
          `Estorno por retificação de partida (#${entry.sequence}): ${trimmedReason}`.slice(
            0,
            240,
          ),
        causeRef: `match-rectification:${request.matchId}:r${request.rectificationRevision}`,
        counterpartyLabel: 'Tesouraria da Federação (Retificação)',
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        idempotencyKey: `match-rev:${request.federationId}:${request.matchId}:r${request.rectificationRevision}:${entry.id}`,
        reversedEntryId: entry.id,
        roundNumber: entry.roundNumber,
        metadata: {
          matchId: request.matchId,
          originalEntryId: entry.id,
          originalCategory: entry.category,
          rectificationRevision: request.rectificationRevision,
          reason: trimmedReason,
        },
      }));

      const posted = await this.postLedgerEntriesUseCase.execute({
        federationId: request.federationId,
        lines,
        audit: {
          action: 'FINANCE_ENTRY_REVERSED',
          entityType: 'match',
          entityId: request.matchId,
          actorUserId: request.actorUserId,
          actorRole: request.actorRole,
          ipAddress: request.ipAddress ?? null,
          metadata: {
            matchId: request.matchId,
            reversedCount: lines.length,
            rectificationRevision: request.rectificationRevision,
            reason: trimmedReason,
          },
        },
      });

      return {
        reversedCount: posted.entries.length,
        reversalEntryIds: posted.entries.map((entry) => entry.id),
      };
    });
  }
}
