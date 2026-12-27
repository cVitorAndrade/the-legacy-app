import { Injectable } from '@nestjs/common';
import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

interface RevokeAllRefreshTokenSessionsByUserIdRequest {
  userId: string;
}

@Injectable()
export class RevokeAllRefreshTokenSessionsByUserIdUseCase {
  constructor(
    private readonly refreshTokenSessionRepository: RefreshTokenSessionRepository,
    private readonly clock: Clock,
  ) {}

  async execute({ userId }: RevokeAllRefreshTokenSessionsByUserIdRequest) {
    await this.refreshTokenSessionRepository.revokeAllByUserId(
      userId,
      this.clock.now(),
    );
  }
}
