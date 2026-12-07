import { Injectable } from '@nestjs/common';
import {
  ClubPlayerRepository,
  ClubRosterStats,
} from 'src/modules/club/domain/repositories/club-player.repository';
import { ClubRepository } from 'src/modules/club/domain/repositories/club.repository';
import {
  ClubSummaryDto,
  toClubSummaryDto,
} from 'src/modules/club/application/dtos/club-summary.dto';

@Injectable()
export class ListSeasonClubsUseCase {
  constructor(private readonly clubRepository: ClubRepository) {}

  async execute(
    federationId: string,
    seasonId: string,
  ): Promise<ClubSummaryDto[]> {
    const clubs = await this.clubRepository.findManyBySeason(
      federationId,
      seasonId,
    );
    return clubs.map((club) => toClubSummaryDto(club));
  }
}

@Injectable()
export class FindClubsByIdsUseCase {
  constructor(private readonly clubRepository: ClubRepository) {}

  async execute(
    federationIds: string[],
    clubIds: string[],
  ): Promise<ClubSummaryDto[]> {
    const clubs = await this.clubRepository.findByIds(federationIds, clubIds);
    return clubs.map((club) => toClubSummaryDto(club));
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
  ): Promise<Map<string, ClubRosterStats>> {
    return this.clubPlayerRepository.getRosterStatsByClubIds(
      federationIds,
      clubIds,
    );
  }
}
