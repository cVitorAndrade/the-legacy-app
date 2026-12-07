import { Injectable } from '@nestjs/common';
import { Season } from 'src/modules/season/domain/entities/season.entity';
import {
  deriveSeasonStatusFromLaunchMode,
  FederationLaunchMode,
} from 'src/modules/season/domain/enums/season-status.enum';
import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';
import { JsonObject } from 'src/shared/domain/types/json.type';
import {
  SeasonSummaryDto,
  toSeasonSummaryDto,
} from 'src/modules/season/application/dtos/season-summary.dto';

export interface CreateSeasonInput {
  id: string;
  federationId: string;
  number: number;
  name: string;
  launchMode: FederationLaunchMode;
  patchUsed: string;
  optSnapshotId: string | null;
  baseOptPlatform: string | null;
  baseOptStorageKey: string | null;
  baseOptSha256: string | null;
  baseOptContainerMeta: JsonObject | null;
  currencySymbol: string;
  currencyPreset: string;
  rulesVersion: number;
  setupConfig: JsonObject;
  financesConfig: JsonObject;
  operationsConfig: JsonObject;
  draftConfig: JsonObject;
  manifestSnapshot: JsonObject | null;
  manifestFingerprint: string | null;
  createdAt: Date;
}

@Injectable()
export class CreateSeasonUseCase {
  constructor(private readonly seasonRepository: SeasonRepository) {}

  async execute(input: CreateSeasonInput): Promise<SeasonSummaryDto> {
    const season = new Season(
      {
        federationId: input.federationId,
        number: input.number,
        name: input.name,
        status: deriveSeasonStatusFromLaunchMode(input.launchMode),
        launchMode: input.launchMode,
        patchUsed: input.patchUsed,
        optSnapshotId: input.optSnapshotId,
        baseOptPlatform: input.baseOptPlatform,
        baseOptStorageKey: input.baseOptStorageKey,
        baseOptSha256: input.baseOptSha256,
        baseOptContainerMeta: input.baseOptContainerMeta,
        currencySymbol: input.currencySymbol,
        currencyPreset: input.currencyPreset,
        rulesVersion: input.rulesVersion,
        setupConfig: input.setupConfig,
        financesConfig: input.financesConfig,
        operationsConfig: input.operationsConfig,
        draftConfig: input.draftConfig,
        manifestSnapshot: input.manifestSnapshot,
        manifestFingerprint: input.manifestFingerprint,
        createdAt: input.createdAt,
        updatedAt: input.createdAt,
      },
      input.id,
    );

    await this.seasonRepository.create(season);
    return toSeasonSummaryDto(season);
  }
}
