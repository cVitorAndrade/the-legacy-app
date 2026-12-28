import { Injectable } from '@nestjs/common';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import {
  CompetitionSummaryDto,
  toCompetitionSummaryDto,
} from 'src/modules/competition/application/dtos/competition-summary.dto';

@Injectable()
export class ListSeasonCompetitionsUseCase {
  constructor(private readonly competitionRepository: CompetitionRepository) {}

  async execute(
    federationId: string,
    seasonId: string,
  ): Promise<CompetitionSummaryDto[]> {
    const items = await this.competitionRepository.findManyBySeason(
      federationId,
      seasonId,
    );
    return items.map((item) =>
      toCompetitionSummaryDto(item.competition, item.stages),
    );
  }
}
