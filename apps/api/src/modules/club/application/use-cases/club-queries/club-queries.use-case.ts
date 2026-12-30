import { Injectable } from '@nestjs/common';
import {
  ClubPlayerRepository,
  ClubRosterStats,
  ClubSquadPayrollPlayerRecord,
  ListSeasonPayrollPlayersOptions,
} from 'src/modules/club/domain/repositories/club-player.repository';
import { ClubRepository } from 'src/modules/club/domain/repositories/club.repository';
import {
  ClubSummaryDto,
  toClubSummaryDto,
} from 'src/modules/club/application/dtos/club-summary.dto';

export type { ClubRosterStats };

@Injectable()
export class ListSeasonClubsUseCase {
  constructor(private readonly clubRepository: ClubRepository) {}

  async execute(
    federationId: string,
    seasonId: string,
  ): Promise<ClubSummaryDto[]> {
    const entries = await this.clubRepository.findManyBySeason(
      federationId,
      seasonId,
    );
    return entries.map(({ club, seasonClub }) =>
      toClubSummaryDto(club, seasonClub),
    );
  }
}

@Injectable()
export class FindClubsByIdsUseCase {
  constructor(private readonly clubRepository: ClubRepository) {}

  async execute(
    federationIds: string[],
    clubIds: string[],
    seasonIds?: string[],
  ): Promise<ClubSummaryDto[]> {
    const clubs = await this.clubRepository.findByIds(federationIds, clubIds);
    if (!seasonIds || seasonIds.length === 0) {
      return clubs.map((club) => toClubSummaryDto(club));
    }

    const seasonClubs = await this.clubRepository.findSeasonClubsByClubIds(
      federationIds,
      seasonIds,
      clubIds,
    );
    // Regra: CMP-TEM-01 (A16-06) — preserva a 1ª entrada (temporada prioritária) sem sobrescrita arbitrária
    const seasonClubByClubId = new Map<string, (typeof seasonClubs)[number]>();
    for (const entry of seasonClubs) {
      if (!seasonClubByClubId.has(entry.clubId)) {
        seasonClubByClubId.set(entry.clubId, entry);
      }
    }
    return clubs.map((club) =>
      toClubSummaryDto(club, seasonClubByClubId.get(club.id) ?? null),
    );
  }
}

@Injectable()
export class CountClubsBySeasonsUseCase {
  constructor(private readonly clubRepository: ClubRepository) {}

  async execute(
    federationIds: string[],
    seasonIds: string[],
  ): Promise<Map<string, number>> {
    return this.clubRepository.countBySeasonIds(federationIds, seasonIds);
  }
}

@Injectable()
export class GetClubsRosterStatsUseCase {
  constructor(private readonly clubPlayerRepository: ClubPlayerRepository) {}

  async execute(
    federationIds: string[],
    clubIds: string[],
    seasonIds: string[],
  ): Promise<Map<string, ClubRosterStats>> {
    return this.clubPlayerRepository.getRosterStatsByClubIds(
      federationIds,
      clubIds,
      seasonIds,
    );
  }
}

@Injectable()
export class ListSeasonSquadPayrollUseCase {
  constructor(private readonly clubPlayerRepository: ClubPlayerRepository) {}

  async execute(
    federationId: string,
    seasonId: string,
    clubIds?: string[],
    options?: ListSeasonPayrollPlayersOptions,
  ): Promise<ClubSquadPayrollPlayerRecord[]> {
    return options !== undefined
      ? this.clubPlayerRepository.listSeasonPayrollPlayers(
          federationId,
          seasonId,
          clubIds,
          options,
        )
      : this.clubPlayerRepository.listSeasonPayrollPlayers(
          federationId,
          seasonId,
          clubIds,
        );
  }
}
