import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class ClubNotFoundError extends ApplicationError {
  constructor() {
    super('Clube não encontrado nesta federação.', {
      code: 'CLUB_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}
