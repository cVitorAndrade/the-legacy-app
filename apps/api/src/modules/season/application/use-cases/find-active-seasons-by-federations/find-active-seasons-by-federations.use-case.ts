import { Injectable } from '@nestjs/common';
import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';
import {
  SeasonSummaryDto,
  toSeasonSummaryDto,
} from 'src/modules/season/application/dtos/season-summary.dto';

@Injectable()
export class FindActiveSeasonsByFederationsUseCase {
  constructor(private readonly seasonRepository: SeasonRepository) {}

  async execute(
    federationIds: string[],
  ): Promise<Map<string, SeasonSummaryDto>> {
    const seasonsByFed =
      await this.seasonRepository.findLatestByFederationIds(federationIds);
    const result = new Map<string, SeasonSummaryDto>();
    for (const [fedId, season] of seasonsByFed.entries()) {
      result.set(fedId, toSeasonSummaryDto(season));
    }
    return result;
  }
}
