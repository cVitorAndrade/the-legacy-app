import { Injectable } from '@nestjs/common';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import {
  CompetitionSummaryDto,
  toCompetitionSummaryDto,
} from 'src/modules/competition/application/dtos/competition-summary.dto';

@Injectable()
export class ListSeasonsCompetitionsUseCase {
  constructor(private readonly competitionRepository: CompetitionRepository) {}

  async execute(
    federationIds: string[],
    seasonIds: string[],
  ): Promise<Map<string, CompetitionSummaryDto[]>> {
    const bySeason = await this.competitionRepository.findManyBySeasonIds(
      federationIds,
      seasonIds,
    );
    const result = new Map<string, CompetitionSummaryDto[]>();
    for (const [seasonId, list] of bySeason.entries()) {
      result.set(
        seasonId,
        list.map((item) =>
          toCompetitionSummaryDto(item.competition, item.stages),
        ),
      );
    }
    return result;
  }
}
