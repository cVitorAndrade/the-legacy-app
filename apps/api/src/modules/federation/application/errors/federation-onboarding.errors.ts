import {
  ApplicationError,
  ErrorKind,
} from 'src/shared/domain/errors/application.error';

// Regra: FED-MEM-03
export class ClubAlreadyClaimedError extends ApplicationError {
  constructor(clubName?: string) {
    super(
      clubName
        ? `${clubName} acabou de ser assumido por outro técnico. Escolha outro clube vago.`
        : 'Este clube já está sob o comando de outro técnico nesta federação.',
      {
        code: 'CLUB_ALREADY_CLAIMED',
        kind: 'CONFLICT',
      },
    );
  }
}

// Regra: FED-MEM-03, FED-MEM-04, FED-INV-02
export class MemberAlreadyHasClubError extends ApplicationError {
  constructor(
    message = 'Você já está vinculado a um clube nesta federação. Solicite troca ou liberação à comissão.',
  ) {
    super(message, {
      code: 'ALREADY_HAS_CLUB',
      kind: 'CONFLICT',
    });
  }
}

// Regra: FED-MEM-10
export class MemberHasNoClubError extends ApplicationError {
  constructor(message = 'Este membro não comanda nenhum clube no momento.') {
    super(message, {
      code: 'MEMBER_HAS_NO_CLUB',
      kind: 'DOMAIN_RULE',
    });
  }
}

// Regra: FED-INV-01, FED-MEM-03 (A12-04)
export class ClubReservedByInviteError extends ApplicationError {
  constructor(clubName?: string) {
    super(
      clubName
        ? `${clubName} está reservado por um convite direto ativo. Escolha outro clube vago.`
        : 'Este clube está reservado por um convite direto ativo no momento.',
      {
        code: 'CLUB_RESERVED_BY_INVITE',
        kind: 'CONFLICT',
      },
    );
  }
}

// Regra: A12-04 — controle otimista de concorrência em federation_members.version
export class MemberVersionConflictError extends ApplicationError {
  constructor() {
    super(
      'O estado deste membro foi atualizado simultaneamente por outra operação. Recarregue e tente novamente.',
      {
        code: 'MEMBER_VERSION_CONFLICT',
        kind: 'CONFLICT',
      },
    );
  }
}

// Regra: FED-MEM-03, FED-MEM-05, FED-MEM-10 (A12-04, A13-05, A13-12)
export class DraftInProgressError extends ApplicationError {
  constructor(
    message = 'Não é possível alterar vínculos de clubes enquanto a Sala de Draft ao vivo estiver em andamento ou pausada.',
  ) {
    super(message, {
      code: 'DRAFT_IN_PROGRESS',
      kind: 'CONFLICT',
    });
  }
}

// Regra: FED-MEM-10 (A12-04) — admin não pode desvincular o clube do fundador (owner)
export class CannotUnassignOwnerClubError extends ApplicationError {
  constructor() {
    super(
      'Apenas o próprio fundador (owner) pode desvincular o clube sob seu comando.',
      {
        code: 'CANNOT_UNASSIGN_OWNER_CLUB',
        kind: 'FORBIDDEN',
      },
    );
  }
}

