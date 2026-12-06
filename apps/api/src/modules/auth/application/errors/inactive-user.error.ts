import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class InactiveUserError extends ApplicationError {
  constructor() {
    super('Usuário não encontrado ou inativo.', {
      code: 'USER_INACTIVE',
      kind: 'UNAUTHENTICATED',
    });
  }
}
