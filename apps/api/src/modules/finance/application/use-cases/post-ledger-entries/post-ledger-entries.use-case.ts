import {
  MAX_SAFE_MONETARY_BIGINT,
  MIN_SAFE_MONETARY_BIGINT,
} from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { ClubFinancialAccount } from 'src/modules/finance/domain/entities/club-financial-account.entity';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import {
  LedgerActorRole,
  LedgerDirection,
  LedgerEntryCategory,
  MAX_LEDGER_ENTRY_AMOUNT,
} from 'src/modules/finance/domain/enums/finance.enum';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import { FinancialLedgerRepository } from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import { computeRequestPayloadHash } from 'src/modules/finance/domain/services/finance-policy.service';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { JsonObject } from 'src/shared/domain/types/json.type';
import {
  FinanceAccountNotFoundError,
  IdempotencyKeyConflictError,
  InsufficientAvailableBalanceError,
  InsufficientEscrowReservedError,
  InvalidFinanceOperationError,
  MonetaryRangeOverflowError,
  NegativeBalanceLimitExceededError,
} from '../../errors/finance.errors';

export interface PostLedgerLineInput {
  clubId: string;
  seasonId: string;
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
  reversedEntryId?: string | null;
  roundNumber?: number | null;
  metadata?: JsonObject;
  /**
   * Piso mínimo permitido para availableBalance após este lançamento.
   * Quando undefined, não impõe piso (ex.: folha salarial obrigatória, multa ou estorno).
   */
  minimumAvailableBalanceAfter?: bigint;
  /**
   * Se verdadeiro e violar minimumAvailableBalanceAfter, usa erro INSUFFICIENT_AVAILABLE_BALANCE
   * (usado por escrow/transferências) em vez de NEGATIVE_LIMIT_EXCEEDED.
   */
  useInsufficientBalanceError?: boolean;
  /**
   * Quando informado, atualiza currentRoundNumber da conta se for maior.
   */
  advanceRoundNumberTo?: number;
}

export interface PostLedgerAuditSpec {
  action: string;
  entityType: string;
  entityId: string;
  actorUserId?: string | null;
  actorRole?: string | null;
  ipAddress?: string | null;
  metadata?: JsonObject;
}

export interface PostLedgerOutboxSpec {
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: JsonObject;
}

export interface PostLedgerEntriesRequest {
  federationId: string;
  lines: PostLedgerLineInput[];
  /**
   * Payload canônico opcional para o cálculo do requestPayloadHash.
   * Quando omitido, é derivado deterministicamente das linhas.
   */
  payloadFingerprintSource?: unknown;
  audit?: PostLedgerAuditSpec;
  outbox?: PostLedgerOutboxSpec;
}

export interface PostLedgerEntriesResponse {
  idempotentHit: boolean;
  entries: FinancialLedgerEntry[];
  accountsByClubId: Map<string, ClubFinancialAccount>;
}

/**
 * Núcleo transacional append-only do livro-razão financeiro.
 * Regras: FIN-LED-01, FIN-LED-03, FIN-LED-04, FIN-LED-05, FIN-LED-06, FIN-LED-07, FIN-ESC-01, PLT-AUD-01.
 *
 * Garantias:
 * - Adquire lock pessimista (`SELECT ... FOR UPDATE`) em ordem determinística de `clubId` (anti-deadlock).
 * - Checa idempotência por `idempotencyKey` + `requestPayloadHash` (hit idempotente vs 409 conflito).
 * - Atribui `sequence` monotônico contínuo por `clubId`.
 * - Atualiza `club_financial_accounts`, `audit_log` e `outbox_events` na mesma transação ACID.
 */
