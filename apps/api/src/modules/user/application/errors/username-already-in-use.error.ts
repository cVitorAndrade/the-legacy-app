import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class UsernameAlreadyInUse extends ApplicationError {
  constructor(username: string) {
    super(`O username: ${username} já está em uso.`, {
      code: 'USERNAME_ALREADY_IN_USE',
      kind: 'CONFLICT',
    });
  }
}
