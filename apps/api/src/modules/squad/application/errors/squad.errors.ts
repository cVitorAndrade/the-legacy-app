import { ApplicationError } from 'src/shared/domain/errors/application.error';
import { SquadTacticsViolation } from '../../domain/services/pes6-tactics.service';

export class SquadFederationNotFoundError extends ApplicationError {
  constructor() {
    super('Federação não encontrada ou sem acesso ao elenco.', {
      code: 'FEDERATION_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

export class SquadSeasonNotFoundError extends ApplicationError {
  constructor(seasonId?: string) {
    super('Nenhuma temporada encontrada para consulta de elenco e táticas.', {
      code: 'SQUAD_SEASON_NOT_FOUND',
      kind: 'NOT_FOUND',
      details: seasonId ? { seasonId } : undefined,
    });
  }
}

export class SquadClubNotFoundError extends ApplicationError {
  constructor(clubId?: string) {
    super('Clube não encontrado nesta temporada da federação.', {
      code: 'SQUAD_CLUB_NOT_FOUND',
      kind: 'NOT_FOUND',
      details: clubId ? { clubId } : undefined,
    });
  }
}

export class SquadPlayerNotFoundError extends ApplicationError {
  constructor(playerId?: string) {
    super('Jogador não encontrado no elenco atual deste clube.', {
      code: 'SQUAD_PLAYER_NOT_FOUND',
      kind: 'NOT_FOUND',
      details: playerId ? { playerId } : undefined,
    });
  }
}

/**
 * Regra: SQD-AUT-01 — apenas o técnico titular do clube ou owner/admin podem editar elenco e táticas.
 */
export class SquadEditForbiddenError extends ApplicationError {
  constructor() {
    super(
      'Apenas o técnico responsável por este clube ou proprietários/administradores da federação podem alterar elenco e táticas.',
      {
        code: 'SQUAD_EDIT_FORBIDDEN',
        kind: 'FORBIDDEN',
      },
    );
  }
}

export class SquadSeasonReadOnlyError extends ApplicationError {
  constructor() {
    super(
      'Esta temporada já foi encerrada e está em modo somente leitura para consulta histórica.',
      {
        code: 'SQUAD_SEASON_READ_ONLY',
        kind: 'DOMAIN_RULE',
      },
    );
  }
}

export class SquadDraftPendingError extends ApplicationError {
  constructor() {
    super(
      'O elenco ainda aguarda o sorteio/draft ao vivo ser concluído antes de configurar táticas ou escalação.',
      {
        code: 'SQUAD_DRAFT_PENDING',
        kind: 'DOMAIN_RULE',
      },
    );
  }
}

export class SquadInsufficientPlayersError extends ApplicationError {
  constructor(count: number) {
    super(
      `O clube possui apenas ${count} jogador(es) no elenco; o PES 6 exige no mínimo 11 atletas para configurar o plano tático.`,
      {
        code: 'SQUAD_INSUFFICIENT_PLAYERS',
        kind: 'DOMAIN_RULE',
        details: { count, minRequired: 11 },
      },
    );
  }
}

/**
 * Regra: SQD-TAC-01 — violação de invariante do bloco de 364 bytes do PES 6.
 */
export class SquadTacticsValidationError extends ApplicationError {
  constructor(violations: SquadTacticsViolation[]) {
    super(
      violations[0]?.message ??
        'A configuração tática informada viola invariantes do PES 6 (364B).',
      {
        code: 'INVALID_SQUAD_TACTICS_364B',
        kind: 'DOMAIN_RULE',
        details: { violations },
      },
    );
  }
}

export class SquadTacticsVersionConflictError extends ApplicationError {
  constructor(currentVersion?: number) {
    super(
      'O plano tático foi atualizado por outra sessão enquanto você editava. Recarregue a prancheta e tente novamente.',
      {
        code: 'SQUAD_TACTICS_VERSION_CONFLICT',
        kind: 'CONFLICT',
        details: currentVersion !== undefined ? { currentVersion } : undefined,
      },
    );
  }
}

export class InvalidShirtNumberError extends ApplicationError {
  constructor(shirtNumber: number) {
    super(
      `Número de camisa inválido (${shirtNumber}). O PES 6 aceita apenas inteiros de 1 a 99.`,
      {
        code: 'INVALID_SHIRT_NUMBER',
        kind: 'DOMAIN_RULE',
        details: { shirtNumber },
      },
    );
  }
}

export class InvalidTransferListingError extends ApplicationError {
  constructor(value: string) {
    super(
      `Status de vitrine inválido ("${value}"). Utilize none, for_sale ou for_loan.`,
      {
        code: 'INVALID_TRANSFER_LISTING',
        kind: 'DOMAIN_RULE',
        details: { value },
      },
    );
  }
}
