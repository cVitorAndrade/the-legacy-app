import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';
import {
  LEDGER_ACTOR_ROLES,
  LEDGER_DIRECTIONS,
  LEDGER_ENTRY_CATEGORIES,
  LedgerActorRole,
  LedgerDirection,
  LedgerEntryCategory,
  MAX_CAUSE_REF_LENGTH,
  MAX_COUNTERPARTY_LABEL_LENGTH,
  MAX_IDEMPOTENCY_KEY_LENGTH,
  MAX_LEDGER_DESCRIPTION_LENGTH,
  MIN_IDEMPOTENCY_KEY_LENGTH,
} from '../enums/finance.enum';

export interface FinancialLedgerEntryProps {
  federationId: string;
  clubId: string;
  seasonId: string;
  sequence: number;
  direction: LedgerDirection;
  amount: bigint;
  signedAmount: bigint;
  escrowDelta: bigint;
  category: LedgerEntryCategory;
  description: string;
  causeRef: string;
  counterpartyLabel: string;
  actorUserId: string | null;
  actorRole: LedgerActorRole;
  idempotencyKey: string;
  requestPayloadHash: string;
  reversedEntryId: string | null;
  roundNumber: number | null;
  metadata: JsonObject;
  createdAt: Date;
}

export interface CreateFinancialLedgerEntryInput {
  id: string;
  federationId: string;
  clubId: string;
  seasonId: string;
  sequence: number;
  direction: LedgerDirection;
  amount: bigint;
  escrowDelta?: bigint;
  category: LedgerEntryCategory;
  description: string;
  causeRef: string;
  counterpartyLabel: string;
  actorUserId: string | null;
  actorRole: LedgerActorRole;
  idempotencyKey: string;
  requestPayloadHash: string;
  reversedEntryId?: string | null;
  roundNumber?: number | null;
  metadata?: JsonObject;
  createdAt: Date;
}

/**
 * Lançamento financeiro append-only imutável.
 * Regras: FIN-LED-01, FIN-LED-02, FIN-LED-03, FIN-LED-04, FIN-LED-07, FIN-ESC-01.
 */
export class FinancialLedgerEntry {
  public readonly id: string;
  private readonly props: FinancialLedgerEntryProps;

