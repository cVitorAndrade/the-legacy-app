import { Club } from '../entities/club.entity';
import { SeasonClub } from '../entities/season-club.entity';

export interface SeasonClubWithClub {
  club: Club;
  seasonClub: SeasonClub;
}

export interface UpdateClubEconomyStateInput {
  federationId: string;
  clubId: string;
  isEconomyFrozen: boolean;
  expectedVersion?: number;
  updatedAt: Date;
}

export abstract class ClubRepository {
  abstract createMany(clubs: Club[]): Promise<void>;
  abstract createManySeasonClubs(seasonClubs: SeasonClub[]): Promise<void>;
  abstract findById(federationId: string, clubId: string): Promise<Club | null>;
  abstract updateEconomyState(
    input: UpdateClubEconomyStateInput,
  ): Promise<Club | null>;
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
