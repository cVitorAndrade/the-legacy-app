import { Club as PrismaClub, Prisma } from '@repo/database';
import { Club } from 'src/modules/club/domain/entities/club.entity';

export class PrismaClubMapper {
  static toPersistence(club: Club): Prisma.ClubCreateManyInput {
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
      createdAt: club.createdAt,
      updatedAt: club.updatedAt,
    };
  }

  static toDomain(raw: PrismaClub): Club {
    return new Club(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        divisionCompetitionId: raw.divisionCompetitionId,
        optClubIndex: raw.optClubIndex,
        name: raw.name,
        abbreviation: raw.abbreviation,
        logoUrl: raw.logoUrl,
        primaryColor: raw.primaryColor,
        secondaryColor: raw.secondaryColor,
        initialBudget: raw.initialBudget,
        isEconomyFrozen: raw.isEconomyFrozen,
        version: raw.version,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }
}
