import {
  type CompetitionRoundStatus,
  type ContractMatchStatus,
  type MatchProofMimeType,
  type MatchProofScreenType,
} from '@repo/contracts';
import {
  MatchConflict,
  MatchConflictAttachment,
  MatchConflictEvidenceRequest,
} from '../entities/match-conflict.entity';
import { MatchEvent } from '../entities/match-event.entity';
import { MatchPlayerAppearance } from '../entities/match-player-appearance.entity';
import { MatchReport } from '../entities/match-report.entity';
import { MatchRound } from '../entities/match-round.entity';
import { Match } from '../entities/match.entity';
import { PlayerSuspension } from '../entities/player-suspension.entity';

export interface MatchListFilter {
  readonly federationId: string;
  readonly seasonId: string;
  readonly competitionId?: string;
  readonly stageId?: string;
  readonly roundNumber?: number;
  readonly groupId?: string;
  readonly status?: ContractMatchStatus;
  readonly clubId?: string;
  readonly clubIdsSearch?: readonly string[];
  readonly page: number;
  readonly limit: number;
}

export interface MatchListPage {
  readonly items: Match[];
  readonly total: number;
}

export interface MatchAttachmentReadRecord {
  readonly id: string;
  readonly federationId: string;
  readonly seasonId: string;
  readonly matchId: string;
  readonly reportId: string | null;
  readonly uploadedByUserId: string;
  readonly status: 'pending' | 'linked';
  readonly screenType: MatchProofScreenType;
  readonly classifiedBy: 'ai' | 'manual';
  readonly storageKey: string;
  readonly mimeType: MatchProofMimeType;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly originalFileName: string | null;
  readonly createdAt: Date;
}

export interface MatchSweeperCandidate {
  readonly id: string;
  readonly federationId: string;
  readonly seasonId: string;
  readonly competitionId: string;
}

export interface RoundSweeperCandidate {
  readonly id: string;
  readonly federationId: string;
  readonly seasonId: string;
  readonly competitionId: string;
  readonly stageId: string;
  readonly status: CompetitionRoundStatus;
}

/**
 * Regra: PLT-TEN-01, consistencia-e-concorrencia
 * Porta de persistência de partidas, súmulas, eventos, participações e anexos.
 */
export abstract class MatchRepository {
  abstract findById(
    federationId: string,
    matchId: string,
  ): Promise<Match | null>;

  abstract lockMatchForUpdate(
    federationId: string,
    matchId: string,
  ): Promise<Match | null>;

  /**
   * Atualização com controle otimista explícito (`version = expectedVersion`).
   * Retorna `false` em caso de conflito de versão (`409 MATCH_VERSION_CONFLICT`).
   */
  abstract saveWithOptimisticLock(
    match: Match,
    expectedVersion: number,
  ): Promise<boolean>;

  abstract listPaginated(filter: MatchListFilter): Promise<MatchListPage>;

  abstract listBySeason(
    federationId: string,
    seasonId: string,
    competitionId?: string,
  ): Promise<Match[]>;

  abstract listByRound(
    federationId: string,
    competitionRoundId: string,
  ): Promise<Match[]>;

  abstract listByKnockoutTie(
    federationId: string,
    knockoutTieId: string,
  ): Promise<Match[]>;

  abstract countUnconfirmedInRound(
    federationId: string,
    competitionRoundId: string,
  ): Promise<number>;

  abstract countUnconfirmedInStage(
    federationId: string,
    stageId: string,
  ): Promise<number>;

  abstract findReportsByMatch(
    federationId: string,
    matchId: string,
  ): Promise<MatchReport[]>;

  abstract findReportByIdempotencyKey(
    federationId: string,
    idempotencyKey: string,
  ): Promise<MatchReport | null>;

  abstract createReport(report: MatchReport): Promise<void>;

  abstract findAttachmentsByMatch(
    federationId: string,
    matchId: string,
  ): Promise<MatchAttachmentReadRecord[]>;

  abstract findPendingAttachmentsByIds(
    federationId: string,
    matchId: string,
    attachmentIds: readonly string[],
  ): Promise<MatchAttachmentReadRecord[]>;

  abstract linkAttachmentsToReport(params: {
    federationId: string;
    matchId: string;
    reportId: string;
    attachmentIds: readonly string[];
    updatedAt: Date;
  }): Promise<number>;

  abstract findEventsByMatch(
    federationId: string,
    matchId: string,
  ): Promise<MatchEvent[]>;

