import { Injectable } from '@nestjs/common';
import { ClubFinancialAccount } from 'src/modules/finance/domain/entities/club-financial-account.entity';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import {
  LedgerActorRole,
  MAX_IDEMPOTENCY_KEY_LENGTH,
  MIN_IDEMPOTENCY_KEY_LENGTH,
} from 'src/modules/finance/domain/enums/finance.enum';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { InvalidFinanceOperationError } from '../../errors/finance.errors';
import {
  PostLedgerEntriesUseCase,
  PostLedgerLineInput,
} from '../post-ledger-entries/post-ledger-entries.use-case';

export interface HoldEscrowRequest {
  federationId: string;
  seasonId: string;
  clubId: string;
  amount: bigint;
  minimumAvailableBalanceAfter: bigint;
  description: string;
  causeRef: string;
  counterpartyLabel: string;
  actorUserId: string | null;
  actorRole: LedgerActorRole;
  idempotencyKey: string;
  roundNumber?: number | null;
  metadata?: JsonObject;
}

export interface EscrowOperationResponse {
  idempotentHit: boolean;
  entry: FinancialLedgerEntry;
  account: ClubFinancialAccount;
}

export interface ReleaseEscrowRequest {
  federationId: string;
  seasonId: string;
  clubId: string;
  amount: bigint;
  description: string;
  causeRef: string;
  counterpartyLabel: string;
  actorUserId: string | null;
  actorRole: LedgerActorRole;
  idempotencyKey: string;
  roundNumber?: number | null;
  metadata?: JsonObject;
}

export interface TransferFundsRequest {
  federationId: string;
  seasonId: string;
  fromClubId: string;
  toClubId: string;
  amount: bigint;
  marketTaxAmount?: bigint;
  minimumFromAvailableBalanceAfter: bigint;
  fromDescription: string;
  toDescription: string;
  taxDescription?: string;
  causeRef: string;
  fromCounterpartyLabel: string;
  toCounterpartyLabel: string;
  actorUserId: string | null;
  actorRole: LedgerActorRole;
  idempotencyKey: string;
  roundNumber?: number | null;
  metadata?: JsonObject;
}

export interface TransferFundsResponse {
  idempotentHit: boolean;
  entries: FinancialLedgerEntry[];
  fromAccount: ClubFinancialAccount;
  toAccount: ClubFinancialAccount;
}

/**
 * Reserva valor em escrow para lance ativo em leilão.
 * Regra: FIN-ESC-01, FIN-LED-03, FIN-LED-04.
 */
@Injectable()
export class HoldEscrowUseCase {
  constructor(
    private readonly postLedgerEntriesUseCase: PostLedgerEntriesUseCase,
  ) {}

  async execute(request: HoldEscrowRequest): Promise<EscrowOperationResponse> {
    if (request.amount <= 0n) {
      throw new InvalidFinanceOperationError(
        'INVALID_AMOUNT',
        'O valor da reserva de escrow deve ser maior que zero.',
      );
    }

    const result = await this.postLedgerEntriesUseCase.execute({
      federationId: request.federationId,
      lines: [
        {
          clubId: request.clubId,
          seasonId: request.seasonId,
          direction: 'debit',
          amount: request.amount,
          escrowDelta: request.amount,
          category: 'escrow_hold',
          description: request.description,
          causeRef: request.causeRef,
          counterpartyLabel: request.counterpartyLabel,
          actorUserId: request.actorUserId,
          actorRole: request.actorRole,
          idempotencyKey: request.idempotencyKey,
          roundNumber: request.roundNumber ?? null,
          metadata: request.metadata,
          minimumAvailableBalanceAfter: request.minimumAvailableBalanceAfter,
          useInsufficientBalanceError: true,
        },
      ],
      audit: {
        action: 'FINANCE_ESCROW_HELD',
        entityType: 'club_financial_account',
        entityId: request.clubId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        metadata: {
          summary: request.description,
          causeRef: request.causeRef,
          amount: request.amount.toString(),
        },
      },
      outbox: {
        aggregateType: 'club_financial_account',
        aggregateId: request.clubId,
        eventType: 'finance.escrow_held',
        payload: {
          federationId: request.federationId,
          clubId: request.clubId,
          seasonId: request.seasonId,
          amount: request.amount.toString(),
          causeRef: request.causeRef,
        },
      },
    });

    return {
      idempotentHit: result.idempotentHit,
      entry: result.entries[0],
      account: result.accountsByClubId.get(request.clubId)!,
    };
  }
}

