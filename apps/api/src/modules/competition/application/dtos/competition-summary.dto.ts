import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import {
  CompetitionFormat,
  CompetitionKind,
  CompetitionStatus,
  CupCategory,
} from 'src/modules/competition/domain/enums/competition.enum';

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
  status: CompetitionStatus;
}

export function toCompetitionSummaryDto(
  competition: Competition,
): CompetitionSummaryDto {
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
    status: competition.status,
  };
}
