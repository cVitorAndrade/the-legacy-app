import {
  TokenOptions,
  TokenProvider,
} from 'src/shared/application/cryptography/protocols/token.protocol';
import jwt, { SignOptions } from 'jsonwebtoken';

export const DEFAULT_JWT_ISSUER = 'the-legacy-api';
export const DEFAULT_JWT_AUDIENCE = 'the-legacy-web';

export class JwtAdapter implements TokenProvider {
  sign<TPayload extends object>(
    payload: TPayload,
    secret: string,
    expiresIn: string | number,
    options?: TokenOptions,
  ): string {
    return jwt.sign(payload, secret, {
      algorithm: 'HS256',
      expiresIn: expiresIn as SignOptions['expiresIn'],
      issuer: options?.issuer ?? DEFAULT_JWT_ISSUER,
      audience: options?.audience ?? DEFAULT_JWT_AUDIENCE,
    });
  }

  verify<T = unknown>(
    token: string,
    secret: string,
    options?: TokenOptions,
  ): T {
    return jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: options?.issuer ?? DEFAULT_JWT_ISSUER,
      audience: options?.audience ?? DEFAULT_JWT_AUDIENCE,
    }) as T;
  }
}
