import {
  calculateCupStage1TotalRounds,
  calculateLeagueTotalRounds,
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

/**
 * Regra: CMP-SER-01, CMP-FMT-01, CMP-ZON-01, CMP-CAL-02 (A05-16, A07-05, T02-01)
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

export function toCompetitionSummaryDto(
  competition: Competition,
  stages?: readonly CompetitionStage[],
): CompetitionSummaryDto {
  const stage1 = stages?.find((stage) => stage.order === 1);
  const matchFormat = extractMatchFormat(stage1);
  const totalRounds = resolveTotalRounds(competition, stage1, matchFormat);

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
    promotionSlots: competition.promotionSlots,
    relegationSlots: competition.relegationSlots,
    promotionDestinationId: competition.promotionDestinationId,
    relegationDestinationId: competition.relegationDestinationId,
    scheduleConfig: competition.scheduleConfig,
    status: competition.status,
  };
}
