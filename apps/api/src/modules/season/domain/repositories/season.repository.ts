import { Season } from '../entities/season.entity';

export abstract class SeasonRepository {
  abstract create(season: Season): Promise<void>;
  abstract findLatestByFederation(federationId: string): Promise<Season | null>;
  abstract findLatestByFederationIds(
    federationIds: string[],
  ): Promise<Map<string, Season>>;
}