export class MemberNotFoundError extends ApplicationError {
  constructor() {
    super('Membro não encontrado nesta federação.', {
      code: 'MEMBER_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

export class ActiveSeasonRequiredError extends ApplicationError {
  constructor() {
    super('Esta federação não possui temporada ativa no momento.', {
      code: 'NO_ACTIVE_SEASON',
      kind: 'DOMAIN_RULE',
    });
  }
}

export class OnboardingModeNotAllowedError extends ApplicationError {
  constructor(
    code: 'MODE_NOT_SELF_PICK' | 'MODE_NOT_ADMIN_ASSIGN' | 'MODE_NOT_CLUB_DRAW',
    message: string,
  ) {
    super(message, { code, kind: 'DOMAIN_RULE' });
  }
}

export class FederationJoinNotAllowedError extends ApplicationError {
  constructor(
    code:
      | 'FEDERATION_PRIVATE'
      | 'FEDERATION_REQUIRES_APPROVAL'
      | 'FEDERATION_IS_PUBLIC'
      | 'FEDERATION_FULL'
      | 'ALREADY_FEDERATION_MEMBER',
    message: string,
    kind: ErrorKind = 'DOMAIN_RULE',
  ) {
    super(message, { code, kind });
  }
}

// Regra: FED-MEM-12
export class JoinRequestConflictError extends ApplicationError {
  constructor() {
    super('Você já possui um pedido de entrada pendente para esta federação.', {
      code: 'JOIN_REQUEST_ALREADY_PENDING',
      kind: 'CONFLICT',
    });
  }
}

export class JoinRequestNotFoundError extends ApplicationError {
  constructor() {
    super('Pedido de entrada não encontrado nesta federação.', {
      code: 'JOIN_REQUEST_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

// Regra: FED-MEM-04, FED-MEM-12
export class PreferenceRequestConflictError extends ApplicationError {
  constructor() {
    super(
      'Você já possui uma solicitação de preferências pendente nesta temporada.',
      {
        code: 'PREFERENCE_REQUEST_ALREADY_PENDING',
        kind: 'CONFLICT',
      },
    );
  }
}

export class PreferenceRequestNotFoundError extends ApplicationError {
  constructor() {
    super('Solicitação de preferência de clube não encontrada.', {
      code: 'PREFERENCE_REQUEST_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

// Regra: FED-MEM-10
export class ClubChangeRequestConflictError extends ApplicationError {
  constructor() {
    super(
      'Você já possui uma solicitação de troca ou liberação de clube pendente nesta temporada.',
      {
        code: 'CLUB_CHANGE_REQUEST_ALREADY_PENDING',
        kind: 'CONFLICT',
      },
    );
  }
}

export class ClubChangeRequestNotFoundError extends ApplicationError {
  constructor() {
    super('Solicitação de troca ou liberação de clube não encontrada.', {
      code: 'CLUB_CHANGE_REQUEST_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

// Regra: FED-MEM-05
export class ClubDrawError extends ApplicationError {
  constructor(
    code:
      | 'CLUB_DRAW_ALREADY_LOCKED'
      | 'CLUB_DRAW_SESSION_CONFLICT'
      | 'CLUB_DRAW_LOBBY_ALREADY_OPEN'
      | 'CLUB_DRAW_NO_PARTICIPANTS'
      | 'CLUB_DRAW_NO_VACANT_CLUBS'
      | 'CLUB_DRAW_FINGERPRINT_MISMATCH'
      | 'CLUB_DRAW_SESSION_NOT_FOUND'
      | 'CLUB_DRAW_SINGLE_DIVISION_MODE_ONLY'
      | 'CLUB_DRAW_POT_OVERFLOW'
      | 'CLUB_DRAW_INVALID_POT_DIVISION'
      | 'CLUB_DRAW_PARTICIPANT_NOT_CHECKED_IN'
      | 'CLUB_DRAW_POT_REQUIRES_DIVISION_POTS',
    message: string,
    kind: ErrorKind = 'DOMAIN_RULE',
    details?: Record<string, unknown>,
  ) {
    super(message, { code, kind, ...(details ? { details } : {}) });
  }
}

// Regra: FED-MEM-06
export class WaitlistError extends ApplicationError {
  constructor(
    code:
      | 'WAITLIST_DISABLED'
      | 'WAITLIST_REQUIRES_FULL_FEDERATION'
      | 'WAITLIST_POSITION_CONFLICT'
      | 'WAITLIST_PRIORITY_BLOCKED'
      | 'WAITLIST_CONFLICTS_WITH_PREFERENCE',
    message: string,
    kind: ErrorKind = 'DOMAIN_RULE',
  ) {
    super(message, { code, kind });
  }
}

export class EnterWithoutClubNotAllowedError extends ApplicationError {
  constructor() {
    super(
      'Esta federação não permite navegação sem clube vinculado pela política atual.',
      {
        code: 'ENTER_WITHOUT_CLUB_NOT_ALLOWED',
        kind: 'DOMAIN_RULE',
      },
    );
  }
}