/**
 * Libera valor anteriormente reservado em escrow (lance superado ou leilão cancelado).
 * Regra: FIN-ESC-01, FIN-LED-03, FIN-LED-04.
 */
@Injectable()
export class ReleaseEscrowUseCase {
  constructor(
    private readonly postLedgerEntriesUseCase: PostLedgerEntriesUseCase,
  ) {}

  async execute(
    request: ReleaseEscrowRequest,
  ): Promise<EscrowOperationResponse> {
    if (request.amount <= 0n) {
      throw new InvalidFinanceOperationError(
        'INVALID_AMOUNT',
        'O valor da liberação de escrow deve ser maior que zero.',
      );
    }

    const result = await this.postLedgerEntriesUseCase.execute({
      federationId: request.federationId,
      lines: [
        {
          clubId: request.clubId,
          seasonId: request.seasonId,
          direction: 'credit',
          amount: request.amount,
          escrowDelta: -request.amount,
          category: 'escrow_release',
          description: request.description,
          causeRef: request.causeRef,
          counterpartyLabel: request.counterpartyLabel,
          actorUserId: request.actorUserId,
          actorRole: request.actorRole,
          idempotencyKey: request.idempotencyKey,
          roundNumber: request.roundNumber ?? null,
          metadata: request.metadata,
        },
      ],
      audit: {
        action: 'FINANCE_ESCROW_RELEASED',
        entityType: 'club_financial_account',
        entityId: request.clubId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        metadata: {
          summary: request.description,
          causeRef: request.causeRef,
          amount: request.amount.toString(),
        },
      },
      outbox: {
        aggregateType: 'club_financial_account',
        aggregateId: request.clubId,
        eventType: 'finance.escrow_released',
        payload: {
          federationId: request.federationId,
          clubId: request.clubId,
          seasonId: request.seasonId,
          amount: request.amount.toString(),
          causeRef: request.causeRef,
        },
      },
    });

    return {
      idempotentHit: result.idempotentHit,
      entry: result.entries[0],
      account: result.accountsByClubId.get(request.clubId)!,
    };
  }
}

/**
 * Transferência atômica entre dois clubes da mesma federação (débito comprador + crédito vendedor + taxa opcional).
 * Regra: FIN-LED-03, FIN-LED-04, consistencia-e-concorrencia.md (lock em ordem determinística de clubId).
 */
@Injectable()
export class TransferFundsUseCase {
  constructor(
    private readonly postLedgerEntriesUseCase: PostLedgerEntriesUseCase,
  ) {}

