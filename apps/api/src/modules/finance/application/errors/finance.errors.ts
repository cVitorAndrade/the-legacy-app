import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class FinanceAccountNotFoundError extends ApplicationError {
  constructor(clubId?: string) {
    super('Conta financeira do clube não encontrada nesta federação.', {
      code: 'FINANCE_ACCOUNT_NOT_FOUND',
      kind: 'NOT_FOUND',
      details: clubId ? { clubId } : undefined,
    });
  }
}

export class FinanceFederationNotFoundError extends ApplicationError {
  constructor() {
    super('Federação não encontrada ou sem acesso financeiro.', {
      code: 'FEDERATION_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

export class FinanceSeasonNotFoundError extends ApplicationError {
  constructor() {
    super('Nenhuma temporada ativa encontrada para operações financeiras.', {
      code: 'FINANCE_SEASON_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}

export class EconomyDisabledError extends ApplicationError {
  constructor(message?: string) {
    super(
      message ??
        'A economia desta federação está desativada para lançamentos financeiros.',
      {
        code: 'ECONOMY_DISABLED',
        kind: 'DOMAIN_RULE',
      },
    );
  }
}

export class ClubEconomyFrozenError extends ApplicationError {
  constructor(clubName?: string) {
    super(
      clubName
        ? `A economia de "${clubName}" está congelada enquanto o clube estiver sem técnico.`
        : 'A economia deste clube está congelada enquanto o clube estiver sem técnico.',
      {
        code: 'ECONOMY_FROZEN',
        kind: 'DOMAIN_RULE',
      },
    );
  }
}

export class ManualAdjustmentDisabledError extends ApplicationError {
  constructor() {
    super(
      'Lançamentos manuais pela administração estão desabilitados na política desta federação.',
      {
        code: 'MANUAL_ADJUSTMENT_DISABLED',
        kind: 'DOMAIN_RULE',
      },
    );
  }
}

export class NegativeBalanceLimitExceededError extends ApplicationError {
  constructor(message?: string, details?: Record<string, unknown>) {
    super(
      message ??
        'Operação bloqueada: o lançamento ultrapassa o limite de saldo negativo permitido.',
      {
        code: 'NEGATIVE_LIMIT_EXCEEDED',
        kind: 'DOMAIN_RULE',
        details,
      },
    );
  }
}

export class InsufficientAvailableBalanceError extends ApplicationError {
  constructor(details?: Record<string, unknown>) {
    super(
      'Saldo disponível insuficiente para concluir esta operação financeira.',
      {
        code: 'INSUFFICIENT_AVAILABLE_BALANCE',
        kind: 'DOMAIN_RULE',
        details,
      },
    );
  }
}

export class InsufficientEscrowReservedError extends ApplicationError {
  constructor(details?: Record<string, unknown>) {
    super(
      'Saldo reservado em escrow insuficiente para liberar ou estornar este valor.',
      {
        code: 'INSUFFICIENT_ESCROW_RESERVED',
        kind: 'DOMAIN_RULE',
        details,
      },
    );
  }
}

export class LedgerEntryNotFoundError extends ApplicationError {
  constructor(entryId?: string) {
    super('Lançamento financeiro não encontrado no extrato deste clube.', {
      code: 'ENTRY_NOT_FOUND',
      kind: 'NOT_FOUND',
      details: entryId ? { entryId } : undefined,
    });
  }
}

export class LedgerEntryNotReversibleError extends ApplicationError {
  constructor(category: string) {
    super(`Lançamentos da categoria "${category}" não podem ser estornados.`, {
      code: 'ENTRY_NOT_REVERSIBLE',
      kind: 'DOMAIN_RULE',
      details: { category },
    });
  }
}

export class LedgerEntryAlreadyReversedError extends ApplicationError {
  constructor(entryId?: string) {
    super('Este lançamento já possui um estorno registrado no ledger.', {
      code: 'ALREADY_REVERSED',
      kind: 'CONFLICT',
      details: entryId ? { entryId } : undefined,
    });
  }
}

export class IdempotencyKeyConflictError extends ApplicationError {
  constructor(idempotencyKey?: string) {
    super(
      'A chave de idempotência informada já foi utilizada com parâmetros divergentes.',
      {
        code: 'IDEMPOTENCY_KEY_CONFLICT',
        kind: 'CONFLICT',
        details: idempotencyKey ? { idempotencyKey } : undefined,
      },
    );
  }
}

export class LedgerVisibilityForbiddenError extends ApplicationError {
  constructor() {
    super(
      'A política desta federação restringe o extrato e o saldo de outros clubes apenas ao próprio técnico e à administração.',
      {
        code: 'FINANCE_VISIBILITY_RESTRICTED',
        kind: 'FORBIDDEN',
      },
    );
  }
}

/**
 * Regra: FIN-AUT-01 — escrita na tesouraria restrita a owner e admin da federação.
 */
export class TreasuryRoleForbiddenError extends ApplicationError {
  constructor() {
    super(
      'Apenas proprietários e administradores da federação podem executar operações de escrita na tesouraria.',
      {
        code: 'INSUFFICIENT_FEDERATION_ROLE',
        kind: 'FORBIDDEN',
      },
    );
  }
}

export class LedgerSequenceConflictError extends ApplicationError {
  constructor() {
    super(
      'Conflito concorrente de sequência no livro-razão. Repita a operação com a mesma chave de idempotência.',
      {
        code: 'LEDGER_SEQUENCE_CONFLICT',
        kind: 'CONFLICT',
      },
    );
  }
}

/**
 * Regra: consistencia-e-concorrencia.md / A15-12 — proteção contra Lost Update em club_financial_accounts.
 */
export class AccountVersionConflictError extends ApplicationError {
  constructor(clubId?: string) {
    super(
      'A conta financeira foi alterada concorrentemente. Recarregue e tente novamente.',
      {
        code: 'ACCOUNT_VERSION_CONFLICT',
        kind: 'CONFLICT',
        details: clubId ? { clubId } : undefined,
      },
    );
  }
}

/**
 * Regra: FIN-LED-03 / A15-06 — impede gravação que ultrapasse o intervalo seguro de inteiros JSON.
 */
export class MonetaryRangeOverflowError extends ApplicationError {
  constructor(message?: string, details?: Record<string, unknown>) {
    super(
      message ??
        'Operação bloqueada: o valor ou saldo resultante ultrapassa o limite monetário seguro permitido.',
      {
        code: 'MONETARY_RANGE_OVERFLOW',
        kind: 'DOMAIN_RULE',
        details,
      },
    );
  }
}

/**
 * Regra: FIN-SAL-01 / FIN-LED-02 (A15-02, A15-04) — bloqueia escritas em temporadas fora do estado permitido.
 */
export class FinanceSeasonNotActiveError extends ApplicationError {
  constructor(message?: string, details?: Record<string, unknown>) {
    super(
      message ??
        'Esta operação financeira exige que a temporada esteja em andamento (status active).',
      {
        code: 'FINANCE_SEASON_NOT_ACTIVE',
        kind: 'DOMAIN_RULE',
        details,
      },
    );
  }
}

export class PayrollAlreadyBilledError extends ApplicationError {
  constructor(message?: string, details?: Record<string, unknown>) {
    super(
      message ?? 'A folha salarial desta rodada já foi cobrada anteriormente.',
      {
        code: 'PAYROLL_ALREADY_BILLED',
        kind: 'CONFLICT',
        details,
      },
    );
  }
}

export class PayrollDisabledError extends ApplicationError {
  constructor() {
    super(
      'Salários e receita fixa por rodada estão desativados na política desta federação.',
      {
        code: 'SALARIES_DISABLED',
        kind: 'DOMAIN_RULE',
      },
    );
  }
}

export class InvalidFinanceOperationError extends ApplicationError {
  constructor(
    code:
      | 'INVALID_AMOUNT'
      | 'INVALID_REASON'
      | 'INVALID_CATEGORY'
      | 'INVALID_DIRECTION'
      | 'INVALID_ROUND_NUMBER'
      | 'INVALID_TRANSFER_CLUBS'
      | 'INVALID_IDEMPOTENCY_KEY'
      | 'INVALID_DIVISION_SCOPE',
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message, {
      code,
      kind: 'DOMAIN_RULE',
      details,
    });
  }
}
