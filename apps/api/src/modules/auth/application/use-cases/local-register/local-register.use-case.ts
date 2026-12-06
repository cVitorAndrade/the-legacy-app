import { Injectable } from '@nestjs/common';
import { CreateIdentityUseCase } from 'src/modules/identity/application/use-cases/create-identity/create-identity.use-case';
import { CreateRefreshTokenSessionUseCase } from 'src/modules/refresh-token-session/application/use-cases/create-refresh-token-session/create-refresh-token-session.use-case';
import { CreateUserUseCase } from 'src/modules/user/application/use-cases/create-user/create-user.use-case';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';

interface LocalRegisterRequest {
  email: string;
  name: string;
  username: string;
  password: string;
  device: string;
  ipAddress: string;
}

@Injectable()
export class LocalRegisterUseCase {
  constructor(
    private readonly createIdentityUseCase: CreateIdentityUseCase,
    private readonly createUserUseCase: CreateUserUseCase,
    private readonly authTokenProvider: AuthTokenProvider,
    private readonly createRefreshTokenSessionUseCase: CreateRefreshTokenSessionUseCase,
    private readonly transactionManagerService: TransactionManagerService,
  ) {}

  async execute(localRegisterRequest: LocalRegisterRequest) {
    const { user, rawRefreshToken, sessionId } =
      await this.transactionManagerService.execute(async () => {
        const createdUser =
          await this.createUserUseCase.execute(localRegisterRequest);

        await this.createIdentityUseCase.execute({
          provider: AuthProvider.LOCAL,
          providerId: createdUser.password,
          userId: createdUser.id,
        });

        const { rawToken, sessionId: createdSessionId } =
          await this.createRefreshTokenSessionUseCase.execute({
            device: localRegisterRequest.device,
            ipAddress: localRegisterRequest.ipAddress,
            userId: createdUser.id,
          });

        return {
          user: createdUser,
          rawRefreshToken: rawToken,
          sessionId: createdSessionId,
        };
      });

    const accessToken = this.authTokenProvider.createAccessToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      username: user.username,
      role: user.role,
      sessionId,
    });

    return {
      accessToken,
      rawRefreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        username: user.username,
        role: user.role,
      },
    };
  }
}
