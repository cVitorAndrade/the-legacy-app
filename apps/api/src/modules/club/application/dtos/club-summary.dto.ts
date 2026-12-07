import { Club } from 'src/modules/club/domain/entities/club.entity';

export interface ClubSummaryDto {
  id: string;
  federationId: string;
  seasonId: string;
  divisionCompetitionId: string | null;
  optClubIndex: number | null;
  name: string;
  abbreviation: string;
  logoUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  initialBudget: bigint;
  isEconomyFrozen: boolean;
  version: number;
}

export function toClubSummaryDto(club: Club): ClubSummaryDto {
  return {
    id: club.id,
    federationId: club.federationId,
    seasonId: club.seasonId,
    divisionCompetitionId: club.divisionCompetitionId,
    optClubIndex: club.optClubIndex,
    name: club.name,
    abbreviation: club.abbreviation,
    logoUrl: club.logoUrl,
    primaryColor: club.primaryColor,
    secondaryColor: club.secondaryColor,
    initialBudget: club.initialBudget,
    isEconomyFrozen: club.isEconomyFrozen,
    version: club.version,
  };
}
