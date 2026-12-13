import { ApplicationError } from 'src/shared/domain/errors/application.error';

/** Regra: FED-MEM-11 — Conflito de unicidade em mandato ativo (clubId ou memberId já possui mandato aberto). */
export class ClubManagerTenureConflictError extends ApplicationError {
  constructor(
    message = 'Já existe um mandato de técnico ativo para este clube ou membro.',
  ) {
    super(message, {
      code: 'CLUB_MANAGER_TENURE_CONFLICT',
      kind: 'CONFLICT',
    });
  }
}
