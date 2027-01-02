import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class MatchFederationNotFoundError extends ApplicationError {
  constructor() {
    super('Federação não encontrada.', {
      code: 'FEDERATION_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

export class MatchNotFoundError extends ApplicationError {
  constructor(matchId?: string) {
    super('Partida não encontrada nesta federação.', {
      code: 'MATCH_NOT_FOUND',
      kind: 'NOT_FOUND',
      details: matchId ? { matchId } : undefined,
    });
  }
}

export class MatchRoundNotFoundError extends ApplicationError {
  constructor(roundId?: string) {
    super('Rodada da competição não encontrada nesta federação.', {
      code: 'MATCH_ROUND_NOT_FOUND',
      kind: 'NOT_FOUND',
      details: roundId ? { roundId } : undefined,
    });
  }
}

export class MatchConflictNotFoundError extends ApplicationError {
  constructor(conflictId?: string) {
    super('Conflito de arbitragem não encontrado nesta federação.', {
      code: 'MATCH_CONFLICT_NOT_FOUND',
      kind: 'NOT_FOUND',
      details: conflictId ? { conflictId } : undefined,
    });
  }
}

export class MatchVersionConflictError extends ApplicationError {
  constructor(entity = 'partida') {
    super(
      `A ${entity} foi atualizada por outro usuário. Recarregue os dados mais recentes e tente novamente.`,
      {
        code: 'MATCH_VERSION_CONFLICT',
        kind: 'CONFLICT',
      },
    );
  }
}

export class MatchStatusInvalidError extends ApplicationError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, {
      code: 'MATCH_STATUS_INVALID',
      kind: 'DOMAIN_RULE',
      details,
    });
  }
}

export class MatchActionForbiddenError extends ApplicationError {
  constructor(
    message = 'Você não tem permissão para executar esta ação nesta partida.',
    details?: Record<string, unknown>,
  ) {
    super(message, {
      code: 'MATCH_FORBIDDEN',
      kind: 'FORBIDDEN',
      details,
    });
  }
}

export class MatchConflictOfInterestError extends ApplicationError {
  constructor(
    message = 'Conflito de interesse: você não pode arbitrar uma partida envolvendo o próprio clube.',
    details?: Record<string, unknown>,
  ) {
    super(message, {
      code: 'MATCH_CONFLICT_OF_INTEREST',
      kind: 'FORBIDDEN',
      details,
    });
  }
}

export class MatchScheduleOutOfWindowError extends ApplicationError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, {
      code: 'MATCH_SCHEDULE_OUT_OF_WINDOW',
      kind: 'DOMAIN_RULE',
      details,
    });
  }
}

export class MatchReportValidationFailedError extends ApplicationError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, {
      code: 'MATCH_REPORT_VALIDATION_FAILED',
      kind: 'DOMAIN_RULE',
      details,
    });
  }
}

export class MatchComplementAlreadySubmittedError extends ApplicationError {
  constructor() {
    super(
      'O complemento opcional desta partida já foi enviado uma vez e não pode ser repetido.',
      {
        code: 'MATCH_COMPLEMENT_ALREADY_SUBMITTED',
        kind: 'CONFLICT',
      },
    );
  }
}

export class MatchWalkoverForbiddenError extends ApplicationError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, {
      code: 'MATCH_WALKOVER_FORBIDDEN',
      kind: 'DOMAIN_RULE',
      details,
    });
  }
}

export class MatchRectificationForbiddenError extends ApplicationError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, {
      code: 'MATCH_RECTIFICATION_FORBIDDEN',
      kind: 'FORBIDDEN',
      details,
    });
  }
}

export class MatchSeasonReadOnlyError extends ApplicationError {
  constructor(
    message = 'A temporada está encerrada ou inativa; partidas não podem ser alteradas.',
    details?: Record<string, unknown>,
  ) {
    super(message, {
      code: 'MATCH_SEASON_READ_ONLY',
      kind: 'DOMAIN_RULE',
      details,
    });
  }
}

export class MatchRoundActionForbiddenError extends ApplicationError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, {
      code: 'MATCH_ROUND_ACTION_FORBIDDEN',
      kind: 'DOMAIN_RULE',
      details,
    });
  }
}

export class MatchConflictVerdictForbiddenError extends ApplicationError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, {
      code: 'MATCH_CONFLICT_VERDICT_FORBIDDEN',
      kind: 'FORBIDDEN',
      details,
    });
  }
}

export class MatchAttachmentInvalidError extends ApplicationError {
  constructor(
    message = 'Um ou mais anexos informados são inválidos, expirados ou não pertencem a esta partida.',
    details?: Record<string, unknown>,
  ) {
    super(message, {
      code: 'MATCH_ATTACHMENT_INVALID',
      kind: 'DOMAIN_RULE',
      details,
    });
  }
}

export class MatchIdempotencyConflictError extends ApplicationError {
  constructor(idempotencyKey?: string) {
    super(
      'Esta chave de idempotência já foi utilizada para outra operação de partida.',
      {
        code: 'MATCH_IDEMPOTENCY_CONFLICT',
        kind: 'CONFLICT',
        details: idempotencyKey ? { idempotencyKey } : undefined,
      },
    );
  }
}

export class MatchInvalidIdempotencyKeyError extends ApplicationError {
  constructor(message: string) {
    super(message, {
      code: 'INVALID_IDEMPOTENCY_KEY',
      kind: 'BAD_INPUT',
    });
  }
}
