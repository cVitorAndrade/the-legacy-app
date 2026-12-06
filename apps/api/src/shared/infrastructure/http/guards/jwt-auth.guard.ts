import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AuthenticatedRequest } from '../types/authenticated-request.type';
import { UnauthenticatedError } from 'src/shared/application/authorization/errors/unauthenticated.error';
import { InvalidAccessTokenError } from 'src/shared/application/authorization/errors/invalid-access-token.error';
import { PlatformRole } from 'src/shared/application/authorization/types/authenticated-user.type';

interface AccessTokenPayload {
  sub?: unknown;
  email?: unknown;
  name?: unknown;
  username?: unknown;
  role?: unknown;
  sessionId?: unknown;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function parsePlatformRole(value: unknown): PlatformRole | null {
  if (value === 'ADMIN' || value === 'USER') {
    return value;
  }
  return null;
}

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

    let payload: AccessTokenPayload;
    try {
      payload =
        this.authTokenProvider.verifyAccessToken<AccessTokenPayload>(token);
    } catch {
      throw new InvalidAccessTokenError();
    }

    const role = parsePlatformRole(payload.role);
    if (
      !isNonEmptyString(payload.sub) ||
      !isNonEmptyString(payload.email) ||
      !isNonEmptyString(payload.name) ||
      !isNonEmptyString(payload.username) ||
      !isNonEmptyString(payload.sessionId) ||
      !role
    ) {
      throw new InvalidAccessTokenError();
    }

    request.user = {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      username: payload.username,
      role,
      sessionId: payload.sessionId,
    };

    return true;
  }
}
