import { Injectable } from '@nestjs/common';
import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';
import {
  SeasonSummaryDto,
  toSeasonSummaryDto,
} from 'src/modules/season/application/dtos/season-summary.dto';

@Injectable()
export class FindActiveSeasonByFederationUseCase {
  constructor(private readonly seasonRepository: SeasonRepository) {}

  async execute(federationId: string): Promise<SeasonSummaryDto | null> {
    const season =
      await this.seasonRepository.findLatestByFederation(federationId);
    return season ? toSeasonSummaryDto(season) : null;
  }
}
