import { DomainError } from 'src/shared/domain/errors/domain.error';

export interface ClubFinancialAccountProps {
  federationId: string;
  clubId: string;
  accountingBalance: bigint;
  availableBalance: bigint;
  escrowReserved: bigint;
  lastSequence: number;
  currentRoundNumber: number;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ApplyLedgerDeltaInput {
  signedAmount: bigint;
  escrowDelta: bigint;
  nextSequence: number;
  nextRoundNumber?: number;
  updatedAt: Date;
}

export interface ReconcileAccountInput {
  availableBalance: bigint;
  escrowReserved: bigint;
  lastSequence: number;
  updatedAt: Date;
}

/**
 * Projeção transacional reconciliável da conta financeira de um clube.
 * Regra: FIN-LED-05, FIN-LED-07, FIN-ESC-01, FIN-ROL-01.
 */
export class ClubFinancialAccount {
  public readonly id: string;
  private readonly props: ClubFinancialAccountProps;

  constructor(props: ClubFinancialAccountProps, id: string) {
    if (!id.trim()) {
      throw new DomainError(
        'Identificador da conta financeira é obrigatório.',
        {
          code: 'INVALID_ACCOUNT_ID',
          kind: 'DOMAIN_RULE',
        },
      );
    }
    if (!props.federationId.trim() || !props.clubId.trim()) {
      throw new DomainError(
        'federationId e clubId são obrigatórios para a conta financeira.',
        { code: 'INVALID_ACCOUNT_SCOPE', kind: 'DOMAIN_RULE' },
      );
    }
    // Regra: FIN-ESC-01 — reserva em escrow nunca pode ser negativa
    if (props.escrowReserved < 0n) {
      throw new DomainError(
        'A reserva em escrow da conta financeira não pode ser negativa.',
        { code: 'INSUFFICIENT_ESCROW_RESERVED', kind: 'DOMAIN_RULE' },
      );
    }
    // Regra: FIN-LED-05 — accountingBalance === availableBalance + escrowReserved
    if (
      props.accountingBalance !==
      props.availableBalance + props.escrowReserved
    ) {
      throw new DomainError(
        'Invariante contábil violado: accountingBalance deve ser igual a availableBalance + escrowReserved.',
        { code: 'ACCOUNT_BALANCE_INVARIANT_VIOLATION', kind: 'DOMAIN_RULE' },
      );
    }
    // Regra: FIN-LED-07 — sequence monotônico não negativo
    if (!Number.isSafeInteger(props.lastSequence) || props.lastSequence < 0) {
      throw new DomainError(
        'lastSequence deve ser um inteiro maior ou igual a zero.',
        { code: 'INVALID_LEDGER_SEQUENCE', kind: 'DOMAIN_RULE' },
      );
    }
    if (
      !Number.isSafeInteger(props.currentRoundNumber) ||
      props.currentRoundNumber < 0
    ) {
      throw new DomainError(
        'currentRoundNumber deve ser um inteiro maior ou igual a zero.',
        { code: 'INVALID_ROUND_NUMBER', kind: 'DOMAIN_RULE' },
      );
    }
    if (!Number.isSafeInteger(props.version) || props.version < 1) {
      throw new DomainError('version deve ser um inteiro maior ou igual a 1.', {
        code: 'INVALID_ACCOUNT_VERSION',
        kind: 'DOMAIN_RULE',
      });
    }

    this.id = id;
    this.props = { ...props };
  }

  static open(params: {
    id: string;
    federationId: string;
    clubId: string;
    createdAt: Date;
  }): ClubFinancialAccount {
    return new ClubFinancialAccount(
      {
        federationId: params.federationId,
        clubId: params.clubId,
        accountingBalance: 0n,
        availableBalance: 0n,
        escrowReserved: 0n,
        lastSequence: 0,
        currentRoundNumber: 0,
        version: 1,
        createdAt: params.createdAt,
        updatedAt: params.createdAt,
      },
      params.id,
    );
  }

  get federationId(): string {
    return this.props.federationId;
  }

  get clubId(): string {
    return this.props.clubId;
  }

  get accountingBalance(): bigint {
    return this.props.accountingBalance;
  }

  get availableBalance(): bigint {
    return this.props.availableBalance;
  }

  get escrowReserved(): bigint {
    return this.props.escrowReserved;
  }

  get lastSequence(): number {
    return this.props.lastSequence;
  }

  get currentRoundNumber(): number {
    return this.props.currentRoundNumber;
  }

  get version(): number {
    return this.props.version;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  applyDelta(input: ApplyLedgerDeltaInput): ClubFinancialAccount {
    if (input.nextSequence !== this.props.lastSequence + 1) {
      throw new DomainError(
        `Sequência fora de ordem: esperado ${this.props.lastSequence + 1}, recebido ${input.nextSequence}.`,
        { code: 'INVALID_LEDGER_SEQUENCE', kind: 'DOMAIN_RULE' },
      );
    }

    const nextAvailableBalance =
      this.props.availableBalance + input.signedAmount;
    const nextEscrowReserved = this.props.escrowReserved + input.escrowDelta;
    if (nextEscrowReserved < 0n) {
      throw new DomainError(
        'Não há saldo suficiente reservado em escrow para esta liberação/estorno.',
        { code: 'INSUFFICIENT_ESCROW_RESERVED', kind: 'DOMAIN_RULE' },
      );
    }

    const nextAccountingBalance = nextAvailableBalance + nextEscrowReserved;
    const nextRoundNumber =
      input.nextRoundNumber !== undefined
        ? Math.max(this.props.currentRoundNumber, input.nextRoundNumber)
        : this.props.currentRoundNumber;

    return new ClubFinancialAccount(
      {
        ...this.props,
        availableBalance: nextAvailableBalance,
        escrowReserved: nextEscrowReserved,
        accountingBalance: nextAccountingBalance,
        lastSequence: input.nextSequence,
        currentRoundNumber: nextRoundNumber,
        version: this.props.version + 1,
        updatedAt: input.updatedAt,
      },
      this.id,
    );
  }

  reconcile(input: ReconcileAccountInput): ClubFinancialAccount {
    return new ClubFinancialAccount(
      {
        ...this.props,
        availableBalance: input.availableBalance,
        escrowReserved: input.escrowReserved,
        accountingBalance: input.availableBalance + input.escrowReserved,
        lastSequence: input.lastSequence,
        version: this.props.version + 1,
        updatedAt: input.updatedAt,
      },
      this.id,
    );
  }
}
