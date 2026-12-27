import { Inject, Injectable } from '@nestjs/common';
import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { RefreshTokenSession } from 'src/modules/refresh-token-session/domain/entities/refresh-token-session.entity';
import { RandomStringGeneratorProvider } from 'src/shared/application/cryptography/protocols/random-string-generator.protocol';
import { TokenHashProvider } from 'src/shared/application/cryptography/protocols/token-hash.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

interface CreateRefreshTokenSessionRequest {
  userId: string;
  device: string;
  ipAddress: string;
  familyId?: string;
}

@Injectable()
export class CreateRefreshTokenSessionUseCase {
  constructor(
    @Inject('REFRESH_TOKEN_EXPIRES_IN_MS')
    private readonly refreshTokenExpiresInMs: number,
    private readonly refreshTokenSessionRepository: RefreshTokenSessionRepository,
    private readonly tokenHashProvider: TokenHashProvider,
    private readonly randomStringGeneratorProvider: RandomStringGeneratorProvider,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    createRefreshTokenSessionRequest: CreateRefreshTokenSessionRequest,
  ) {
    const rawToken = this.randomStringGeneratorProvider.generateString();
    const now = this.clock.now();
    const expiresAt = new Date(now.getTime() + this.refreshTokenExpiresInMs);

    const refreshTokenSession = new RefreshTokenSession(
      {
        device: createRefreshTokenSessionRequest.device,
        userId: createRefreshTokenSessionRequest.userId,
        ipAddress: createRefreshTokenSessionRequest.ipAddress,
        tokenHash: this.tokenHashProvider.hash(rawToken),
        familyId:
          createRefreshTokenSessionRequest.familyId ?? this.random.uuid(),
        createdAt: now,
        expiresAt,
      },
      this.random.uuid(),
    );

    await this.refreshTokenSessionRepository.create(refreshTokenSession);

    return { rawToken, sessionId: refreshTokenSession.id, expiresAt };
  }
}
