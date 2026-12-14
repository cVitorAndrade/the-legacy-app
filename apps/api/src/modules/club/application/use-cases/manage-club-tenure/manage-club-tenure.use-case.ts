import { Injectable } from '@nestjs/common';
import {
  ClubManagerTenure,
  ClubManagerTenureBindingOrigin,
  ClubManagerTenureEndReason,
} from 'src/modules/club/domain/entities/club-manager-tenure.entity';
import { ClubManagerTenureRepository } from 'src/modules/club/domain/repositories/club-manager-tenure.repository';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

export interface OpenClubManagerTenureRequest {
  federationId: string;
  clubId: string;
  memberId: string;
  startedSeasonId: string;
  bindingOrigin: ClubManagerTenureBindingOrigin;
}

export interface CloseClubManagerTenureByMemberRequest {
  federationId: string;
  memberId: string;
  endedSeasonId: string | null;
  endReason: ClubManagerTenureEndReason;
}

export interface CloseClubManagerTenureByClubRequest {
  federationId: string;
  clubId: string;
  endedSeasonId: string | null;
  endReason: ClubManagerTenureEndReason;
}

// Regra: FED-MEM-11
@Injectable()
export class OpenClubManagerTenureUseCase {
  constructor(
    private readonly clubManagerTenureRepository: ClubManagerTenureRepository,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: OpenClubManagerTenureRequest,
  ): Promise<{ id: string; startedAt: Date }> {
    const tenure = new ClubManagerTenure(
      {
        federationId: request.federationId,
        clubId: request.clubId,
        memberId: request.memberId,
        startedSeasonId: request.startedSeasonId,
        bindingOrigin: request.bindingOrigin,
        startedAt: this.clock.now(),
      },
      this.random.uuid(),
    );

    await this.clubManagerTenureRepository.create(tenure);
    return { id: tenure.id, startedAt: tenure.startedAt };
  }
}

// Regra: FED-MEM-11
@Injectable()
export class CloseClubManagerTenureUseCase {
  constructor(
    private readonly clubManagerTenureRepository: ClubManagerTenureRepository,
    private readonly clock: Clock,
  ) {}

  async closeByMember(
    request: CloseClubManagerTenureByMemberRequest,
  ): Promise<number> {
    return this.clubManagerTenureRepository.closeActiveByMember({
      federationId: request.federationId,
      memberId: request.memberId,
      endedAt: this.clock.now(),
      endedSeasonId: request.endedSeasonId,
      endReason: request.endReason,
    });
  }

  async closeByClub(
    request: CloseClubManagerTenureByClubRequest,
  ): Promise<number> {
    return this.clubManagerTenureRepository.closeActiveByClub({
      federationId: request.federationId,
      clubId: request.clubId,
      endedAt: this.clock.now(),
      endedSeasonId: request.endedSeasonId,
      endReason: request.endReason,
    });
  }
}
