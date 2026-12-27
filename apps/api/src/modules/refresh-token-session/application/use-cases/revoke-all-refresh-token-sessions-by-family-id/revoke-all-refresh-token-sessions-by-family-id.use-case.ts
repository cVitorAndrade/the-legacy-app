import { Injectable } from '@nestjs/common';
import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

interface RevokeAllRefreshTokenSessionsByFamilyIdRequest {
  familyId: string;
}

@Injectable()
export class RevokeAllRefreshTokenSessionsByFamilyIdUseCase {
  constructor(
    private readonly refreshTokenSessionRepository: RefreshTokenSessionRepository,
    private readonly clock: Clock,
  ) {}

  async execute({ familyId }: RevokeAllRefreshTokenSessionsByFamilyIdRequest) {
    await this.refreshTokenSessionRepository.revokeAllByFamilyId(
      familyId,
      this.clock.now(),
    );
  }
}
