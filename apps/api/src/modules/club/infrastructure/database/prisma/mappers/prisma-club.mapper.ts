import {
  Club as PrismaClub,
  Prisma,
  SeasonClub as PrismaSeasonClub,
} from '@repo/database';
import { Club } from 'src/modules/club/domain/entities/club.entity';
import { SeasonClub } from 'src/modules/club/domain/entities/season-club.entity';

export class PrismaClubMapper {
  static toPersistence(club: Club): Prisma.ClubCreateManyInput {
    return {
      id: club.id,
      federationId: club.federationId,
      optClubIndex: club.optClubIndex,
      name: club.name,
      abbreviation: club.abbreviation,
      logoUrl: club.logoUrl,
      primaryColor: club.primaryColor,
      secondaryColor: club.secondaryColor,
      isEconomyFrozen: club.isEconomyFrozen,
      version: club.version,
      createdAt: club.createdAt,
      updatedAt: club.updatedAt,
    };
  }

  static toDomain(raw: PrismaClub): Club {
    return new Club(
      {
        federationId: raw.federationId,
        optClubIndex: raw.optClubIndex,
        name: raw.name,
        abbreviation: raw.abbreviation,
        logoUrl: raw.logoUrl,
        primaryColor: raw.primaryColor,
        secondaryColor: raw.secondaryColor,
        isEconomyFrozen: raw.isEconomyFrozen,
        version: raw.version,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toSeasonClubPersistence(
    seasonClub: SeasonClub,
  ): Prisma.SeasonClubCreateManyInput {
    return {
      id: seasonClub.id,
      federationId: seasonClub.federationId,
      seasonId: seasonClub.seasonId,
      clubId: seasonClub.clubId,
      divisionCompetitionId: seasonClub.divisionCompetitionId,
      initialBudget: seasonClub.initialBudget,
      createdAt: seasonClub.createdAt,
      updatedAt: seasonClub.updatedAt,
    };
  }

  static toSeasonClubDomain(raw: PrismaSeasonClub): SeasonClub {
    return new SeasonClub(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        clubId: raw.clubId,
        divisionCompetitionId: raw.divisionCompetitionId,
        initialBudget: raw.initialBudget,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }
}
