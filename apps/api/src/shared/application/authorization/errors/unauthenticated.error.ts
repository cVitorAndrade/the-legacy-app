import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class UnauthenticatedError extends ApplicationError {
  constructor(message = 'Autenticação obrigatória.') {
    super(message, {
      code: 'UNAUTHENTICATED',
      kind: 'UNAUTHENTICATED',
    });
  }
}
