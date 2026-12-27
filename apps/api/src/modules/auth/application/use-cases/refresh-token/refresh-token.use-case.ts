import { Injectable } from '@nestjs/common';
import { CreateRefreshTokenSessionUseCase } from 'src/modules/refresh-token-session/application/use-cases/create-refresh-token-session/create-refresh-token-session.use-case';
import { FindRefreshTokenSessionByTokenHashUseCase } from 'src/modules/refresh-token-session/application/use-cases/find-refresh-token-session-by-token-hash/find-refresh-token-session-by-token-hash.use-case';
import { RevokeAllRefreshTokenSessionsByFamilyIdUseCase } from 'src/modules/refresh-token-session/application/use-cases/revoke-all-refresh-token-sessions-by-family-id/revoke-all-refresh-token-sessions-by-family-id.use-case';
import { RevokeAllRefreshTokenSessionsByUserIdUseCase } from 'src/modules/refresh-token-session/application/use-cases/revoke-all-refresh-token-sessions-by-user-id/revoke-all-refresh-token-sessions-by-user-id.use-case';
import { RevokeRefreshTokenSessionIfActiveUseCase } from 'src/modules/refresh-token-session/application/use-cases/revoke-refresh-token-session-if-active/revoke-refresh-token-session-if-active.use-case';
import { FindUserByIdUseCase } from 'src/modules/user/application/use-cases/find-user-by-id/find-user-by-id.use-case';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { TokenHashProvider } from 'src/shared/application/cryptography/protocols/token-hash.protocol';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { InactiveUserError } from '../../errors/inactive-user.error';
import { InvalidRefreshTokenError } from '../../errors/invalid-refresh-token.error';
import { RefreshTokenExpiredError } from '../../errors/refresh-token-expired.error';
import { RefreshTokenReusedError } from '../../errors/refresh-token-reused.error';

interface RefreshTokenRequest {
  rawRefreshToken: string;
  device: string;
  ipAddress: string;
}

type RotationAttemptResult =
  | {
      outcome: 'ROTATED';
      newRawToken: string;
      newSessionId: string;
      user: {
        id: string;
        email: string;
        name: string;
        username: string;
        role: string;
      };
    }
  | {
      outcome: 'REUSED';
      familyId: string;
    }
  | {
      outcome: 'INACTIVE_USER';
      userId: string;
      familyId: string;
    };

@Injectable()
export class RefreshTokenUseCase {
  constructor(
    private readonly tokenHashProvider: TokenHashProvider,
    private readonly findRefreshTokenSessionByTokenHashUseCase: FindRefreshTokenSessionByTokenHashUseCase,
    private readonly findUserByIdUseCase: FindUserByIdUseCase,
    private readonly createRefreshTokenSessionUseCase: CreateRefreshTokenSessionUseCase,
    private readonly revokeRefreshTokenSessionIfActiveUseCase: RevokeRefreshTokenSessionIfActiveUseCase,
    private readonly revokeAllRefreshTokenSessionsByFamilyIdUseCase: RevokeAllRefreshTokenSessionsByFamilyIdUseCase,
    private readonly revokeAllRefreshTokenSessionsByUserIdUseCase: RevokeAllRefreshTokenSessionsByUserIdUseCase,
    private readonly authTokenProvider: AuthTokenProvider,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
  ) {}

  async execute(refreshTokenRequest: RefreshTokenRequest) {
    const tokenHash = this.tokenHashProvider.hash(
      refreshTokenRequest.rawRefreshToken,
    );

    const rotationAttempt =
      await this.transactionManagerService.execute<RotationAttemptResult>(
        async () => {
          const refreshTokenSession =
            await this.findRefreshTokenSessionByTokenHashUseCase.execute({
              tokenHash,
            });

          if (!refreshTokenSession) {
            throw new InvalidRefreshTokenError();
          }

          // Regra: IDN-SES-01 — reuso de token revogado revoga toda a família fora da transação
          if (refreshTokenSession.revokedAt !== null) {
            return {
              outcome: 'REUSED',
              familyId: refreshTokenSession.familyId,
            };
          }

          if (refreshTokenSession.expiresAt <= this.clock.now()) {
            throw new RefreshTokenExpiredError();
          }

          const user = await this.findUserByIdUseCase.execute({
            id: refreshTokenSession.userId,
          });

          // Regra: IDN-DEL-01 — conta inativa/suspensa/excluída revoga sessões fora da transação
          if (!user || user.status !== UserStatus.ACTIVE) {
            return {
              outcome: 'INACTIVE_USER',
              userId: refreshTokenSession.userId,
              familyId: refreshTokenSession.familyId,
            };
          }

          const wasRevokedAtomically =
            await this.revokeRefreshTokenSessionIfActiveUseCase.execute({
              id: refreshTokenSession.id,
            });

          if (!wasRevokedAtomically) {
            return {
              outcome: 'REUSED',
              familyId: refreshTokenSession.familyId,
            };
          }

          const { rawToken: newRawToken, sessionId: newSessionId } =
            await this.createRefreshTokenSessionUseCase.execute({
              device: refreshTokenRequest.device,
              ipAddress: refreshTokenRequest.ipAddress,
              userId: user.id,
              familyId: refreshTokenSession.familyId,
            });

          return {
            outcome: 'ROTATED',
            newRawToken,
            newSessionId,
            user: {
              id: user.id,
              email: user.email,
              name: user.name,
              username: user.username,
              role: user.role,
            },
          };
        },
      );

    if (rotationAttempt.outcome === 'REUSED') {
      await this.revokeAllRefreshTokenSessionsByFamilyIdUseCase.execute({
        familyId: rotationAttempt.familyId,
      });
      throw new RefreshTokenReusedError();
    }

    if (rotationAttempt.outcome === 'INACTIVE_USER') {
      await this.revokeAllRefreshTokenSessionsByUserIdUseCase.execute({
        userId: rotationAttempt.userId,
      });
      throw new InactiveUserError();
    }

    const accessToken = this.authTokenProvider.createAccessToken({
      sub: rotationAttempt.user.id,
      email: rotationAttempt.user.email,
      name: rotationAttempt.user.name,
      username: rotationAttempt.user.username,
      role: rotationAttempt.user.role,
      sessionId: rotationAttempt.newSessionId,
    });

    return { accessToken, rawRefreshToken: rotationAttempt.newRawToken };
  }
}
