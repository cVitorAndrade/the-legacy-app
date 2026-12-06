import { Injectable } from '@nestjs/common';
import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

interface RevokeRefreshTokenSessionIfActiveRequest {
  id: string;
}

@Injectable()
export class RevokeRefreshTokenSessionIfActiveUseCase {
  constructor(
    private readonly refreshTokenSessionRepository: RefreshTokenSessionRepository,
    private readonly clock: Clock,
  ) {}

  async execute(
    request: RevokeRefreshTokenSessionIfActiveRequest,
  ): Promise<boolean> {
    return this.refreshTokenSessionRepository.revokeIfActive(
      request.id,
      this.clock.now(),
    );
  }
}
