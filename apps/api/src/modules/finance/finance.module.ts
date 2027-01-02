import { Module } from '@nestjs/common';
import { ClubModule } from 'src/modules/club/club.module';
import { CompetitionModule } from 'src/modules/competition/competition.module';
import { SeasonModule } from 'src/modules/season/season.module';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { FinanceFederationReadPort } from './application/ports/finance-federation-read.port';
import { BillPayrollRoundUseCase } from './application/use-cases/bill-payroll-round/bill-payroll-round.use-case';
import {
  HoldEscrowUseCase,
  ReleaseEscrowUseCase,
  TransferFundsUseCase,
} from './application/use-cases/escrow-and-transfer/escrow-and-transfer.use-case';
import { ExportClubFinanceLedgerCsvUseCase } from './application/use-cases/export-club-finance-ledger-csv/export-club-finance-ledger-csv.use-case';
import { GetClubFinanceLedgerUseCase } from './application/use-cases/get-club-finance-ledger/get-club-finance-ledger.use-case';
import { GetFederationFinancesOverviewUseCase } from './application/use-cases/get-federation-finances-overview/get-federation-finances-overview.use-case';
import { InitializeClubFinancialAccountsUseCase } from './application/use-cases/initialize-club-financial-accounts/initialize-club-financial-accounts.use-case';
import { ListFederationClubAccountsUseCase } from './application/use-cases/list-federation-club-accounts/list-federation-club-accounts.use-case';
import {
  ReverseMatchFinancialsUseCase,
  SettleMatchFinancialsUseCase,
} from './application/use-cases/match-financial-settlement/match-financial-settlement.use-case';
import { PostAdminAdjustmentUseCase } from './application/use-cases/post-admin-adjustment/post-admin-adjustment.use-case';
import { PostLedgerEntriesUseCase } from './application/use-cases/post-ledger-entries/post-ledger-entries.use-case';
import { ReconcileClubAccountUseCase } from './application/use-cases/reconcile-club-account/reconcile-club-account.use-case';
import { ReverseLedgerEntryUseCase } from './application/use-cases/reverse-ledger-entry/reverse-ledger-entry.use-case';
import { ClubFinancialAccountRepository } from './domain/repositories/club-financial-account.repository';
import { FinancialLedgerRepository } from './domain/repositories/financial-ledger.repository';
import { PrismaFinanceFederationReadAdapter } from './infrastructure/database/prisma/adapters/prisma-finance-federation-read.adapter';
import { PrismaClubFinancialAccountRepository } from './infrastructure/database/prisma/repositories/prisma-club-financial-account.repository';
import { PrismaFinancialLedgerRepository } from './infrastructure/database/prisma/repositories/prisma-financial-ledger.repository';
import { FederationFinancesController } from './infrastructure/http/controllers/federation-finances.controller';

@Module({
  imports: [DatabaseModule, SeasonModule, CompetitionModule, ClubModule],
  controllers: [FederationFinancesController],
  providers: [
    {
      provide: ClubFinancialAccountRepository,
      useClass: PrismaClubFinancialAccountRepository,
    },
    {
      provide: FinancialLedgerRepository,
      useClass: PrismaFinancialLedgerRepository,
    },
    {
      provide: FinanceFederationReadPort,
      useClass: PrismaFinanceFederationReadAdapter,
    },
    InitializeClubFinancialAccountsUseCase,
    ListFederationClubAccountsUseCase,
    PostLedgerEntriesUseCase,
    HoldEscrowUseCase,
    ReleaseEscrowUseCase,
    TransferFundsUseCase,
    PostAdminAdjustmentUseCase,
    ReverseLedgerEntryUseCase,
    BillPayrollRoundUseCase,
    SettleMatchFinancialsUseCase,
    ReverseMatchFinancialsUseCase,
    ReconcileClubAccountUseCase,
    GetFederationFinancesOverviewUseCase,
    GetClubFinanceLedgerUseCase,
    ExportClubFinanceLedgerCsvUseCase,
  ],
  exports: [
    InitializeClubFinancialAccountsUseCase,
    ListFederationClubAccountsUseCase,
    PostLedgerEntriesUseCase,
    HoldEscrowUseCase,
    ReleaseEscrowUseCase,
    TransferFundsUseCase,
    BillPayrollRoundUseCase,
    SettleMatchFinancialsUseCase,
    ReverseMatchFinancialsUseCase,
    ReconcileClubAccountUseCase,
  ],
})
export class FinanceModule {}
