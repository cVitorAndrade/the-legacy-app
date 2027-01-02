import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import {
  FindClubsByIdsUseCase,
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
  ListSeasonSquadPayrollUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { ClubFinancialAccount } from 'src/modules/finance/domain/entities/club-financial-account.entity';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import {
  ClubLedgerPageItem,
  ComputeClubPeriodAnalyticsParams,
  ExportClubLedgerParams,
  FindClubLedgerPageParams,
  FinancialLedgerRepository,
} from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import { computeClubPeriodAnalyticsFromEntries } from 'src/modules/finance/domain/services/finance-policy.service';
import { ListFederationSeasonsUseCase } from 'src/modules/season/application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  FinanceSeasonNotFoundError,
  LedgerVisibilityForbiddenError,
} from '../errors/finance.errors';
import {
  FinanceFederationMetaRecord,
  FinanceFederationReadPort,
} from '../ports/finance-federation-read.port';
import {
  ExportClubFinanceLedgerCsvUseCase,
  FINANCE_CSV_EXPORT_MAX_ROWS,
} from './export-club-finance-ledger-csv/export-club-finance-ledger-csv.use-case';
import { GetClubFinanceLedgerUseCase } from './get-club-finance-ledger/get-club-finance-ledger.use-case';
import { GetFederationFinancesOverviewUseCase } from './get-federation-finances-overview/get-federation-finances-overview.use-case';
import { ListFederationClubAccountsUseCase } from './list-federation-club-accounts/list-federation-club-accounts.use-case';

function createInMemoryReadLedgerRepo(
  getEntries: () => FinancialLedgerEntry[],
  actorNames: Map<string, string>,
  overrides?: {
    lastBilledByDivision?: Map<string, number>;
    lastBilledByClub?: Map<string, number>;
  },
): FinancialLedgerRepository {
  const buildPageItems = (
    params: Pick<
      FindClubLedgerPageParams,
      | 'federationId'
      | 'clubId'
      | 'seasonId'
      | 'direction'
      | 'categories'
      | 'roundNumber'
      | 'search'
    >,
  ): ClubLedgerPageItem[] => {
    const clubEntries = getEntries()
      .filter(
        (e) =>
          e.federationId === params.federationId && e.clubId === params.clubId,
      )
      .sort((a, b) => a.sequence - b.sequence);

    const reversedIds = new Set<string>();
    const runningByEntryId = new Map<
      string,
      { avail: bigint; escrow: bigint }
    >();
    let avail = 0n;
    let escrow = 0n;
    for (const e of clubEntries) {
      avail += e.signedAmount;
      escrow += e.escrowDelta;
      runningByEntryId.set(e.id, { avail, escrow });
      if (e.reversedEntryId) reversedIds.add(e.reversedEntryId);
    }

    const resolveActor = (e: FinancialLedgerEntry): string => {
      if (e.actorUserId && actorNames.has(e.actorUserId)) {
        return actorNames.get(e.actorUserId)!;
      }
      const metaActor = e.metadata['actorName'];
      return typeof metaActor === 'string' && metaActor.trim().length > 0
        ? metaActor.trim()
        : 'Sistema The Legacy';
    };

    const normalizedSearch = params.search?.trim().toLowerCase() ?? '';
    return [...clubEntries]
      .reverse()
      .filter((e) => {
        if (params.seasonId && e.seasonId !== params.seasonId) return false;
        if (params.direction && e.direction !== params.direction) return false;
        if (
          params.categories &&
          params.categories.length > 0 &&
          !params.categories.includes(e.category)
        ) {
          return false;
        }
        if (
          params.roundNumber !== undefined &&
          e.roundNumber !== params.roundNumber
        ) {
          return false;
        }
        if (normalizedSearch.length > 0) {
          const haystack = [
            e.description,
            e.counterpartyLabel,
            e.causeRef,
            e.idempotencyKey,
            resolveActor(e),
            `#${e.sequence}`,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(normalizedSearch)) return false;
        }
        return true;
      })
      .map((e) => {
        const running = runningByEntryId.get(e.id) ?? { avail: 0n, escrow: 0n };
        return {
          entry: e,
          runningBalance: running.avail,
          runningEscrow: running.escrow,
          isReversed: reversedIds.has(e.id),
          actorName: resolveActor(e),
        };
      });
  };

  return {
    appendEntries: jest.fn(),
    findById: jest.fn(),
    findByIdempotencyKey: jest.fn(),
    findByIdempotencyKeys: jest.fn(),
    findReversalOf: jest.fn(),
    listByClub: jest.fn(),
    findClubLedgerPage: jest.fn((params: FindClubLedgerPageParams) => {
      const filtered = buildPageItems(params);
      const afterCursor =
        params.cursorSequence !== undefined
          ? filtered.filter(
              (item) => item.entry.sequence < params.cursorSequence!,
            )
          : filtered;
      const items = afterCursor.slice(0, params.limit);
      const nextCursorSequence =
        afterCursor.length > params.limit && items.length > 0
          ? items[items.length - 1].entry.sequence
          : null;
      return Promise.resolve({
        items,
        totalFilteredCount: filtered.length,
        nextCursorSequence,
      });
    }),
    exportClubLedgerRows: jest.fn((params: ExportClubLedgerParams) => {
      return Promise.resolve(buildPageItems(params).slice(0, params.maxRows));
    }),
    computeClubPeriodAnalytics: jest.fn(
      (params: ComputeClubPeriodAnalyticsParams) => {
        const allClub = getEntries()
          .filter(
            (e) =>
              e.federationId === params.federationId &&
              e.clubId === params.clubId,
          )
          .sort((a, b) => a.sequence - b.sequence);

        let avail = 0n;
        let escrow = 0n;
        let lastSequence = 0;
        for (const e of allClub) {
          avail += e.signedAmount;
          escrow += e.escrowDelta;
          if (e.sequence > lastSequence) lastSequence = e.sequence;
        }

        const priorSet = new Set(params.priorSeasonIds ?? []);
        let carryAvail = 0n;
        let carryEscrow = 0n;
        if (params.seasonId && priorSet.size > 0) {
          for (const e of allClub) {
            if (priorSet.has(e.seasonId)) {
              carryAvail += e.signedAmount;
              carryEscrow += e.escrowDelta;
            }
          }
        }

        const periodEntries = params.seasonId
          ? allClub.filter((e) => e.seasonId === params.seasonId)
          : allClub;

        const period = computeClubPeriodAnalyticsFromEntries({
          entries: periodEntries.map((e) => ({
            id: e.id,
            sequence: e.sequence,
            seasonId: e.seasonId,
            direction: e.direction,
            amount: e.amount,
            signedAmount: e.signedAmount,
            escrowDelta: e.escrowDelta,
            category: e.category,
            description: e.description,
            causeRef: e.causeRef,
            reversedEntryId: e.reversedEntryId,
            roundNumber: e.roundNumber,
          })),
          carryOverAvailableBalance: carryAvail,
          carryOverEscrowReserved: carryEscrow,
        });

        return Promise.resolve({
          globalTotals: {
            availableBalance: avail,
            escrowReserved: escrow,
            lastSequence,
            entriesCount: allClub.length,
          },
          period,
        });
      },
    ),
    getRunningBalanceAtSequence: jest.fn(),
    findActiveEntriesByCauseRef: jest.fn().mockResolvedValue([]),
    aggregateClubTotals: jest.fn(),
    acquireCommandIdempotencyLock: jest.fn().mockResolvedValue(undefined),
    findCommandIdempotency: jest.fn(),
    recordCommandIdempotency: jest.fn(),
    tryRecordCommandIdempotency: jest.fn(),
    recordDivisionPayrollBilling: jest.fn(),
    findLastBilledRoundByDivision: jest
      .fn()
      .mockResolvedValue(overrides?.lastBilledByDivision ?? new Map()),
    findClubLastBilledRoundBySeason: jest
      .fn()
      .mockResolvedValue(overrides?.lastBilledByClub ?? new Map()),
  };
}

