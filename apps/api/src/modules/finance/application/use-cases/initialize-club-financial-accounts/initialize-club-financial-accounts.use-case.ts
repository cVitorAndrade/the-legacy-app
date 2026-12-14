import { Injectable } from '@nestjs/common';
import { ClubFinancialAccount } from 'src/modules/finance/domain/entities/club-financial-account.entity';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import { FinancialLedgerRepository } from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import { computeRequestPayloadHash } from 'src/modules/finance/domain/services/finance-policy.service';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { InvalidFinanceOperationError } from '../../errors/finance.errors';

export interface InitializeClubAccountItemInput {
  clubId: string;
  clubName: string;
  initialBudget: bigint;
}

export interface InitializeClubFinancialAccountsRequest {
  federationId: string;
  seasonId: string;
  seasonName: string;
  actorUserId?: string | null;
  clubs: InitializeClubAccountItemInput[];
}

export interface InitializeClubFinancialAccountsResponse {
  accountsCreated: number;
  openingEntriesCreated: number;
}

/**
 * Provisiona contas financeiras dos clubes e o lançamento inicial #1 (`opening_balance`).
 * Regra: FIN-LED-01, FIN-LED-04, FIN-LED-05, FIN-LED-06, FIN-LED-07.
 * Executado atomicamente dentro de transação (participa da transação CLS de deploy ou cria uma própria).
 */
@Injectable()
export class InitializeClubFinancialAccountsUseCase {
  constructor(
    private readonly accountRepository: ClubFinancialAccountRepository,
    private readonly ledgerRepository: FinancialLedgerRepository,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: InitializeClubFinancialAccountsRequest,
  ): Promise<InitializeClubFinancialAccountsResponse> {
    if (request.clubs.length === 0) {
      return { accountsCreated: 0, openingEntriesCreated: 0 };
    }

    for (const club of request.clubs) {
      if (club.initialBudget < 0n) {
        throw new InvalidFinanceOperationError(
          'INVALID_AMOUNT',
          `O orçamento inicial do clube "${club.clubName}" não pode ser negativo.`,
          { clubId: club.clubId },
        );
      }
    }

    return this.transactionManagerService.execute(async () => {
      const now = this.clock.now();
      const uniqueClubIds = Array.from(
        new Set(request.clubs.map((club) => club.clubId)),
      );
      const existingAccounts = await this.accountRepository.findManyByClubIds(
        request.federationId,
        uniqueClubIds,
      );
      const existingByClubId = new Set(
        existingAccounts.map((acc) => acc.clubId),
      );
      const seenClubIds = new Set<string>();

      const accountsToCreate: ClubFinancialAccount[] = [];
      const entriesToAppend: FinancialLedgerEntry[] = [];

      for (const club of request.clubs) {
        if (existingByClubId.has(club.clubId) || seenClubIds.has(club.clubId)) {
          continue;
        }
        seenClubIds.add(club.clubId);

        let account = ClubFinancialAccount.open({
          id: this.random.uuid(),
          federationId: request.federationId,
          clubId: club.clubId,
          createdAt: now,
        });

        if (club.initialBudget > 0n) {
          const idempotencyKey = `opening:${request.federationId}:${request.seasonId}:${club.clubId}`;
          const requestPayloadHash = computeRequestPayloadHash({
            operation: 'opening_balance',
            federationId: request.federationId,
            seasonId: request.seasonId,
            clubId: club.clubId,
            amount: club.initialBudget,
          });

          const entry = FinancialLedgerEntry.create({
            id: this.random.uuid(),
            federationId: request.federationId,
            clubId: club.clubId,
            seasonId: request.seasonId,
            sequence: 1,
            direction: 'credit',
            amount: club.initialBudget,
            category: 'opening_balance',
            description: `Orçamento inicial provisionado para ${club.clubName} (${request.seasonName}).`,
            causeRef: `season-opening:${request.seasonId}`,
            counterpartyLabel: 'Tesouraria da Federação',
            actorUserId: request.actorUserId ?? null,
            actorRole: 'system',
            idempotencyKey,
            requestPayloadHash,
            roundNumber: 0,
            metadata: {
              source: 'federation_deploy',
              seasonName: request.seasonName,
            },
            createdAt: now,
          });

          account = account.applyDelta({
            signedAmount: entry.signedAmount,
            escrowDelta: entry.escrowDelta,
            nextSequence: 1,
            nextRoundNumber: 0,
            updatedAt: now,
          });
          entriesToAppend.push(entry);
        }

        accountsToCreate.push(account);
      }

      if (accountsToCreate.length > 0) {
        await this.accountRepository.createMany(accountsToCreate);
      }
      if (entriesToAppend.length > 0) {
        await this.ledgerRepository.appendEntries(entriesToAppend);
      }

      return {
        accountsCreated: accountsToCreate.length,
        openingEntriesCreated: entriesToAppend.length,
      };
    });
  }
}
