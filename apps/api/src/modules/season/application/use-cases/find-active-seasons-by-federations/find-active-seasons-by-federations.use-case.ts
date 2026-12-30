import { Injectable } from '@nestjs/common';
import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';
import {
  SeasonSummaryDto,
  toSeasonSummaryDto,
} from 'src/modules/season/application/dtos/season-summary.dto';
import { FindActiveSeasonOptions } from '../find-active-season-by-federation/find-active-season-by-federation.use-case';

@Injectable()
export class FindActiveSeasonsByFederationsUseCase {
  constructor(private readonly seasonRepository: SeasonRepository) {}

  async execute(
    federationIds: string[],
    options?: FindActiveSeasonOptions,
  ): Promise<Map<string, SeasonSummaryDto>> {
    const seasonsByFed =
      await this.seasonRepository.findLatestByFederationIds(federationIds);
    const result = new Map<string, SeasonSummaryDto>();
    for (const [fedId, season] of seasonsByFed.entries()) {
      // Regra: CMP-TEM-01 (A16-04) — por padrão omite temporadas `finished`, espelhando FindActiveSeasonByFederationUseCase
      if (!options?.includeFinished && season.status === 'finished') {
        continue;
      }
      result.set(fedId, toSeasonSummaryDto(season));
    }
    return result;
  }
}
