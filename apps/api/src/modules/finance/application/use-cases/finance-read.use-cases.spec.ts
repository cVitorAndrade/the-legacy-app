import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import {
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
  ListSeasonSquadPayrollUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { ClubFinancialAccount } from 'src/modules/finance/domain/entities/club-financial-account.entity';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import { FinancialLedgerRepository } from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import { ListFederationSeasonsUseCase } from 'src/modules/season/application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  FinanceSeasonNotFoundError,
  LedgerVisibilityForbiddenError,
} from '../errors/finance.errors';
import { FinanceFederationReadPort } from '../ports/finance-federation-read.port';
import { GetClubFinanceLedgerUseCase } from './get-club-finance-ledger/get-club-finance-ledger.use-case';
import { GetFederationFinancesOverviewUseCase } from './get-federation-finances-overview/get-federation-finances-overview.use-case';
import { ListFederationClubAccountsUseCase } from './list-federation-club-accounts/list-federation-club-accounts.use-case';

describe('Finance Read Use Cases (FIN-AUT-01, FIN-LED-05, FIN-LED-08, PLT-TEN-02)', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');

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

  const makeSeasons = (balanceVisibility: 'public' | 'club_and_admins') => [
    {
      id: 'season-2',
      federationId: 'fed-1',
      number: 2,
      name: 'Temporada 02',
      status: 'active' as const,
      launchMode: 'active_season' as const,
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: { balanceVisibility, salariesEnabled: true },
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
      financesConfig: { balanceVisibility, salariesEnabled: true },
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
        currentRoundNumber: 1,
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

  it('FIN-AUT-01 & PLT-TEN-02: Overview mascara saldos rivais server-side em club_and_admins para MEMBER e bloqueia escrita para COMMISSIONER', async () => {
    const fedReadPort: FinanceFederationReadPort = {
      findFederationMeta: jest.fn().mockResolvedValue(meta),
      listClubManagers: jest.fn().mockResolvedValue([]),
      findUserNamesByIds: jest.fn().mockResolvedValue(new Map()),
    };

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
      {
        execute: jest.fn().mockResolvedValue([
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
        ]),
      } as unknown as ListFederationAuditLogsUseCase,
    );

    // Member comum: vê próprio clube, rival mascarado e NENHUM log FINANCE_* de rival vaza
    const memberView = await overviewUc.execute({
      federationId: 'fed-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
    });
    expect(memberView.viewer.canWriteTreasury).toBe(false);
    expect(memberView.viewer.canInspectAllClubs).toBe(false);
    const own = memberView.clubs.find((c) => c.clubId === 'club-1')!;
    const rival = memberView.clubs.find((c) => c.clubId === 'club-2')!;
    expect(own.isMasked).toBe(false);
    expect(own.accountingBalance).toBe(110_000_000);
    expect(rival.isMasked).toBe(true);
    expect(rival.accountingBalance).toBeNull();
    expect(rival.canInspect).toBe(false);
    expect(memberView.recentAuditLogs.map((l) => l.id)).toEqual([
      'log-own-adj',
      'log-batch-payroll',
    ]);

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

  it('FIN-LED-05 & FIN-LED-08 & PLT-TEN-02: GetClubFinanceLedger bloqueia rival antes de ler ledger, valida seasonId desconhecido, filtra paginação/auditoria e exclui estorno de escrow do fluxo operacional', async () => {
    const fedReadPort: FinanceFederationReadPort = {
      findFederationMeta: jest.fn().mockResolvedValue(meta),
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
        acquiredPrice: null,
        isOnLoan: false,
        loanFromClubId: null,
        isPreAllocated: false,
      },
    ]);
    const listByClubMock = jest.fn().mockResolvedValue(club1Entries);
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

    const ledgerUc = new GetClubFinanceLedgerUseCase(
      fedReadPort,
      {
        execute: jest.fn().mockResolvedValue(makeSeasons('club_and_admins')),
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
        findByClubId: jest.fn().mockResolvedValue(accounts[0]),
      } as unknown as ClubFinancialAccountRepository,
      {
        listByClub: listByClubMock,
      } as unknown as FinancialLedgerRepository,
      {
        execute: listAuditLogsMock,
      } as unknown as ListFederationAuditLogsUseCase,
    );

    // Rival tentando ler club-1 com balanceVisibility=club_and_admins -> 403 ANTES de consultar ledger/folha/auditoria
    await expect(
      ledgerUc.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        viewerUserId: 'u-rival',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-2',
      }),
    ).rejects.toBeInstanceOf(LedgerVisibilityForbiddenError);
    expect(listByClubMock).not.toHaveBeenCalled();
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

    // Próprio técnico filtrando apenas season-2 mantém runningBalance exato do histórico contínuo (100M + 10M - 5M = 105M)
    const filtered = await ledgerUc.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      viewerUserId: 'u-member',
      viewerRole: FederationMemberRole.MEMBER,
      viewerClubId: 'club-1',
      seasonId: 'season-2',
    });

    expect(filtered.summary.integrityVerified).toBe(true);
    expect(filtered.summary.availableBalance).toBe(105_000_000);
    expect(filtered.summary.escrowReserved).toBe(5_000_000);
    expect(filtered.summary.accountingBalance).toBe(110_000_000);
    expect(filtered.entries).toHaveLength(2); // somente e-3 e e-2 da season-2
    expect(filtered.entries[0].sequence).toBe(3);
    expect(filtered.entries[0].runningBalance).toBe(105_000_000);
    expect(filtered.entries[1].sequence).toBe(2);
    expect(filtered.entries[1].runningBalance).toBe(110_000_000);
    expect(filtered.entries[1].actorName).toBe('Organizador Alex');
    expect(filtered.payroll.totalRoundSalary).toBe(250_000);
    // Log de cobrança individual de club-2 NÃO vaza para club-1
    expect(filtered.auditLogs.map((l) => l.id)).toEqual(['log-season-payroll']);

    // Paginação por cursor + filtros (limit=1, cursorSequence, direction, group, roundNumber, search)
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

    // Estorno de escrow (escrowDelta != 0) não infla fluxo operacional + detecta drift (integrityVerified: false)
    const entriesWithEscrowReversal = [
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
        description: 'Estorno de escrow',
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
    listByClubMock.mockResolvedValueOnce(entriesWithEscrowReversal);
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

    // ListFederationClubAccountsUseCase projeta mapa por clubId
    const listAccountsUc = new ListFederationClubAccountsUseCase({
      findManyByFederation: jest.fn().mockResolvedValue(accounts),
    } as unknown as ClubFinancialAccountRepository);
    const map = await listAccountsUc.execute('fed-1');
    expect(map.get('club-1')?.accountingBalance).toBe(110_000_000n);
    expect(map.get('club-2')?.availableBalance).toBe(95_000_000n);
  });
});
