import { Injectable } from '@nestjs/common';
import {
  ClubEconomyStateDto,
  toClubEconomyStateDto,
} from 'src/modules/club/application/dtos/club-summary.dto';
import { ClubNotFoundError } from 'src/modules/club/application/errors/club-not-found.error';
import { ClubVersionConflictError } from 'src/modules/club/application/errors/club-version-conflict.error';
import { ClubRepository } from 'src/modules/club/domain/repositories/club.repository';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

export interface UpdateClubEconomyRequest {
  federationId: string;
  clubId: string;
  isEconomyFrozen: boolean;
  expectedVersion?: number;
}

@Injectable()
export class UpdateClubEconomyUseCase {
  constructor(
    private readonly clubRepository: ClubRepository,
    private readonly clock: Clock,
  ) {}

  async execute(
    request: UpdateClubEconomyRequest,
  ): Promise<ClubEconomyStateDto> {
    const existing = await this.clubRepository.findById(
      request.federationId,
      request.clubId,
    );
    if (!existing) {
      throw new ClubNotFoundError();
    }

    if (
      request.expectedVersion !== undefined &&
      existing.version !== request.expectedVersion
    ) {
      throw new ClubVersionConflictError(existing.name);
    }

    // Regra: FED-MEM-03, FED-MEM-07
    const updated = await this.clubRepository.updateEconomyState({
      federationId: request.federationId,
      clubId: request.clubId,
      isEconomyFrozen: request.isEconomyFrozen,
      expectedVersion: request.expectedVersion ?? existing.version,
      updatedAt: this.clock.now(),
    });

    if (!updated) {
      throw new ClubVersionConflictError(existing.name);
    }

    // Regra: A16-14 — retorna DTO específico sem `seasonId: null` / `initialBudget: 0n` enganosos
    return toClubEconomyStateDto(updated);
  }
}