  async execute(request: TransferFundsRequest): Promise<TransferFundsResponse> {
    if (request.fromClubId === request.toClubId) {
      throw new InvalidFinanceOperationError(
        'INVALID_TRANSFER_CLUBS',
        'Clube de origem e destino da transferência devem ser distintos.',
      );
    }
    if (request.amount <= 0n) {
      throw new InvalidFinanceOperationError(
        'INVALID_AMOUNT',
        'O valor da transferência deve ser maior que zero.',
      );
    }

    const marketTaxAmount = request.marketTaxAmount ?? 0n;
    if (marketTaxAmount < 0n) {
      throw new InvalidFinanceOperationError(
        'INVALID_AMOUNT',
        'A taxa de mercado não pode ser negativa.',
      );
    }

    const baseKey = request.idempotencyKey.trim();
    const maxBaseKeyLength = MAX_IDEMPOTENCY_KEY_LENGTH - 4; // sufixos ':out', ':in', ':tax'
    if (
      baseKey.length < MIN_IDEMPOTENCY_KEY_LENGTH ||
      baseKey.length > maxBaseKeyLength
    ) {
      throw new InvalidFinanceOperationError(
        'INVALID_IDEMPOTENCY_KEY',
        `A chave de idempotência da transferência deve ter entre ${MIN_IDEMPOTENCY_KEY_LENGTH} e ${maxBaseKeyLength} caracteres.`,
      );
    }
    const lines: PostLedgerLineInput[] = [
      {
        clubId: request.fromClubId,
        seasonId: request.seasonId,
        direction: 'debit' as const,
        amount: request.amount,
        category: 'transfer_out' as const,
        description: request.fromDescription,
        causeRef: request.causeRef,
        counterpartyLabel: request.toCounterpartyLabel,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        idempotencyKey: `${baseKey}:out`,
        roundNumber: request.roundNumber ?? null,
        metadata: request.metadata,
        minimumAvailableBalanceAfter: request.minimumFromAvailableBalanceAfter,
        useInsufficientBalanceError: true,
      },
      {
        clubId: request.toClubId,
        seasonId: request.seasonId,
        direction: 'credit' as const,
        amount: request.amount,
        category: 'transfer_in' as const,
        description: request.toDescription,
        causeRef: request.causeRef,
        counterpartyLabel: request.fromCounterpartyLabel,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        idempotencyKey: `${baseKey}:in`,
        roundNumber: request.roundNumber ?? null,
        metadata: request.metadata,
      },
    ];

    if (marketTaxAmount > 0n) {
      lines.push({
        clubId: request.fromClubId,
        seasonId: request.seasonId,
        direction: 'debit' as const,
        amount: marketTaxAmount,
        category: 'market_tax' as const,
        description:
          request.taxDescription ??
          `Taxa de mercado referente a ${request.causeRef}.`,
        causeRef: request.causeRef,
        counterpartyLabel: 'Tesouraria da Federação',
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        idempotencyKey: `${baseKey}:tax`,
        roundNumber: request.roundNumber ?? null,
        metadata: request.metadata,
        minimumAvailableBalanceAfter: request.minimumFromAvailableBalanceAfter,
        useInsufficientBalanceError: true,
      });
    }

    const result = await this.postLedgerEntriesUseCase.execute({
      federationId: request.federationId,
      lines,
      payloadFingerprintSource: {
        operation: 'transfer_funds',
        federationId: request.federationId,
        seasonId: request.seasonId,
        fromClubId: request.fromClubId,
        toClubId: request.toClubId,
        amount: request.amount,
        marketTaxAmount,
        causeRef: request.causeRef,
      },
      audit: {
        action: 'FINANCE_TRANSFER_POSTED',
        entityType: 'club_financial_account',
        entityId: request.fromClubId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        metadata: {
          summary: `${request.fromCounterpartyLabel} -> ${request.toCounterpartyLabel} (${request.amount.toString()})`,
          fromClubId: request.fromClubId,
          toClubId: request.toClubId,
          amount: request.amount.toString(),
          marketTaxAmount: marketTaxAmount.toString(),
          causeRef: request.causeRef,
        },
      },
      outbox: {
        aggregateType: 'club_financial_account',
        aggregateId: request.fromClubId,
        eventType: 'finance.transfer_posted',
        payload: {
          federationId: request.federationId,
          seasonId: request.seasonId,
          fromClubId: request.fromClubId,
          toClubId: request.toClubId,
          amount: request.amount.toString(),
          marketTaxAmount: marketTaxAmount.toString(),
          causeRef: request.causeRef,
        },
      },
    });

    return {
      idempotentHit: result.idempotentHit,
      entries: result.entries,
      fromAccount: result.accountsByClubId.get(request.fromClubId)!,
      toAccount: result.accountsByClubId.get(request.toClubId)!,
    };
  }
}
