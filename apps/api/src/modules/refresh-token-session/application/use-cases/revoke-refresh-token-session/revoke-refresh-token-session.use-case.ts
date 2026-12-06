import { Injectable } from '@nestjs/common';
import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { RefreshTokenSessionNotFoundError } from 'src/modules/refresh-token-session/application/errors/refresh-token-session-not-found.error';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

interface RevokeRefreshTokenSessionRequest {
  id: string;
}

@Injectable()
export class RevokeRefreshTokenSessionUseCase {
  constructor(
    private readonly refreshTokenSessionRepository: RefreshTokenSessionRepository,
    private readonly clock: Clock,
  ) {}

  async execute(
    revokeRefreshTokenSessionRequest: RevokeRefreshTokenSessionRequest,
  ) {
    const refreshTokenSession =
      await this.refreshTokenSessionRepository.findById(
        revokeRefreshTokenSessionRequest.id,
      );

    if (!refreshTokenSession) {
      throw new RefreshTokenSessionNotFoundError();
    }

    refreshTokenSession.revoke(this.clock.now());

    await this.refreshTokenSessionRepository.save(refreshTokenSession);
  }
}
