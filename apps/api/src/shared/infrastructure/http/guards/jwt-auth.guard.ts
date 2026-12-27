import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  RawAccessTokenClaims,
  parseAuthenticatedAccessTokenClaims,
} from 'src/shared/application/authorization/helpers/parse-access-token-claims';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AuthenticatedRequest } from '../types/authenticated-request.type';
import { UnauthenticatedError } from 'src/shared/application/authorization/errors/unauthenticated.error';
import { InvalidAccessTokenError } from 'src/shared/application/authorization/errors/invalid-access-token.error';

function extractBearerToken(authorizationHeader?: string): string | null {
  if (!authorizationHeader) {
    return null;
  }

  const parts = authorizationHeader.trim().split(/\s+/);
  if (parts.length !== 2) {
    return null;
  }

  const [scheme, token] = parts;
  if (!scheme || !token || scheme.toLowerCase() !== 'bearer') {
    return null;
  }

  return token;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authTokenProvider: AuthTokenProvider,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') {
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(request.headers.authorization);

    if (!token) {
      throw new UnauthenticatedError();
    }

    let payload: RawAccessTokenClaims;
    try {
      payload =
        this.authTokenProvider.verifyAccessToken<RawAccessTokenClaims>(token);
    } catch {
      throw new InvalidAccessTokenError();
    }

    const user = parseAuthenticatedAccessTokenClaims(payload);
    if (!user) {
      throw new InvalidAccessTokenError();
    }

    request.user = user;

    return true;
  }
}
