import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class PlayerNotFoundError extends ApplicationError {
  constructor(playerId: string) {
    super(`Jogador "${playerId}" não encontrado na federação.`, {
      code: 'PLAYER_NOT_FOUND',
      kind: 'NOT_FOUND',
      details: { playerId },
    });
  }
}
