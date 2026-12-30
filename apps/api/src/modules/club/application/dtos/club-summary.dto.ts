import { Club } from 'src/modules/club/domain/entities/club.entity';
import { SeasonClub } from 'src/modules/club/domain/entities/season-club.entity';

export interface ClubSummaryDto {
  id: string;
  federationId: string;
  seasonId: string | null;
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

export interface ClubEconomyStateDto {
  id: string;
  federationId: string;
  name: string;
  abbreviation: string;
  isEconomyFrozen: boolean;
  version: number;
}

export function toClubEconomyStateDto(club: Club): ClubEconomyStateDto {
  return {
    id: club.id,
    federationId: club.federationId,
    name: club.name,
    abbreviation: club.abbreviation,
    isEconomyFrozen: club.isEconomyFrozen,
    version: club.version,
  };
}

export function toClubSummaryDto(
  club: Club,
  seasonClub?: SeasonClub | null,
): ClubSummaryDto {
  return {
    id: club.id,
    federationId: club.federationId,
    seasonId: seasonClub?.seasonId ?? null,
    divisionCompetitionId: seasonClub?.divisionCompetitionId ?? null,
    optClubIndex: club.optClubIndex,
    name: club.name,
    abbreviation: club.abbreviation,
    logoUrl: club.logoUrl,
    primaryColor: club.primaryColor,
    secondaryColor: club.secondaryColor,
    initialBudget: seasonClub?.initialBudget ?? 0n,
    isEconomyFrozen: club.isEconomyFrozen,
    version: club.version,
  };
}
