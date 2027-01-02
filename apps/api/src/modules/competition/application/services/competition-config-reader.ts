import {
  DEFAULT_CLASSIFICATION_TIEBREAKERS,
  TIEBREAKER_IDS,
  type CupSeedingMode,
  type KnockoutLegsFormat,
  type KnockoutTiebreakMode,
  type LeagueMatchFormat,
  type MissingOriginContingency,
  type TiebreakerId,
} from '@repo/contracts';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { KnockoutTie } from 'src/modules/competition/domain/entities/knockout.entities';
import { StageStanding } from 'src/modules/competition/domain/entities/stage-standing.entity';
import { CompetitionWithStages } from 'src/modules/competition/domain/repositories/competition.repository';
import {
  type FinishedCupOutcomeSource,
  type FinishedLeagueRankingSource,
} from 'src/modules/competition/domain/services/qualification-resolver.service';

const VALID_TIEBREAKER_SET = new Set<string>(TIEBREAKER_IDS);

export interface ExtractedCompetitionStageRules {
  readonly stage1: CompetitionStage | null;
  readonly knockoutStage: CompetitionStage | null;
  readonly matchFormat: LeagueMatchFormat;
  readonly alternateHomeAway: boolean;
  readonly pointsWin: number;
  readonly pointsDraw: number;
  readonly pointsLoss: number;
  readonly tiebreakers: readonly TiebreakerId[];
  readonly groupsCount: number;
  readonly advancePerGroup: number;
  readonly leagueStageQualifiers: number;
  readonly legsFormat: KnockoutLegsFormat;
  readonly finalLegsFormat: KnockoutLegsFormat;
  readonly knockoutTiebreak: KnockoutTiebreakMode;
  readonly awayGoalsRule: boolean;
  readonly seedingMode: CupSeedingMode;
  readonly thirdPlaceMatch: boolean;
  readonly missingOriginContingency: MissingOriginContingency | null;
}

function readInt(value: unknown, fallback: number, min = 0): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min
    ? value
    : fallback;
}

function readRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function extractCompetitionStageRules(
  competition: Competition,
  stages: readonly CompetitionStage[],
): ExtractedCompetitionStageRules {
  const sortedStages = [...stages].sort((a, b) => a.order - b.order);
  const stage1 = sortedStages[0] ?? null;
  const knockoutStage = sortedStages.find((s) => s.type === 'KNOCKOUT') ?? null;

  const s1Cfg = stage1?.config ?? {};
  const koCfg = knockoutStage?.config ?? {};
  const advCfg = readRecord(s1Cfg['advancementRule']);

  const matchFormat: LeagueMatchFormat =
    s1Cfg['matchFormat'] === 'single' ? 'single' : 'round_trip';
  const alternateHomeAway = s1Cfg['alternateHomeAway'] !== false;
  const pointsWin = readInt(s1Cfg['pointsWin'], 3, 1);
  const pointsDraw = readInt(s1Cfg['pointsDraw'], 1, 0);
  const pointsLoss = readInt(s1Cfg['pointsLoss'], 0, 0);

  const rawTiebreakers = Array.isArray(s1Cfg['tiebreakers'])
    ? (s1Cfg['tiebreakers'] as unknown[]).filter(
        (tb): tb is TiebreakerId =>
          typeof tb === 'string' && VALID_TIEBREAKER_SET.has(tb),
      )
    : [];
  const tiebreakers: readonly TiebreakerId[] =
    rawTiebreakers.length >= 2
      ? rawTiebreakers
      : DEFAULT_CLASSIFICATION_TIEBREAKERS;

  const groupsCount = readInt(s1Cfg['groupsCount'], 4, 2);
  const advancePerGroup = readInt(
    s1Cfg['advancePerGroup'] ?? advCfg['advancePerGroup'],
    2,
    1,
  );
  const leagueStageQualifiers = readInt(
    koCfg['qualifiersCount'] ??
      s1Cfg['leagueStageQualifiers'] ??
      advCfg['qualifiersCount'],
    4,
    2,
  );

  const legsFormat: KnockoutLegsFormat =
    koCfg['legs'] === 'single_leg' ? 'single_leg' : 'two_legs';
  const finalLegsFormat: KnockoutLegsFormat =
    koCfg['finalLegs'] === 'two_legs' ? 'two_legs' : 'single_leg';
  const knockoutTiebreak: KnockoutTiebreakMode =
    koCfg['tiebreak'] === 'penalties_direct'
      ? 'penalties_direct'
      : 'extra_time_penalties';
  const awayGoalsRule = koCfg['awayGoalsRule'] === true;

  const rawSeeding = koCfg['seedingMode'];
  const seedingMode: CupSeedingMode =
    rawSeeding === 'random' ||
    rawSeeding === 'fixed_bracket' ||
    rawSeeding === 'seeded_ranking'
      ? rawSeeding
      : 'seeded_ranking';

  const thirdPlaceMatch = koCfg['thirdPlaceMatch'] === true;

  const rawContingency = competition.scheduleConfig['missingOriginContingency'];
  const missingOriginContingency: MissingOriginContingency | null =
    rawContingency === 'SKIP' ||
    rawContingency === 'MANUAL' ||
    rawContingency === 'RANDOM'
      ? rawContingency
      : null;

  return {
    stage1,
    knockoutStage,
    matchFormat,
    alternateHomeAway,
    pointsWin,
    pointsDraw,
    pointsLoss,
    tiebreakers,
    groupsCount,
    advancePerGroup,
    leagueStageQualifiers,
    legsFormat,
    finalLegsFormat,
    knockoutTiebreak,
    awayGoalsRule,
    seedingMode,
    thirdPlaceMatch,
    missingOriginContingency,
  };
}

