import { JsonObject } from 'src/shared/domain/types/json.type';
import { Season } from '../entities/season.entity';

export interface UpdateSeasonConfigsInput {
  id: string;
  federationId: string;
  setupConfig: JsonObject;
  financesConfig: JsonObject;
  operationsConfig: JsonObject;
  draftConfig: JsonObject;
  manifestSnapshot: JsonObject | null;
  manifestFingerprint: string | null;
  updatedAt: Date;
}

export abstract class SeasonRepository {
  abstract create(season: Season): Promise<void>;
  abstract updateConfigs(input: UpdateSeasonConfigsInput): Promise<void>;
  abstract findLatestByFederation(federationId: string): Promise<Season | null>;
  abstract findManyByFederation(federationId: string): Promise<Season[]>;
  abstract findLatestByFederationIds(
    federationIds: string[],
  ): Promise<Map<string, Season>>;
}
