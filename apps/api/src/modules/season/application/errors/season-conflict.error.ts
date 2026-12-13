import { ApplicationError } from 'src/shared/domain/errors/application.error';

/** Regra: CMP-TEM-01 — Conflito de unicidade de temporada ativa ou número duplicado na federação. */
export class SeasonConflictError extends ApplicationError {
  constructor(
    message = 'Já existe uma temporada ativa ou com este número nesta federação.',
  ) {
    super(message, {
      code: 'SEASON_CONFLICT',
      kind: 'CONFLICT',
    });
  }
}
