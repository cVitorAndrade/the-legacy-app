import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class InvalidAccessTokenError extends ApplicationError {
  constructor(message = 'Token de acesso inválido ou expirado.') {
    super(message, {
      code: 'INVALID_ACCESS_TOKEN',
      kind: 'UNAUTHENTICATED',
    });
  }
}