  constructor(props: FinancialLedgerEntryProps, id: string) {
    if (!id.trim()) {
      throw new DomainError('Identificador do lançamento é obrigatório.', {
        code: 'INVALID_ENTRY_ID',
        kind: 'DOMAIN_RULE',
      });
    }
    if (
      !props.federationId.trim() ||
      !props.clubId.trim() ||
      !props.seasonId.trim()
    ) {
      throw new DomainError(
        'federationId, clubId e seasonId são obrigatórios no lançamento.',
        { code: 'INVALID_ENTRY_SCOPE', kind: 'DOMAIN_RULE' },
      );
    }
    // Regra: FIN-LED-07 — sequence >= 1
    if (!Number.isSafeInteger(props.sequence) || props.sequence < 1) {
      throw new DomainError(
        'sequence do lançamento deve ser um inteiro maior ou igual a 1.',
        { code: 'INVALID_LEDGER_SEQUENCE', kind: 'DOMAIN_RULE' },
      );
    }
    // Regra: FIN-LED-03 — direction válido e amount > 0
    if (!LEDGER_DIRECTIONS.includes(props.direction)) {
      throw new DomainError(
        `Direção inválida no lançamento: "${props.direction}".`,
        {
          code: 'INVALID_DIRECTION',
          kind: 'DOMAIN_RULE',
        },
      );
    }
    if (props.amount <= 0n) {
      throw new DomainError(
        'O valor do lançamento financeiro deve ser estritamente positivo.',
        { code: 'INVALID_AMOUNT', kind: 'DOMAIN_RULE' },
      );
    }

    const expectedSignedAmount =
      props.direction === 'credit' ? props.amount : -props.amount;
    if (props.signedAmount !== expectedSignedAmount) {
      throw new DomainError(
        'Invariante violado: signedAmount não corresponde à direção e ao valor do lançamento.',
        { code: 'INVALID_SIGNED_AMOUNT', kind: 'DOMAIN_RULE' },
      );
    }

    if (!LEDGER_ENTRY_CATEGORIES.includes(props.category)) {
      throw new DomainError(
        `Categoria financeira inválida: "${props.category}".`,
        {
          code: 'INVALID_CATEGORY',
          kind: 'DOMAIN_RULE',
        },
      );
    }
    if (!LEDGER_ACTOR_ROLES.includes(props.actorRole)) {
      throw new DomainError(`Papel de ator inválido: "${props.actorRole}".`, {
        code: 'INVALID_ACTOR_ROLE',
        kind: 'DOMAIN_RULE',
      });
    }

    // Regra: FIN-LED-02 — estorno referencia exatamente um lançamento distinto
    if (props.category === 'reversal') {
      if (!props.reversedEntryId || !props.reversedEntryId.trim()) {
        throw new DomainError(
          'Lançamento de estorno deve referenciar reversedEntryId.',
          { code: 'INVALID_REVERSAL_REFERENCE', kind: 'DOMAIN_RULE' },
        );
      }
      if (props.reversedEntryId === id) {
        throw new DomainError('Um lançamento não pode estornar a si mesmo.', {
          code: 'INVALID_REVERSAL_REFERENCE',
          kind: 'DOMAIN_RULE',
        });
      }
    } else if (props.reversedEntryId !== null) {
      throw new DomainError(
        'reversedEntryId só é permitido em lançamentos da categoria reversal.',
        { code: 'INVALID_REVERSAL_REFERENCE', kind: 'DOMAIN_RULE' },
      );
    }

    // Regra: FIN-ESC-01 — coerência de escrowDelta por categoria
    if (props.category === 'escrow_hold') {
      if (props.direction !== 'debit' || props.escrowDelta !== props.amount) {
        throw new DomainError(
          'escrow_hold exige direction="debit" e escrowDelta=+amount.',
          { code: 'INVALID_ESCROW_DELTA', kind: 'DOMAIN_RULE' },
        );
      }
    } else if (props.category === 'escrow_release') {
      if (props.direction !== 'credit' || props.escrowDelta !== -props.amount) {
        throw new DomainError(
          'escrow_release exige direction="credit" e escrowDelta=-amount.',
          { code: 'INVALID_ESCROW_DELTA', kind: 'DOMAIN_RULE' },
        );
      }
    } else if (props.category === 'reversal') {
      if (
        props.escrowDelta !== 0n &&
        props.escrowDelta !== -expectedSignedAmount
      ) {
        throw new DomainError(
          'escrowDelta inválido em lançamento de estorno (esperado 0 ou -signedAmount).',
          { code: 'INVALID_ESCROW_DELTA', kind: 'DOMAIN_RULE' },
        );
      }
    } else if (props.escrowDelta !== 0n) {
      throw new DomainError(
        `Categoria "${props.category}" exige escrowDelta igual a zero.`,
        { code: 'INVALID_ESCROW_DELTA', kind: 'DOMAIN_RULE' },
      );
    }

    const trimmedDescription = props.description.trim();
    if (
      trimmedDescription.length < 1 ||
      trimmedDescription.length > MAX_LEDGER_DESCRIPTION_LENGTH
    ) {
      throw new DomainError(
        `A descrição do lançamento deve ter entre 1 e ${MAX_LEDGER_DESCRIPTION_LENGTH} caracteres.`,
        { code: 'INVALID_REASON', kind: 'DOMAIN_RULE' },
      );
    }

    const trimmedCauseRef = props.causeRef.trim();
    if (
      trimmedCauseRef.length < 1 ||
      trimmedCauseRef.length > MAX_CAUSE_REF_LENGTH
    ) {
      throw new DomainError(
        `causeRef do lançamento deve ter entre 1 e ${MAX_CAUSE_REF_LENGTH} caracteres.`,
        { code: 'INVALID_CAUSE_REF', kind: 'DOMAIN_RULE' },
      );
    }

    const trimmedCounterpartyLabel = props.counterpartyLabel.trim();
    if (
      trimmedCounterpartyLabel.length < 1 ||
      trimmedCounterpartyLabel.length > MAX_COUNTERPARTY_LABEL_LENGTH
    ) {
      throw new DomainError(
        `counterpartyLabel do lançamento deve ter entre 1 e ${MAX_COUNTERPARTY_LABEL_LENGTH} caracteres.`,
        { code: 'INVALID_COUNTERPARTY_LABEL', kind: 'DOMAIN_RULE' },
      );
    }

    const trimmedIdempotencyKey = props.idempotencyKey.trim();
    if (
      trimmedIdempotencyKey.length < MIN_IDEMPOTENCY_KEY_LENGTH ||
      trimmedIdempotencyKey.length > MAX_IDEMPOTENCY_KEY_LENGTH
    ) {
      throw new DomainError(
        `idempotencyKey deve ter entre ${MIN_IDEMPOTENCY_KEY_LENGTH} e ${MAX_IDEMPOTENCY_KEY_LENGTH} caracteres.`,
        { code: 'INVALID_IDEMPOTENCY_KEY', kind: 'DOMAIN_RULE' },
      );
    }

    if (
      props.roundNumber !== null &&
      (!Number.isSafeInteger(props.roundNumber) || props.roundNumber < 0)
    ) {
      throw new DomainError(
        'roundNumber deve ser um inteiro maior ou igual a zero.',
        { code: 'INVALID_ROUND_NUMBER', kind: 'DOMAIN_RULE' },
      );
    }

    this.id = id;
    this.props = {
      ...props,
      description: trimmedDescription,
      causeRef: trimmedCauseRef,
      counterpartyLabel: trimmedCounterpartyLabel,
      idempotencyKey: trimmedIdempotencyKey,
      metadata: { ...props.metadata },
    };
  }

