import { Injectable } from '@nestjs/common';
import { ClubPlayer } from 'src/modules/club/domain/entities/club-player.entity';
import { Club } from 'src/modules/club/domain/entities/club.entity';
import { SeasonClub } from 'src/modules/club/domain/entities/season-club.entity';
import { ClubPlayerRepository } from 'src/modules/club/domain/repositories/club-player.repository';
import { ClubRepository } from 'src/modules/club/domain/repositories/club.repository';
import { Random } from 'src/shared/domain/protocols/random.protocol';

export interface ProvisionClubInput {
  optClubIndex: number;
  name: string;
  abbreviation: string;
  logoUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  divisionCompetitionId: string | null;
  initialBudget: bigint;
  isEconomyFrozen: boolean;
}

export interface ProvisionClubPlayerInput {
  optClubIndex: number;
  playerId: string;
  optSlotIndex: number | null;
  shirtNumber: number;
  isPreAllocated: boolean;
}

export interface ProvisionSeasonClubsResult {
  clubsCount: number;
  clubIdByOptIndex: Map<number, string>;
}

@Injectable()
export class ProvisionSeasonClubsUseCase {
  constructor(
    private readonly clubRepository: ClubRepository,
    private readonly clubPlayerRepository: ClubPlayerRepository,
    private readonly random: Random,
  ) {}

  async execute(params: {
    federationId: string;
    seasonId: string;
    clubs: ProvisionClubInput[];
    clubPlayers: ProvisionClubPlayerInput[];
    createdAt: Date;
  }): Promise<ProvisionSeasonClubsResult> {
    const clubIdByOptIndex = new Map<number, string>();
    const clubEntities: Club[] = [];
    const seasonClubEntities: SeasonClub[] = [];

    for (const item of params.clubs) {
      // Regra: FED-CLB-01
      const club = new Club(
        {
          federationId: params.federationId,
          optClubIndex: item.optClubIndex,
          name: item.name,
          abbreviation: item.abbreviation,
          logoUrl: item.logoUrl ?? null,
          primaryColor: item.primaryColor ?? null,
          secondaryColor: item.secondaryColor ?? null,
          isEconomyFrozen: item.isEconomyFrozen,
          version: 1,
          createdAt: params.createdAt,
          updatedAt: params.createdAt,
        },
        this.random.uuid(),
      );
      clubEntities.push(club);

      seasonClubEntities.push(
        new SeasonClub(
          {
            federationId: params.federationId,
            seasonId: params.seasonId,
            clubId: club.id,
            divisionCompetitionId: item.divisionCompetitionId,
            initialBudget: item.initialBudget,
            createdAt: params.createdAt,
            updatedAt: params.createdAt,
          },
          this.random.uuid(),
        ),
      );

      if (club.optClubIndex !== null) {
        clubIdByOptIndex.set(club.optClubIndex, club.id);
      }
    }

    const clubPlayerEntities: ClubPlayer[] = [];
    for (const assignment of params.clubPlayers) {
      const clubId = clubIdByOptIndex.get(assignment.optClubIndex);
      if (!clubId) continue;

      clubPlayerEntities.push(
        new ClubPlayer(
          {
            federationId: params.federationId,
            seasonId: params.seasonId,
            clubId,
            playerId: assignment.playerId,
            optSlotIndex: assignment.optSlotIndex,
            shirtNumber: assignment.shirtNumber,
            isPreAllocated: assignment.isPreAllocated,
            createdAt: params.createdAt,
            updatedAt: params.createdAt,
          },
          this.random.uuid(),
        ),
      );
    }

    await this.clubRepository.createMany(clubEntities);
    await this.clubRepository.createManySeasonClubs(seasonClubEntities);
    await this.clubPlayerRepository.createMany(clubPlayerEntities);

    return {
      clubsCount: clubEntities.length,
      clubIdByOptIndex,
    };
  }
}