describe('Finance Read Use Cases (FIN-AUT-01, FED-MEM-02, FIN-LED-05, FIN-LED-08, PLT-TEN-02)', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');

  const baseMeta: FinanceFederationMetaRecord = {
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

  const makeSeasons = (
    balanceVisibility: 'public' | 'club_and_admins',
    extraFinancesConfig: Record<string, unknown> = {},
  ) => [
    {
      id: 'season-2',
      federationId: 'fed-1',
      number: 2,
      name: 'Temporada 02',
      status: 'active' as const,
      launchMode: 'active_season' as const,
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: {
        balanceVisibility,
        salariesEnabled: true,
        ...extraFinancesConfig,
      },
      operationsConfig: {},
      draftConfig: {
        draftMode: 'balanced_auto',
        executionTiming: 'pre_deploy',
      },
      createdAt: now,
    },
    {
      id: 'season-1',
      federationId: 'fed-1',
      number: 1,
      name: 'Temporada 01',
      status: 'finished' as const,
      launchMode: 'active_season' as const,
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: {
        balanceVisibility,
        salariesEnabled: true,
        ...extraFinancesConfig,
      },
      operationsConfig: {},
      draftConfig: {},
      createdAt: now,
    },
  ];

  const clubs = [
    {
      id: 'club-1',
      federationId: 'fed-1',
      seasonId: 'season-2',
      divisionCompetitionId: 'div-1',
      optClubIndex: 0,
      name: 'Juventus',
      abbreviation: 'JUV',
      logoUrl: null,
      primaryColor: null,
      secondaryColor: null,
      initialBudget: 100_000_000n,
      isEconomyFrozen: false,
      version: 1,
    },
    {
      id: 'club-2',
      federationId: 'fed-1',
      seasonId: 'season-2',
      divisionCompetitionId: 'div-1',
      optClubIndex: 1,
      name: 'Milan',
      abbreviation: 'MIL',
      logoUrl: null,
      primaryColor: null,
      secondaryColor: null,
      initialBudget: 100_000_000n,
      isEconomyFrozen: false,
      version: 1,
    },
  ];

  const accounts = [
    new ClubFinancialAccount(
      {
        federationId: 'fed-1',
        clubId: 'club-1',
        accountingBalance: 110_000_000n,
        availableBalance: 105_000_000n,
        escrowReserved: 5_000_000n,
        lastSequence: 3,
        currentRoundNumber: 38, // valor antigo herdado de T1 não deve vazar na T2
        version: 3,
        createdAt: now,
        updatedAt: now,
      },
      'acc-1',
    ),
    new ClubFinancialAccount(
      {
        federationId: 'fed-1',
        clubId: 'club-2',
        accountingBalance: 95_000_000n,
        availableBalance: 95_000_000n,
        escrowReserved: 0n,
        lastSequence: 1,
        currentRoundNumber: 0,
        version: 1,
        createdAt: now,
        updatedAt: now,
      },
      'acc-2',
    ),
  ];

  const club1Entries = [
    FinancialLedgerEntry.create({
      id: 'e-1',
      federationId: 'fed-1',
      clubId: 'club-1',
      seasonId: 'season-1',
      sequence: 1,
      direction: 'credit',
      amount: 100_000_000n,
      category: 'opening_balance',
      description: 'Abertura T1',
      causeRef: 'opening:season-1',
      counterpartyLabel: 'Tesouraria',
      actorUserId: null,
      actorRole: 'system',
      idempotencyKey: 'key-001',
      requestPayloadHash: 'h-1',
      roundNumber: 0,
      createdAt: now,
    }),
    FinancialLedgerEntry.create({
      id: 'e-2',
      federationId: 'fed-1',
      clubId: 'club-1',
      seasonId: 'season-2',
      sequence: 2,
      direction: 'credit',
      amount: 10_000_000n,
      category: 'season_prize',
      description: 'Prêmio T2',
      causeRef: 'prize:season-2',
      counterpartyLabel: 'Liga',
      actorUserId: 'u-owner',
      actorRole: 'owner',
      idempotencyKey: 'key-002',
      requestPayloadHash: 'h-2',
      roundNumber: 1,
      createdAt: now,
    }),
    FinancialLedgerEntry.create({
      id: 'e-3',
      federationId: 'fed-1',
      clubId: 'club-1',
      seasonId: 'season-2',
      sequence: 3,
      direction: 'debit',
      amount: 5_000_000n,
      category: 'escrow_hold',
      description: 'Lance leilão',
      causeRef: 'auction:1',
      counterpartyLabel: 'Escrow',
      actorUserId: 'u-member',
      actorRole: 'member',
      idempotencyKey: 'key-003',
      requestPayloadHash: 'h-3',
      roundNumber: 1,
      createdAt: now,
    }),
  ];

  it('FIN-AUT-01 & PLT-TEN-02 & A15-07 & A15-08: Overview mascara rivais para MEMBER e COMMISSIONER sob club_and_admins, rejeita seasonId inválido com 404, expõe timezone/rodadas por divisão e filtra audit_logs no SQL', async () => {
    const fedReadPort: FinanceFederationReadPort = {
      findFederationMeta: jest.fn().mockResolvedValue(baseMeta),
      listClubManagers: jest.fn().mockResolvedValue([]),
      findUserNamesByIds: jest.fn().mockResolvedValue(new Map()),
    };
    const listAuditLogsExecute = jest.fn().mockResolvedValue([
      {
        id: 'log-rival-adj',
        action: 'FINANCE_ADMIN_ADJUSTMENT_POSTED',
        entityType: 'club_financial_account',
        entityId: 'club-2',
        metadata: {
          actorName: 'Admin',
          clubName: 'Milan',
          summary: 'Crédito de € 50M em Milan',
        },
        createdAt: now,
      },
      {
        id: 'log-own-adj',
        action: 'FINANCE_ADMIN_ADJUSTMENT_POSTED',
        entityType: 'club_financial_account',
        entityId: 'club-1',
        metadata: {
          actorName: 'Admin',
          clubName: 'Juventus',
          summary: 'Bônus em Juventus',
        },
        createdAt: now,
      },
      {
        id: 'log-batch-payroll',
        action: 'FINANCE_PAYROLL_ROUND_BILLED',
        entityType: 'season',
        entityId: 'season-2',
        metadata: {
          actorName: 'Owner',
          summary: 'Folha oficial da Rodada 1 cobrada em lote.',
        },
        createdAt: now,
      },
    ]);

    const readLedgerRepo = createInMemoryReadLedgerRepo(
      () => club1Entries,
      new Map(),
      {
        lastBilledByDivision: new Map([['div-1', 1]]),
        lastBilledByClub: new Map([['club-1', 1]]),
      },
    );

    const overviewUc = new GetFederationFinancesOverviewUseCase(
      fedReadPort,
      {
        execute: jest.fn().mockResolvedValue(makeSeasons('club_and_admins')),
      } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue([
          {
            id: 'div-1',
            federationId: 'fed-1',
            seasonId: 'season-2',
            seriesId: 'ser-1',
            sourceClientId: null,
            kind: 'league',
            category: null,
            name: 'Série A',
            acronym: 'SRA',
            color: '#9cff93',
            divisionLevel: 1,
            clubsCount: 2,
            format: 'points',
            matchFormat: 'round_trip',
            totalRounds: 2,
            status: 'active',
          },
        ]),
      } as unknown as ListSeasonCompetitionsUseCase,
      {
        execute: jest.fn().mockResolvedValue(clubs),
      } as unknown as ListSeasonClubsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonSquadPayrollUseCase,
      {
        execute: jest.fn().mockResolvedValue(new Map()),
      } as unknown as GetClubsRosterStatsUseCase,
      {
        findManyByFederation: jest.fn().mockResolvedValue(accounts),
      } as unknown as ClubFinancialAccountRepository,
      readLedgerRepo,
      {
        execute: listAuditLogsExecute,
      } as unknown as ListFederationAuditLogsUseCase,
    );

    // A15-07: seasonId desconhecido lança 404 FINANCE_SEASON_NOT_FOUND
    await expect(
      overviewUc.execute({
        federationId: 'fed-1',
        viewerUserId: 'u-member',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        seasonId: 'season-unknown',
      }),
    ).rejects.toBeInstanceOf(FinanceSeasonNotFoundError);

    // Member comum: vê próprio clube, rival mascarado, audit_logs filtrados no SQL por FINANCE_* + clubScope
    const memberView = await overviewUc.execute({
      federationId: 'fed-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
    });
    expect(memberView.federation.timezone).toBe('America/Sao_Paulo');
    expect(memberView.divisions[0]).toMatchObject({
      id: 'div-1',
      totalSeasonRounds: 2,
      lastBilledRoundNumber: 1,
    });
    expect(memberView.viewer.canWriteTreasury).toBe(false);
    expect(memberView.viewer.canInspectAllClubs).toBe(false);
    const own = memberView.clubs.find((c) => c.clubId === 'club-1')!;
    const rival = memberView.clubs.find((c) => c.clubId === 'club-2')!;
    expect(own.isMasked).toBe(false);
    expect(own.accountingBalance).toBe(110_000_000);
    // A15-04: currentRoundNumber vem do escopo da temporada (1), não do legado (38)
    expect(own.currentRoundNumber).toBe(1);
    expect(rival.isMasked).toBe(true);
    expect(rival.accountingBalance).toBeNull();
    expect(rival.canInspect).toBe(false);
    expect(memberView.recentAuditLogs.map((l) => l.id)).toEqual([
      'log-own-adj',
      'log-batch-payroll',
    ]);
    expect(listAuditLogsExecute).toHaveBeenCalledTimes(1);
    const auditCalls = listAuditLogsExecute.mock.calls as unknown[][];
    const firstAuditCall = auditCalls[0]?.[0] as {
      federationId: string;
      actions: string[];
      actionPrefixes: string[];
      clubScope?: { clubId: string };
    };
    expect(firstAuditCall).toMatchObject({
      federationId: 'fed-1',
      actions: ['FEDERATION_DEPLOYED'],
      actionPrefixes: ['FINANCE_'],
      clubScope: { clubId: 'club-1' },
    });

    // FIN-AUT-01 (A15-01): sob club_and_admins, COMMISSIONER sem clube NÃO vê rivais nem logs individuais de rivais
    const commissionerView = await overviewUc.execute({
      federationId: 'fed-1',
      viewerUserId: 'u-comm',
      viewerRole: FederationMemberRole.COMMISSIONER,
      viewerClubId: null,
    });
    expect(commissionerView.viewer.canWriteTreasury).toBe(false);
    expect(commissionerView.viewer.canInspectAllClubs).toBe(false);
    expect(commissionerView.clubs.every((c) => c.isMasked)).toBe(true);
    expect(commissionerView.recentAuditLogs.map((l) => l.id)).toEqual([
      'log-batch-payroll',
    ]);

    // COMMISSIONER vinculado ao club-1 vê apenas o próprio clube sob club_and_admins
    const commissionerWithClubView = await overviewUc.execute({
      federationId: 'fed-1',
      viewerUserId: 'u-comm-club',
      viewerRole: FederationMemberRole.COMMISSIONER,
      viewerClubId: 'club-1',
    });
    expect(commissionerWithClubView.viewer.canInspectAllClubs).toBe(false);
    expect(
      commissionerWithClubView.clubs.find((c) => c.clubId === 'club-1')
        ?.isMasked,
    ).toBe(false);
    expect(
      commissionerWithClubView.clubs.find((c) => c.clubId === 'club-2')
        ?.isMasked,
    ).toBe(true);
    expect(commissionerWithClubView.recentAuditLogs.map((l) => l.id)).toEqual([
      'log-own-adj',
      'log-batch-payroll',
    ]);

    // ADMIN vê todos os clubes e todos os logs sob club_and_admins (FIN-AUT-01)
    const adminView = await overviewUc.execute({
      federationId: 'fed-1',
      viewerUserId: 'u-admin',
      viewerRole: FederationMemberRole.ADMIN,
      viewerClubId: null,
    });
    expect(adminView.viewer.canWriteTreasury).toBe(true);
    expect(adminView.viewer.canInspectAllClubs).toBe(true);
    expect(adminView.clubs.every((c) => !c.isMasked)).toBe(true);
    expect(adminView.recentAuditLogs).toHaveLength(3);
  });

  it('FED-MEM-02 (T05-03 & A15-01): mascara elenco pré-sorteado (averageOvr, squadCount, estimatedRoundPayroll, payroll.players[]) de clubes vagos em public e club_and_admins, revelando quando ocupado ou para ADMIN', async () => {
    const blindMeta: FinanceFederationMetaRecord = {
      ...baseMeta,
      clubAssignmentMode: 'self_pick',
      hidePreDrawnRoster: true,
    };
    const managers = [
      {
        memberId: 'mem-1',
        clubId: 'club-1',
        userId: 'u-member',
        userName: 'Técnico JUV',
        username: 'juv',
        role: FederationMemberRole.MEMBER,
      },
      // club-2 está vago!
    ];
    const fedReadPort: FinanceFederationReadPort = {
      findFederationMeta: jest.fn().mockResolvedValue(blindMeta),
      listClubManagers: jest.fn().mockResolvedValue(managers),
      findUserNamesByIds: jest.fn().mockResolvedValue(new Map()),
    };
    const rosterStats = new Map([
      [
        'club-1',
        {
          clubId: 'club-1',
          squadCount: 18,
          averageOvr: 82.4,
          highlightPlayers: [],
        },
      ],
      [
        'club-2',
        {
          clubId: 'club-2',
          squadCount: 20,
          averageOvr: 89.1,
          highlightPlayers: [],
        },
      ],
    ]);
    const listPayrollMock = jest.fn().mockResolvedValue([
      {
        clubId: 'club-2',
        playerId: 'p-secret',
        shirtNumber: 9,
        name: 'Ronaldo R9',
        registeredPosition: 'CF',
        overall: 96,
        age: 29,
        salary: 450_000n,
        acquiredPrice: 0n,
        isOnLoan: false,
        loanFromClubId: null,
        isPreAllocated: false,
      },
    ]);

    const readLedgerRepo = createInMemoryReadLedgerRepo(
      () => club1Entries,
      new Map(),
    );

    const buildOverview = (vis: 'public' | 'club_and_admins') =>
      new GetFederationFinancesOverviewUseCase(
        fedReadPort,
        {
          execute: jest.fn().mockResolvedValue(makeSeasons(vis)),
        } as unknown as ListFederationSeasonsUseCase,
        {
          execute: jest.fn().mockResolvedValue([]),
        } as unknown as ListSeasonCompetitionsUseCase,
        {
          execute: jest.fn().mockResolvedValue(clubs),
        } as unknown as ListSeasonClubsUseCase,
        {
          execute: listPayrollMock,
        } as unknown as ListSeasonSquadPayrollUseCase,
        {
          execute: jest.fn().mockResolvedValue(rosterStats),
        } as unknown as GetClubsRosterStatsUseCase,
        {
          findManyByFederation: jest.fn().mockResolvedValue(accounts),
        } as unknown as ClubFinancialAccountRepository,
        readLedgerRepo,
        {
          execute: jest.fn().mockResolvedValue([]),
        } as unknown as ListFederationAuditLogsUseCase,
      );

    // Ramo balanceVisibility = 'public': MEMBER vê saldo de club-2 mas NÃO vê averageOvr/squadCount/estimatedRoundPayroll/salaryCapUsagePercent
    const publicOverview = await buildOverview('public').execute({
      federationId: 'fed-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
    });
    const vacantPublic = publicOverview.clubs.find(
      (c) => c.clubId === 'club-2',
    )!;
    const occupiedPublic = publicOverview.clubs.find(
      (c) => c.clubId === 'club-1',
    )!;
    expect(vacantPublic.isRosterMasked).toBe(true);
    expect(vacantPublic.averageOvr).toBeNull();
    expect(vacantPublic.squadCount).toBe(0);
    expect(vacantPublic.estimatedRoundPayroll).toBeNull();
    expect(vacantPublic.salaryCapUsagePercent).toBeNull();
    expect(occupiedPublic.isRosterMasked).toBe(false);
    expect(occupiedPublic.averageOvr).toBe(82.4);
    expect(occupiedPublic.squadCount).toBe(18);

    // Ramo balanceVisibility = 'club_and_admins': mesmo mascarado, não vaza averageOvr/squadCount de clube vago
    const privateOverview = await buildOverview('club_and_admins').execute({
      federationId: 'fed-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
    });
    const vacantPrivate = privateOverview.clubs.find(
      (c) => c.clubId === 'club-2',
    )!;
    expect(vacantPrivate.isMasked).toBe(true);
    expect(vacantPrivate.isRosterMasked).toBe(true);
    expect(vacantPrivate.averageOvr).toBeNull();
    expect(vacantPrivate.squadCount).toBe(0);

    // OWNER/ADMIN enxerga normalmente mesmo clube vago
    const adminOverview = await buildOverview('public').execute({
      federationId: 'fed-1',
      viewerUserId: 'u-admin',
      viewerRole: FederationMemberRole.ADMIN,
      viewerClubId: null,
    });
    const vacantAdmin = adminOverview.clubs.find((c) => c.clubId === 'club-2')!;
    expect(vacantAdmin.isRosterMasked).toBe(false);
    expect(vacantAdmin.averageOvr).toBe(89.1);
    expect(vacantAdmin.squadCount).toBe(20);
    expect(vacantAdmin.estimatedRoundPayroll).toBe(450_000);

    // GetClubFinanceLedgerUseCase em public: MEMBER inspecionando club-2 vago NÃO recebe payroll.players[] nem consulta payroll
    listPayrollMock.mockClear();
    const ledgerUc = new GetClubFinanceLedgerUseCase(
      fedReadPort,
      {
        execute: jest.fn().mockResolvedValue(makeSeasons('public')),
      } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonCompetitionsUseCase,
      {
        execute: jest.fn().mockResolvedValue(clubs),
      } as unknown as ListSeasonClubsUseCase,
      {
        execute: jest.fn().mockResolvedValue(clubs),
      } as unknown as FindClubsByIdsUseCase,
      {
        execute: listPayrollMock,
      } as unknown as ListSeasonSquadPayrollUseCase,
      {
        findByClubId: jest.fn().mockResolvedValue(accounts[1]),
      } as unknown as ClubFinancialAccountRepository,
      readLedgerRepo,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListFederationAuditLogsUseCase,
    );

    const maskedLedger = await ledgerUc.execute({
      federationId: 'fed-1',
      clubId: 'club-2',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
    });
    expect(maskedLedger.isRosterMasked).toBe(true);
    expect(maskedLedger.payroll.players).toEqual([]);
    expect(maskedLedger.payroll.totalRoundSalary).toBe(0);
    expect(listPayrollMock).not.toHaveBeenCalled();
  });

  it('T05-07: prioriza temporada active sobre draft quando T2 (draft) coexiste com T1 (active)', async () => {
    const seasonsWithDraftT2 = [
      {
        id: 'season-2-draft',
        federationId: 'fed-1',
        number: 2,
        name: 'Temporada 02 (Draft)',
        status: 'draft' as const,
        launchMode: 'open_registrations' as const,
        rulesVersion: 1,
        setupConfig: {},
        financesConfig: { balanceVisibility: 'public' },
        operationsConfig: {},
        draftConfig: { draftMode: 'snake', executionTiming: 'post_deploy' },
        createdAt: now,
      },
      {
        id: 'season-1-active',
        federationId: 'fed-1',
        number: 1,
        name: 'Temporada 01',
        status: 'active' as const,
        launchMode: 'active_season' as const,
        rulesVersion: 1,
        setupConfig: {},
        financesConfig: { balanceVisibility: 'public' },
        operationsConfig: {},
        draftConfig: {
          draftMode: 'balanced_auto',
          executionTiming: 'pre_deploy',
        },
        createdAt: now,
      },
    ];

    const overviewUc = new GetFederationFinancesOverviewUseCase(
      {
        findFederationMeta: jest.fn().mockResolvedValue(baseMeta),
        listClubManagers: jest.fn().mockResolvedValue([]),
        findUserNamesByIds: jest.fn().mockResolvedValue(new Map()),
      },
      {
        execute: jest.fn().mockResolvedValue(seasonsWithDraftT2),
      } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonCompetitionsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonClubsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonSquadPayrollUseCase,
      {
        execute: jest.fn().mockResolvedValue(new Map()),
      } as unknown as GetClubsRosterStatsUseCase,
      {
        findManyByFederation: jest.fn().mockResolvedValue([]),
      } as unknown as ClubFinancialAccountRepository,
      createInMemoryReadLedgerRepo(() => [], new Map()),
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListFederationAuditLogsUseCase,
    );

    const res = await overviewUc.execute({
      federationId: 'fed-1',
      viewerUserId: 'u-owner',
      viewerRole: FederationMemberRole.OWNER,
      viewerClubId: null,
    });
    expect(res.activeSeason?.id).toBe('season-1-active');
    expect(res.selectedSeason?.id).toBe('season-1-active');
  });

  it('FIN-LED-05 & FIN-LED-08 & FIN-AUT-01 & A15-04/07/13/14: GetClubFinanceLedger usa SQL paging/analytics por seasonId, tolera clube de expansão, bloqueia COMMISSIONER rival, inclui cedidos origin_club e exporta CSV UTF-8 seguro', async () => {
    const fedReadPort: FinanceFederationReadPort = {
      findFederationMeta: jest.fn().mockResolvedValue(baseMeta),
      listClubManagers: jest.fn().mockResolvedValue([]),
      findUserNamesByIds: jest
        .fn()
        .mockResolvedValue(new Map([['u-owner', 'Organizador Alex']])),
    };

    const listPayrollMock = jest.fn().mockResolvedValue([
      {
        clubId: 'club-1',
        playerId: 'p-1',
        shirtNumber: 10,
        name: 'Del Piero',
        registeredPosition: 'SS',
        overall: 92,
        age: 31,
        salary: 250_000n,
        acquiredPrice: 0n,
        isOnLoan: false,
        loanFromClubId: null,
        isPreAllocated: false,
        isLoanedOutByClub: false,
      },
      {
        clubId: 'club-1',
        playerId: 'p-loaned-out',
        shirtNumber: 7,
        name: 'Cedido Origem',
        registeredPosition: 'WF',
        overall: 85,
        age: 23,
        salary: 150_000n,
        acquiredPrice: 0n,
        isOnLoan: true,
        loanFromClubId: 'club-1',
        isPreAllocated: false,
        isLoanedOutByClub: true,
      },
    ]);

    let currentEntries = [...club1Entries];
    const readLedgerRepo = createInMemoryReadLedgerRepo(
      () => currentEntries,
      new Map([['u-owner', 'Organizador Alex']]),
      {
        lastBilledByClub: new Map([['club-1', 1]]),
      },
    );

    const listAuditLogsMock = jest.fn().mockResolvedValue([
      {
        id: 'log-club2-payroll',
        action: 'FINANCE_PAYROLL_ROUND_BILLED',
        entityType: 'club_financial_account',
        entityId: 'club-2',
        metadata: {
          actorName: 'Admin',
          clubId: 'club-2',
          summary: 'Folha individual de Milan',
        },
        createdAt: now,
      },
      {
        id: 'log-season-payroll',
        action: 'FINANCE_PAYROLL_ROUND_BILLED',
        entityType: 'season',
        entityId: 'season-2',
        metadata: {
          actorName: 'Admin',
          summary: 'Folha em lote da rodada',
        },
        createdAt: now,
      },
    ]);

    const listSeasonClubsMock = jest.fn().mockResolvedValue(clubs);
    const findClubsByIdsMock = jest.fn().mockResolvedValue(clubs);

    const ledgerUc = new GetClubFinanceLedgerUseCase(
      fedReadPort,
      {
        execute: jest
          .fn()
          .mockResolvedValue(
            makeSeasons('club_and_admins', { loanSalaryPayer: 'origin_club' }),
          ),
      } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonCompetitionsUseCase,
      {
        execute: listSeasonClubsMock,
      } as unknown as ListSeasonClubsUseCase,
      {
        execute: findClubsByIdsMock,
      } as unknown as FindClubsByIdsUseCase,
      {
        execute: listPayrollMock,
      } as unknown as ListSeasonSquadPayrollUseCase,
      {
        findByClubId: jest.fn().mockResolvedValue(accounts[0]),
      } as unknown as ClubFinancialAccountRepository,
      readLedgerRepo,
      {
        execute: listAuditLogsMock,
      } as unknown as ListFederationAuditLogsUseCase,
    );

    const findPageSpy = jest.spyOn(readLedgerRepo, 'findClubLedgerPage');
    // FIN-AUT-01 (A15-01): MEMBER e COMMISSIONER rivais bloqueados ANTES de consultar SQL ledger/folha/auditoria
    for (const forbiddenRole of [
      FederationMemberRole.MEMBER,
      FederationMemberRole.COMMISSIONER,
    ]) {
      await expect(
        ledgerUc.execute({
          federationId: 'fed-1',
          clubId: 'club-1',
          viewerUserId: 'u-rival',
          viewerRole: forbiddenRole,
          viewerClubId: 'club-2',
        }),
      ).rejects.toBeInstanceOf(LedgerVisibilityForbiddenError);
    }
    expect(findPageSpy).not.toHaveBeenCalled();
    expect(listPayrollMock).not.toHaveBeenCalled();
    expect(listAuditLogsMock).not.toHaveBeenCalled();

    // seasonId inexistente lança FinanceSeasonNotFoundError (404)
    await expect(
      ledgerUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        viewerUserId: 'u-member',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        seasonId: 'season-missing',
      }),
    ).rejects.toBeInstanceOf(FinanceSeasonNotFoundError);

    // A15-07 & A15-13: filtrando T2, summary.openingBalance = 100M (carry-over da T1), netSeasonFlow = +10M,
    // categoryBreakdown + cashflowTimeline refletem 100% da T2, e origin_club inclui cedido na folha da origem (250k + 150k = 400k)
    const filteredT2 = await ledgerUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      seasonId: 'season-2',
    });

    expect(filteredT2.summary.integrityVerified).toBe(true);
    expect(filteredT2.summary.availableBalance).toBe(105_000_000);
    expect(filteredT2.summary.escrowReserved).toBe(5_000_000);
    expect(filteredT2.summary.accountingBalance).toBe(110_000_000);
    expect(filteredT2.summary.carryOverBalance).toBe(100_000_000);
    expect(filteredT2.summary.openingBalance).toBe(100_000_000);
    expect(filteredT2.summary.netSeasonFlow).toBe(10_000_000);
    expect(filteredT2.summary.entriesCount).toBe(2);
    expect(filteredT2.entries).toHaveLength(2);
    expect(filteredT2.entries[0].sequence).toBe(3);
    expect(filteredT2.entries[0].runningBalance).toBe(105_000_000);
    expect(filteredT2.entries[1].sequence).toBe(2);
    expect(filteredT2.entries[1].runningBalance).toBe(110_000_000);
    expect(filteredT2.entries[1].actorName).toBe('Organizador Alex');
    expect(filteredT2.categoryBreakdown).toEqual([
      expect.objectContaining({
        group: 'prizes_revenue',
        credits: 10_000_000,
        debits: 0,
        net: 10_000_000,
        entriesCount: 1,
      }),
    ]);
    expect(filteredT2.cashflowTimeline).toEqual([
      expect.objectContaining({
        roundNumber: 1,
        availableBalance: 105_000_000,
        runningEscrow: 5_000_000,
        accountingBalance: 110_000_000,
        isOffRound: false,
      }),
    ]);
    expect(listPayrollMock).toHaveBeenCalledWith(
      'fed-1',
      'season-2',
      ['club-1'],
      {
        includeLoanedOutByOriginClub: true,
      },
    );
    expect(filteredT2.payroll.totalRoundSalary).toBe(400_000);
    expect(filteredT2.seasonRoundNumber).toBe(1);
    expect(filteredT2.account.currentRoundNumber).toBe(1);
    expect(filteredT2.auditLogs.map((l) => l.id)).toEqual([
      'log-season-payroll',
    ]);

    // A15-13: filtrando T1 (encerrada, sem escrow), cashflowTimeline da T1 tem runningEscrow = 0 (zero contaminação do escrow da T2!)
    const filteredT1 = await ledgerUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      seasonId: 'season-1',
    });
    expect(filteredT1.cashflowTimeline).toEqual([
      expect.objectContaining({
        roundNumber: 0,
        availableBalance: 100_000_000,
        runningEscrow: 0,
        accountingBalance: 100_000_000,
      }),
    ]);

    // A15-07: clube criado por expansão na T2 consultando T1 (sem SeasonClub na T1) retorna lista vazia sem 404
    listSeasonClubsMock.mockResolvedValueOnce([]); // club-1 não participou da T1
    const expansionHistorical = await ledgerUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      seasonId: 'season-1',
    });
    expect(expansionHistorical.participatedInSeason).toBe(false);
    expect(expansionHistorical.payroll.players).toEqual([]);

    // Paginação por cursor + filtros no servidor
    const page1 = await ledgerUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      limit: 1,
    });
    expect(page1.totalFilteredCount).toBe(3);
    expect(page1.entries).toHaveLength(1);
    expect(page1.entries[0].sequence).toBe(3);
    expect(page1.nextCursorSequence).toBe(3);

    const page2 = await ledgerUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      limit: 1,
      cursorSequence: page1.nextCursorSequence!,
    });
    expect(page2.entries).toHaveLength(1);
    expect(page2.entries[0].sequence).toBe(2);
    expect(page2.nextCursorSequence).toBe(2);

    const searchFiltered = await ledgerUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      direction: 'credit',
      group: 'prizes_revenue',
      roundNumber: 1,
      search: 'prêmio',
    });
    expect(searchFiltered.entries.map((e) => e.id)).toEqual(['e-2']);

    // Estorno de escrow não infla fluxo operacional + detecta drift (integrityVerified: false)
    currentEntries = [
      ...club1Entries,
      FinancialLedgerEntry.create({
        id: 'e-4',
        federationId: 'fed-1',
        clubId: 'club-1',
        seasonId: 'season-2',
        sequence: 4,
        direction: 'credit',
        amount: 5_000_000n,
        escrowDelta: -5_000_000n,
        category: 'reversal',
        description: '=SUM(A1:A2) Estorno de escrow',
        causeRef: 'reversal:e-3',
        counterpartyLabel: 'Tesouraria',
        actorUserId: 'u-owner',
        actorRole: 'owner',
        idempotencyKey: 'key-004',
        requestPayloadHash: 'h-4',
        reversedEntryId: 'e-3',
        roundNumber: 1,
        createdAt: now,
      }),
    ];
    const drifted = await ledgerUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
    });
    expect(drifted.summary.integrityVerified).toBe(false);
    expect(drifted.summary.totalOperationalCredits).toBe(10_000_000);
    expect(drifted.summary.totalOperationalDebits).toBe(0);

    // ExportClubFinanceLedgerCsvUseCase: BOM UTF-8, proteção CSV Injection e bloqueio de rival (A15-07, A15-17)
    const exportCsvUc = new ExportClubFinanceLedgerCsvUseCase(
      fedReadPort,
      {
        execute: jest.fn().mockResolvedValue(makeSeasons('club_and_admins')),
      } as unknown as ListFederationSeasonsUseCase,
      {
        execute: findClubsByIdsMock,
      } as unknown as FindClubsByIdsUseCase,
      {
        findByClubId: jest.fn().mockResolvedValue(accounts[0]),
      } as unknown as ClubFinancialAccountRepository,
      readLedgerRepo,
    );

    await expect(
      exportCsvUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        viewerUserId: 'u-comm',
        viewerRole: FederationMemberRole.COMMISSIONER,
        viewerClubId: 'club-2',
      }),
    ).rejects.toBeInstanceOf(LedgerVisibilityForbiddenError);

    const csvResult = await exportCsvUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      seasonId: 'season-2',
    });
    expect(csvResult.filename).toBe('extrato-juv-t2.csv');
    expect(csvResult.rowsCount).toBe(3);
    expect(csvResult.truncated).toBe(false);
    expect(csvResult.csvContent.startsWith('\uFEFFSequencia;')).toBe(true);
    // CSV Injection neutralizado com prefixo `'`
    expect(csvResult.csvContent).toContain('"\'=SUM(A1:A2) Estorno de escrow"');

    // Indicador de truncamento quando o extrato excede FINANCE_CSV_EXPORT_MAX_ROWS
    const oversizedRow = {
      entry: club1Entries[0],
      runningBalance: 100_000_000n,
      isReversed: false,
      actorName: 'Sistema',
    };
    const truncatedLedgerRepo: FinancialLedgerRepository = {
      ...readLedgerRepo,
      exportClubLedgerRows: jest
        .fn()
        .mockResolvedValue(
          Array.from(
            { length: FINANCE_CSV_EXPORT_MAX_ROWS + 1 },
            () => oversizedRow,
          ),
        ),
    };
    const truncatedCsvUc = new ExportClubFinanceLedgerCsvUseCase(
      fedReadPort,
      {
        execute: jest.fn().mockResolvedValue(makeSeasons('club_and_admins')),
      } as unknown as ListFederationSeasonsUseCase,
      {
        execute: findClubsByIdsMock,
      } as unknown as FindClubsByIdsUseCase,
      {
        findByClubId: jest.fn().mockResolvedValue(accounts[0]),
      } as unknown as ClubFinancialAccountRepository,
      truncatedLedgerRepo,
    );
    const truncatedRes = await truncatedCsvUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
    });
    expect(truncatedRes.truncated).toBe(true);
    expect(truncatedRes.rowsCount).toBe(FINANCE_CSV_EXPORT_MAX_ROWS);

    // ListFederationClubAccountsUseCase projeta mapa por clubId
    const listAccountsUc = new ListFederationClubAccountsUseCase({
      findManyByFederation: jest.fn().mockResolvedValue(accounts),
    } as unknown as ClubFinancialAccountRepository);
    const map = await listAccountsUc.execute('fed-1');
    expect(map.get('club-1')?.accountingBalance).toBe(110_000_000n);
    expect(map.get('club-2')?.availableBalance).toBe(95_000_000n);
  });

  it('FIN-AUT-01, PLT-TEN-02 & FED-MEM-02: bloqueia bypass de club_and_admins via ?seasonId=<T1_publica>, filtra SQL global para sem-clube, redige/bloqueia CSV sob elenco mascarado e não mascara temporada finished', async () => {
    const mixedSeasons = [
      {
        id: 'season-1-finished',
        federationId: 'fed-1',
        number: 1,
        name: 'Temporada 01 (Pública)',
        status: 'finished' as const,
        launchMode: 'active_season' as const,
        rulesVersion: 1,
        setupConfig: {},
        financesConfig: { balanceVisibility: 'public' },
        operationsConfig: {},
        draftConfig: {
          draftMode: 'balanced_auto',
          executionTiming: 'pre_deploy',
        },
        createdAt: now,
      },
      {
        id: 'season-2-active',
        federationId: 'fed-1',
        number: 2,
        name: 'Temporada 02 (Privada)',
        status: 'active' as const,
        launchMode: 'active_season' as const,
        rulesVersion: 1,
        setupConfig: {},
        financesConfig: { balanceVisibility: 'club_and_admins' },
        operationsConfig: {},
        draftConfig: {
          draftMode: 'balanced_auto',
          executionTiming: 'pre_deploy',
        },
        createdAt: now,
      },
    ];

    const maskedMeta: FinanceFederationMetaRecord = {
      ...baseMeta,
      clubAssignmentMode: 'self_pick',
      hidePreDrawnRoster: true,
    };
    const fedReadPort: FinanceFederationReadPort = {
      findFederationMeta: jest.fn().mockResolvedValue(maskedMeta),
      listClubManagers: jest.fn().mockResolvedValue([
        {
          clubId: 'club-1',
          userId: 'u-member',
          userName: 'Técnico 1',
          username: 'tec1',
        },
      ]),
      findUserNamesByIds: jest.fn().mockResolvedValue(new Map()),
    };

    const auditLogsExecute = jest.fn().mockResolvedValue([
      {
        id: 'log-rival',
        action: 'FINANCE_ADMIN_ADJUSTMENT_POSTED',
        entityType: 'club_financial_account',
        entityId: 'club-2',
        metadata: { actorName: 'Admin', summary: 'Ajuste sigiloso T2' },
        createdAt: now,
      },
      {
        id: 'log-global',
        action: 'FEDERATION_DEPLOYED',
        entityType: 'federation',
        entityId: 'fed-1',
        metadata: { actorName: 'Admin', summary: 'Federação publicada' },
        createdAt: now,
      },
    ]);

    const payrollLeakEntry = FinancialLedgerEntry.create({
      id: 'e-payroll-vacant',
      federationId: 'fed-1',
      clubId: 'club-2',
      seasonId: 'season-2-active',
      sequence: 2,
      direction: 'debit',
      amount: 450_000n,
      category: 'salary_payroll',
      description: 'Folha salarial — Rodada 1 (18 atletas).',
      causeRef: 'payroll:r1:club-2',
      counterpartyLabel: 'Folha do Elenco (18 atletas)',
      actorUserId: 'u-owner',
      actorRole: 'owner',
      idempotencyKey: 'key-payroll-vacant',
      requestPayloadHash: 'h-pv',
      roundNumber: 1,
      createdAt: now,
    });
    const readLedgerRepo = createInMemoryReadLedgerRepo(
      () => [payrollLeakEntry],
      new Map(),
    );

    const overviewUc = new GetFederationFinancesOverviewUseCase(
      fedReadPort,
      {
        execute: jest.fn().mockResolvedValue(mixedSeasons),
      } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonCompetitionsUseCase,
      {
        execute: jest.fn().mockResolvedValue(clubs),
      } as unknown as ListSeasonClubsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonSquadPayrollUseCase,
      {
        execute: jest.fn().mockResolvedValue(
          new Map([
            [
              'club-2',
              {
                clubId: 'club-2',
                squadCount: 18,
                averageOvr: 88.5,
                highlightPlayers: [],
              },
            ],
          ]),
        ),
      } as unknown as GetClubsRosterStatsUseCase,
      {
        findManyByFederation: jest.fn().mockResolvedValue(accounts),
      } as unknown as ClubFinancialAccountRepository,
      readLedgerRepo,
      {
        execute: auditLogsExecute,
      } as unknown as ListFederationAuditLogsUseCase,
    );

    // 1. Bypass multi-temporada bloqueado: consultar T1 (finished, public) quando T2 (active) é club_and_admins
    // mascara saldos vivos de rivais e audit_logs de rivais para MEMBER e COMMISSIONER!
    const t1OverviewAsRival = await overviewUc.execute({
      federationId: 'fed-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      seasonId: 'season-1-finished',
    });
    const rivalRowT1 = t1OverviewAsRival.clubs.find(
      (c) => c.clubId === 'club-2',
    )!;
    expect(rivalRowT1.isMasked).toBe(true);
    expect(rivalRowT1.accountingBalance).toBeNull();
    // Temporada finished NÃO aplica mascaramento pré-sorteado FED-MEM-02 sobre o histórico encerrado
    expect(rivalRowT1.isRosterMasked).toBe(false);
    expect(rivalRowT1.averageOvr).toBe(88.5);
    expect(t1OverviewAsRival.viewer.canInspectAllClubs).toBe(false);
    expect(t1OverviewAsRival.recentAuditLogs.map((l) => l.id)).toEqual([
      'log-global',
    ]);

    // 2. COMMISSIONER sem clube sob club_and_admins consulta apenas eventos globais no SQL (sem truncar por logs de rivais)
    auditLogsExecute.mockClear();
    await overviewUc.execute({
      federationId: 'fed-1',
      viewerUserId: 'u-comm',
      viewerRole: FederationMemberRole.COMMISSIONER,
      viewerClubId: null,
      seasonId: 'season-1-finished',
    });
    expect(auditLogsExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        actions: ['FEDERATION_DEPLOYED', 'FINANCE_PAYROLL_ROUND_BILLED'],
      }),
    );
    const callArg = (auditLogsExecute.mock.calls as unknown[][])[0]?.[0] as
      | Record<string, unknown>
      | undefined;
    expect(callArg?.['actionPrefixes']).toBeUndefined();

    // 3. GetClubFinanceLedgerUseCase e ExportClubFinanceLedgerCsvUseCase também bloqueiam bypass via ?seasonId=season-1-finished
    const ledgerUc = new GetClubFinanceLedgerUseCase(
      fedReadPort,
      {
        execute: jest.fn().mockResolvedValue(mixedSeasons),
      } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonCompetitionsUseCase,
      {
        execute: jest.fn().mockResolvedValue(clubs),
      } as unknown as ListSeasonClubsUseCase,
      {
        execute: jest.fn().mockResolvedValue(clubs),
      } as unknown as FindClubsByIdsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonSquadPayrollUseCase,
      {
        findByClubId: jest.fn().mockResolvedValue(accounts[1]),
      } as unknown as ClubFinancialAccountRepository,
      readLedgerRepo,
      {
        execute: auditLogsExecute,
      } as unknown as ListFederationAuditLogsUseCase,
    );
    await expect(
      ledgerUc.execute({
        federationId: 'fed-1',
        clubId: 'club-2',
        viewerUserId: 'u-comm',
        viewerRole: FederationMemberRole.COMMISSIONER,
        viewerClubId: 'club-1',
        seasonId: 'season-1-finished',
      }),
    ).rejects.toBeInstanceOf(LedgerVisibilityForbiddenError);

    const exportCsvUc = new ExportClubFinanceLedgerCsvUseCase(
      fedReadPort,
      {
        execute: jest.fn().mockResolvedValue(mixedSeasons),
      } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue(clubs),
      } as unknown as FindClubsByIdsUseCase,
      {
        findByClubId: jest.fn().mockResolvedValue(accounts[1]),
      } as unknown as ClubFinancialAccountRepository,
      readLedgerRepo,
    );
    await expect(
      exportCsvUc.execute({
        federationId: 'fed-1',
        clubId: 'club-2',
        viewerUserId: 'u-member',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        seasonId: 'season-1-finished',
      }),
    ).rejects.toBeInstanceOf(LedgerVisibilityForbiddenError);

    // 4. FED-MEM-02 sob temporada active pública: clube vago mascarado redige descrição de salary_payroll no ledger e bloqueia CSV para não-admin
    const publicPreDeploySeasons = [
      {
        ...mixedSeasons[1],
        financesConfig: { balanceVisibility: 'public' },
      },
    ];
    const maskedLedgerUc = new GetClubFinanceLedgerUseCase(
      fedReadPort,
      {
        execute: jest.fn().mockResolvedValue(publicPreDeploySeasons),
      } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonCompetitionsUseCase,
      {
        execute: jest.fn().mockResolvedValue(clubs),
      } as unknown as ListSeasonClubsUseCase,
      {
        execute: jest.fn().mockResolvedValue(clubs),
      } as unknown as FindClubsByIdsUseCase,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListSeasonSquadPayrollUseCase,
      {
        findByClubId: jest.fn().mockResolvedValue(accounts[1]),
      } as unknown as ClubFinancialAccountRepository,
      readLedgerRepo,
      {
        execute: jest.fn().mockResolvedValue([]),
      } as unknown as ListFederationAuditLogsUseCase,
    );
    const maskedLedgerRes = await maskedLedgerUc.execute({
      federationId: 'fed-1',
      clubId: 'club-2',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
    });
    expect(maskedLedgerRes.isRosterMasked).toBe(true);
    expect(maskedLedgerRes.entries[0].description).toBe(
      'Lançamento oculto (elenco pré-sorteado mascarado).',
    );
    expect(maskedLedgerRes.entries[0].description).not.toContain('18 atletas');

    const maskedExportCsvUc = new ExportClubFinanceLedgerCsvUseCase(
      fedReadPort,
      {
        execute: jest.fn().mockResolvedValue(publicPreDeploySeasons),
      } as unknown as ListFederationSeasonsUseCase,
      {
        execute: jest.fn().mockResolvedValue(clubs),
      } as unknown as FindClubsByIdsUseCase,
      {
        findByClubId: jest.fn().mockResolvedValue(accounts[1]),
      } as unknown as ClubFinancialAccountRepository,
      readLedgerRepo,
    );
    await expect(
      maskedExportCsvUc.execute({
        federationId: 'fed-1',
        clubId: 'club-2',
        viewerUserId: 'u-member',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
      }),
    ).rejects.toBeInstanceOf(LedgerVisibilityForbiddenError);

    // OWNER/ADMIN continua conseguindo exportar CSV de clube vago
    const adminExport = await maskedExportCsvUc.execute({
      federationId: 'fed-1',
      clubId: 'club-2',
      viewerUserId: 'u-owner',
      viewerRole: FederationMemberRole.OWNER,
      viewerClubId: null,
    });
    expect(adminExport.rowsCount).toBe(1);
  });
});
