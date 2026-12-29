import { ApplicationError } from 'src/shared/domain/errors/application.error';

export type FederationInviteConflictField = 'code' | 'target_club' | 'unknown';

/** Regra: FED-INV-01 — Conflito de unicidade de código ou de convite `club_locked` ativo para o mesmo clube. */
export class FederationInviteConflictError extends ApplicationError {
  readonly conflictField: FederationInviteConflictField;

  constructor(
    message = 'Já existe um convite ativo com este código ou vinculado ao clube informado.',
    conflictField: FederationInviteConflictField = 'unknown',
  ) {
    super(message, {
      code: 'FEDERATION_INVITE_CONFLICT',
      kind: 'CONFLICT',
    });
    this.conflictField = conflictField;
  }
}
