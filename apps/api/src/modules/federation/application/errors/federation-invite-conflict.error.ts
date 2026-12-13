import { ApplicationError } from 'src/shared/domain/errors/application.error';

/** Regra: FED-INV-01 — Conflito de unicidade de código ou de convite `club_locked` ativo para o mesmo clube. */
export class FederationInviteConflictError extends ApplicationError {
  constructor(
    message = 'Já existe um convite ativo com este código ou vinculado ao clube informado.',
  ) {
    super(message, {
      code: 'FEDERATION_INVITE_CONFLICT',
      kind: 'CONFLICT',
    });
  }
}
