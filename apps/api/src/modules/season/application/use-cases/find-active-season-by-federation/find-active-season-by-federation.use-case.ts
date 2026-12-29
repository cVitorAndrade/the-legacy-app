import { Injectable } from '@nestjs/common';
import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';
import {
  SeasonSummaryDto,
  toSeasonSummaryDto,
} from 'src/modules/season/application/dtos/season-summary.dto';

export interface FindActiveSeasonOptions {
  /**
   * Quando `true`, retorna a temporada mais recente mesmo que já esteja `finished`
   * (exclusivo para consultas históricas/somente leitura). O padrão (`false`) retorna
   * apenas temporadas não encerradas (`draft` ou `active`), bloqueando mutações em
   * temporadas finalizadas (A12-04 / CMP-TEM-01).
   */
  includeFinished?: boolean;
}

@Injectable()
export class FindActiveSeasonByFederationUseCase {
  constructor(private readonly seasonRepository: SeasonRepository) {}

  async execute(
    federationId: string,
    options?: FindActiveSeasonOptions,
  ): Promise<SeasonSummaryDto | null> {
    const season =
      await this.seasonRepository.findLatestByFederation(federationId);
    if (!season) {
      return null;
    }
    if (!options?.includeFinished && season.status === 'finished') {
      return null;
    }
    return toSeasonSummaryDto(season);
  }
}
