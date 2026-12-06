import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class InvalidRefreshTokenError extends ApplicationError {
  constructor(message = 'Refresh token inválido ou ausente.') {
    super(message, {
      code: 'INVALID_REFRESH_TOKEN',
      kind: 'UNAUTHENTICATED',
    });
  }
}
