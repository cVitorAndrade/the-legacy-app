import {
  type CompetitionParticipantOriginType,
  type CompetitionRoundStatus,
  type ContractMatchOutcomeKind,
  type ContractMatchStatus,
} from '@repo/contracts';
import { CompetitionParticipant } from '../entities/competition-participant.entity';
import { CompetitionRound, Trophy } from '../entities/competition-round.entity';
import { KnockoutRound, KnockoutTie } from '../entities/knockout.entities';
import { StageGroup, StageStanding } from '../entities/stage-standing.entity';
import {
  type RankingActiveSuspensionRecord,
  type RankingAppearanceRecord,
  type RankingMatchEventRecord,
} from '../services/rankings-calculator.service';
import {
  type ConfirmedStageMatchInput,
  type StageCardEventInput,
} from '../services/standings-calculator.service';

export interface CreateScheduledMatchRecord {
  readonly id: string;
  readonly federationId: string;
  readonly seasonId: string;
  readonly competitionId: string;
  readonly stageId: string;
  readonly competitionRoundId: string | null;
  readonly groupId: string | null;
  readonly knockoutTieId: string | null;
  readonly legNumber: number | null;
  readonly roundNumber: number | null;
  readonly homeClubId: string;
  readonly awayClubId: string;
  readonly createdAt: Date;
}

export interface CompetitionMatchReadRecord {
  readonly id: string;
  readonly stageId: string;
  readonly competitionRoundId: string | null;
  readonly groupId: string | null;
  readonly knockoutTieId: string | null;
  readonly legNumber: number | null;
  readonly roundNumber: number | null;
  readonly homeClubId: string;
  readonly awayClubId: string;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly penaltiesHome: number | null;
  readonly penaltiesAway: number | null;
  readonly outcomeKind: ContractMatchOutcomeKind;
  readonly status: ContractMatchStatus;
  readonly motmPlayerId: string | null;
  readonly confirmedAt: Date | null;
}

export interface UpdateCompetitionRoundTimelineItem {
  readonly id: string;
  readonly status: CompetitionRoundStatus;
  readonly opensAt: Date | null;
  readonly closesAt: Date | null;
  readonly graceEndsAt: Date | null;
  readonly updatedAt: Date;
}

/**
 * Regra: PLT-TEN-01, CMP-FMT-01, CMP-STG-01, CMP-STG-02, CMP-QLF-01
 * Porta de persistência da Fase 5 para grupos, tabelas, chaves eliminatórias,
 * participantes, rodadas, grade de partidas, rankings e troféus.
 */
export abstract class CompetitionStandingsRepository {
  abstract findParticipantsByCompetition(
    federationId: string,
    competitionId: string,
  ): Promise<CompetitionParticipant[]>;

  abstract findParticipantsBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<CompetitionParticipant[]>;

  abstract createManyParticipants(
    participants: CompetitionParticipant[],
  ): Promise<void>;

  abstract replaceParticipantsByOriginTypes(
    federationId: string,
    competitionId: string,
    originTypesToReplace: readonly CompetitionParticipantOriginType[],
    nextParticipants: CompetitionParticipant[],
  ): Promise<void>;

  abstract replaceAllCompetitionParticipants(
    federationId: string,
    competitionId: string,
    nextParticipants: CompetitionParticipant[],
  ): Promise<void>;

  abstract updateParticipantSeedRanks(
    federationId: string,
    competitionId: string,
    seeds: ReadonlyArray<{
      readonly clubId: string;
      readonly seedRank: number;
    }>,
    updatedAt: Date,
  ): Promise<void>;

  abstract findGroupsByStage(
    federationId: string,
    stageId: string,
  ): Promise<StageGroup[]>;

  abstract createManyGroups(groups: StageGroup[]): Promise<void>;

  abstract findStandingsByStage(
    federationId: string,
    stageId: string,
  ): Promise<StageStanding[]>;

  abstract findStandingsBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<StageStanding[]>;

  abstract upsertManyStandings(standings: StageStanding[]): Promise<void>;

  abstract findKnockoutRoundsByStage(
    federationId: string,
    stageId: string,
  ): Promise<KnockoutRound[]>;

  abstract findKnockoutTiesByStage(
    federationId: string,
    stageId: string,
  ): Promise<KnockoutTie[]>;

  abstract findFinalTiesBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<Map<string, KnockoutTie>>;

  abstract createManyKnockoutRounds(rounds: KnockoutRound[]): Promise<void>;

  abstract createManyKnockoutTies(ties: KnockoutTie[]): Promise<void>;

  abstract findKnockoutTieById(
    federationId: string,
    tieId: string,
  ): Promise<KnockoutTie | null>;

  /** Regra: consistencia-e-concorrencia, PLT-TEN-01 — trava `knockout_ties` em ordem determinística de `id` (`FOR UPDATE`). */
  abstract lockKnockoutTiesForUpdate(
    federationId: string,
    tieIds: readonly string[],
  ): Promise<KnockoutTie[]>;

  abstract updateKnockoutTie(
    tie: KnockoutTie,
    expectedVersion?: number,
  ): Promise<boolean>;

  abstract findMatchesByKnockoutTie(
    federationId: string,
    tieId: string,
  ): Promise<CompetitionMatchReadRecord[]>;

  abstract deleteScheduledMatchesByKnockoutTie(
    federationId: string,
    tieId: string,
  ): Promise<void>;

  abstract findRoundsByStage(
    federationId: string,
    stageId: string,
  ): Promise<CompetitionRound[]>;

  abstract createManyRounds(rounds: CompetitionRound[]): Promise<void>;

  abstract updateRoundsTimeline(
    federationId: string,
    updates: readonly UpdateCompetitionRoundTimelineItem[],
  ): Promise<void>;

  abstract countMatchesByStage(
    federationId: string,
    stageId: string,
  ): Promise<number>;

  abstract countUnconfirmedMatchesByStage(
    federationId: string,
    stageId: string,
  ): Promise<number>;

  abstract createManyScheduledMatches(
    matches: readonly CreateScheduledMatchRecord[],
  ): Promise<void>;

  abstract findMatchesByCompetition(
    federationId: string,
    competitionId: string,
  ): Promise<CompetitionMatchReadRecord[]>;

  abstract findConfirmedMatchesByStage(
    federationId: string,
    stageId: string,
  ): Promise<ConfirmedStageMatchInput[]>;

  abstract findCardEventsByStage(
    federationId: string,
    stageId: string,
  ): Promise<StageCardEventInput[]>;

  abstract findMatchEventsByCompetition(
    federationId: string,
    competitionId: string,
  ): Promise<RankingMatchEventRecord[]>;

  abstract findAppearancesByCompetition(
    federationId: string,
    competitionId: string,
  ): Promise<RankingAppearanceRecord[]>;

  abstract findActiveSuspensionsBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<RankingActiveSuspensionRecord[]>;

  abstract findTrophiesBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<Trophy[]>;

  abstract findTrophiesByCompetition(
    federationId: string,
    competitionId: string,
  ): Promise<Trophy[]>;
}
