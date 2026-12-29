import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  ListSeasonClubsUseCase,
  ListSeasonSquadPayrollUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { ClubFinancialAccount } from 'src/modules/finance/domain/entities/club-financial-account.entity';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import {
  FinanceCommandIdempotencyRecord,
  FinancialLedgerRepository,
  SeasonDivisionPayrollBillingRecord,
} from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import {
  ClubEconomyFrozenError,
  EconomyDisabledError,
  IdempotencyKeyConflictError,
  InsufficientAvailableBalanceError,
  InsufficientEscrowReservedError,
  InvalidFinanceOperationError,
  LedgerEntryAlreadyReversedError,
  LedgerEntryNotFoundError,
  LedgerEntryNotReversibleError,
  ManualAdjustmentDisabledError,
  NegativeBalanceLimitExceededError,
  PayrollAlreadyBilledError,
  PayrollDisabledError,
  TreasuryRoleForbiddenError,
} from '../errors/finance.errors';
import { FinanceFederationReadPort } from '../ports/finance-federation-read.port';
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
    lockOrderCalls,
    accountRepository,
    ledgerRepository,
    auditExecute,
    outboxExecute,
    postLedgerEntriesUseCase,
    initAccountsUseCase,
  };
}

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

  it('FIN-AUT-01 & FIN-LED-02 & FIN-LED-03: PostAdminAdjustment + ReverseLedgerEntry validam políticas, freeze, limite negativo, estorno único e anti-IDOR', async () => {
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
    const meta = {
      id: 'fed-1',
      name: 'Liga Legacy',
      slug: 'liga-legacy',
      logoUrl: null,
      currencySymbol: '€',
      currencyPreset: 'EUR',
      economyModel: 'Ledger + Salários',
      patchUsed: 'PES 6',
      organizerName: 'Alex',
    };

    const fedReadPort: FinanceFederationReadPort = {
      findFederationMeta: jest.fn().mockResolvedValue(meta),
      listClubManagers: jest.fn().mockResolvedValue([]),
      findUserNamesByIds: jest.fn().mockResolvedValue(new Map()),
    };

    const findSeason = jest.fn().mockResolvedValue({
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
    });

    const listClubs = jest.fn().mockResolvedValue([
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
    ]);

    const adjUc = new PostAdminAdjustmentUseCase(
      fedReadPort,
      { execute: findSeason } as unknown as FindActiveSeasonByFederationUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonCompetitionsUseCase,
      { execute: listClubs } as unknown as ListSeasonClubsUseCase,
      h.postLedgerEntriesUseCase,
    );

    const revUc = new ReverseLedgerEntryUseCase(
      fedReadPort,
      { execute: findSeason } as unknown as FindActiveSeasonByFederationUseCase,
      h.accountRepository,
      h.ledgerRepository,
      { execute: h.auditExecute } as unknown as RecordAuditLogUseCase,
      { execute: h.outboxExecute } as unknown as EnqueueOutboxEventUseCase,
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
        actorName: 'Admin',
        actorRole: FederationMemberRole.ADMIN,
        direction: 'credit',
        category: 'admin_adjustment',
        amount: 1_000_000,
        description: 'Teste congelado',
        idempotencyKey: 'adj-frozen',
      }),
    ).rejects.toBeInstanceOf(ClubEconomyFrozenError);

    // Débito admin_adjustment acima do saldo com negativeBalanceMode=block -> rejeitado
    await expect(
      adjUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'u-admin',
        actorName: 'Admin',
        actorRole: FederationMemberRole.ADMIN,
        direction: 'debit',
        category: 'admin_adjustment',
        amount: 15_000_000,
        description: 'Débito acima do caixa',
        idempotencyKey: 'adj-over-limit',
      }),
    ).rejects.toBeInstanceOf(NegativeBalanceLimitExceededError);

    // Multa (`fine`) é isenta do bloqueio negativo e pode negativar o caixa
    const fineRes = await adjUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'u-admin',
      actorName: 'Admin',
      actorRole: FederationMemberRole.ADMIN,
      direction: 'debit',
      category: 'fine',
      amount: 12_000_000,
      description: 'Multa disciplinar grave',
      idempotencyKey: 'adj-fine-1',
    });
    expect(fineRes.account.availableBalance).toBe(-2_000_000);

    // Estornar opening_balance é proibido (FIN-LED-02)
    const openingEntry = h.entries.find(
      (e) => e.clubId === 'club-1' && e.category === 'opening_balance',
    )!;
    await expect(
      revUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        entryId: openingEntry.id,
        actorUserId: 'u-admin',
        actorName: 'Admin',
        actorRole: FederationMemberRole.OWNER,
        reason: 'Tentativa inválida',
      }),
    ).rejects.toBeInstanceOf(LedgerEntryNotReversibleError);

    // Anti-IDOR: tentar estornar entry de club-1 passando club-2 na URL
    await expect(
      revUc.execute({
        federationId: 'fed-1',
        clubId: 'club-2',
        entryId: fineRes.entry.id,
        actorUserId: 'u-admin',
        actorName: 'Admin',
        actorRole: FederationMemberRole.OWNER,
        reason: 'Cross club IDOR',
      }),
    ).rejects.toBeInstanceOf(LedgerEntryNotFoundError);

    // Estorno legítimo da multa restaura saldo exatamente para 10_000_000
    const revRes = await revUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      entryId: fineRes.entry.id,
      actorUserId: 'u-admin',
      actorName: 'Admin',
      actorRole: FederationMemberRole.OWNER,
      reason: 'Recurso aceito pela comissão',
      idempotencyKey: 'rev-fine-1',
    });
    expect(revRes.entry.category).toBe('reversal');
    expect(revRes.entry.reversedEntryId).toBe(fineRes.entry.id);
    expect(revRes.account.availableBalance).toBe(10_000_000);

    // Replay idempotente com mesma chave e motivo retorna hit
    const revReplay = await revUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      entryId: fineRes.entry.id,
      actorUserId: 'u-admin',
      actorName: 'Admin',
      actorRole: FederationMemberRole.OWNER,
      reason: 'Recurso aceito pela comissão',
      idempotencyKey: 'rev-fine-1',
    });
    expect(revReplay.idempotentHit).toBe(true);

    // Novo estorno com chave diferente -> ALREADY_REVERSED
    await expect(
      revUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        entryId: fineRes.entry.id,
        actorUserId: 'u-admin',
        actorName: 'Admin',
        actorRole: FederationMemberRole.OWNER,
        reason: 'Tentativa duplicada',
        idempotencyKey: 'rev-fine-2',
      }),
    ).rejects.toBeInstanceOf(LedgerEntryAlreadyReversedError);

    // Política com ajuste manual desabilitado -> MANUAL_ADJUSTMENT_DISABLED
    financesConfig['manualAdminAdjustmentEnabled'] = false;
    await expect(
      adjUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        actorUserId: 'u-admin',
        actorName: 'Admin',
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
        actorName: 'Admin',
        actorRole: FederationMemberRole.ADMIN,
        direction: 'credit',
        category: 'admin_adjustment',
        amount: 100_000,
        description: 'Sem economia',
        idempotencyKey: 'adj-no-eco',
      }),
    ).rejects.toBeInstanceOf(EconomyDisabledError);
  });

  it('FIN-SAL-01 & FIN-LED-04 & FIN-LED-05: BillPayrollRound (lote, cap fine, negative fine, idempotência) e ReconcileClubAccount (reparo auditado)', async () => {
    const h = createInMemoryFinanceHarness();
    await h.initAccountsUseCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      seasonName: 'T1',
      clubs: [
        { clubId: 'club-1', clubName: 'Arsenal', initialBudget: 100_000n },
        { clubId: 'club-2', clubName: 'Frozen FC', initialBudget: 50_000_000n },
      ],
    });

    const financesConfig: Record<string, unknown> = {
      salariesEnabled: true,
      salaryBillingCycle: 'per_closed_round',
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
      findFederationMeta: jest.fn().mockResolvedValue({
        id: 'fed-1',
        name: 'Liga',
        slug: 'liga',
        logoUrl: null,
        currencySymbol: '€',
        currencyPreset: 'EUR',
        economyModel: 'Ledger + Salários',
        patchUsed: 'PES 6',
        organizerName: 'Alex',
      }),
      listClubManagers: jest.fn().mockResolvedValue([]),
      findUserNamesByIds: jest.fn().mockResolvedValue(new Map()),
    };

    const findSeason = jest.fn().mockResolvedValue({
      id: 'season-1',
      federationId: 'fed-1',
      number: 1,
      name: 'Temporada 01',
      status: 'active',
      launchMode: 'active_season',
      rulesVersion: 1,
      setupConfig: {},
      financesConfig,
      operationsConfig: {},
      draftConfig: {},
      createdAt: h.now,
    });

    const billUc = new BillPayrollRoundUseCase(
      fedReadPort,
      { execute: findSeason } as unknown as FindActiveSeasonByFederationUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonCompetitionsUseCase,
      {
        execute: jest.fn().mockResolvedValue([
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
            initialBudget: 100_000n,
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
            initialBudget: 50_000_000n,
            isEconomyFrozen: true,
            version: 1,
          },
        ]),
      } as unknown as ListSeasonClubsUseCase,
      {
        execute: jest.fn().mockResolvedValue([
          {
            clubId: 'club-1',
            playerId: 'p-1',
            shirtNumber: 10,
            name: 'Henry',
            registeredPosition: 'CF',
            overall: 93,
            age: 29,
            salary: 400_000n, // acima do teto 300k -> aciona cap fine (150k) e deixa saldo negativo -> aciona negative fine (50k)
            acquiredPrice: null,
            isOnLoan: false,
            loanFromClubId: null,
            isPreAllocated: false,
          },
        ]),
      } as unknown as ListSeasonSquadPayrollUseCase,
      h.accountRepository,
      h.ledgerRepository,
      { execute: h.auditExecute } as unknown as RecordAuditLogUseCase,
      { execute: h.outboxExecute } as unknown as EnqueueOutboxEventUseCase,
      h.tx,
      h.clock,
      h.random,
    );

    const billed = await billUc.execute({
      federationId: 'fed-1',
      actorUserId: 'u-owner',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      roundNumber: 1,
      clientIdempotencyKey: 'batch-r1',
    });

    // club-1: 100k + 200k (cota) - 400k (folha) - 150k (cap fine) - 50k (neg fine) = -300k
    expect(billed.billedClubsCount).toBe(1);
    expect(billed.skippedFrozenClubsCount).toBe(1);
    expect(billed.totalEntriesPosted).toBe(4);
    expect(h.accounts.get('club-1')?.availableBalance).toBe(-300_000n);
    expect(h.accounts.get('club-1')?.currentRoundNumber).toBe(1);

    // Retry com mesmo clientIdempotencyKey -> idempotentHit: true
    const retry = await billUc.execute({
      federationId: 'fed-1',
      actorUserId: 'u-owner',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      roundNumber: 1,
      clientIdempotencyKey: 'batch-r1',
    });
    expect(retry.idempotentHit).toBe(true);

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
      { execute: findSeason } as unknown as FindActiveSeasonByFederationUseCase,
      h.accountRepository,
      h.ledgerRepository,
      { execute: h.auditExecute } as unknown as RecordAuditLogUseCase,
      h.tx,
      h.clock,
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
    expect(checkOnly.diff.expectedAvailableBalance).toBe(-300_000);

    const repaired = await reconcileUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      actorUserId: 'u-owner',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      repair: true,
    });
    expect(repaired.repaired).toBe(true);
    expect(repaired.account.availableBalance).toBe(-300_000);
    expect(repaired.account.lastSequence).toBe(5);
    // Verifica que frozen club reportou saldo real (50M) e não 0 hardcoded
    const frozenClubResult = billed.clubs.find((c) => c.clubId === 'club-2')!;
    expect(frozenClubResult.status).toBe('skipped_frozen');
    expect(frozenClubResult.availableBalanceAfter).toBe(50_000_000);
    // Verifica que auditoria de cobrança de folha gravou snapshots before/after (PLT-AUD-01)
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

  it('FIN-AUT-01, FIN-LED-04, FIN-LED-06 & FIN-ESC-01: bloqueia COMMISSIONER/MEMBER nos 4 use cases de escrita, rejeita conflito de Idempotency-Key em BillPayrollRound, estorna escrow e preserva atomicidade em falha', async () => {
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
      findFederationMeta: jest.fn().mockResolvedValue({
        id: 'fed-1',
        name: 'Liga',
        slug: 'liga',
        logoUrl: null,
        currencySymbol: '€',
        currencyPreset: 'EUR',
        economyModel: 'Ledger + Salários',
        patchUsed: 'PES 6',
        organizerName: 'Alex',
      }),
      listClubManagers: jest.fn().mockResolvedValue([]),
      findUserNamesByIds: jest.fn().mockResolvedValue(new Map()),
    };
    const findSeason = jest.fn().mockResolvedValue({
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
    });
    const listClubs = jest.fn().mockResolvedValue([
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
    ]);

    const adjUc = new PostAdminAdjustmentUseCase(
      fedReadPort,
      { execute: findSeason } as unknown as FindActiveSeasonByFederationUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonCompetitionsUseCase,
      { execute: listClubs } as unknown as ListSeasonClubsUseCase,
      h.postLedgerEntriesUseCase,
    );
    const revUc = new ReverseLedgerEntryUseCase(
      fedReadPort,
      { execute: findSeason } as unknown as FindActiveSeasonByFederationUseCase,
      h.accountRepository,
      h.ledgerRepository,
      { execute: h.auditExecute } as unknown as RecordAuditLogUseCase,
      { execute: h.outboxExecute } as unknown as EnqueueOutboxEventUseCase,
      h.tx,
      h.clock,
      h.random,
    );
    const billUc = new BillPayrollRoundUseCase(
      fedReadPort,
      { execute: findSeason } as unknown as FindActiveSeasonByFederationUseCase,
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
            acquiredPrice: null,
            isOnLoan: false,
            loanFromClubId: null,
            isPreAllocated: false,
          },
        ]),
      } as unknown as ListSeasonSquadPayrollUseCase,
      h.accountRepository,
      h.ledgerRepository,
      { execute: h.auditExecute } as unknown as RecordAuditLogUseCase,
      { execute: h.outboxExecute } as unknown as EnqueueOutboxEventUseCase,
      h.tx,
      h.clock,
      h.random,
    );
    const reconcileUc = new ReconcileClubAccountUseCase(
      fedReadPort,
      { execute: findSeason } as unknown as FindActiveSeasonByFederationUseCase,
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

    // FIN-SAL-01 (A15-04) + FIN-LED-04: mesmo com config legada 'season_upfront', cobra estritamente 1 rodada (per_closed_round = 250k)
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

    // FIN-ESC-01 + FIN-LED-02: estornar escrow_hold restaura saldo/escrow e rejeita estorno se escrow já foi liberado
    const holdUc = new HoldEscrowUseCase(h.postLedgerEntriesUseCase);
    const releaseUc = new ReleaseEscrowUseCase(h.postLedgerEntriesUseCase);
    const transferUc = new TransferFundsUseCase(h.postLedgerEntriesUseCase);

    const hold1 = await holdUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      amount: 3_000_000n,
      minimumAvailableBalanceAfter: 0n,
      description: 'Escrow leilão A',
      causeRef: 'auction:a',
      counterpartyLabel: 'Escrow',
      actorUserId: 'u-1',
      actorRole: 'member',
      idempotencyKey: 'escrow-rev-hold-1',
    });
    const revHold1 = await revUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      entryId: hold1.entry.id,
      actorUserId: 'u-owner',
      actorName: 'Owner',
      actorRole: FederationMemberRole.OWNER,
      reason: 'Cancelamento do lote A',
    });
    expect(revHold1.entry.escrowDelta).toBe(-3_000_000);
    expect(revHold1.account.escrowReserved).toBe(0);

    // Segunda tentativa sem chave explícita e com motivo diferente -> ALREADY_REVERSED (não conflito de chave)
    await expect(
      revUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        entryId: hold1.entry.id,
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        reason: 'Outro motivo qualquer',
      }),
    ).rejects.toBeInstanceOf(LedgerEntryAlreadyReversedError);

    // Se escrow já foi liberado, estornar o hold original falha com InsufficientEscrowReservedError
    const hold2 = await holdUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      amount: 2_000_000n,
      minimumAvailableBalanceAfter: 0n,
      description: 'Escrow leilão B',
      causeRef: 'auction:b',
      counterpartyLabel: 'Escrow',
      actorUserId: 'u-1',
      actorRole: 'member',
      idempotencyKey: 'escrow-rev-hold-2',
    });
    await releaseUc.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      amount: 2_000_000n,
      description: 'Liberação B',
      causeRef: 'auction:b',
      counterpartyLabel: 'Escrow',
      actorUserId: null,
      actorRole: 'system',
      idempotencyKey: 'escrow-rev-rel-2',
    });
    await expect(
      revUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        entryId: hold2.entry.id,
        actorUserId: 'u-owner',
        actorName: 'Owner',
        actorRole: FederationMemberRole.OWNER,
        reason: 'Estorno tardio sem escrow',
      }),
    ).rejects.toBeInstanceOf(InsufficientEscrowReservedError);

    // TransferFunds rejeita baseKey > 156 caracteres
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
