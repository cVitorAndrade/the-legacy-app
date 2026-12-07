import { Club } from '../entities/club.entity';

export abstract class ClubRepository {
  abstract createMany(clubs: Club[]): Promise<void>;
  abstract findManyBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<Club[]>;
  abstract findByIds(federationIds: string[], ids: string[]): Promise<Club[]>;
  abstract countBySeasonIds(
    federationIds: string[],
    seasonIds: string[],
  ): Promise<Map<string, number>>;
}
