import {
  MAX_MONETARY_ENTRY_AMOUNT,
  MAX_SAFE_MONETARY_BIGINT,
} from '@repo/contracts';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  FindClubsByIdsUseCase,
  ListSeasonClubsUseCase,
  ListSeasonSquadPayrollUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { ClubFinancialAccount } from 'src/modules/finance/domain/entities/club-financial-account.entity';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import {
  LEDGER_ENTRY_CATEGORIES,
  MANUALLY_REVERSIBLE_CATEGORIES,
} from 'src/modules/finance/domain/enums/finance.enum';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import {
  FinanceCommandIdempotencyRecord,
  FinancialLedgerRepository,
  SeasonDivisionPayrollBillingRecord,
} from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { ListFederationSeasonsUseCase } from 'src/modules/season/application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import {
  ClubEconomyFrozenError,
  EconomyDisabledError,
  FinanceSeasonNotActiveError,
  IdempotencyKeyConflictError,
  InsufficientAvailableBalanceError,
  InsufficientEscrowReservedError,
  InvalidFinanceOperationError,
  LedgerEntryAlreadyReversedError,
  LedgerEntryNotFoundError,
  LedgerEntryNotReversibleError,
  ManualAdjustmentDisabledError,
  MonetaryRangeOverflowError,
  PayrollAlreadyBilledError,
  PayrollDisabledError,
  TreasuryRoleForbiddenError,
} from '../errors/finance.errors';
import {
  FinanceFederationMetaRecord,
  FinanceFederationReadPort,
} from '../ports/finance-federation-read.port';
import { BillPayrollRoundUseCase } from './bill-payroll-round/bill-payroll-round.use-case';
import {
  HoldEscrowUseCase,
  ReleaseEscrowUseCase,
  TransferFundsUseCase,
} from './escrow-and-transfer/escrow-and-transfer.use-case';
import { InitializeClubFinancialAccountsUseCase } from './initialize-club-financial-accounts/initialize-club-financial-accounts.use-case';
import { PostAdminAdjustmentUseCase } from './post-admin-adjustment/post-admin-adjustment.use-case';
import { PostLedgerEntriesUseCase } from './post-ledger-entries/post-ledger-entries.use-case';
import { ReconcileClubAccountUseCase } from './reconcile-club-account/reconcile-club-account.use-case';
import { ReverseLedgerEntryUseCase } from './reverse-ledger-entry/reverse-ledger-entry.use-case';

function createInMemoryFinanceHarness() {
  const now = new Date('2026-12-14T12:00:00.000Z');
  let seq = 0;
  const random: Random = {
    uuid: () => `fin-uuid-${++seq}`,
    next: () => 0,
    nextInt: (min) => min,
    createSeeded: jest.fn(),
  };
  const clock: Clock = { now: () => now, nowMs: () => now.getTime() };
  const tx: TransactionManagerService = {
    execute: async <T>(work: () => Promise<T>) => work(),
  };

  const accounts = new Map<string, ClubFinancialAccount>();
  const entries: FinancialLedgerEntry[] = [];
  const commandIdempotency = new Map<string, FinanceCommandIdempotencyRecord>();
  const divisionPayrollBillings: SeasonDivisionPayrollBillingRecord[] = [];
  const lockOrderCalls: string[][] = [];

  const accountRepository: ClubFinancialAccountRepository = {
    createMany: jest.fn((list: ClubFinancialAccount[]) => {
      for (const acc of list) {
        if (!accounts.has(acc.clubId)) {
          accounts.set(acc.clubId, acc);
        }
      }
      return Promise.resolve();
    }),
    findByClubId: jest.fn((fedId: string, clubId: string) => {
      const acc = accounts.get(clubId);
      return Promise.resolve(acc && acc.federationId === fedId ? acc : null);
    }),
    findManyByFederation: jest.fn((fedId: string) =>
      Promise.resolve(
        Array.from(accounts.values()).filter(
          (acc) => acc.federationId === fedId,
        ),
      ),
    ),
    findManyByClubIds: jest.fn((fedId: string, clubIds: string[]) =>
      Promise.resolve(
        clubIds
          .map((id) => accounts.get(id))
          .filter(
            (acc): acc is ClubFinancialAccount =>
              Boolean(acc) && acc!.federationId === fedId,
          ),
      ),
    ),
    lockAccountsForUpdate: jest.fn((fedId: string, clubIds: string[]) => {
      lockOrderCalls.push([...clubIds]);
      return Promise.resolve(
        clubIds
          .map((id) => accounts.get(id))
          .filter(
            (acc): acc is ClubFinancialAccount =>
              Boolean(acc) && acc!.federationId === fedId,
          ),
      );
    }),
    save: jest.fn((acc: ClubFinancialAccount) => {
      accounts.set(acc.clubId, acc);
      return Promise.resolve(acc);
    }),
  };

  const ledgerRepository: FinancialLedgerRepository = {
    appendEntries: jest.fn((list: FinancialLedgerEntry[]) => {
      entries.push(...list);
      return Promise.resolve();
    }),
    findById: jest.fn((fedId: string, entryId: string) =>
      Promise.resolve(
        entries.find(
          (item) => item.id === entryId && item.federationId === fedId,
        ) ?? null,
      ),
    ),
    findByIdempotencyKey: jest.fn((fedId: string, key: string) =>
      Promise.resolve(
        entries.find(
          (item) => item.federationId === fedId && item.idempotencyKey === key,
        ) ?? null,
      ),
    ),
    findByIdempotencyKeys: jest.fn((fedId: string, keys: string[]) => {
      const set = new Set(keys);
      return Promise.resolve(
        entries.filter(
          (item) => item.federationId === fedId && set.has(item.idempotencyKey),
        ),
      );
    }),
    findReversalOf: jest.fn((fedId: string, originalEntryId: string) =>
      Promise.resolve(
        entries.find(
          (item) =>
            item.federationId === fedId &&
            item.reversedEntryId === originalEntryId,
        ) ?? null,
      ),
    ),
    findActiveEntriesByCauseRef: jest.fn((fedId: string, causeRef: string) => {
      const reversedIds = new Set(
        entries
          .filter(
            (item) =>
              item.federationId === fedId && item.reversedEntryId !== null,
          )
          .map((item) => item.reversedEntryId as string),
      );
      return Promise.resolve(
        entries.filter(
          (item) =>
            item.federationId === fedId &&
            item.causeRef === causeRef &&
            item.category !== 'reversal' &&
            !reversedIds.has(item.id),
        ),
      );
    }),
    listByClub: jest.fn(({ federationId, clubId, seasonId }) =>
      Promise.resolve(
        entries
          .filter(
            (item) =>
              item.federationId === federationId &&
              item.clubId === clubId &&
              (!seasonId || item.seasonId === seasonId),
          )
          .sort((a, b) => a.sequence - b.sequence),
      ),
    ),
    findClubLedgerPage: jest.fn(),
    exportClubLedgerRows: jest.fn(),
    computeClubPeriodAnalytics: jest.fn(),
    getRunningBalanceAtSequence: jest.fn(
      (fedId: string, clubId: string, sequence: number) => {
        let sum = 0n;
        for (const item of entries) {
          if (
            item.federationId === fedId &&
            item.clubId === clubId &&
            item.sequence <= sequence
          ) {
            sum += item.signedAmount;
          }
        }
        return Promise.resolve(sum);
      },
    ),
    aggregateClubTotals: jest.fn((fedId: string, clubId: string) => {
      const clubEntries = entries.filter(
        (item) => item.federationId === fedId && item.clubId === clubId,
      );
      let availableBalance = 0n;
      let escrowReserved = 0n;
      let lastSequence = 0;
      for (const item of clubEntries) {
        availableBalance += item.signedAmount;
        escrowReserved += item.escrowDelta;
        if (item.sequence > lastSequence) lastSequence = item.sequence;
      }
      return Promise.resolve({
        availableBalance,
        escrowReserved,
        lastSequence,
        entriesCount: clubEntries.length,
      });
    }),
    acquireCommandIdempotencyLock: jest.fn().mockResolvedValue(undefined),
    findCommandIdempotency: jest.fn((fedId: string, key: string) =>
      Promise.resolve(commandIdempotency.get(`${fedId}:${key}`) ?? null),
    ),
    recordCommandIdempotency: jest.fn(
      (record: FinanceCommandIdempotencyRecord) => {
        const compositeKey = `${record.federationId}:${record.idempotencyKey}`;
        if (commandIdempotency.has(compositeKey)) {
          return Promise.reject(
            new IdempotencyKeyConflictError(record.idempotencyKey),
          );
        }
        commandIdempotency.set(compositeKey, record);
        return Promise.resolve();
      },
    ),
    tryRecordCommandIdempotency: jest.fn(
      (record: FinanceCommandIdempotencyRecord) => {
        const compositeKey = `${record.federationId}:${record.idempotencyKey}`;
        if (commandIdempotency.has(compositeKey)) {
          return Promise.resolve(false);
        }
        commandIdempotency.set(compositeKey, record);
        return Promise.resolve(true);
      },
    ),
    recordDivisionPayrollBilling: jest.fn(
      (record: SeasonDivisionPayrollBillingRecord) => {
        divisionPayrollBillings.push(record);
        return Promise.resolve();
      },
    ),
    findLastBilledRoundByDivision: jest.fn(
      (fedId: string, seasonId: string) => {
        const result = new Map<string, number>();
        for (const item of divisionPayrollBillings) {
          if (item.federationId === fedId && item.seasonId === seasonId) {
            const prev = result.get(item.divisionCompetitionId) ?? 0;
            if (item.roundNumber > prev) {
              result.set(item.divisionCompetitionId, item.roundNumber);
            }
          }
        }
        return Promise.resolve(result);
      },
    ),
    findClubLastBilledRoundBySeason: jest.fn(
      (fedId: string, seasonId: string, clubIds?: string[]) => {
        const clubSet = clubIds ? new Set(clubIds) : null;
        const result = new Map<string, number>();
        for (const entry of entries) {
          if (
            entry.federationId === fedId &&
            entry.seasonId === seasonId &&
            entry.roundNumber !== null &&
            (!clubSet || clubSet.has(entry.clubId))
          ) {
            const prev = result.get(entry.clubId) ?? 0;
            if (entry.roundNumber > prev) {
              result.set(entry.clubId, entry.roundNumber);
            }
          }
        }
        return Promise.resolve(result);
      },
    ),
  };

  const auditExecute = jest
    .fn()
    .mockResolvedValue({ id: 'aud-1', createdAt: now });
  const outboxExecute = jest.fn().mockResolvedValue({
    id: 'out-1',
    status: 'PENDING',
    availableAt: now,
    createdAt: now,
  });

  const postLedgerEntriesUseCase = new PostLedgerEntriesUseCase(
    accountRepository,
    ledgerRepository,
    { execute: auditExecute } as unknown as RecordAuditLogUseCase,
    { execute: outboxExecute } as unknown as EnqueueOutboxEventUseCase,
    tx,
    clock,
    random,
  );

  const initAccountsUseCase = new InitializeClubFinancialAccountsUseCase(
    accountRepository,
    ledgerRepository,
    tx,
    clock,
    random,
  );

  return {
    now,
    clock,
    random,
    tx,
    accounts,
    entries,
    commandIdempotency,
    divisionPayrollBillings,
    lockOrderCalls,
    accountRepository,
    ledgerRepository,
    auditExecute,
    outboxExecute,
    postLedgerEntriesUseCase,
    initAccountsUseCase,
  };
}

