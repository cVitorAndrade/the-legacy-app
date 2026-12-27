import { Injectable } from '@nestjs/common';
import { FindRefreshTokenSessionByTokenHashUseCase } from 'src/modules/refresh-token-session/application/use-cases/find-refresh-token-session-by-token-hash/find-refresh-token-session-by-token-hash.use-case';
import { RevokeRefreshTokenSessionIfActiveUseCase } from 'src/modules/refresh-token-session/application/use-cases/revoke-refresh-token-session-if-active/revoke-refresh-token-session-if-active.use-case';
import { TokenHashProvider } from 'src/shared/application/cryptography/protocols/token-hash.protocol';

interface LogoutRequest {
  rawRefreshToken: string;
}

@Injectable()
export class LogoutUseCase {
  constructor(
    private readonly tokenHashProvider: TokenHashProvider,
    private readonly findRefreshTokenSessionByTokenHash: FindRefreshTokenSessionByTokenHashUseCase,
    private readonly revokeRefreshTokenSessionIfActiveUseCase: RevokeRefreshTokenSessionIfActiveUseCase,
  ) {}

  async execute(logoutRequest: LogoutRequest) {
    const tokenHash = this.tokenHashProvider.hash(
      logoutRequest.rawRefreshToken,
    );
    const refreshTokenSession =
      await this.findRefreshTokenSessionByTokenHash.execute({ tokenHash });

    if (!refreshTokenSession) return;

    // Regra: IDN-SES-01 — atualização condicional atômica preserva revokedAt original se já revogada
    await this.revokeRefreshTokenSessionIfActiveUseCase.execute({
      id: refreshTokenSession.id,
    });
  }
}
