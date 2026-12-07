import { Season } from 'src/modules/season/domain/entities/season.entity';
import {
  FederationLaunchMode,
  SeasonStatus,
} from 'src/modules/season/domain/enums/season-status.enum';
import { JsonObject } from 'src/shared/domain/types/json.type';

export interface SeasonSummaryDto {
  id: string;
  federationId: string;
  number: number;
  name: string;
  status: SeasonStatus;
  launchMode: FederationLaunchMode;
  patchUsed: string;
  optSnapshotId: string | null;
  currencySymbol: string;
  currencyPreset: string;
  rulesVersion: number;
  setupConfig: JsonObject;
  financesConfig: JsonObject;
  operationsConfig: JsonObject;
  draftConfig: JsonObject;
  createdAt: Date;
}

export function toSeasonSummaryDto(season: Season): SeasonSummaryDto {
  return {
    id: season.id,
    federationId: season.federationId,
    number: season.number,
    name: season.name,
    status: season.status,
    launchMode: season.launchMode,
    patchUsed: season.patchUsed,
    optSnapshotId: season.optSnapshotId,
    currencySymbol: season.currencySymbol,
    currencyPreset: season.currencyPreset,
    rulesVersion: season.rulesVersion,
    setupConfig: season.setupConfig,
    financesConfig: season.financesConfig,
    operationsConfig: season.operationsConfig,
    draftConfig: season.draftConfig,
    createdAt: season.createdAt,
  };
}
