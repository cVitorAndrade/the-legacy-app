import type { DraftRuleViolation } from '@repo/draft-core';
import {
  ApplicationError,
  ErrorKind,
} from 'src/shared/domain/errors/application.error';

export class DraftFederationNotFoundError extends ApplicationError {
  constructor() {
    super('Federação não encontrada.', {
      code: 'DRAFT_FEDERATION_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

export class DraftSeasonNotFoundError extends ApplicationError {
  constructor() {
    super('Temporada da federação não encontrada.', {
      code: 'DRAFT_SEASON_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

export class DraftRoomControlForbiddenError extends ApplicationError {
  constructor() {
    super(
      'Apenas organizadores (owner ou admin) podem controlar a Sala de Draft.',
      {
        code: 'DRAFT_CONTROL_FORBIDDEN',
        kind: 'FORBIDDEN',
      },
    );
  }
}

export class DraftClubActionForbiddenError extends ApplicationError {
  constructor() {
    super(
      'Você não tem permissão para executar escolhas, lances ou editar a fila deste clube.',
      {
        code: 'DRAFT_CLUB_ACTION_FORBIDDEN',
        kind: 'FORBIDDEN',
      },
    );
  }
}

export class DraftVacantClubsNotAllowedError extends ApplicationError {
  constructor(vacantClubs: Array<{ id: string; name: string }>) {
    super(
      `Existem ${vacantClubs.length} clube(s) sem técnico vinculado. Habilite a opção para iniciar com clubes vagos ou aguarde os vínculos antes de abrir o draft.`,
      {
        code: 'DRAFT_VACANT_CLUBS_NOT_ALLOWED',
        kind: 'DOMAIN_RULE',
        details: {
          vacantClubsCount: vacantClubs.length,
          vacantClubs,
        },
      },
    );
  }
}

export class DraftInvalidStateError extends ApplicationError {
  constructor(code: string, message: string, kind: ErrorKind = 'CONFLICT') {
    super(message, {
      code,
      kind,
    });
  }
}

export class DraftRuleValidationError extends ApplicationError {
  constructor(
    message: string,
    violations: readonly DraftRuleViolation[],
    code = 'DRAFT_VALIDATION_FAILED',
  ) {
    super(message, {
      code,
      kind: 'DOMAIN_RULE',
      details: {
        violations,
      },
    });
  }
}

export class DraftIdempotencyConflictError extends ApplicationError {
  constructor(idempotencyKey?: string) {
    super(
      'A chave de idempotência informada já foi utilizada com parâmetros diferentes.',
      {
        code: 'DRAFT_IDEMPOTENCY_CONFLICT',
        kind: 'CONFLICT',
        details: idempotencyKey ? { idempotencyKey } : undefined,
      },
    );
  }
}

export class DraftAuctionLotNotFoundError extends ApplicationError {
  constructor() {
    super('Nenhum lote de leilão de abertura está ativo nesta sala.', {
      code: 'DRAFT_AUCTION_LOT_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

export class DraftConflictError extends ApplicationError {
  constructor(message: string, code = 'DRAFT_CONFLICT') {
    super(message, {
      code,
      kind: 'CONFLICT',
    });
  }
}
