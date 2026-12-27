import { Injectable } from '@nestjs/common';
import { FindUserByEmailUseCase } from 'src/modules/user/application/use-cases/find-user-by-email/find-user-by-email.use-case';
import { InvalidCredentialsError } from '../../errors/invalid-credentials.error';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import { FindIdentityByProviderAndUserIdUseCase } from 'src/modules/identity/application/use-cases/find-identity-by-provider-and-user-id/find-identity-by-provider-and-user-id.use-case';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { HasherProvider } from 'src/shared/application/cryptography/protocols/hasher.protocol';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { CreateRefreshTokenSessionUseCase } from 'src/modules/refresh-token-session/application/use-cases/create-refresh-token-session/create-refresh-token-session.use-case';

// Regra: IDN-AUT-01 — hash sintético Argon2id usado quando usuário/identidade não existe para equalizar latência (anti-timing)
export const DUMMY_ARGON2_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$rOTyjeC6tQt1srZQEaktZA$gnJ3sv04O7vmbs1adYfMS7ykc4WMEGVrAn4S0iVX0Lo';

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
    private readonly hashProvider: HasherProvider,
    private readonly authTokenProvider: AuthTokenProvider,
  ) {}

  async execute(loginLocalRequest: LoginLocalRequest) {
    const normalizedEmail = loginLocalRequest.email.trim().toLowerCase();
    const user = await this.findUserByEmailUseCase.execute({
      email: normalizedEmail,
    });

    if (!user) {
      // Regra: IDN-AUT-01 — equaliza tempo de resposta contra enumeração de e-mails
      await this.hashProvider.compare(
        loginLocalRequest.password,
        DUMMY_ARGON2_HASH,
      );
      throw new InvalidCredentialsError();
    }

    const identity = await this.findIdentityByProviderAndUserIdUseCase.execute({
      provider: AuthProvider.LOCAL,
      userId: user.id,
    });

    // Regra: IDN-AUT-02 — leitura exclusiva de identities.passwordHash após cutover (M2)
    if (!identity || !identity.passwordHash) {
      await this.hashProvider.compare(
        loginLocalRequest.password,
        DUMMY_ARGON2_HASH,
      );
      throw new InvalidCredentialsError();
    }

    const isPasswordValid = await this.hashProvider.compare(
      loginLocalRequest.password,
      identity.passwordHash,
    );

    const isActiveUser = user.status === UserStatus.ACTIVE;

    // Regra: IDN-AUT-01 — não diferencia senha inválida de conta suspensa/excluída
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
