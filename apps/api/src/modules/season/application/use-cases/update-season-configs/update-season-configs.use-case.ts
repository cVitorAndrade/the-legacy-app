import { Injectable } from '@nestjs/common';
import {
  SeasonRepository,
  UpdateSeasonConfigsInput,
} from 'src/modules/season/domain/repositories/season.repository';

export type UpdateSeasonConfigsRequest = UpdateSeasonConfigsInput;

/**
 * Regra: PLT-TEN-01, A11-05 — Atualiza atomicamente os JSONBs canônicos da temporada
 * já traduzidos para UUIDs reais dentro da mesma transação de provisionamento.
 */
@Injectable()
export class UpdateSeasonConfigsUseCase {
  constructor(private readonly seasonRepository: SeasonRepository) {}

  async execute(input: UpdateSeasonConfigsRequest): Promise<void> {
    await this.seasonRepository.updateConfigs(input);
  }
}
