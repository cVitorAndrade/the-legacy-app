import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class FederationNotFoundError extends ApplicationError {
  constructor() {
    super('Federação não encontrada.', {
      code: 'FEDERATION_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}
