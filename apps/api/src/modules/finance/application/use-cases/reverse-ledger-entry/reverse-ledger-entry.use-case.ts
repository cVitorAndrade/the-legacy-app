import {
  MAX_SAFE_MONETARY_BIGINT,
  MIN_SAFE_MONETARY_BIGINT,
} from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { FindClubsByIdsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import {
  MAX_LEDGER_DESCRIPTION_LENGTH,
  MIN_LEDGER_DESCRIPTION_LENGTH,
  isManuallyReversibleCategory,
} from 'src/modules/finance/domain/enums/finance.enum';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import { FinancialLedgerRepository } from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import {
  computeRequestPayloadHash,
  isTreasuryWriterRole,
  parseFederationFinancePolicy,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { ListFederationSeasonsUseCase } from 'src/modules/season/application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { selectActiveOrDraftSeason } from 'src/shared/domain/federation/federation-visibility.policy';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import {
  ClubFinancialAccountDto,
  FinancialLedgerEntryDto,
  serializeClubFinancialAccount,
  serializeLedgerEntry,
} from '../../dtos/finance-serialization.dto';
import {
  ClubEconomyFrozenError,
  EconomyDisabledError,
  FinanceAccountNotFoundError,
  FinanceFederationNotFoundError,
  FinanceSeasonNotActiveError,
  FinanceSeasonNotFoundError,
  IdempotencyKeyConflictError,
  InsufficientEscrowReservedError,
  InvalidFinanceOperationError,
  LedgerEntryAlreadyReversedError,
  LedgerEntryNotFoundError,
  LedgerEntryNotReversibleError,
  MonetaryRangeOverflowError,
  TreasuryRoleForbiddenError,
} from '../../errors/finance.errors';
import { FinanceFederationReadPort } from '../../ports/finance-federation-read.port';

export interface ReverseLedgerEntryRequest {
  federationId: string;
  clubId: string;
  entryId: string;
  actorUserId: string;
  actorName: string;
  actorRole: FederationMemberRole;
  ipAddress?: string | null;
  reason: string;
  idempotencyKey?: string;
}

export interface ReverseLedgerEntryResponse {
  idempotentHit: boolean;
  entry: FinancialLedgerEntryDto;
  account: ClubFinancialAccountDto;
}

/**
 * Estorna um lançamento unilateral imutável criando lançamento compensatório `category = 'reversal'`.
 * Regras: FIN-LED-01, FIN-LED-02, FIN-LED-03, FIN-LED-04, FIN-LED-06, FED-MEM-07, FIN-AUT-01, PLT-AUD-01.
 */
@Injectable()
export class ReverseLedgerEntryUseCase {
  constructor(
    private readonly financeFederationReadPort: FinanceFederationReadPort,
    private readonly listFederationSeasonsUseCase: ListFederationSeasonsUseCase,
    private readonly findClubsByIdsUseCase: FindClubsByIdsUseCase,
    private readonly accountRepository: ClubFinancialAccountRepository,
    private readonly ledgerRepository: FinancialLedgerRepository,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: ReverseLedgerEntryRequest,
  ): Promise<ReverseLedgerEntryResponse> {
    // Regra: FIN-AUT-01 — defesa em profundidade na camada de aplicação
    if (!isTreasuryWriterRole(request.actorRole)) {
      throw new TreasuryRoleForbiddenError();
    }

    const trimmedReason = request.reason.trim();
    if (
      trimmedReason.length < MIN_LEDGER_DESCRIPTION_LENGTH ||
      trimmedReason.length > MAX_LEDGER_DESCRIPTION_LENGTH
    ) {
      throw new InvalidFinanceOperationError(
        'INVALID_REASON',
        `O motivo do estorno deve ter entre ${MIN_LEDGER_DESCRIPTION_LENGTH} e ${MAX_LEDGER_DESCRIPTION_LENGTH} caracteres.`,
      );
    }

    const [meta, seasons, foundClubs] = await Promise.all([
      this.financeFederationReadPort.findFederationMeta(request.federationId),
      this.listFederationSeasonsUseCase.execute(request.federationId),
      this.findClubsByIdsUseCase.execute(
        [request.federationId],
        [request.clubId],
      ),
    ]);
    if (!meta) {
      throw new FinanceFederationNotFoundError();
    }

    const activeSeason = selectActiveOrDraftSeason(seasons);
    if (!activeSeason) {
      throw new FinanceSeasonNotFoundError();
    }
    // Regra: FIN-LED-02 (A15-02) — bloqueia estornos manuais quando não há temporada aberta (status finished)
    if (activeSeason.status === 'finished') {
      throw new FinanceSeasonNotActiveError(
        'Não é permitido emitir estornos manuais em uma temporada encerrada.',
        { seasonId: activeSeason.id, status: activeSeason.status },
      );
    }

    const club = foundClubs.find((item) => item.id === request.clubId) ?? null;
    if (!club) {
      throw new FinanceAccountNotFoundError(request.clubId);
    }
    // Regra: FED-MEM-07 (A15-02) — bloqueia movimentações em clubes vagos com economia congelada
    if (club.isEconomyFrozen) {
      throw new ClubEconomyFrozenError(club.name);
    }

    const policy = parseFederationFinancePolicy({
      federationId: request.federationId,
      currencySymbol: meta.currencySymbol,
      economyModel: meta.economyModel,
      financesConfig: activeSeason.financesConfig,
      operationsConfig: activeSeason.operationsConfig,
    });
    if (!policy.economyEnabled) {
      throw new EconomyDisabledError(policy.disabledReason ?? undefined);
    }

    const seasonsById = new Map(seasons.map((season) => [season.id, season]));

    const explicitKey = request.idempotencyKey?.trim() || null;
    const idempotencyKey =
      explicitKey ??
      `reversal:${request.federationId}:${request.clubId}:${request.entryId}`;

    const requestPayloadHash = computeRequestPayloadHash({
      operation: 'reverse_ledger_entry',
      federationId: request.federationId,
      clubId: request.clubId,
      entryId: request.entryId,
      reason: trimmedReason,
    });

    return this.transactionManagerService.execute(async () => {
      const lockedAccounts = await this.accountRepository.lockAccountsForUpdate(
        request.federationId,
        [request.clubId],
      );
      const account = lockedAccounts[0];
      if (!account) {
        throw new FinanceAccountNotFoundError(request.clubId);
      }

      // Checa idempotência escopada por tenant antes do bloqueio de duplo estorno (FIN-LED-04, PLT-TEN-01)
      const existingByKey = await this.ledgerRepository.findByIdempotencyKey(
        request.federationId,
        idempotencyKey,
      );
      if (existingByKey) {
        const matchesExactPayload =
          existingByKey.federationId === request.federationId &&
          existingByKey.clubId === request.clubId &&
          existingByKey.requestPayloadHash === requestPayloadHash;

        if (!matchesExactPayload) {
          // Quando o chamador não informou chave explícita (chave sintética) e o lançamento já foi estornado,
          // devolve o erro de negócio específico ALREADY_REVERSED em vez de IDEMPOTENCY_KEY_CONFLICT.
          if (
            explicitKey === null &&
            existingByKey.federationId === request.federationId &&
            existingByKey.clubId === request.clubId &&
            existingByKey.reversedEntryId === request.entryId
          ) {
            throw new LedgerEntryAlreadyReversedError(request.entryId);
          }
          throw new IdempotencyKeyConflictError(idempotencyKey);
        }

        // Regra: FIN-LED-04 (A15-03) — replay idempotente devolve runningBalance histórico e autor original
        const [historicalRunningBalance, userNames] = await Promise.all([
          this.ledgerRepository.getRunningBalanceAtSequence(
            request.federationId,
            request.clubId,
            existingByKey.sequence,
          ),
          existingByKey.actorUserId
            ? this.financeFederationReadPort.findUserNamesByIds([
                existingByKey.actorUserId,
              ])
            : Promise.resolve(new Map<string, string>()),
        ]);
        const metaActor = existingByKey.metadata['actorName'];
        const originalActorName =
          (existingByKey.actorUserId
            ? userNames.get(existingByKey.actorUserId)
            : undefined) ??
          (typeof metaActor === 'string' && metaActor.trim().length > 0
            ? metaActor.trim()
            : 'Sistema The Legacy');

        return {
          idempotentHit: true,
          entry: serializeLedgerEntry({
            entry: existingByKey,
            runningBalance: historicalRunningBalance,
            isReversed: false,
            actorName: originalActorName,
          }),
          account: serializeClubFinancialAccount(account, policy),
        };
      }

      const originalEntry = await this.ledgerRepository.findById(
        request.federationId,
        request.entryId,
      );
      if (!originalEntry || originalEntry.clubId !== request.clubId) {
        throw new LedgerEntryNotFoundError(request.entryId);
      }

      // Regra: FIN-LED-02 (A15-02) — bloqueia estorno de lançamentos pertencentes a temporada encerrada
      const entrySeason = seasonsById.get(originalEntry.seasonId);
      if (entrySeason && entrySeason.status === 'finished') {
        throw new FinanceSeasonNotActiveError(
          'Não é permitido estornar lançamentos de uma temporada já encerrada.',
          {
            seasonId: entrySeason.id,
            entryId: originalEntry.id,
          },
        );
      }

      // Regra: FIN-LED-02 (A15-02) — estorno manual restrito estritamente às 10 categorias unilaterais
      if (!isManuallyReversibleCategory(originalEntry.category)) {
        throw new LedgerEntryNotReversibleError(originalEntry.category);
      }

      const existingReversal = await this.ledgerRepository.findReversalOf(
        request.federationId,
        originalEntry.id,
      );
      if (existingReversal) {
        throw new LedgerEntryAlreadyReversedError(originalEntry.id);
      }

      const reversedDirection =
        originalEntry.direction === 'credit' ? 'debit' : 'credit';
      const reversedEscrowDelta = -originalEntry.escrowDelta;

      if (account.escrowReserved + reversedEscrowDelta < 0n) {
        throw new InsufficientEscrowReservedError({
          clubId: request.clubId,
          escrowReserved: account.escrowReserved.toString(),
          requestedDelta: reversedEscrowDelta.toString(),
        });
      }

      const nextAvailable =
        account.availableBalance +
        (reversedDirection === 'credit'
          ? originalEntry.amount
          : -originalEntry.amount);
      const nextEscrow = account.escrowReserved + reversedEscrowDelta;
      const nextAccounting = nextAvailable + nextEscrow;
      if (
        nextAvailable < MIN_SAFE_MONETARY_BIGINT ||
        nextAvailable > MAX_SAFE_MONETARY_BIGINT ||
        nextAccounting < MIN_SAFE_MONETARY_BIGINT ||
        nextAccounting > MAX_SAFE_MONETARY_BIGINT ||
        nextEscrow > MAX_SAFE_MONETARY_BIGINT
      ) {
        throw new MonetaryRangeOverflowError(undefined, {
          clubId: request.clubId,
          nextAvailableBalance: nextAvailable.toString(),
          nextAccountingBalance: nextAccounting.toString(),
        });
      }

      const now = this.clock.now();
      const nextSequence = account.lastSequence + 1;
      const description =
        `Estorno #${originalEntry.sequence}: ${trimmedReason}`.slice(
          0,
          MAX_LEDGER_DESCRIPTION_LENGTH,
        );

      const reversalEntry = FinancialLedgerEntry.create({
        id: this.random.uuid(),
        federationId: request.federationId,
        clubId: request.clubId,
        seasonId: activeSeason.id,
        sequence: nextSequence,
        direction: reversedDirection,
        amount: originalEntry.amount,
        escrowDelta: reversedEscrowDelta,
        category: 'reversal',
        description,
        causeRef: `reversal:${originalEntry.id}`,
        counterpartyLabel: 'Tesouraria da Federação (Estorno)',
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        idempotencyKey,
        requestPayloadHash,
        reversedEntryId: originalEntry.id,
        roundNumber: originalEntry.roundNumber,
        metadata: {
          actorName: request.actorName,
          originalSequence: originalEntry.sequence,
          originalCategory: originalEntry.category,
          reason: trimmedReason,
        },
        createdAt: now,
      });

      const beforeSnapshot = {
        availableBalance: account.availableBalance.toString(),
        escrowReserved: account.escrowReserved.toString(),
        accountingBalance: account.accountingBalance.toString(),
        lastSequence: account.lastSequence,
      };

      const updatedAccount = account.applyDelta({
        signedAmount: reversalEntry.signedAmount,
        escrowDelta: reversalEntry.escrowDelta,
        nextSequence,
        updatedAt: now,
      });

      await this.ledgerRepository.appendEntries([reversalEntry]);
      const savedAccount = await this.accountRepository.save(updatedAccount);

      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'FINANCE_ENTRY_REVERSED',
        entityType: 'financial_ledger_entry',
        entityId: originalEntry.id,
        before: beforeSnapshot,
        after: {
          availableBalance: savedAccount.availableBalance.toString(),
          escrowReserved: savedAccount.escrowReserved.toString(),
          accountingBalance: savedAccount.accountingBalance.toString(),
          lastSequence: savedAccount.lastSequence,
        },
        metadata: {
          actorName: request.actorName,
          clubId: request.clubId,
          reversedEntryId: originalEntry.id,
          reversalEntryId: reversalEntry.id,
          reason: trimmedReason,
          summary: `Estorno do lançamento #${originalEntry.sequence} (${originalEntry.category}): ${trimmedReason}`,
        },
        ipAddress: request.ipAddress ?? null,
      });

      return {
        idempotentHit: false,
        entry: serializeLedgerEntry({
          entry: reversalEntry,
          runningBalance: savedAccount.availableBalance,
          isReversed: false,
          actorName: request.actorName,
        }),
        account: serializeClubFinancialAccount(savedAccount, policy),
      };
    });
  }
}