/**
 * Monta mapas de tabelas finais encerradas e campeões de copas encerradas
 * (da temporada atual e/ou temporada anterior T-1) para resolução dinâmica `CMP-QLF-02/03`.
 */
export function buildFinishedOriginMaps(params: {
  readonly currentCompetitions: readonly CompetitionWithStages[];
  readonly currentStandings: readonly StageStanding[];
  readonly currentFinalTies: ReadonlyMap<string, KnockoutTie>;
  readonly previousCompetitions?: readonly CompetitionWithStages[];
  readonly previousStandings?: readonly StageStanding[];
  readonly previousFinalTies?: ReadonlyMap<string, KnockoutTie>;
}): {
  readonly finishedLeagueByCompetitionId: Map<
    string,
    FinishedLeagueRankingSource
  >;
  readonly finishedLeagueBySeriesId: Map<string, FinishedLeagueRankingSource>;
  readonly finishedCupByCompetitionId: Map<string, FinishedCupOutcomeSource>;
  readonly finishedCupBySeriesId: Map<string, FinishedCupOutcomeSource>;
  readonly skippedCompetitionIds: Set<string>;
} {
  const finishedLeagueByCompetitionId = new Map<
    string,
    FinishedLeagueRankingSource
  >();
  const finishedLeagueBySeriesId = new Map<
    string,
    FinishedLeagueRankingSource
  >();
  const finishedCupByCompetitionId = new Map<
    string,
    FinishedCupOutcomeSource
  >();
  const finishedCupBySeriesId = new Map<string, FinishedCupOutcomeSource>();
  const skippedCompetitionIds = new Set<string>();

  const ingestSeason = (
    comps: readonly CompetitionWithStages[],
    standings: readonly StageStanding[],
    finalTies: ReadonlyMap<string, KnockoutTie>,
    isCurrent: boolean,
  ) => {
    const standingsByStageId = new Map<string, StageStanding[]>();
    for (const st of standings) {
      const list = standingsByStageId.get(st.stageId) ?? [];
      list.push(st);
      standingsByStageId.set(st.stageId, list);
    }

    for (const item of comps) {
      const comp = item.competition;
      if (isCurrent && comp.status === 'skipped') {
        skippedCompetitionIds.add(comp.id);
        continue;
      }
      if (comp.status !== 'finished') {
        continue;
      }

      if (comp.kind === 'league') {
        const stage1 = item.stages.find((s) => s.order === 1);
        if (!stage1) continue;
        const rows = (standingsByStageId.get(stage1.id) ?? [])
          .slice()
          .sort((a, b) => a.position - b.position);
        if (rows.length === 0) continue;

        let rankedClubIds = rows.map((r) => r.clubId);
        // Regra: CMP-FMT-01 — em ligas points_knockout encerradas, o campeão/vice oficiais vêm do Mata-Mata Final
        if (comp.format === 'points_knockout') {
          const finalTie = finalTies.get(comp.id);
          if (finalTie?.status === 'finished' && finalTie.winnerClubId) {
            const podium: string[] = [finalTie.winnerClubId];
            if (
              finalTie.loserClubId &&
              finalTie.loserClubId !== finalTie.winnerClubId
            ) {
              podium.push(finalTie.loserClubId);
            }
            const podiumSet = new Set(podium);
            rankedClubIds = [
              ...podium,
              ...rankedClubIds.filter((clubId) => !podiumSet.has(clubId)),
            ];
          }
        }

        const source: FinishedLeagueRankingSource = {
          competitionId: comp.id,
          seriesId: comp.seriesId,
          rankedClubIds,
        };
        if (isCurrent) {
          finishedLeagueByCompetitionId.set(comp.id, source);
          finishedLeagueBySeriesId.set(comp.seriesId, source);
        } else if (!finishedLeagueBySeriesId.has(comp.seriesId)) {
          finishedLeagueBySeriesId.set(comp.seriesId, source);
        }
      } else {
        const finalTie = finalTies.get(comp.id);
        if (!finalTie || finalTie.status !== 'finished') continue;
        const source: FinishedCupOutcomeSource = {
          competitionId: comp.id,
          seriesId: comp.seriesId,
          championClubId: finalTie.winnerClubId,
          runnerUpClubId: finalTie.loserClubId,
        };
        if (isCurrent) {
          finishedCupByCompetitionId.set(comp.id, source);
          finishedCupBySeriesId.set(comp.seriesId, source);
        } else if (!finishedCupBySeriesId.has(comp.seriesId)) {
          finishedCupBySeriesId.set(comp.seriesId, source);
        }
      }
    }
  };

  ingestSeason(
    params.currentCompetitions,
    params.currentStandings,
    params.currentFinalTies,
    true,
  );

  if (
    params.previousCompetitions &&
    params.previousStandings &&
    params.previousFinalTies
  ) {
    ingestSeason(
      params.previousCompetitions,
      params.previousStandings,
      params.previousFinalTies,
      false,
    );
  }

  return {
    finishedLeagueByCompetitionId,
    finishedLeagueBySeriesId,
    finishedCupByCompetitionId,
    finishedCupBySeriesId,
    skippedCompetitionIds,
  };
}
