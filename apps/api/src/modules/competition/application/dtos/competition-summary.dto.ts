import {
  calculateCupStage1TotalRounds,
  calculateLeagueTotalRounds,
  getEffectiveCupKnockoutSlots,
  type CupFormat,
  type LeagueMatchFormat,
} from '@repo/contracts';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import {
  CompetitionFormat,
  CompetitionKind,
  CompetitionStatus,
  CupCategory,
} from 'src/modules/competition/domain/enums/competition.enum';
import { JsonObject } from 'src/shared/domain/types/json.type';

export interface CompetitionStageSummaryDto {
  id: string;
  order: number;
  name: string;
  type: string;
}

/**
 * Regra: CMP-SER-01, CMP-FMT-01, CMP-ZON-01, CMP-CAL-02, FIN-PRZ-01 (A05-16, A07-05, A02-12, T02-01, T02-06)
 */
export interface CompetitionSummaryDto {
  id: string;
  federationId: string;
  seasonId: string;
  seriesId: string;
  sourceClientId: string | null;
  kind: CompetitionKind;
  category: CupCategory | null;
  name: string;
  acronym: string;
  color: string;
  divisionLevel: number | null;
  clubsCount: number;
  format: CompetitionFormat;
  matchFormat: LeagueMatchFormat | null;
  totalRounds: number | null;
  /** Quantidade efetiva de clubes na Stage KNOCKOUT (para hasCupSemifinals / T02-06). */
  knockoutSlots?: number | null;
  stages?: CompetitionStageSummaryDto[];
  promotionSlots: number;
  relegationSlots: number;
  promotionDestinationId: string | null;
  relegationDestinationId: string | null;
  scheduleConfig: JsonObject;
  status: CompetitionStatus;
}

function extractMatchFormat(
  stage1: CompetitionStage | undefined,
): LeagueMatchFormat | null {
  const raw = stage1?.config['matchFormat'];
  if (raw === 'single' || raw === 'round_trip') {
    return raw;
  }
  return null;
}

function readPositiveInt(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
    ? value
    : undefined;
}

function resolveTotalRounds(
  competition: Competition,
  stage1: CompetitionStage | undefined,
  matchFormat: LeagueMatchFormat | null,
): number | null {
  if (competition.kind === 'league') {
    if (matchFormat === null) {
      return null;
    }
    return calculateLeagueTotalRounds(competition.clubsCount, matchFormat);
  }

  if (competition.format === 'knockout') {
    return null;
  }

  if (matchFormat === null) {
    return null;
  }

  const initialStageSlots =
    readPositiveInt(stage1?.config['initialStageSlots']) ??
    competition.clubsCount;
  const groupsCount = readPositiveInt(stage1?.config['groupsCount']);

  return calculateCupStage1TotalRounds({
    cupFormat: competition.format as CupFormat,
    initialStageSlots,
    groupsCount,
    groupStageMatchFormat: matchFormat,
  });
}

function resolveKnockoutSlots(
  competition: Competition,
  stages: readonly CompetitionStage[] | undefined,
): number | null {
  const knockoutStage = stages?.find((stage) => stage.type === 'KNOCKOUT');

  if (competition.kind === 'league') {
    if (competition.format !== 'points_knockout') {
      return null;
    }
    return readPositiveInt(knockoutStage?.config['qualifiersCount']) ?? null;
  }

  // Copa: prioriza totalKnockoutClubs / totalSlots compilados na stage KNOCKOUT
  const compiledKnockoutSlots =
    readPositiveInt(knockoutStage?.config['totalKnockoutClubs']) ??
    readPositiveInt(knockoutStage?.config['totalSlots']);
  if (compiledKnockoutSlots !== undefined) {
    return compiledKnockoutSlots;
  }

  if (competition.format === 'knockout') {
    return competition.clubsCount;
  }

  const stage1 = stages?.find((stage) => stage.order === 1);
  if (!stage1) {
    return null;
  }

  const advancementRule = stage1.config['advancementRule'];
  const advancementRecord =
    typeof advancementRule === 'object' &&
    advancementRule !== null &&
    !Array.isArray(advancementRule)
      ? (advancementRule as Record<string, unknown>)
      : null;

  const computed = getEffectiveCupKnockoutSlots({
    cupFormat: competition.format as CupFormat,
    totalSlots: competition.clubsCount,
    groupsCount: readPositiveInt(stage1.config['groupsCount']),
    advancePerGroup:
      readPositiveInt(stage1.config['advancePerGroup']) ??
      readPositiveInt(advancementRecord?.['advancePerGroup']),
    leagueStageQualifiers:
      readPositiveInt(stage1.config['leagueStageQualifiers']) ??
      readPositiveInt(advancementRecord?.['qualifiersCount']),
    byeSlots: readPositiveInt(knockoutStage?.config['byeSlotsCount']) ?? 0,
  });

  return computed > 0 ? computed : null;
}

export function toCompetitionSummaryDto(
  competition: Competition,
  stages?: readonly CompetitionStage[],
): CompetitionSummaryDto {
  const stage1 = stages?.find((stage) => stage.order === 1);
  const matchFormat = extractMatchFormat(stage1);
  const totalRounds = resolveTotalRounds(competition, stage1, matchFormat);
  const knockoutSlots = resolveKnockoutSlots(competition, stages);

  return {
    id: competition.id,
    federationId: competition.federationId,
    seasonId: competition.seasonId,
    seriesId: competition.seriesId,
    sourceClientId: competition.sourceClientId,
    kind: competition.kind,
    category: competition.category,
    name: competition.name,
    acronym: competition.acronym,
    color: competition.color,
    divisionLevel: competition.divisionLevel,
    clubsCount: competition.clubsCount,
    format: competition.format,
    matchFormat,
    totalRounds,
    knockoutSlots,
    stages: (stages ?? [])
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((stage) => ({
        id: stage.id,
        order: stage.order,
        name: stage.name,
        type: stage.type,
      })),
    promotionSlots: competition.promotionSlots,
    relegationSlots: competition.relegationSlots,
    promotionDestinationId: competition.promotionDestinationId,
    relegationDestinationId: competition.relegationDestinationId,
    scheduleConfig: competition.scheduleConfig,
    status: competition.status,
  };
}
