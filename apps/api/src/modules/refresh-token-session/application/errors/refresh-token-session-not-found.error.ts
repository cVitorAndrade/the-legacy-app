import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class RefreshTokenSessionNotFoundError extends ApplicationError {
  constructor() {
    super('Sessão de refresh token não encontrada.', {
      code: 'REFRESH_TOKEN_SESSION_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}
