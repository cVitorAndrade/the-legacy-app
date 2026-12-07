import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class FederationSlugAlreadyExistsError extends ApplicationError {
  constructor(slug: string) {
    super(
      `O identificador (slug) "${slug}" já está em uso por outra federação.`,
      {
        code: 'FEDERATION_SLUG_ALREADY_EXISTS',
        kind: 'CONFLICT',
      },
    );
  }
}
