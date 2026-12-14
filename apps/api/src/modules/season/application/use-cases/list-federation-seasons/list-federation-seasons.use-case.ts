import { Injectable } from '@nestjs/common';
import {
  SeasonSummaryDto,
  toSeasonSummaryDto,
} from 'src/modules/season/application/dtos/season-summary.dto';
import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';

@Injectable()
export class ListFederationSeasonsUseCase {
  constructor(private readonly seasonRepository: SeasonRepository) {}

  async execute(federationId: string): Promise<SeasonSummaryDto[]> {
    const seasons =
      await this.seasonRepository.findManyByFederation(federationId);
    return seasons.map((season) => toSeasonSummaryDto(season));
  }
}
