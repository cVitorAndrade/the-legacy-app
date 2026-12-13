import { Club } from '../entities/club.entity';
import { SeasonClub } from '../entities/season-club.entity';

export interface SeasonClubWithClub {
  club: Club;
  seasonClub: SeasonClub;
}

export abstract class ClubRepository {
  abstract createMany(clubs: Club[]): Promise<void>;
  abstract createManySeasonClubs(seasonClubs: SeasonClub[]): Promise<void>;
  abstract findManyBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<SeasonClubWithClub[]>;
  abstract findByIds(federationIds: string[], ids: string[]): Promise<Club[]>;
  abstract findSeasonClubsByClubIds(
    federationIds: string[],
    seasonIds: string[],
    clubIds: string[],
  ): Promise<SeasonClub[]>;
  abstract countBySeasonIds(
    federationIds: string[],
    seasonIds: string[],
  ): Promise<Map<string, number>>;
}