  abstract findCardEventsBySeason(
    federationId: string,
    seasonId: string,
    competitionId?: string,
  ): Promise<
    Array<{
      readonly id: string;
      readonly matchId: string;
      readonly competitionId: string;
      readonly stageId: string;
      readonly roundNumber: number | null;
      readonly clubId: string;
      readonly playerId: string;
      readonly type: 'yellow' | 'second_yellow' | 'red';
      readonly confirmedAt: Date;
    }>
  >;

  abstract replaceEventsForMatch(
    federationId: string,
    matchId: string,
    events: readonly MatchEvent[],
  ): Promise<void>;

  abstract findAppearancesByMatch(
    federationId: string,
    matchId: string,
  ): Promise<MatchPlayerAppearance[]>;

  abstract replaceAppearancesForMatch(
    federationId: string,
    matchId: string,
    appearances: readonly MatchPlayerAppearance[],
  ): Promise<void>;

  abstract findDueAutoApprovalMatches(
    now: Date,
    limit: number,
  ): Promise<MatchSweeperCandidate[]>;
}

/**
 * Porta de persistência de conflitos de súmula, solicitações de prova e anexos de conflito.
 */
export abstract class MatchConflictRepository {
  abstract findById(
    federationId: string,
    conflictId: string,
  ): Promise<MatchConflict | null>;

  abstract findOpenByMatch(
    federationId: string,
    matchId: string,
  ): Promise<MatchConflict | null>;

  abstract listByMatch(
    federationId: string,
    matchId: string,
  ): Promise<MatchConflict[]>;

  abstract listOpenBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<MatchConflict[]>;

  abstract create(conflict: MatchConflict): Promise<void>;

  abstract saveWithOptimisticLock(
    conflict: MatchConflict,
    expectedVersion: number,
  ): Promise<boolean>;

  abstract listEvidenceRequestsByConflict(
    federationId: string,
    conflictId: string,
  ): Promise<MatchConflictEvidenceRequest[]>;

  abstract findEvidenceRequestById(
    federationId: string,
    evidenceRequestId: string,
  ): Promise<MatchConflictEvidenceRequest | null>;

  abstract createEvidenceRequest(
    request: MatchConflictEvidenceRequest,
  ): Promise<void>;

  abstract markEvidenceRequestFulfilled(params: {
    federationId: string;
    evidenceRequestId: string;
    fulfilledAt: Date;
  }): Promise<void>;

  abstract listAttachmentsByConflict(
    federationId: string,
    conflictId: string,
  ): Promise<MatchConflictAttachment[]>;

  abstract createAttachment(attachment: MatchConflictAttachment): Promise<void>;
}

/**
 * Porta de persistência de suspensões disciplinares (`player_suspensions`).
 */
export abstract class PlayerSuspensionRepository {
  abstract listBySeason(
    federationId: string,
    seasonId: string,
    competitionId?: string | null,
  ): Promise<PlayerSuspension[]>;

  abstract listActiveForClubs(params: {
    federationId: string;
    seasonId: string;
    clubIds: readonly string[];
    competitionId?: string | null;
  }): Promise<PlayerSuspension[]>;

  abstract createMany(suspensions: readonly PlayerSuspension[]): Promise<void>;

  abstract saveMany(suspensions: readonly PlayerSuspension[]): Promise<void>;

  abstract deleteBySourceMatch(
    federationId: string,
    sourceMatchId: string,
  ): Promise<void>;
}

/**
 * Porta de persistência de rodadas operacionais (`competition_rounds`).
 */
export abstract class MatchRoundRepository {
  abstract findById(
    federationId: string,
    roundId: string,
  ): Promise<MatchRound | null>;

  abstract lockRoundForUpdate(
    federationId: string,
    roundId: string,
  ): Promise<MatchRound | null>;

  abstract listByCompetition(
    federationId: string,
    competitionId: string,
  ): Promise<MatchRound[]>;

  abstract listByStage(
    federationId: string,
    stageId: string,
  ): Promise<MatchRound[]>;

  abstract listBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<MatchRound[]>;

  abstract findNextRoundInStage(
    federationId: string,
    stageId: string,
    currentRoundNumber: number,
  ): Promise<MatchRound | null>;

  abstract saveWithOptimisticLock(
    round: MatchRound,
    expectedVersion: number,
  ): Promise<boolean>;

  abstract findDueRoundsForTransition(
    now: Date,
    limit: number,
    excludeRoundIds?: readonly string[],
  ): Promise<RoundSweeperCandidate[]>;
}
