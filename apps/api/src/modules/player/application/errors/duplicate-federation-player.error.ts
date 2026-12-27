import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class DuplicateFederationPlayerError extends ApplicationError {
  constructor(federationId: string) {
    super(
      'Conflito de unicidade ao provisionar jogadores: optPlayerId já cadastrado nesta federação.',
      {
        code: 'DUPLICATE_OPT_PLAYER_ID',
        kind: 'CONFLICT',
        details: { federationId },
      },
    );
  }
}