  static create(input: CreateFinancialLedgerEntryInput): FinancialLedgerEntry {
    const signedAmount =
      input.direction === 'credit' ? input.amount : -input.amount;
    let escrowDelta = input.escrowDelta ?? 0n;
    if (input.escrowDelta === undefined) {
      if (input.category === 'escrow_hold') {
        escrowDelta = input.amount;
      } else if (input.category === 'escrow_release') {
        escrowDelta = -input.amount;
      }
    }

    return new FinancialLedgerEntry(
      {
        federationId: input.federationId,
        clubId: input.clubId,
        seasonId: input.seasonId,
        sequence: input.sequence,
        direction: input.direction,
        amount: input.amount,
        signedAmount,
        escrowDelta,
        category: input.category,
        description: input.description,
        causeRef: input.causeRef,
        counterpartyLabel: input.counterpartyLabel,
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        idempotencyKey: input.idempotencyKey,
        requestPayloadHash: input.requestPayloadHash,
        reversedEntryId: input.reversedEntryId ?? null,
        roundNumber: input.roundNumber ?? null,
        metadata: input.metadata ?? {},
        createdAt: input.createdAt,
      },
      input.id,
    );
  }

  get federationId(): string {
    return this.props.federationId;
  }

  get clubId(): string {
    return this.props.clubId;
  }

  get seasonId(): string {
    return this.props.seasonId;
  }

  get sequence(): number {
    return this.props.sequence;
  }

  get direction(): LedgerDirection {
    return this.props.direction;
  }

  get amount(): bigint {
    return this.props.amount;
  }

  get signedAmount(): bigint {
    return this.props.signedAmount;
  }

  get escrowDelta(): bigint {
    return this.props.escrowDelta;
  }

  get category(): LedgerEntryCategory {
    return this.props.category;
  }

  get description(): string {
    return this.props.description;
  }

  get causeRef(): string {
    return this.props.causeRef;
  }

  get counterpartyLabel(): string {
    return this.props.counterpartyLabel;
  }

  get actorUserId(): string | null {
    return this.props.actorUserId;
  }

  get actorRole(): LedgerActorRole {
    return this.props.actorRole;
  }

  get idempotencyKey(): string {
    return this.props.idempotencyKey;
  }

  get requestPayloadHash(): string {
    return this.props.requestPayloadHash;
  }

  get reversedEntryId(): string | null {
    return this.props.reversedEntryId;
  }

  get roundNumber(): number | null {
    return this.props.roundNumber;
  }

  get metadata(): JsonObject {
    return { ...this.props.metadata };
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }
}