@Injectable()
export class PostLedgerEntriesUseCase {
  constructor(
    private readonly accountRepository: ClubFinancialAccountRepository,
    private readonly ledgerRepository: FinancialLedgerRepository,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: PostLedgerEntriesRequest,
  ): Promise<PostLedgerEntriesResponse> {
    if (request.lines.length === 0) {
      throw new InvalidFinanceOperationError(
        'INVALID_AMOUNT',
        'Pelo menos uma linha de lançamento é obrigatória.',
      );
    }

    const keys = request.lines.map((line) => line.idempotencyKey.trim());
    const uniqueKeys = new Set(keys);
    if (uniqueKeys.size !== keys.length) {
      throw new IdempotencyKeyConflictError();
    }

    const requestPayloadHash = computeRequestPayloadHash(
      request.payloadFingerprintSource ??
        request.lines.map((line) => ({
          clubId: line.clubId,
          seasonId: line.seasonId,
          direction: line.direction,
          amount: line.amount,
          escrowDelta: line.escrowDelta ?? null,
          category: line.category,
          causeRef: line.causeRef.trim(),
          reversedEntryId: line.reversedEntryId ?? null,
          roundNumber: line.roundNumber ?? null,
        })),
    );

    const uniqueSortedClubIds = Array.from(
      new Set(request.lines.map((line) => line.clubId)),
    ).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

    return this.transactionManagerService.execute(async () => {
      // 1) Lock pessimista em ordem lexicográfica determinística de clubId (anti-deadlock)
      const lockedAccounts = await this.accountRepository.lockAccountsForUpdate(
        request.federationId,
        uniqueSortedClubIds,
      );
      const accountsByClubId = new Map(
        lockedAccounts.map((account) => [account.clubId, account]),
      );

      for (const clubId of uniqueSortedClubIds) {
        if (!accountsByClubId.has(clubId)) {
          throw new FinanceAccountNotFoundError(clubId);
        }
      }

      // 2) Verificação de idempotência escopada por tenant (FIN-LED-04, PLT-TEN-01) dentro da seção crítica
      const existingEntries = await this.ledgerRepository.findByIdempotencyKeys(
        request.federationId,
        keys,
      );
      if (existingEntries.length > 0) {
        if (existingEntries.length !== keys.length) {
          throw new IdempotencyKeyConflictError(
            existingEntries[0]?.idempotencyKey,
          );
        }
        const existingByKey = new Map(
          existingEntries.map((entry) => [entry.idempotencyKey, entry]),
        );
        const orderedExisting: FinancialLedgerEntry[] = [];
        for (const key of keys) {
          const matched = existingByKey.get(key);
          if (
            !matched ||
            matched.federationId !== request.federationId ||
            matched.requestPayloadHash !== requestPayloadHash
          ) {
            throw new IdempotencyKeyConflictError(key);
          }
          orderedExisting.push(matched);
        }

        return {
          idempotentHit: true,
          entries: orderedExisting,
          accountsByClubId,
        };
      }

      // 3) Validação e construção das novas linhas + atualização de projeção
      const now = this.clock.now();
      const entriesToAppend: FinancialLedgerEntry[] = [];
      const mutatedClubIds = new Set<string>();
      const beforeSnapshots: Record<string, JsonObject> = {};

      for (const clubId of uniqueSortedClubIds) {
        const acc = accountsByClubId.get(clubId)!;
        beforeSnapshots[clubId] = {
          availableBalance: acc.availableBalance.toString(),
          escrowReserved: acc.escrowReserved.toString(),
          accountingBalance: acc.accountingBalance.toString(),
          lastSequence: acc.lastSequence,
        };
      }

      for (const line of request.lines) {
        if (line.amount <= 0n) {
          throw new InvalidFinanceOperationError(
            'INVALID_AMOUNT',
            'O valor do lançamento deve ser um inteiro positivo maior que zero.',
          );
        }
        // Regra: FIN-LED-03 (A15-06) — teto seguro de 1 trilhão por lançamento
        if (line.amount > MAX_LEDGER_ENTRY_AMOUNT) {
          throw new InvalidFinanceOperationError(
            'INVALID_AMOUNT',
            `O valor do lançamento excede o teto máximo permitido de ${MAX_LEDGER_ENTRY_AMOUNT.toString()}.`,
            { maxAmount: MAX_LEDGER_ENTRY_AMOUNT.toString() },
          );
        }

        const currentAccount = accountsByClubId.get(line.clubId)!;
        const nextSequence = currentAccount.lastSequence + 1;

        const entry = FinancialLedgerEntry.create({
          id: this.random.uuid(),
          federationId: request.federationId,
          clubId: line.clubId,
          seasonId: line.seasonId,
          sequence: nextSequence,
          direction: line.direction,
          amount: line.amount,
          escrowDelta: line.escrowDelta,
          category: line.category,
          description: line.description,
          causeRef: line.causeRef,
          counterpartyLabel: line.counterpartyLabel,
          actorUserId: line.actorUserId,
          actorRole: line.actorRole,
          idempotencyKey: line.idempotencyKey,
          requestPayloadHash,
          reversedEntryId: line.reversedEntryId ?? null,
          roundNumber: line.roundNumber ?? null,
          metadata: line.metadata ?? {},
          createdAt: now,
        });

        const nextAvailable =
          currentAccount.availableBalance + entry.signedAmount;
        const nextEscrow = currentAccount.escrowReserved + entry.escrowDelta;
        const nextAccounting = nextAvailable + nextEscrow;

        if (nextEscrow < 0n) {
          throw new InsufficientEscrowReservedError({
            clubId: line.clubId,
            escrowReserved: currentAccount.escrowReserved.toString(),
            requestedDelta: entry.escrowDelta.toString(),
          });
        }

        // Regra: FIN-LED-03 (A15-06) — impede que o saldo cumulativo exceda Number.MAX_SAFE_INTEGER antes de gravar
        if (
          nextAvailable < MIN_SAFE_MONETARY_BIGINT ||
          nextAvailable > MAX_SAFE_MONETARY_BIGINT ||
          nextAccounting < MIN_SAFE_MONETARY_BIGINT ||
          nextAccounting > MAX_SAFE_MONETARY_BIGINT ||
          nextEscrow > MAX_SAFE_MONETARY_BIGINT
        ) {
          throw new MonetaryRangeOverflowError(undefined, {
            clubId: line.clubId,
            nextAvailableBalance: nextAvailable.toString(),
            nextAccountingBalance: nextAccounting.toString(),
          });
        }

        if (
          line.minimumAvailableBalanceAfter !== undefined &&
          entry.signedAmount < 0n &&
          nextAvailable < line.minimumAvailableBalanceAfter
        ) {
          const details = {
            clubId: line.clubId,
            availableBalance: currentAccount.availableBalance.toString(),
            requestedDebit: entry.amount.toString(),
            minimumAllowed: line.minimumAvailableBalanceAfter.toString(),
          };
          if (line.useInsufficientBalanceError) {
            throw new InsufficientAvailableBalanceError(details);
          }
          throw new NegativeBalanceLimitExceededError(undefined, details);
        }

        const updatedAccount = currentAccount.applyDelta({
          signedAmount: entry.signedAmount,
          escrowDelta: entry.escrowDelta,
          nextSequence,
          nextRoundNumber: line.advanceRoundNumberTo,
          updatedAt: now,
        });

        accountsByClubId.set(line.clubId, updatedAccount);
        mutatedClubIds.add(line.clubId);
        entriesToAppend.push(entry);
      }

      // 4) Persistência append-only + atualização das projeções
      await this.ledgerRepository.appendEntries(entriesToAppend);

      for (const clubId of uniqueSortedClubIds) {
        if (!mutatedClubIds.has(clubId)) continue;
        const updated = accountsByClubId.get(clubId)!;
        const saved = await this.accountRepository.save(updated);
        accountsByClubId.set(clubId, saved);
      }

      // 5) Auditoria e Outbox transacionais (mesmo commit ACID)
      if (request.audit) {
        const afterSnapshots: Record<string, JsonObject> = {};
        for (const clubId of uniqueSortedClubIds) {
          const acc = accountsByClubId.get(clubId)!;
          afterSnapshots[clubId] = {
            availableBalance: acc.availableBalance.toString(),
            escrowReserved: acc.escrowReserved.toString(),
            accountingBalance: acc.accountingBalance.toString(),
            lastSequence: acc.lastSequence,
          };
        }

        await this.recordAuditLogUseCase.execute({
          federationId: request.federationId,
          actorUserId: request.audit.actorUserId ?? null,
          actorRole: request.audit.actorRole ?? null,
          action: request.audit.action,
          entityType: request.audit.entityType,
          entityId: request.audit.entityId,
          before: beforeSnapshots,
          after: afterSnapshots,
          metadata: {
            ...(request.audit.metadata ?? {}),
            postedEntryIds: entriesToAppend.map((entry) => entry.id),
          },
          ipAddress: request.audit.ipAddress ?? null,
        });
      }

      if (request.outbox) {
        await this.enqueueOutboxEventUseCase.execute({
          federationId: request.federationId,
          aggregateType: request.outbox.aggregateType,
          aggregateId: request.outbox.aggregateId,
          eventType: request.outbox.eventType,
          payload: {
            ...request.outbox.payload,
            postedEntryIds: entriesToAppend.map((entry) => entry.id),
          },
        });
      }

      return {
        idempotentHit: false,
        entries: entriesToAppend,
        accountsByClubId,
      };
    });
  }
}
