import {
  ApplicationError,
  ErrorKind,
} from 'src/shared/domain/errors/application.error';

// Regra: FED-INV-05
export class InviteNotFoundError extends ApplicationError {
  constructor() {
    super('Convite não encontrado.', {
      code: 'INVITE_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

// Regra: FED-INV-04, FED-INV-05
export class InviteRevokedError extends ApplicationError {
  constructor() {
    super('Este convite foi revogado e não aceita novos resgates.', {
      code: 'INVITE_REVOKED',
      kind: 'DOMAIN_RULE',
    });
  }
}

// Regra: FED-INV-05
export class InviteExpiredError extends ApplicationError {
  constructor() {
    super('O prazo de validade deste convite encerrou.', {
      code: 'INVITE_EXPIRED',
      kind: 'DOMAIN_RULE',
    });
  }
}

// Regra: FED-INV-05
export class InviteExhaustedError extends ApplicationError {
  constructor() {
    super('Este convite atingiu o limite máximo de utilizações.', {
      code: 'INVITE_EXHAUSTED',
      kind: 'CONFLICT',
    });
  }
}

// Regra: FED-INV-06
export class InviteAlreadyRedeemedError extends ApplicationError {
  constructor() {
    super('Você já resgatou este código de convite anteriormente.', {
      code: 'ALREADY_REDEEMED_BY_MEMBER',
      kind: 'CONFLICT',
    });
  }
}

// Regra: FED-INV-05
export class InviteVersionConflictError extends ApplicationError {
  constructor() {
    super(
      'Este convite foi modificado simultaneamente por outra operação. Recarregue e tente novamente.',
      {
        code: 'INVITE_VERSION_CONFLICT',
        kind: 'CONFLICT',
      },
    );
  }
}

// Regra: FED-INV-05 (A12-05)
export class AlreadyHasStaffRoleError extends ApplicationError {
  constructor(
    message = 'Você já possui este papel administrativo ou superior nesta federação.',
  ) {
    super(message, {
      code: 'ALREADY_HAS_STAFF_ROLE',
      kind: 'CONFLICT',
    });
  }
}

export type InvalidInviteOperationCode =
  | 'CLUB_REQUIRED'
  | 'CLUB_NOT_FOUND'
  | 'CLUB_NOT_ALLOWED'
  | 'CLUB_ALREADY_OCCUPIED'
  | 'CLUB_ALREADY_HAS_ACTIVE_INVITE'
  | 'INVALID_STAFF_ROLE'
  | 'INVALID_MAX_USES'
  | 'INVALID_EXPIRY_HOURS';

export class InvalidInviteOperationError extends ApplicationError {
  constructor(
    message: string,
    code: InvalidInviteOperationCode,
    kind: ErrorKind = 'DOMAIN_RULE',
  ) {
    super(message, { code, kind });
  }
}
