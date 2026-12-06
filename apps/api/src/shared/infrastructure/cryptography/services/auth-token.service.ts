import { Injectable } from '@nestjs/common';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { TokenProvider } from 'src/shared/application/cryptography/protocols/token.protocol';
import { RandomStringGeneratorProvider } from 'src/shared/application/cryptography/protocols/random-string-generator.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';

function toJwtExpiresInSeconds(expiresInMs: number): number {
  return Math.max(1, Math.floor(expiresInMs / 1000));
}

@Injectable()
export class AuthTokenService implements AuthTokenProvider {
  constructor(
    private readonly tokenProvider: TokenProvider,
    private readonly envConfig: EnvConfig,
    private readonly randomStringGeneratorProvider: RandomStringGeneratorProvider,
  ) {}

  createAccessToken<TPayload extends object>(payload: TPayload): string {
    const secret = this.envConfig.getAccessTokenSecret();
    const expiresInSeconds = toJwtExpiresInSeconds(
      this.envConfig.getAccessTokenExpiresInMs(),
    );

    return this.tokenProvider.sign(
      {
        ...payload,
        jti: this.randomStringGeneratorProvider.generateUUID(),
      },
      secret,
      expiresInSeconds,
    );
  }

  verifyAccessToken<TPayload extends object>(token: string): TPayload {
    const secret = this.envConfig.getAccessTokenSecret();

    return this.tokenProvider.verify<TPayload>(token, secret);
  }

  createRefreshToken<TPayload extends object>(payload: TPayload): string {
    const secret = this.envConfig.getRefreshTokenSecret();
    const expiresInSeconds = toJwtExpiresInSeconds(
      this.envConfig.getRefreshTokenExpiresInMs(),
    );

    return this.tokenProvider.sign(payload, secret, expiresInSeconds);
  }

  verifyRefreshToken<TPayload extends object>(token: string): TPayload {
    const secret = this.envConfig.getRefreshTokenSecret();

    return this.tokenProvider.verify<TPayload>(token, secret);
  }
}
