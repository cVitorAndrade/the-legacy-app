import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import { FinancialLedgerRepository } from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import {
  computeReconciliationDiff,
  isTreasuryWriterRole,
  parseFederationFinancePolicy,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { ListFederationSeasonsUseCase } from 'src/modules/season/application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { selectActiveOrDraftSeason } from 'src/shared/domain/federation/federation-visibility.policy';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import {
  ClubFinancialAccountDto,
  SerializedReconciliationDiffDto,
  serializeClubFinancialAccount,
  serializeReconciliationDiff,
} from '../../dtos/finance-serialization.dto';
import {
  FinanceAccountNotFoundError,
  FinanceFederationNotFoundError,
  TreasuryRoleForbiddenError,
} from '../../errors/finance.errors';
import { FinanceFederationReadPort } from '../../ports/finance-federation-read.port';

export interface ReconcileClubAccountRequest {
  federationId: string;
  clubId: string;
  actorUserId: string;
  actorName: string;
  actorRole: FederationMemberRole;
  ipAddress?: string | null;
  repair?: boolean;
}

export interface ReconcileClubAccountResponse {
  repaired: boolean;
  diff: SerializedReconciliationDiffDto;
  account: ClubFinancialAccountDto;
}

/**
 * Reconcilia a projeção `club_financial_accounts` contra a soma autoritativa de `financial_ledger_entries`.
 * Regra: FIN-LED-05, FIN-AUT-01, PLT-AUD-01.
 */
@Injectable()
export class ReconcileClubAccountUseCase {
  constructor(
    private readonly financeFederationReadPort: FinanceFederationReadPort,
    private readonly listFederationSeasonsUseCase: ListFederationSeasonsUseCase,
    private readonly accountRepository: ClubFinancialAccountRepository,
    private readonly ledgerRepository: FinancialLedgerRepository,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
  ) {}

  async execute(
    request: ReconcileClubAccountRequest,
  ): Promise<ReconcileClubAccountResponse> {
    // Regra: FIN-AUT-01 — defesa em profundidade na camada de aplicação
    if (!isTreasuryWriterRole(request.actorRole)) {
      throw new TreasuryRoleForbiddenError();
    }

    const [meta, seasons] = await Promise.all([
      this.financeFederationReadPort.findFederationMeta(request.federationId),
      this.listFederationSeasonsUseCase.execute(request.federationId),
    ]);
    if (!meta) {
      throw new FinanceFederationNotFoundError();
    }
    const activeSeason = selectActiveOrDraftSeason(seasons);

    const policy = parseFederationFinancePolicy({
      federationId: request.federationId,
      currencySymbol: meta.currencySymbol,
      economyModel: meta.economyModel,
      financesConfig: activeSeason?.financesConfig ?? null,
      operationsConfig: activeSeason?.operationsConfig ?? null,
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

      const aggregate = await this.ledgerRepository.aggregateClubTotals(
        request.federationId,
        request.clubId,
      );
      const diff = computeReconciliationDiff(account, aggregate);

      let finalAccount = account;
      let repaired = false;

      if (!diff.isConsistent && request.repair === true) {
        const reconciled = account.reconcile({
          availableBalance: aggregate.availableBalance,
          escrowReserved: aggregate.escrowReserved,
          lastSequence: aggregate.lastSequence,
          updatedAt: this.clock.now(),
        });
        finalAccount = await this.accountRepository.save(reconciled);
        repaired = true;

        await this.recordAuditLogUseCase.execute({
          federationId: request.federationId,
          actorUserId: request.actorUserId,
          actorRole: request.actorRole,
          action: 'FINANCE_ACCOUNT_RECONCILED',
          entityType: 'club_financial_account',
          entityId: request.clubId,
          before: {
            availableBalance: account.availableBalance.toString(),
            escrowReserved: account.escrowReserved.toString(),
            accountingBalance: account.accountingBalance.toString(),
            lastSequence: account.lastSequence,
          },
          after: {
            availableBalance: finalAccount.availableBalance.toString(),
            escrowReserved: finalAccount.escrowReserved.toString(),
            accountingBalance: finalAccount.accountingBalance.toString(),
            lastSequence: finalAccount.lastSequence,
          },
          metadata: {
            actorName: request.actorName,
            repaired: true,
            summary: `Projeção financeira do clube reconciliada contra ${aggregate.entriesCount} lançamento(s) do ledger.`,
          },
          ipAddress: request.ipAddress ?? null,
        });
      }

      return {
        repaired,
        diff: serializeReconciliationDiff(diff),
        account: serializeClubFinancialAccount(finalAccount, policy),
      };
    });
  }
}
