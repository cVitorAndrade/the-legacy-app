import { Injectable } from '@nestjs/common';
import { FindUserByEmailUseCase } from 'src/modules/user/application/use-cases/find-user-by-email/find-user-by-email.use-case';
import { InvalidCredentialsError } from '../../errors/invalid-credentials.error';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import { FindIdentityByProviderAndUserIdUseCase } from 'src/modules/identity/application/use-cases/find-identity-by-provider-and-user-id/find-identity-by-provider-and-user-id.use-case';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { HasheProvider } from 'src/shared/application/cryptography/protocols/hasher.protocol';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { CreateRefreshTokenSessionUseCase } from 'src/modules/refresh-token-session/application/use-cases/create-refresh-token-session/create-refresh-token-session.use-case';

interface LoginLocalRequest {
  email: string;
  password: string;
  device: string;
  ipAddress: string;
}

@Injectable()
export class LocalLoginUseCase {
  constructor(
    private readonly findUserByEmailUseCase: FindUserByEmailUseCase,
    private readonly findIdentityByProviderAndUserIdUseCase: FindIdentityByProviderAndUserIdUseCase,
    private readonly createRefreshTokenSession: CreateRefreshTokenSessionUseCase,
    private readonly hashProvider: HasheProvider,
    private readonly authTokenProvider: AuthTokenProvider,
  ) {}

  async execute(loginLocalRequest: LoginLocalRequest) {
    const user = await this.findUserByEmailUseCase.execute({
      email: loginLocalRequest.email,
    });
    if (!user) throw new InvalidCredentialsError();

    const identity = await this.findIdentityByProviderAndUserIdUseCase.execute({
      provider: AuthProvider.LOCAL,
      userId: user.id,
    });

    if (!identity) throw new InvalidCredentialsError();

    // Regra: IDN-AUT-02 — leitura dual temporária durante a janela expand (M1) -> cutover (1B)
    const storedPasswordHash = identity.passwordHash ?? identity.providerId;
    const isPasswordValid = await this.hashProvider.compare(
      loginLocalRequest.password,
      storedPasswordHash,
    );

    const isActiveUser = user.status === UserStatus.ACTIVE;

    if (!isActiveUser || !isPasswordValid) {
      throw new InvalidCredentialsError();
    }

    const { rawToken: rawRefreshToken, sessionId } =
      await this.createRefreshTokenSession.execute({
        device: loginLocalRequest.device,
        ipAddress: loginLocalRequest.ipAddress,
        userId: user.id,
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
      rawRefreshToken,
      accessToken,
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