const DEFAULT_TEST_META: FinanceFederationMetaRecord = {
  id: 'fed-1',
  name: 'Liga Legacy',
  slug: 'liga-legacy',
  logoUrl: null,
  currencySymbol: '€',
  currencyPreset: 'EUR',
  economyModel: 'Ledger + Salários',
  patchUsed: 'PES 6',
  organizerName: 'Alex',
  timezone: 'America/Sao_Paulo',
  clubAssignmentMode: 'self_pick',
  hidePreDrawnRoster: false,
};

describe('Finance Write Use Cases (FIN-LED-01..07, FIN-ESC-01, FIN-SAL-01)', () => {
  it('FIN-LED-04 & FIN-LED-05 & FIN-LED-07: inicializa contas e lançamento #1 opening_balance de forma idempotente', async () => {
    const h = createInMemoryFinanceHarness();

    const first = await h.initAccountsUseCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      seasonName: 'Temporada 01',
      actorUserId: 'u-owner',
      clubs: [
        { clubId: 'club-a', clubName: 'Arsenal', initialBudget: 100_000_000n },
        { clubId: 'club-b', clubName: 'Chelsea', initialBudget: 0n },
      ],
    });
    expect(first).toEqual({ accountsCreated: 2, openingEntriesCreated: 1 });
    expect(h.accounts.get('club-a')?.availableBalance).toBe(100_000_000n);
    expect(h.accounts.get('club-a')?.lastSequence).toBe(1);
    expect(h.accounts.get('club-b')?.availableBalance).toBe(0n);
    expect(h.accounts.get('club-b')?.lastSequence).toBe(0);

    // Reexecução não duplica conta nem abertura
    const second = await h.initAccountsUseCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      seasonName: 'Temporada 01',
      clubs: [
        { clubId: 'club-a', clubName: 'Arsenal', initialBudget: 100_000_000n },
      ],
    });
    expect(second).toEqual({ accountsCreated: 0, openingEntriesCreated: 0 });

    // Deduplica clubId repetido na mesma chamada e rejeita orçamento negativo
    const dedup = await h.initAccountsUseCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      seasonName: 'Temporada 01',
      clubs: [
        { clubId: 'club-c', clubName: 'Inter', initialBudget: 10_000_000n },
        { clubId: 'club-c', clubName: 'Inter', initialBudget: 10_000_000n },
      ],
    });
    expect(dedup).toEqual({ accountsCreated: 1, openingEntriesCreated: 1 });

    await expect(
      h.initAccountsUseCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        seasonName: 'Temporada 01',
        clubs: [{ clubId: 'club-neg', clubName: 'Neg', initialBudget: -1n }],
      }),
    ).rejects.toBeInstanceOf(InvalidFinanceOperationError);
  });

  it('FIN-ESC-01 & FIN-LED-04 & consistencia-e-concorrencia: escrow hold/release e transferência multi-clube com lock ordenado, taxa e idempotência', async () => {
    const h = createInMemoryFinanceHarness();
    await h.initAccountsUseCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      seasonName: 'T1',
      clubs: [
        { clubId: 'club-z', clubName: 'Zebra FC', initialBudget: 50_000_000n },
        { clubId: 'club-a', clubName: 'Alpha FC', initialBudget: 20_000_000n },
      ],
    });

    const holdUc = new HoldEscrowUseCase(h.postLedgerEntriesUseCase);
    const releaseUc = new ReleaseEscrowUseCase(h.postLedgerEntriesUseCase);
    const transferUc = new TransferFundsUseCase(h.postLedgerEntriesUseCase);

    // Hold 15M em club-z -> disponível 35M, escrow 15M, contábil continua 50M
    const held = await holdUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-z',
      amount: 15_000_000n,
      minimumAvailableBalanceAfter: 0n,
      description: 'Lance leilão #1',
      causeRef: 'auction:1',
      counterpartyLabel: 'Escrow',
      actorUserId: 'u-1',
      actorRole: 'member',
      idempotencyKey: 'escrow-hold-1',
    });
    expect(held.idempotentHit).toBe(false);
    expect(held.account.availableBalance).toBe(35_000_000n);
    expect(held.account.escrowReserved).toBe(15_000_000n);
    expect(held.account.accountingBalance).toBe(50_000_000n);

    // Replay idempotente com mesmo payload retorna hit sem duplicar
    const heldReplay = await holdUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-z',
      amount: 15_000_000n,
      minimumAvailableBalanceAfter: 0n,
      description: 'Lance leilão #1',
      causeRef: 'auction:1',
      counterpartyLabel: 'Escrow',
      actorUserId: 'u-1',
      actorRole: 'member',
      idempotencyKey: 'escrow-hold-1',
    });
    expect(heldReplay.idempotentHit).toBe(true);
    expect(h.accounts.get('club-z')?.escrowReserved).toBe(15_000_000n);

    // Reuso da mesma chave com valor diferente -> IDEMPOTENCY_KEY_CONFLICT
    await expect(
      holdUc.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-z',
        amount: 20_000_000n,
        minimumAvailableBalanceAfter: 0n,
        description: 'Lance diferente',
        causeRef: 'auction:1',
        counterpartyLabel: 'Escrow',
        actorUserId: 'u-1',
        actorRole: 'member',
        idempotencyKey: 'escrow-hold-1',
      }),
    ).rejects.toBeInstanceOf(IdempotencyKeyConflictError);

    // FIN-LED-04 / PLT-TEN-01 (A15-03): mesma idempotencyKey em outra federação opera de forma isolada (sem colisão/oráculo cross-tenant)
    h.accounts.set(
      'club-other-fed',
      ClubFinancialAccount.open({
        id: 'acc-other-fed',
        federationId: 'fed-2',
        clubId: 'club-other-fed',
        createdAt: h.now,
      }).applyDelta({
        signedAmount: 50_000_000n,
        escrowDelta: 0n,
        nextSequence: 1,
        updatedAt: h.now,
      }),
    );
    const otherFedHeld = await holdUc.execute({
      federationId: 'fed-2',
      seasonId: 'season-other',
      clubId: 'club-other-fed',
      amount: 15_000_000n,
      minimumAvailableBalanceAfter: 0n,
      description: 'Mesma chave isolada em outro tenant',
      causeRef: 'auction:1',
      counterpartyLabel: 'Escrow',
      actorUserId: 'u-other',
      actorRole: 'member',
      idempotencyKey: 'escrow-hold-1',
    });
    expect(otherFedHeld.idempotentHit).toBe(false);
    expect(otherFedHeld.account.escrowReserved).toBe(15_000_000n);

    // Hold acima do disponível -> INSUFFICIENT_AVAILABLE_BALANCE
    await expect(
      holdUc.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-z',
        amount: 40_000_000n,
        minimumAvailableBalanceAfter: 0n,
        description: 'Sem caixa',
        causeRef: 'auction:2',
        counterpartyLabel: 'Escrow',
        actorUserId: 'u-1',
        actorRole: 'member',
        idempotencyKey: 'escrow-hold-2',
      }),
    ).rejects.toBeInstanceOf(InsufficientAvailableBalanceError);

    // Release acima do escrow -> INSUFFICIENT_ESCROW_RESERVED
    await expect(
      releaseUc.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-z',
        amount: 20_000_000n,
        description: 'Liberação excessiva',
        causeRef: 'auction:1',
        counterpartyLabel: 'Escrow',
        actorUserId: null,
        actorRole: 'system',
        idempotencyKey: 'escrow-rel-bad',
      }),
    ).rejects.toBeInstanceOf(InsufficientEscrowReservedError);

    // Release 15M -> volta para 50M disponível e 0 escrow
    const released = await releaseUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-z',
      amount: 15_000_000n,
      description: 'Lance superado',
      causeRef: 'auction:1',
      counterpartyLabel: 'Escrow',
      actorUserId: null,
      actorRole: 'system',
      idempotencyKey: 'escrow-rel-1',
    });
    expect(released.account.availableBalance).toBe(50_000_000n);
    expect(released.account.escrowReserved).toBe(0n);

    // Transferência de club-z -> club-a (deve travar ['club-a', 'club-z'] em ordem lexicográfica!)
    const transfer = await transferUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      fromClubId: 'club-z',
      toClubId: 'club-a',
      amount: 10_000_000n,
      marketTaxAmount: 500_000n,
      minimumFromAvailableBalanceAfter: 0n,
      fromDescription: 'Compra de craque',
      toDescription: 'Venda de craque',
      causeRef: 'transfer:1',
      fromCounterpartyLabel: 'Zebra FC',
      toCounterpartyLabel: 'Alpha FC',
      actorUserId: 'u-1',
      actorRole: 'owner',
      idempotencyKey: 'xfer-1',
    });
    expect(transfer.entries).toHaveLength(3);
    expect(transfer.fromAccount.availableBalance).toBe(39_500_000n);
    expect(transfer.toAccount.availableBalance).toBe(30_000_000n);
    expect(h.lockOrderCalls[h.lockOrderCalls.length - 1]).toEqual([
      'club-a',
      'club-z',
    ]);

    // Transferência para o mesmo clube rejeitada
    await expect(
      transferUc.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        fromClubId: 'club-a',
        toClubId: 'club-a',
        amount: 1_000_000n,
        minimumFromAvailableBalanceAfter: 0n,
        fromDescription: 'x',
        toDescription: 'y',
        causeRef: 'transfer:bad',
        fromCounterpartyLabel: 'A',
        toCounterpartyLabel: 'A',
        actorUserId: 'u-1',
        actorRole: 'owner',
        idempotencyKey: 'xfer-self',
      }),
    ).rejects.toBeInstanceOf(InvalidFinanceOperationError);
  });

  it('FIN-AUT-01, FIN-CAP-01, FIN-LED-02, FIN-LED-03 & FIN-LED-04 (A15-02, A15-03, A15-06, A15-12): PostAdminAdjustment (compulsório, direções estritas, teto 1T, anti-overflow, replay fiel) e ReverseLedgerEntry (10 unilaterais, bloqueio 10 acopladas, freeze, finished, zero outbox)', async () => {
    const h = createInMemoryFinanceHarness();
    await h.initAccountsUseCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      seasonName: 'T1',
      clubs: [
        { clubId: 'club-1', clubName: 'Arsenal', initialBudget: 10_000_000n },
        { clubId: 'club-2', clubName: 'Frozen FC', initialBudget: 10_000_000n },
      ],
    });

    const financesConfig: Record<string, unknown> = {
      negativeBalanceMode: 'block',
      manualAdminAdjustmentEnabled: true,
    };
    const fedReadPort: FinanceFederationReadPort = {
      findFederationMeta: jest.fn().mockResolvedValue(DEFAULT_TEST_META),
      listClubManagers: jest.fn().mockResolvedValue([]),
      findUserNamesByIds: jest
        .fn()
        .mockResolvedValue(new Map([['u-admin', 'Admin Original']])),
    };

    let currentSeasons = [
      {
        id: 'season-1',
        federationId: 'fed-1',
        number: 1,
        name: 'T1',
        status: 'active' as 'active' | 'draft' | 'finished',
        launchMode: 'active_season' as const,
        rulesVersion: 1,
        setupConfig: {},
        financesConfig,
        operationsConfig: {},
        draftConfig: {},
        createdAt: h.now,
      },
    ];
    const listSeasons = jest.fn(() => Promise.resolve(currentSeasons));

    const seasonClubs = [
      {
        id: 'club-1',
        federationId: 'fed-1',
        seasonId: 'season-1',
        divisionCompetitionId: 'div-1',
        optClubIndex: 0,
        name: 'Arsenal',
        abbreviation: 'ASN',
        logoUrl: null,
        primaryColor: null,
        secondaryColor: null,
        initialBudget: 10_000_000n,
        isEconomyFrozen: false,
        version: 1,
      },
      {
        id: 'club-2',
        federationId: 'fed-1',
        seasonId: 'season-1',
        divisionCompetitionId: 'div-1',
        optClubIndex: 1,
        name: 'Frozen FC',
        abbreviation: 'FRZ',
        logoUrl: null,
        primaryColor: null,
        secondaryColor: null,
        initialBudget: 10_000_000n,
        isEconomyFrozen: true,
        version: 1,
      },
    ];
    const listClubs = jest.fn().mockResolvedValue(seasonClubs);
    const findClubsByIds = jest.fn((_feds: string[], ids: string[]) =>
      Promise.resolve(seasonClubs.filter((club) => ids.includes(club.id))),
    );

    const adjUc = new PostAdminAdjustmentUseCase(
      fedReadPort,
      { execute: listSeasons } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonCompetitionsUseCase,
      { execute: listClubs } as unknown as ListSeasonClubsUseCase,
      h.postLedgerEntriesUseCase,
      h.ledgerRepository,
    );

    const revUc = new ReverseLedgerEntryUseCase(
      fedReadPort,
      { execute: listSeasons } as unknown as ListFederationSeasonsUseCase,
      { execute: findClubsByIds } as unknown as FindClubsByIdsUseCase,
      h.accountRepository,
      h.ledgerRepository,
      { execute: h.auditExecute } as unknown as RecordAuditLogUseCase,
      h.tx,
      h.clock,
      h.random,
    );

    // Clube congelado rejeitado
    await expect(
      adjUc.execute({
        federationId: 'fed-1',
        clubId: 'club-2',
        actorUserId: 'u-admin',
        actorName: 'Admin Original',
        actorRole: FederationMemberRole.ADMIN,
        direction: 'credit',
        category: 'admin_adjustment',
        amount: 1_000_000,
        description: 'Teste congelado',
        idempotencyKey: 'adj-frozen',
      }),
    ).rejects.toBeInstanceOf(ClubEconomyFrozenError);

    // A15-06: direções incoerentes por categoria são rejeitadas com INVALID_DIRECTION
    await expect(
      adjUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'u-admin',
        actorName: 'Admin Original',
        actorRole: FederationMemberRole.ADMIN,
        direction: 'credit',
        category: 'fine',
        amount: 1_000_000,
        description: 'Multa com crédito inválida',
        idempotencyKey: 'adj-fine-credit',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_DIRECTION' });

    for (const creditOnlyCategory of [
      'match_bonus',
      'season_prize',
      'cup_prize',
    ] as const) {
      await expect(
        adjUc.execute({
          federationId: 'fed-1',
          clubId: 'club-1',
          actorUserId: 'u-admin',
          actorName: 'Admin Original',
          actorRole: FederationMemberRole.ADMIN,
          direction: 'debit',
          category: creditOnlyCategory,
          amount: 1_000_000,
          description: 'Prêmio com débito inválido',
          idempotencyKey: `adj-bad-${creditOnlyCategory}`,
        }),
      ).rejects.toMatchObject({ code: 'INVALID_DIRECTION' });
    }

    // FIN-LED-03 (A15-06): teto seguro <= 1_000_000_000_000 por lançamento
    await expect(
      adjUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'u-admin',
        actorName: 'Admin Original',
        actorRole: FederationMemberRole.ADMIN,
        direction: 'credit',
        category: 'admin_adjustment',
        amount: Number(MAX_MONETARY_ENTRY_AMOUNT) + 1,
        description: 'Acima de 1 trilhão',
        idempotencyKey: 'adj-above-1t',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_AMOUNT' });

    // FIN-CAP-01 (A15-06 Decisão #2a): débito admin_adjustment é compulsório e incide mesmo sob negativeBalanceMode = 'block'
    const compulsoryDebit = await adjUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'u-admin',
      actorName: 'Admin Original',
      actorRole: FederationMemberRole.ADMIN,
      direction: 'debit',
      category: 'admin_adjustment',
      amount: 15_000_000,
      description: 'Ajuste corretivo compulsório',
      idempotencyKey: 'adj-compulsory-debit',
    });
    expect(compulsoryDebit.account.availableBalance).toBe(-5_000_000);
    // A15-12: zero eventos finance.* órfãos no outbox
    expect(h.outboxExecute).not.toHaveBeenCalled();

    // Segundo lançamento altera o saldo atual para +2M, permitindo testar replay idempotente histórico (A15-03)
    const bonusRes = await adjUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'u-admin',
      actorName: 'Admin Original',
      actorRole: FederationMemberRole.ADMIN,
      direction: 'credit',
      category: 'match_bonus',
      amount: 7_000_000,
      description: 'Bônus de vitória oficial',
      idempotencyKey: 'adj-bonus-1',
    });
    expect(bonusRes.account.availableBalance).toBe(2_000_000);

    // Estorna o débito compulsório (-15M) -> saldo volta para +17M
    const revCompulsory = await revUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      entryId: compulsoryDebit.entry.id,
      actorUserId: 'u-admin',
      actorName: 'Admin Original',
      actorRole: FederationMemberRole.OWNER,
      reason: 'Recurso aceito pela comissão',
      idempotencyKey: 'rev-comp-1',
    });
    expect(revCompulsory.entry.category).toBe('reversal');
    expect(revCompulsory.entry.reversedEntryId).toBe(compulsoryDebit.entry.id);
    expect(revCompulsory.account.availableBalance).toBe(17_000_000);
    expect(h.outboxExecute).not.toHaveBeenCalled();

    // A15-03: replay idempotente de PostAdminAdjustment devolve runningBalance HISTÓRICO (-5M, não +17M atual),
    // isReversed: true (pois já foi estornado!) e actorName original ('Admin Original', não 'Outro Reenviador')
    const adjReplay = await adjUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'u-other-admin',
      actorName: 'Outro Reenviador',
      actorRole: FederationMemberRole.OWNER,
      direction: 'debit',
      category: 'admin_adjustment',
      amount: 15_000_000,
      description: 'Ajuste corretivo compulsório',
      idempotencyKey: 'adj-compulsory-debit',
    });
    expect(adjReplay.idempotentHit).toBe(true);
    expect(adjReplay.entry.runningBalance).toBe(-5_000_000);
    expect(adjReplay.entry.isReversed).toBe(true);
    expect(adjReplay.entry.actorName).toBe('Admin Original');

    // Novo lançamento pós-estorno altera saldo para +20M -> replay idempotente do estorno mantém runningBalance histórico (+17M) e autor original
    await adjUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'u-admin',
      actorName: 'Admin Original',
      actorRole: FederationMemberRole.ADMIN,
      direction: 'credit',
      category: 'season_prize',
      amount: 3_000_000,
      description: 'Prêmio complementar',
      idempotencyKey: 'adj-prize-after-rev',
    });
    const revReplay = await revUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      entryId: compulsoryDebit.entry.id,
      actorUserId: 'u-other-admin',
      actorName: 'Outro Reenviador',
      actorRole: FederationMemberRole.OWNER,
      reason: 'Recurso aceito pela comissão',
      idempotencyKey: 'rev-comp-1',
    });
    expect(revReplay.idempotentHit).toBe(true);
    expect(revReplay.entry.runningBalance).toBe(17_000_000);
    expect(revReplay.entry.actorName).toBe('Admin Original');

    // Novo estorno com chave diferente -> ALREADY_REVERSED
    await expect(
      revUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        entryId: compulsoryDebit.entry.id,
        actorUserId: 'u-admin',
        actorName: 'Admin Original',
        actorRole: FederationMemberRole.OWNER,
        reason: 'Tentativa duplicada',
        idempotencyKey: 'rev-comp-2',
      }),
    ).rejects.toBeInstanceOf(LedgerEntryAlreadyReversedError);

    // FED-MEM-07 (A15-02): ReverseLedgerEntry bloqueia clubes com economia congelada
    await expect(
      revUc.execute({
        federationId: 'fed-1',
        clubId: 'club-2',
        entryId: bonusRes.entry.id,
        actorUserId: 'u-admin',
        actorName: 'Admin Original',
        actorRole: FederationMemberRole.OWNER,
        reason: 'Clube congelado bloqueado',
      }),
    ).rejects.toBeInstanceOf(ClubEconomyFrozenError);

    // Anti-IDOR: tentar estornar lançamento de outro clube não congelado falha com LedgerEntryNotFoundError
    seasonClubs[1].isEconomyFrozen = false;
    await expect(
      revUc.execute({
        federationId: 'fed-1',
        clubId: 'club-2',
        entryId: bonusRes.entry.id,
        actorUserId: 'u-admin',
        actorName: 'Admin Original',
        actorRole: FederationMemberRole.OWNER,
        reason: 'Cross club IDOR',
      }),
    ).rejects.toBeInstanceOf(LedgerEntryNotFoundError);
    seasonClubs[1].isEconomyFrozen = true;

    // FIN-LED-02 (A15-02): matriz completa das 20 categorias — 10 unilaterais permitidas e 10 acopladas bloqueadas
    const coupledCategories = LEDGER_ENTRY_CATEGORIES.filter(
      (cat) => !MANUALLY_REVERSIBLE_CATEGORIES.has(cat),
    );
    expect(coupledCategories).toHaveLength(10);
    expect(MANUALLY_REVERSIBLE_CATEGORIES.size).toBe(10);

    for (const cat of coupledCategories) {
      const syntheticId = `entry-coupled-${cat}`;
      const isReversalCat = cat === 'reversal';
      const direction =
        cat === 'escrow_hold'
          ? 'debit'
          : cat === 'escrow_release'
            ? 'credit'
            : 'credit';
      const escrowDelta =
        cat === 'escrow_hold'
          ? 1_000n
          : cat === 'escrow_release'
            ? -1_000n
            : 0n;
      h.entries.push(
        FinancialLedgerEntry.create({
          id: syntheticId,
          federationId: 'fed-1',
          clubId: 'club-1',
          seasonId: 'season-1',
          sequence: h.entries.length + 100,
          direction,
          amount: 1_000n,
          escrowDelta,
          category: cat,
          description: `Sintético ${cat}`,
          causeRef: `test:${cat}`,
          counterpartyLabel: 'Sistema',
          actorUserId: null,
          actorRole: 'system',
          idempotencyKey: `key-coupled-${cat}`,
          requestPayloadHash: 'h',
          reversedEntryId: isReversalCat ? bonusRes.entry.id : null,
          createdAt: h.now,
        }),
      );

      await expect(
        revUc.execute({
          federationId: 'fed-1',
          clubId: 'club-1',
          entryId: syntheticId,
          actorUserId: 'u-admin',
          actorName: 'Admin Original',
          actorRole: FederationMemberRole.OWNER,
          reason: `Estorno proibido ${cat}`,
          idempotencyKey: `rev-coupled-${cat}`,
        }),
      ).rejects.toBeInstanceOf(LedgerEntryNotReversibleError);
    }

    // Todas as 10 categorias unilaterais são aceitas no estorno manual (ex.: balance_cap_adjustment)
    const capAdjEntry = FinancialLedgerEntry.create({
      id: 'entry-unilateral-cap',
      federationId: 'fed-1',
      clubId: 'club-1',
      seasonId: 'season-1',
      sequence: 90,
      direction: 'debit',
      amount: 500_000n,
      category: 'balance_cap_adjustment',
      description: 'Corte de teto de caixa na virada',
      causeRef: 'rollover:cap:1',
      counterpartyLabel: 'Tesouraria',
      actorUserId: null,
      actorRole: 'system',
      idempotencyKey: 'key-cap-adj-1',
      requestPayloadHash: 'h-cap',
      createdAt: h.now,
    });
    h.entries.push(capAdjEntry);
    const revCapRes = await revUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      entryId: capAdjEntry.id,
      actorUserId: 'u-admin',
      actorName: 'Admin Original',
      actorRole: FederationMemberRole.OWNER,
      reason: 'Correção de corte na virada',
      idempotencyKey: 'rev-cap-1',
    });
    expect(revCapRes.entry.reversedEntryId).toBe(capAdjEntry.id);

    // FIN-LED-02 (A15-02): temporada encerrada ('finished') bloqueia estornos e ajustes manuais
    currentSeasons = [{ ...currentSeasons[0], status: 'finished' }];
    await expect(
      revUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        entryId: bonusRes.entry.id,
        actorUserId: 'u-admin',
        actorName: 'Admin Original',
        actorRole: FederationMemberRole.OWNER,
        reason: 'Temporada encerrada',
        idempotencyKey: 'rev-finished',
      }),
    ).rejects.toBeInstanceOf(FinanceSeasonNotActiveError);
    await expect(
      adjUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'u-admin',
        actorName: 'Admin Original',
        actorRole: FederationMemberRole.ADMIN,
        direction: 'credit',
        category: 'admin_adjustment',
        amount: 100_000,
        description: 'Temporada encerrada',
        idempotencyKey: 'adj-finished',
      }),
    ).rejects.toBeInstanceOf(FinanceSeasonNotActiveError);

    // Volta para active (nova temporada T2) e valida que reusar idempotencyKey da T1 em T2 gera 409 IDEMPOTENCY_KEY_CONFLICT (FIN-LED-04)
    currentSeasons = [
      { ...currentSeasons[0], id: 'season-2', number: 2, status: 'active' },
    ];
    await expect(
      adjUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'u-admin',
        actorName: 'Admin Original',
        actorRole: FederationMemberRole.ADMIN,
        direction: 'credit',
        category: 'match_bonus',
        amount: 7_000_000,
        description: 'Bônus de vitória oficial',
        idempotencyKey: 'adj-bonus-1',
      }),
    ).rejects.toBeInstanceOf(IdempotencyKeyConflictError);

    // Volta para season-1 active e valida bloqueio preventivo MONETARY_RANGE_OVERFLOW (FIN-LED-03, A15-06)
    currentSeasons = [
      { ...currentSeasons[0], id: 'season-1', number: 1, status: 'active' },
    ];
    const nearMaxAccount = new ClubFinancialAccount(
      {
        federationId: 'fed-1',
        clubId: 'club-1',
        accountingBalance: MAX_SAFE_MONETARY_BIGINT - 10n,
        availableBalance: MAX_SAFE_MONETARY_BIGINT - 10n,
        escrowReserved: 0n,
        lastSequence: 50,
        currentRoundNumber: 1,
        version: 50,
        createdAt: h.now,
        updatedAt: h.now,
      },
      h.accounts.get('club-1')!.id,
    );
    h.accounts.set('club-1', nearMaxAccount);
    const entriesBeforeOverflow = h.entries.length;
    await expect(
      adjUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'u-admin',
        actorName: 'Admin Original',
        actorRole: FederationMemberRole.ADMIN,
        direction: 'credit',
        category: 'admin_adjustment',
        amount: 100,
        description: 'Overflow preventivo',
        idempotencyKey: 'adj-overflow-prevent',
      }),
    ).rejects.toBeInstanceOf(MonetaryRangeOverflowError);
    expect(h.entries.length).toBe(entriesBeforeOverflow);

    // Política com ajuste manual desabilitado -> MANUAL_ADJUSTMENT_DISABLED
    financesConfig['manualAdminAdjustmentEnabled'] = false;
    await expect(
      adjUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'u-admin',
        actorName: 'Admin Original',
        actorRole: FederationMemberRole.ADMIN,
        direction: 'credit',
        category: 'admin_adjustment',
        amount: 100_000,
        description: 'Bloqueado por política',
        idempotencyKey: 'adj-disabled',
      }),
    ).rejects.toBeInstanceOf(ManualAdjustmentDisabledError);

    // Economia desativada -> ECONOMY_DISABLED
    financesConfig['economyEnabled'] = false;
    await expect(
      adjUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'u-admin',
        actorName: 'Admin Original',
        actorRole: FederationMemberRole.ADMIN,
        direction: 'credit',
        category: 'admin_adjustment',
        amount: 100_000,
        description: 'Sem economia',
        idempotencyKey: 'adj-no-eco',
      }),
    ).rejects.toBeInstanceOf(EconomyDisabledError);
  });

  it('FIN-SAL-01, FIN-CAP-01, FIN-LED-04 & FIN-LED-05 (A15-03, A15-04): BillPayrollRound por divisão, origin_club, multa somente em accountingBalance < 0, bloqueio em draft/finished e ReconcileClubAccount', async () => {
    const h = createInMemoryFinanceHarness();
    await h.initAccountsUseCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      seasonName: 'T1',
      clubs: [
        { clubId: 'club-1', clubName: 'Arsenal', initialBudget: 100_000n },
        { clubId: 'club-2', clubName: 'Frozen FC', initialBudget: 50_000_000n },
        {
          clubId: 'club-3',
          clubName: 'Serie B FC',
          initialBudget: 20_000_000n,
        },
      ],
    });

    // club-3 tem accountingBalance = +20M, escrowReserved = 20_500_000 -> availableBalance = -500k (mas patrimônio positivo!)
    // Em A15-04 Decisão #3 (FIN-CAP-01), NÃO deve levar multa de saldo negativo!
    const holdUc = new HoldEscrowUseCase(h.postLedgerEntriesUseCase);
    await holdUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-3',
      amount: 19_900_000n,
      minimumAvailableBalanceAfter: -10_000_000n,
      description: 'Escrow alto em leilão ativo',
      causeRef: 'auction:escrow-test',
      counterpartyLabel: 'Escrow',
      actorUserId: 'u-3',
      actorRole: 'member',
      idempotencyKey: 'hold-escrow-club-3',
    });

    const financesConfig: Record<string, unknown> = {
      salariesEnabled: true,
      salaryBillingCycle: 'per_closed_round',
      loanSalaryPayer: 'origin_club',
      fixedRoundRevenueEnabled: true,
      fixedRoundRevenueAmount: 200_000,
      salaryCapEnabled: true,
      salaryCapAmount: 300_000,
      salaryCapExceedAction: 'fine',
      salaryCapFineAmount: 150_000,
      negativeBalanceRoundFineEnabled: true,
      negativeBalanceRoundFineAmount: 50_000,
    };

    const fedReadPort: FinanceFederationReadPort = {
      findFederationMeta: jest.fn().mockResolvedValue(DEFAULT_TEST_META),
      listClubManagers: jest.fn().mockResolvedValue([]),
      findUserNamesByIds: jest.fn().mockResolvedValue(new Map()),
    };

    let currentSeasonStatus: 'active' | 'draft' | 'finished' = 'active';
    const listSeasons = jest.fn(() =>
      Promise.resolve([
        {
          id: 'season-1',
          federationId: 'fed-1',
          number: 1,
          name: 'Temporada 01',
          status: currentSeasonStatus,
          launchMode: 'active_season' as const,
          rulesVersion: 1,
          setupConfig: {},
          financesConfig,
          operationsConfig: {},
          draftConfig: {},
          createdAt: h.now,
        },
      ]),
    );

    const competitions = [
      {
        id: 'div-a',
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-a',
        sourceClientId: null,
        kind: 'league',
        category: null,
        name: 'Série A',
        acronym: 'SRA',
        color: '#9cff93',
        divisionLevel: 1,
        clubsCount: 20,
        format: 'points',
        matchFormat: 'round_trip' as const,
        totalRounds: 38,
        status: 'active',
      },
      {
        id: 'div-b',
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-b',
        sourceClientId: null,
        kind: 'league',
        category: null,
        name: 'Série B',
        acronym: 'SRB',
        color: '#7aa2f7',
        divisionLevel: 2,
        clubsCount: 10,
        format: 'points',
        matchFormat: 'round_trip' as const,
        totalRounds: 18,
        status: 'active',
      },
    ];

    const listPayrollExecute = jest.fn().mockResolvedValue([
      {
        clubId: 'club-1',
        playerId: 'p-1',
        shirtNumber: 10,
        name: 'Henry',
        registeredPosition: 'CF',
        overall: 93,
        age: 29,
        salary: 300_000n,
        acquiredPrice: 0n,
        isOnLoan: false,
        loanFromClubId: null,
        isPreAllocated: false,
        isLoanedOutByClub: false,
      },
      {
        // A15-04: atleta cedido pago pela origem (club-1) soma +100k -> total 400k > teto 300k
        clubId: 'club-1',
        playerId: 'p-loaned',
        shirtNumber: 19,
        name: 'Jovem Cedido',
        registeredPosition: 'CM',
        overall: 80,
        age: 20,
        salary: 100_000n,
        acquiredPrice: 0n,
        isOnLoan: true,
        loanFromClubId: 'club-1',
        isPreAllocated: false,
        isLoanedOutByClub: true,
      },
      {
        // Em club-3 (receptor), salário de 450k do clube + 100k do atleta recebido emprestado (excluído por origin_club!)
        clubId: 'club-3',
        playerId: 'p-3',
        shirtNumber: 9,
        name: 'Centroavante B',
        registeredPosition: 'CF',
        overall: 88,
        age: 26,
        salary: 450_000n,
        acquiredPrice: 0n,
        isOnLoan: false,
        loanFromClubId: null,
        isPreAllocated: false,
        isLoanedOutByClub: false,
      },
      {
        clubId: 'club-3',
        playerId: 'p-loaned',
        shirtNumber: 19,
        name: 'Jovem Cedido',
        registeredPosition: 'CM',
        overall: 80,
        age: 20,
        salary: 100_000n,
        acquiredPrice: 0n,
        isOnLoan: true,
        loanFromClubId: 'club-1',
        isPreAllocated: false,
        isLoanedOutByClub: false,
      },
    ]);

    const billUc = new BillPayrollRoundUseCase(
      fedReadPort,
      { execute: listSeasons } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue(competitions),
      } as unknown as ListSeasonCompetitionsUseCase,
      {
        execute: jest.fn().mockResolvedValue([
          {
            id: 'club-1',
            federationId: 'fed-1',
            seasonId: 'season-1',
            divisionCompetitionId: 'div-a',
            optClubIndex: 0,
            name: 'Arsenal',
            abbreviation: 'ASN',
            logoUrl: null,
            primaryColor: null,
            secondaryColor: null,
            initialBudget: 100_000n,
            isEconomyFrozen: false,
            version: 1,
          },
          {
            id: 'club-2',
            federationId: 'fed-1',
            seasonId: 'season-1',
            divisionCompetitionId: 'div-a',
            optClubIndex: 1,
            name: 'Frozen FC',
            abbreviation: 'FRZ',
            logoUrl: null,
            primaryColor: null,
            secondaryColor: null,
            initialBudget: 50_000_000n,
            isEconomyFrozen: true,
            version: 1,
          },
          {
            id: 'club-3',
            federationId: 'fed-1',
            seasonId: 'season-1',
            divisionCompetitionId: 'div-b',
            optClubIndex: 2,
            name: 'Serie B FC',
            abbreviation: 'SRB',
            logoUrl: null,
            primaryColor: null,
            secondaryColor: null,
            initialBudget: 20_000_000n,
            isEconomyFrozen: false,
            version: 1,
          },
        ]),
      } as unknown as ListSeasonClubsUseCase,
      {
        execute: listPayrollExecute,
      } as unknown as ListSeasonSquadPayrollUseCase,
      h.accountRepository,
      h.ledgerRepository,
      { execute: h.auditExecute } as unknown as RecordAuditLogUseCase,
      h.tx,
      h.clock,
      h.random,
    );

    // A15-04: bloqueia cobrança enquanto temporada estiver em 'draft'
    currentSeasonStatus = 'draft';
    await expect(
      billUc.execute({
        federationId: 'fed-1',
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        roundNumber: 1,
      }),
    ).rejects.toBeInstanceOf(FinanceSeasonNotActiveError);
    currentSeasonStatus = 'active';

    // A15-04: valida roundNumber contra totalRounds da divisão (div-b tem 18 -> rodada 19 falha!)
    await expect(
      billUc.execute({
        federationId: 'fed-1',
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        roundNumber: 19,
        divisionCompetitionId: 'div-b',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_ROUND_NUMBER' });

    // Divisão inexistente -> INVALID_DIVISION_SCOPE
    await expect(
      billUc.execute({
        federationId: 'fed-1',
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        roundNumber: 1,
        divisionCompetitionId: 'div-ghost',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_DIVISION_SCOPE' });

    // Cobrança em lote R1 em todas as divisões (div-a + div-b)
    const billed = await billUc.execute({
      federationId: 'fed-1',
      actorUserId: 'u-owner',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      roundNumber: 1,
      clientIdempotencyKey: 'batch-r1',
    });

    expect(listPayrollExecute).toHaveBeenCalledWith(
      'fed-1',
      'season-1',
      ['club-1', 'club-3'],
      { includeLoanedOutByOriginClub: true },
    );
    // club-1: 100k + 200k (cota) - 400k (300k + 100k cedido na origem!) - 150k (cap fine) - 50k (neg fine pois accounting = -250k < 0) = -300k
    expect(billed.billedClubsCount).toBe(2);
    expect(billed.skippedFrozenClubsCount).toBe(1);
    expect(billed.billedDivisionIds).toEqual(['div-a', 'div-b']);
    expect(h.accounts.get('club-1')?.availableBalance).toBe(-300_000n);
    // club-3: disponível era +100k, accounting era +20M (19.9M em escrow); +200k - 450k (sem o emprestado recebido!) - 150k (cap) = -300k available, mas accounting = +19.6M > 0 -> SEM multa negativa!
    const club3Res = billed.clubs.find((c) => c.clubId === 'club-3')!;
    expect(club3Res.postedEntryIds).toHaveLength(3); // cota + folha + cap_fine (ZERO negative_fine!)
    expect(h.accounts.get('club-3')?.availableBalance).toBe(-300_000n);
    expect(h.accounts.get('club-3')?.accountingBalance).toBe(19_600_000n);
    // Gravou auditoria de cobrança por divisão (FIN-SAL-01)
    expect(h.divisionPayrollBillings).toHaveLength(2);
    expect(h.outboxExecute).not.toHaveBeenCalled();

    // A15-04: modo "Todas as divisões" na Rodada 25 pula div-b (18 rodadas) e cobra apenas div-a (38 rodadas)
    const round25 = await billUc.execute({
      federationId: 'fed-1',
      actorUserId: 'u-owner',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      roundNumber: 25,
      clientIdempotencyKey: 'batch-r25',
    });
    expect(round25.skippedOutOfRangeDivisionsCount).toBe(1);
    expect(round25.billedDivisionIds).toEqual(['div-a']);
    expect(round25.clubs.map((c) => c.clubId)).toEqual(['club-1', 'club-2']);

    // Retry com mesmo clientIdempotencyKey -> idempotentHit: true com contadores originais preservados
    const retry = await billUc.execute({
      federationId: 'fed-1',
      actorUserId: 'u-owner',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      roundNumber: 1,
      clientIdempotencyKey: 'batch-r1',
    });
    expect(retry.idempotentHit).toBe(true);
    expect(retry.billedClubsCount).toBe(2);
    expect(retry.totalEntriesPosted).toBe(7);

    // Segunda tentativa com nova chave -> PAYROLL_ALREADY_BILLED
    await expect(
      billUc.execute({
        federationId: 'fed-1',
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        roundNumber: 1,
        clientIdempotencyKey: 'batch-r1-second-click',
      }),
    ).rejects.toBeInstanceOf(PayrollAlreadyBilledError);

    // Rodada 39 excede TODAS as divisões -> INVALID_ROUND_NUMBER
    await expect(
      billUc.execute({
        federationId: 'fed-1',
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        roundNumber: 39,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_ROUND_NUMBER' });

    // Se todas as equipes elegíveis da rodada estiverem congeladas, billedDivisionIds é [] (paridade 1:1 com season_division_payroll_billings)
    const allFrozenBillUc = new BillPayrollRoundUseCase(
      fedReadPort,
      { execute: listSeasons } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue([
          {
            id: 'div-frozen',
            federationId: 'fed-1',
            seasonId: 'season-1',
            kind: 'league',
            name: 'Série C',
            acronym: 'SRC',
            divisionLevel: 3,
            color: '#999999',
            clubsCount: 4,
            format: 'points',
            matchFormat: 'round_trip',
            totalRounds: 6,
            status: 'active',
          },
        ]),
      } as unknown as ListSeasonCompetitionsUseCase,
      {
        execute: jest.fn().mockResolvedValue([
          {
            id: 'club-2',
            federationId: 'fed-1',
            seasonId: 'season-1',
            divisionCompetitionId: 'div-frozen',
            optClubIndex: 1,
            name: 'Frozen FC',
            abbreviation: 'FRZ',
            logoUrl: null,
            primaryColor: null,
            secondaryColor: null,
            initialBudget: 50_000_000n,
            isEconomyFrozen: true,
            version: 1,
          },
        ]),
      } as unknown as ListSeasonClubsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonSquadPayrollUseCase,
      h.accountRepository,
      h.ledgerRepository,
      { execute: h.auditExecute } as unknown as RecordAuditLogUseCase,
      h.tx,
      h.clock,
      h.random,
    );
    const allFrozenRes = await allFrozenBillUc.execute({
      federationId: 'fed-1',
      actorUserId: 'u-owner',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      roundNumber: 1,
      clientIdempotencyKey: 'all-frozen-r1',
    });
    expect(allFrozenRes.billedClubsCount).toBe(0);
    expect(allFrozenRes.skippedFrozenClubsCount).toBe(1);
    expect(allFrozenRes.billedDivisionIds).toEqual([]);

    // Defesa transacional: se tryRecordCommandIdempotency retornar false após já ter escrito no ledger, lança 409 para forçar rollback
    (
      h.ledgerRepository.tryRecordCommandIdempotency as jest.Mock
    ).mockResolvedValueOnce(false);
    await expect(
      billUc.execute({
        federationId: 'fed-1',
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        roundNumber: 2,
        divisionCompetitionId: 'div-a',
        clientIdempotencyKey: 'force-rollback-r2',
      }),
    ).rejects.toBeInstanceOf(IdempotencyKeyConflictError);

    // Desativando salários, cota e multa negativa -> SALARIES_DISABLED
    financesConfig['salariesEnabled'] = false;
    financesConfig['fixedRoundRevenueEnabled'] = false;
    financesConfig['negativeBalanceRoundFineEnabled'] = false;
    await expect(
      billUc.execute({
        federationId: 'fed-1',
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        roundNumber: 2,
      }),
    ).rejects.toBeInstanceOf(PayrollDisabledError);

    // ReconcileClubAccount: simula corrupção na projeção da conta e repara via ledger (FIN-LED-05)
    const reconcileUc = new ReconcileClubAccountUseCase(
      fedReadPort,
      { execute: listSeasons } as unknown as ListFederationSeasonsUseCase,
      h.accountRepository,
      h.ledgerRepository,
      { execute: h.auditExecute } as unknown as RecordAuditLogUseCase,
      h.tx,
      h.clock,
    );

    const expectedClub1 = await h.ledgerRepository.aggregateClubTotals(
      'fed-1',
      'club-1',
    );
    const drifted = new ClubFinancialAccount(
      {
        federationId: 'fed-1',
        clubId: 'club-1',
        accountingBalance: 999_999n,
        availableBalance: 999_999n,
        escrowReserved: 0n,
        lastSequence: 2,
        currentRoundNumber: 1,
        version: 10,
        createdAt: h.now,
        updatedAt: h.now,
      },
      h.accounts.get('club-1')!.id,
    );
    h.accounts.set('club-1', drifted);

    const checkOnly = await reconcileUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'u-owner',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      repair: false,
    });
    expect(checkOnly.repaired).toBe(false);
    expect(checkOnly.diff.isConsistent).toBe(false);
    expect(checkOnly.diff.expectedAvailableBalance).toBe(
      Number(expectedClub1.availableBalance),
    );

    const repaired = await reconcileUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'u-owner',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      repair: true,
    });
    expect(repaired.repaired).toBe(true);
    expect(repaired.account.availableBalance).toBe(
      Number(expectedClub1.availableBalance),
    );
    expect(repaired.account.lastSequence).toBe(expectedClub1.lastSequence);
    const frozenClubResult = billed.clubs.find((c) => c.clubId === 'club-2')!;
    expect(frozenClubResult.status).toBe('skipped_frozen');
    expect(frozenClubResult.availableBalanceAfter).toBe(50_000_000);
    const payrollAuditCall = (
      h.auditExecute.mock.calls as Array<
        [
          {
            action: string;
            before?: Record<string, { availableBalance?: string }>;
            after?: Record<string, { availableBalance?: string }>;
          },
        ]
      >
    ).find((call) => call[0].action === 'FINANCE_PAYROLL_ROUND_BILLED')?.[0];
    expect(payrollAuditCall).toBeDefined();
    expect(payrollAuditCall?.before?.['club-1']?.availableBalance).toBe(
      '100000',
    );
    expect(payrollAuditCall?.after?.['club-1']?.availableBalance).toBe(
      '-300000',
    );
  });

  it('FIN-AUT-01, FIN-LED-04 & FIN-LED-06: bloqueia COMMISSIONER/MEMBER nos 4 use cases de escrita, rejeita conflito de Idempotency-Key em BillPayrollRound e preserva atomicidade em falha', async () => {
    const h = createInMemoryFinanceHarness();
    await h.initAccountsUseCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      seasonName: 'T1',
      clubs: [
        { clubId: 'club-1', clubName: 'Arsenal', initialBudget: 20_000_000n },
        { clubId: 'club-2', clubName: 'Frozen FC', initialBudget: 15_000_000n },
      ],
    });

    const financesConfig: Record<string, unknown> = {
      salariesEnabled: true,
      salaryBillingCycle: 'season_upfront',
      manualAdminAdjustmentEnabled: true,
    };
    const fedReadPort: FinanceFederationReadPort = {
      findFederationMeta: jest.fn().mockResolvedValue(DEFAULT_TEST_META),
      listClubManagers: jest.fn().mockResolvedValue([]),
      findUserNamesByIds: jest.fn().mockResolvedValue(new Map()),
    };
    const listSeasons = jest.fn().mockResolvedValue([
      {
        id: 'season-1',
        federationId: 'fed-1',
        number: 1,
        name: 'T1',
        status: 'active',
        launchMode: 'active_season',
        rulesVersion: 1,
        setupConfig: {},
        financesConfig,
        operationsConfig: {},
        draftConfig: {},
        createdAt: h.now,
      },
    ]);
    const seasonClubs = [
      {
        id: 'club-1',
        federationId: 'fed-1',
        seasonId: 'season-1',
        divisionCompetitionId: null,
        optClubIndex: 0,
        name: 'Arsenal',
        abbreviation: 'ASN',
        logoUrl: null,
        primaryColor: null,
        secondaryColor: null,
        initialBudget: 20_000_000n,
        isEconomyFrozen: false,
        version: 1,
      },
      {
        id: 'club-2',
        federationId: 'fed-1',
        seasonId: 'season-1',
        divisionCompetitionId: null,
        optClubIndex: 1,
        name: 'Frozen FC',
        abbreviation: 'FRZ',
        logoUrl: null,
        primaryColor: null,
        secondaryColor: null,
        initialBudget: 15_000_000n,
        isEconomyFrozen: true,
        version: 1,
      },
    ];
    const listClubs = jest.fn().mockResolvedValue(seasonClubs);
    const findClubsByIds = jest.fn((_feds: string[], ids: string[]) =>
      Promise.resolve(seasonClubs.filter((club) => ids.includes(club.id))),
    );

    const adjUc = new PostAdminAdjustmentUseCase(
      fedReadPort,
      { execute: listSeasons } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonCompetitionsUseCase,
      { execute: listClubs } as unknown as ListSeasonClubsUseCase,
      h.postLedgerEntriesUseCase,
      h.ledgerRepository,
    );
    const revUc = new ReverseLedgerEntryUseCase(
      fedReadPort,
      { execute: listSeasons } as unknown as ListFederationSeasonsUseCase,
      { execute: findClubsByIds } as unknown as FindClubsByIdsUseCase,
      h.accountRepository,
      h.ledgerRepository,
      { execute: h.auditExecute } as unknown as RecordAuditLogUseCase,
      h.tx,
      h.clock,
      h.random,
    );
    const billUc = new BillPayrollRoundUseCase(
      fedReadPort,
      { execute: listSeasons } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonCompetitionsUseCase,
      { execute: listClubs } as unknown as ListSeasonClubsUseCase,
      {
        execute: jest.fn().mockResolvedValue([
          {
            clubId: 'club-1',
            playerId: 'p-1',
            shirtNumber: 10,
            name: 'Henry',
            registeredPosition: 'CF',
            overall: 92,
            age: 29,
            salary: 250_000n,
            acquiredPrice: 0n,
            isOnLoan: false,
            loanFromClubId: null,
            isPreAllocated: false,
          },
        ]),
      } as unknown as ListSeasonSquadPayrollUseCase,
      h.accountRepository,
      h.ledgerRepository,
      { execute: h.auditExecute } as unknown as RecordAuditLogUseCase,
      h.tx,
      h.clock,
      h.random,
    );
    const reconcileUc = new ReconcileClubAccountUseCase(
      fedReadPort,
      { execute: listSeasons } as unknown as ListFederationSeasonsUseCase,
      h.accountRepository,
      h.ledgerRepository,
      { execute: h.auditExecute } as unknown as RecordAuditLogUseCase,
      h.tx,
      h.clock,
    );

    // FIN-AUT-01: COMMISSIONER e MEMBER são rejeitados em todos os 4 use cases de escrita mesmo sem guard HTTP
    for (const forbiddenRole of [
      FederationMemberRole.COMMISSIONER,
      FederationMemberRole.MEMBER,
    ]) {
      await expect(
        adjUc.execute({
          federationId: 'fed-1',
          clubId: 'club-1',
          actorUserId: 'u-x',
          actorName: 'X',
          actorRole: forbiddenRole,
          direction: 'credit',
          category: 'admin_adjustment',
          amount: 1000,
          description: 'Bloqueado',
          idempotencyKey: 'forb-adj',
        }),
      ).rejects.toBeInstanceOf(TreasuryRoleForbiddenError);

      await expect(
        revUc.execute({
          federationId: 'fed-1',
          clubId: 'club-1',
          entryId: 'e-1',
          actorUserId: 'u-x',
          actorName: 'X',
          actorRole: forbiddenRole,
          reason: 'Bloqueado',
        }),
      ).rejects.toBeInstanceOf(TreasuryRoleForbiddenError);

      await expect(
        billUc.execute({
          federationId: 'fed-1',
          actorUserId: 'u-x',
          actorName: 'X',
          actorRole: forbiddenRole,
          roundNumber: 1,
        }),
      ).rejects.toBeInstanceOf(TreasuryRoleForbiddenError);

      await expect(
        reconcileUc.execute({
          federationId: 'fed-1',
          clubId: 'club-1',
          actorUserId: 'u-x',
          actorName: 'X',
          actorRole: forbiddenRole,
          repair: false,
        }),
      ).rejects.toBeInstanceOf(TreasuryRoleForbiddenError);
    }

    // Limites de roundNumber (0, 63) e modo clube único congelado (MAX_ROUND_NUMBER = 62)
    await expect(
      billUc.execute({
        federationId: 'fed-1',
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        roundNumber: 0,
      }),
    ).rejects.toBeInstanceOf(InvalidFinanceOperationError);
    await expect(
      billUc.execute({
        federationId: 'fed-1',
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        roundNumber: 63,
      }),
    ).rejects.toBeInstanceOf(InvalidFinanceOperationError);
    await expect(
      billUc.execute({
        federationId: 'fed-1',
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        roundNumber: 1,
        clubId: 'club-2',
      }),
    ).rejects.toBeInstanceOf(ClubEconomyFrozenError);

    // FIN-SAL-01 (A15-04) + FIN-LED-04: mesmo com config legada 'season_upfront', cobra estritamente 1 rodada (250k)
    const perRoundBilled = await billUc.execute({
      federationId: 'fed-1',
      actorUserId: 'u-owner',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      roundNumber: 1,
      clubId: 'club-1',
      clientIdempotencyKey: 'payroll-cmd-key-1',
    });
    expect(perRoundBilled.idempotentHit).toBe(false);
    expect(perRoundBilled.clubs[0].totalDebits).toBe(250_000);

    // Reutilizar o mesmo clientIdempotencyKey com roundNumber diferente -> 409 IdempotencyKeyConflictError
    await expect(
      billUc.execute({
        federationId: 'fed-1',
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        roundNumber: 2,
        clubId: 'club-1',
        clientIdempotencyKey: 'payroll-cmd-key-1',
      }),
    ).rejects.toBeInstanceOf(IdempotencyKeyConflictError);

    // Reutilizar o mesmo clientIdempotencyKey com escopo diferente (batch sem clubId) -> 409 IdempotencyKeyConflictError
    await expect(
      billUc.execute({
        federationId: 'fed-1',
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        roundNumber: 1,
        clientIdempotencyKey: 'payroll-cmd-key-1',
      }),
    ).rejects.toBeInstanceOf(IdempotencyKeyConflictError);

    // Estorno sem chave explícita em categoria unilateral (admin_adjustment) seguido de 2ª tentativa -> ALREADY_REVERSED
    const adj1 = await adjUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'u-owner',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      direction: 'credit',
      category: 'admin_adjustment',
      amount: 3_000_000,
      description: 'Ajuste de teste',
      idempotencyKey: 'adj-unilateral-rev-1',
    });
    const rev1 = await revUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      entryId: adj1.entry.id,
      actorUserId: 'u-owner',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      reason: 'Estorno do ajuste de teste',
    });
    expect(rev1.entry.reversedEntryId).toBe(adj1.entry.id);
    await expect(
      revUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        entryId: adj1.entry.id,
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        reason: 'Outro motivo qualquer',
      }),
    ).rejects.toBeInstanceOf(LedgerEntryAlreadyReversedError);

    // TransferFunds rejeita baseKey > 156 caracteres
    const holdUc = new HoldEscrowUseCase(h.postLedgerEntriesUseCase);
    const transferUc = new TransferFundsUseCase(h.postLedgerEntriesUseCase);
    await expect(
      transferUc.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        fromClubId: 'club-1',
        toClubId: 'club-2',
        amount: 1000n,
        minimumFromAvailableBalanceAfter: 0n,
        fromDescription: 'Out',
        toDescription: 'In',
        causeRef: 'xfer:long',
        fromCounterpartyLabel: 'A',
        toCounterpartyLabel: 'B',
        actorUserId: 'u-owner',
        actorRole: 'owner',
        idempotencyKey: 'k'.repeat(157),
      }),
    ).rejects.toBeInstanceOf(InvalidFinanceOperationError);

    // FIN-LED-06: falha de persistência aborta sem gravar audit_log nem outbox
    h.auditExecute.mockClear();
    h.outboxExecute.mockClear();
    (h.ledgerRepository.appendEntries as jest.Mock).mockRejectedValueOnce(
      new Error('DB write failure'),
    );
    await expect(
      holdUc.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        clubId: 'club-1',
        amount: 500_000n,
        minimumAvailableBalanceAfter: 0n,
        description: 'Falha transacional',
        causeRef: 'auction:fail',
        counterpartyLabel: 'Escrow',
        actorUserId: 'u-1',
        actorRole: 'member',
        idempotencyKey: 'escrow-fail-atomic',
      }),
    ).rejects.toThrow('DB write failure');
    expect(h.auditExecute).not.toHaveBeenCalled();
    expect(h.outboxExecute).not.toHaveBeenCalled();
  });
});
