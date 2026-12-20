import {
  AuthenticatedUser,
  PlatformRole,
} from '../types/authenticated-user.type';

export interface RawAccessTokenClaims {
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

/**
 * Fonte única de validação de claims do JWT de acesso, compartilhada entre
 * `JwtAuthGuard` (HTTP) e gateways Socket.IO (`DraftGateway`).
 * Regra: fonte-unica-de-regras / seguranca-de-aplicacao.
 */
export function parseAuthenticatedAccessTokenClaims(
  payload: RawAccessTokenClaims | null | undefined,
): AuthenticatedUser | null {
  if (!payload) return null;

  const role = parsePlatformRole(payload.role);
  if (
    !isNonEmptyString(payload.sub) ||
    !isNonEmptyString(payload.email) ||
    !isNonEmptyString(payload.name) ||
    !isNonEmptyString(payload.username) ||
    !isNonEmptyString(payload.sessionId) ||
    !role
  ) {
    return null;
  }

  return {
    id: payload.sub.trim(),
    email: payload.email.trim(),
    name: payload.name.trim(),
    username: payload.username.trim(),
    role,
    sessionId: payload.sessionId.trim(),
  };
}
