import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import { AuditLog } from 'src/modules/audit/domain/entities/audit-log.entity';
import { ClubSummaryDto } from 'src/modules/club/application/dtos/club-summary.dto';
import {
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
  ListSeasonSquadPayrollUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { CompetitionSummaryDto } from 'src/modules/competition/application/dtos/competition-summary.dto';
import { GetSeasonDashboardStandingsUseCase } from 'src/modules/competition/application/use-cases/get-season-dashboard-standings/get-season-dashboard-standings.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import { ClubChangeRequestRepository } from 'src/modules/federation/domain/repositories/club-change-request.repository';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationJoinRequestRepository } from 'src/modules/federation/domain/repositories/federation-join-request.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { ListFederationClubAccountsUseCase } from 'src/modules/finance/application/use-cases/list-federation-club-accounts/list-federation-club-accounts.use-case';
import { SeasonSummaryDto } from 'src/modules/season/application/dtos/season-summary.dto';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  GetFederationDashboardUseCase,
  PUBLIC_DASHBOARD_AUDIT_ACTIONS,
} from './get-federation-dashboard.use-case';

describe('GetFederationDashboardUseCase (A02-01..16, T05-08)', () => {
  const findFedWithOwner = jest.fn();
  const findMembers = jest.fn();
  const findSeason = jest.fn();
  const listComps = jest.fn();
  const getDashboardStandings = jest.fn();
  const listClubs = jest.fn();
  const listClubAccounts = jest.fn();
  const getRosterStats = jest.fn();
  const listAuditLogs = jest.fn();
  const listSquadPayroll = jest.fn();
  const countPendingJoins = jest.fn();
  const countPendingPrefs = jest.fn();
  const countPendingChanges = jest.fn();

  const useCase = new GetFederationDashboardUseCase(
    { findByIdWithOwner: findFedWithOwner } as unknown as FederationRepository,
    {
      findManyByFederation: findMembers,
    } as unknown as FederationMemberRepository,
    { execute: findSeason } as unknown as FindActiveSeasonByFederationUseCase,
    { execute: listComps } as unknown as ListSeasonCompetitionsUseCase,
    {
      execute: getDashboardStandings,
    } as unknown as GetSeasonDashboardStandingsUseCase,
    { execute: listClubs } as unknown as ListSeasonClubsUseCase,
    {
      execute: listClubAccounts,
    } as unknown as ListFederationClubAccountsUseCase,
    { execute: getRosterStats } as unknown as GetClubsRosterStatsUseCase,
    { execute: listAuditLogs } as unknown as ListFederationAuditLogsUseCase,
    { execute: listSquadPayroll } as unknown as ListSeasonSquadPayrollUseCase,
    {
      countPendingByFederationIds: countPendingJoins,
    } as unknown as FederationJoinRequestRepository,
    {
      countPendingByFederationSeasons: countPendingPrefs,
    } as unknown as ClubPreferenceRequestRepository,
    {
      countPendingByFederationSeasons: countPendingChanges,
    } as unknown as ClubChangeRequestRepository,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    listClubAccounts.mockResolvedValue(new Map());
    getDashboardStandings.mockResolvedValue({
      standingByClubId: new Map(),
      pendingCupParticipantsCount: 0,
    });
    listSquadPayroll.mockResolvedValue([]);
    countPendingJoins.mockResolvedValue(new Map());
    countPendingPrefs.mockResolvedValue(new Map());
    countPendingChanges.mockResolvedValue(new Map());
  });

  it('PLT-TEN-02: lança FederationNotFoundError quando a federação não existe ou usuário não é membro (sem consultar temporada nem auditoria)', async () => {
    findFedWithOwner.mockResolvedValueOnce(null);
    await expect(
      useCase.execute({ federationId: 'missing', userId: 'u1' }),
    ).rejects.toBeInstanceOf(FederationNotFoundError);

    const fed = new Federation(
      {
        ownerId: 'u2',
        name: 'Liga Privada',
        slug: 'liga-privada',
        visibility: 'private',
        status: 'closed',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: {
          mode: 'self_pick',
          allowPreferenceList: true,
          hidePreDrawnRoster: true,
          respectDivisionsOnDraw: true,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
      },
      'fed-1',
    );
    findFedWithOwner.mockResolvedValueOnce({
      federation: fed,
      ownerName: 'Outro',
    });
    findMembers.mockResolvedValueOnce([]);

    await expect(
      useCase.execute({ federationId: 'fed-1', userId: 'u1' }),
    ).rejects.toBeInstanceOf(FederationNotFoundError);
    expect(findSeason).not.toHaveBeenCalled();
    expect(listAuditLogs).not.toHaveBeenCalled();
  });

  it('CMP-FMT-01 / FIN-LED-05 / A02-01 / A02-04 / A02-09 / A02-12 / A02-16: retorna divisões enriquecidas, copas, folha real, managerId=memberId, clube órfão com divisionId=null e sem draftSeed', async () => {
    const fed = new Federation(
      {
        ownerId: 'u1',
        name: 'Liga Legacy',
        slug: 'liga-legacy',
        visibility: 'public',
        status: 'open',
        timezone: 'America/Sao_Paulo',
        patchUsed: 'PES 6 Vanilla',
        currencySymbol: '€',
        currencyPreset: 'EUR',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: {
          mode: 'self_pick',
          allowPreferenceList: true,
          hidePreDrawnRoster: true,
          respectDivisionsOnDraw: true,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
      },
      'fed-1',
    );
    const season: SeasonSummaryDto = {
      id: 'season-1',
      federationId: 'fed-1',
      number: 1,
      name: 'Temporada 01',
      status: 'active',
      launchMode: 'active_season',
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: {
        salariesEnabled: true,
        loanSalaryPayer: 'receiving_club',
      },
      operationsConfig: {},
      draftConfig: {
        draftMode: 'snake',
        executionTiming: 'post_deploy',
        seed: 'SECRET-SEED-DO-NOT-EXPOSE',
      },
      createdAt: new Date(),
    };
    const league: CompetitionSummaryDto = {
      id: 'div-1',
      federationId: 'fed-1',
      seasonId: 'season-1',
      seriesId: 'series-1',
      sourceClientId: null,
      kind: 'league',
      category: null,
      name: 'Série A',
      acronym: 'SRA',
      color: '#9cff93',
      divisionLevel: 1,
      clubsCount: 16,
      format: 'points_knockout',
      matchFormat: 'round_trip',
      totalRounds: 30,
      knockoutSlots: 4,
      stages: [
        { id: 'st-1', order: 1, name: 'Fase de Liga', type: 'LEAGUE' },
        { id: 'st-2', order: 2, name: 'Mata-Mata Final', type: 'KNOCKOUT' },
      ],
      promotionSlots: 0,
      relegationSlots: 3,
      promotionDestinationId: null,
      relegationDestinationId: 'div-2',
      scheduleConfig: {},
      status: 'active',
    };
    const cup: CompetitionSummaryDto = {
      id: 'cup-1',
      federationId: 'fed-1',
      seasonId: 'season-1',
      seriesId: 'series-cup',
      sourceClientId: null,
      kind: 'cup',
      category: 'main',
      name: 'Copa Nacional',
      acronym: 'CN',
      color: '#00e3fd',
      divisionLevel: null,
      clubsCount: 16,
      format: 'knockout',
      matchFormat: null,
      totalRounds: null,
      knockoutSlots: 16,
      stages: [
        { id: 'st-c1', order: 1, name: 'Eliminatórias', type: 'KNOCKOUT' },
      ],
      promotionSlots: 0,
      relegationSlots: 0,
      promotionDestinationId: null,
      relegationDestinationId: null,
      scheduleConfig: {},
      status: 'pending',
    };
    const club1: ClubSummaryDto = {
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
      initialBudget: 50_000_000n,
      isEconomyFrozen: false,
      version: 1,
    };
    const cupOnlyClub: ClubSummaryDto = {
      ...club1,
      id: 'club-cup-only',
      divisionCompetitionId: null,
      optClubIndex: 1,
      name: 'Copa Only FC',
      abbreviation: 'COP',
    };

    findFedWithOwner.mockResolvedValueOnce({
      federation: fed,
      ownerName: 'Alex',
    });
    findMembers.mockResolvedValueOnce([
      {
        member: new FederationMember(
          {
            federationId: 'fed-1',
            userId: 'u1',
            clubId: 'club-1',
            role: FederationMemberRole.OWNER,
            status: 'bound',
          },
          'mem-1',
        ),
        userName: 'Alex',
        username: 'alex',
      },
    ]);
    findSeason.mockResolvedValueOnce(season);
    listClubAccounts.mockResolvedValueOnce(
      new Map([
        [
          'club-1',
          {
            clubId: 'club-1',
            accountingBalance: 42_000_000n,
            availableBalance: 38_000_000n,
            escrowReserved: 4_000_000n,
            lastSequence: 5,
            currentRoundNumber: 2,
            version: 5,
          },
        ],
      ]),
    );
    listSquadPayroll.mockResolvedValueOnce([
      {
        clubId: 'club-1',
        playerId: 'p1',
        shirtNumber: 10,
        name: 'Henry',
        registeredPosition: 'CF',
        overall: 92,
        age: 28,
        salary: 1_200_000n,
        acquiredPrice: 0n,
        isOnLoan: false,
        loanFromClubId: null,
        isPreAllocated: false,
        isLoanedOutByClub: false,
      },
      {
        clubId: 'club-1',
        playerId: 'p2',
        shirtNumber: 1,
        name: 'Lehmann',
        registeredPosition: 'GK',
        overall: 85,
        age: 35,
        salary: 650_000n,
        acquiredPrice: 0n,
        isOnLoan: false,
        loanFromClubId: null,
        isPreAllocated: false,
        isLoanedOutByClub: false,
      },
    ]);
    listAuditLogs.mockResolvedValueOnce([
      new AuditLog({
        federationId: 'fed-1',
        actorUserId: 'u1',
        action: 'UNKNOWN_INTERNAL_EVENT',
        entityType: 'SomeInternalTable',
        entityId: 'fed-1',
      }),
    ]);
    listComps.mockResolvedValueOnce([league, cup]);
    listClubs.mockResolvedValueOnce([club1, cupOnlyClub]);
    getRosterStats.mockResolvedValueOnce(new Map());
    countPendingJoins.mockResolvedValueOnce(new Map([['fed-1', 2]]));
    countPendingPrefs.mockResolvedValueOnce(new Map([['fed-1', 1]]));
    countPendingChanges.mockResolvedValueOnce(new Map([['fed-1', 1]]));

    const res = await useCase.execute({ federationId: 'fed-1', userId: 'u1' });

    expect(res.federation.timezone).toBe('America/Sao_Paulo');
    expect(res.season).not.toBeNull();
    // A02-04: draftSeed removido do payload do Dashboard
    expect('draftSeed' in (res.season ?? {})).toBe(false);
    // A02-03: isPreDrawnRoster derivado da config real (snake + post_deploy -> false)
    expect(res.season?.isPreDrawnRoster).toBe(false);
    expect(res.membership.adminPendingActionsCount).toBe(4);

    // A02-12: divisões enriquecidas com format, stages e zonas + copas
    expect(res.divisions[0]).toMatchObject({
      id: 'div-1',
      format: 'points_knockout',
      matchFormat: 'round_trip',
      totalRounds: 30,
      promotionSlots: 0,
      relegationSlots: 3,
      knockoutQualifiers: 4,
      stages: [
        { id: 'st-1', order: 1, name: 'Fase de Liga', type: 'LEAGUE' },
        { id: 'st-2', order: 2, name: 'Mata-Mata Final', type: 'KNOCKOUT' },
      ],
    });
    expect(res.cups).toHaveLength(1);
    expect(res.cups[0].name).toBe('Copa Nacional');
    expect(res.cups[0].color).toBe('#00e3fd');
    expect(res.cups[0].status).toBe('pending');

    // A02-09 / T05-08: managerId é memberId ('mem-1'), não userId ('u1')
    expect(res.clubs[0].managerId).toBe('mem-1');
    // A02-16: clube sem divisão mantém divisionId=null (não cai em divisions[0])
    expect(res.clubs[1].divisionId).toBeNull();
    expect(res.clubs[1].divisionName).toBeNull();
    expect(res.clubs[1].divisionLevel).toBeNull();

    // A02-01: folha salarial real do clube ativo sem heurística 18%
    expect(res.viewerClubFinance).toEqual({
      clubId: 'club-1',
      accountingBalance: 42_000_000,
      availableBalance: 38_000_000,
      escrowReserved: 4_000_000,
      estimatedRoundPayroll: 1_850_000,
      salariesEnabled: true,
      isEconomyFrozen: false,
      currencySymbol: '€',
    });

    // A02-04: ação desconhecida não vaza nome técnico interno em inglês
    expect(res.recentAuditLogs[0].summary).toBe(
      'Evento registrado na federação.',
    );
  });

  it('FED-MEM-02 / FIN-AUT-01 / PLT-TEN-01 (A02-03, A02-04): não mascara rivais após draft ao vivo concluído e bloqueia logs administrativos/privados para MEMBER e COMMISSIONER via filtro pré-LIMIT', async () => {
    const fed = new Federation(
      {
        ownerId: 'u-owner',
        name: 'Liga Fechada',
        slug: 'liga-fechada',
        visibility: 'private',
        status: 'open',
        patchUsed: 'PES 6 Vanilla',
        currencySymbol: '€',
        currencyPreset: 'EUR',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: {
          mode: 'self_pick',
          allowPreferenceList: false,
          hidePreDrawnRoster: true,
          respectDivisionsOnDraw: true,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
      },
      'fed-1',
    );
    // Draft ao vivo (snake + post_deploy) já concluído (status = active): hidePreDrawnRoster NÃO deve mascarar rivais (A02-03)
    const season: SeasonSummaryDto = {
      id: 'season-1',
      federationId: 'fed-1',
      number: 1,
      name: 'Temporada 01',
      status: 'active',
      launchMode: 'open_registrations',
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: {
        balanceVisibility: 'club_and_admins',
        salariesEnabled: false,
      },
      operationsConfig: {},
      draftConfig: {
        draftMode: 'snake',
        executionTiming: 'post_deploy',
      },
      createdAt: new Date(),
    };
    const club1: ClubSummaryDto = {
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
      initialBudget: 50_000_000n,
      isEconomyFrozen: false,
      version: 1,
    };
    const club2: ClubSummaryDto = {
      ...club1,
      id: 'club-2',
      optClubIndex: 1,
      name: 'Chelsea',
      abbreviation: 'CHE',
    };

    findFedWithOwner.mockResolvedValueOnce({
      federation: fed,
      ownerName: 'Admin',
    });
    findMembers.mockResolvedValueOnce([
      {
        member: new FederationMember(
          {
            federationId: 'fed-1',
            userId: 'u-comm',
            clubId: 'club-1',
            role: FederationMemberRole.COMMISSIONER,
            status: 'bound',
          },
          'mem-comm',
        ),
        userName: 'Comissário',
        username: 'comissario',
      },
    ]);
    findSeason.mockResolvedValueOnce(season);
    listAuditLogs.mockResolvedValueOnce([
      new AuditLog(
        {
          federationId: 'fed-1',
          actorUserId: 'u-owner',
          action: 'INVITE_CREATED',
          entityType: 'federation_invite',
          entityId: 'inv-1',
          metadata: { summary: 'Convite sigiloso criado' },
        },
        'aud-invite',
      ),
      new AuditLog(
        {
          federationId: 'fed-1',
          actorUserId: 'u-other',
          action: 'PREFERENCE_SUBMITTED',
          entityType: 'club_preference_request',
          entityId: 'pref-1',
          metadata: { summary: 'Preferência secreta de rival' },
        },
        'aud-pref',
      ),
      new AuditLog(
        {
          federationId: 'fed-1',
          actorUserId: 'u-owner',
          action: 'FINANCE_ADMIN_ADJUSTMENT_POSTED',
          entityType: 'club_financial_account',
          entityId: 'club-2',
          metadata: {
            actorName: 'Admin',
            summary: 'Crédito sigiloso de € 50M em Chelsea',
          },
        },
        'aud-rival-fin',
      ),
      new AuditLog(
        {
          federationId: 'fed-1',
          actorUserId: 'u-owner',
          action: 'FINANCE_ADMIN_ADJUSTMENT_POSTED',
          entityType: 'club_financial_account',
          entityId: 'club-1',
          metadata: {
            actorName: 'Admin',
            summary: 'Bônus em Arsenal',
          },
        },
        'aud-own-fin',
      ),
      new AuditLog(
        {
          federationId: 'fed-1',
          actorUserId: 'u-owner',
          action: 'FEDERATION_DEPLOYED',
          entityType: 'Federation',
          entityId: 'fed-1',
        },
        'aud-deploy',
      ),
    ]);
    listClubAccounts.mockResolvedValueOnce(
      new Map([
        [
          'club-1',
          {
            clubId: 'club-1',
            accountingBalance: 65_000_000n,
            availableBalance: 60_000_000n,
            escrowReserved: 5_000_000n,
            lastSequence: 4,
            currentRoundNumber: 1,
            version: 4,
          },
        ],
        [
          'club-2',
          {
            clubId: 'club-2',
            accountingBalance: 99_000_000n,
            availableBalance: 99_000_000n,
            escrowReserved: 0n,
            lastSequence: 2,
            currentRoundNumber: 1,
            version: 2,
          },
        ],
      ]),
    );
    listComps.mockResolvedValueOnce([]);
    listClubs.mockResolvedValueOnce([club1, club2]);
    getRosterStats.mockResolvedValueOnce(
      new Map([
        [
          'club-2',
          {
            clubId: 'club-2',
            squadCount: 22,
            averageOvr: 83.4,
            highlightPlayers: [
              {
                playerId: 'p-chelsea',
                name: 'Drogba',
                position: 'CF',
                overall: 89,
                isPreAllocated: false,
              },
            ],
          },
        ],
      ]),
    );

    const res = await useCase.execute({
      federationId: 'fed-1',
      userId: 'u-comm',
    });

    // Verifica que o filtro de allowlist + clubScope + includeActionEntityPairs foi passado ao SQL ANTES do LIMIT (A02-04)
    expect(listAuditLogs).toHaveBeenCalledWith({
      federationId: 'fed-1',
      limit: 15,
      actions: PUBLIC_DASHBOARD_AUDIT_ACTIONS,
      actionPrefixes: ['FINANCE_'],
      clubScope: {
        clubId: 'club-1',
        includeActions: PUBLIC_DASHBOARD_AUDIT_ACTIONS,
        includeActionEntityPairs: [
          { action: 'FINANCE_PAYROLL_ROUND_BILLED', entityType: 'season' },
        ],
      },
    });

    const own = res.clubs.find((c) => c.id === 'club-1')!;
    const rival = res.clubs.find((c) => c.id === 'club-2')!;
    expect(own.isBudgetMasked).toBe(false);
    expect(own.budget).toBe(65_000_000);
    // FIN-AUT-01: COMMISSIONER também tem saldo de rival mascarado em club_and_admins
    expect(rival.isBudgetMasked).toBe(true);
    expect(rival.budget).toBe(0);
    expect(rival.availableBalance).toBeNull();
    // A02-03: após draft ao vivo concluído, elenco/OVR de rival permanece visível
    expect(rival.averageOvr).toBe(83.4);
    expect(rival.highlightPlayers).toHaveLength(1);

    // Defesa em profundidade: INVITE_*, PREFERENCE_* e FINANCE_* de club-2 não vazam
    expect(res.recentAuditLogs.map((l) => l.id)).toEqual([
      'aud-own-fin',
      'aud-deploy',
    ]);
  });

  it('FIN-SAL-01 / FED-MEM-02 / A02-03: calcula folha com loanSalaryPayer=origin_club, zera folha em isLiveDraftPending, omite viewerClubFinance sem clube e desativa mascaramento em season finished', async () => {
    const fed = new Federation(
      {
        name: 'Liga Bordas',
        slug: 'liga-bordas',
        ownerId: 'u-owner',
        visibility: 'public',
        status: 'open',
        timezone: 'America/Sao_Paulo',
        patchUsed: 'PES 6',
        currencySymbol: '€',
        currencyPreset: 'EUR',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: {
          mode: 'self_pick',
          allowPreferenceList: false,
          hidePreDrawnRoster: true,
          respectDivisionsOnDraw: false,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
      },
      'fed-1',
    );
    const club1: ClubSummaryDto = {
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
      initialBudget: 50_000_000n,
      isEconomyFrozen: false,
      version: 1,
    };

    // Caso 1: loanSalaryPayer = 'origin_club' inclui atleta cedido pelo clube e exclui atleta emprestado de terceiros
    findFedWithOwner.mockResolvedValueOnce({
      federation: fed,
      ownerName: 'Owner',
    });
    findMembers.mockResolvedValueOnce([
      {
        member: new FederationMember(
          {
            federationId: 'fed-1',
            userId: 'u-1',
            clubId: 'club-1',
            role: FederationMemberRole.MEMBER,
            status: 'bound',
          },
          'mem-1',
        ),
        userName: 'Tech',
        username: 'tech',
      },
    ]);
    findSeason.mockResolvedValueOnce({
      id: 'season-1',
      federationId: 'fed-1',
      number: 1,
      name: 'Temporada 01',
      status: 'active',
      patchLabel: 'PES 6',
      financesConfig: { salariesEnabled: true, loanSalaryPayer: 'origin_club' },
      operationsConfig: {},
      draftConfig: { draftMode: 'snake', executionTiming: 'post_deploy' },
      draftStatus: 'completed',
    } as SeasonSummaryDto);
    listClubAccounts.mockResolvedValueOnce(new Map());
    listAuditLogs.mockResolvedValueOnce([]);
    listComps.mockResolvedValueOnce([]);
    listClubs.mockResolvedValueOnce([club1]);
    listSquadPayroll.mockResolvedValueOnce([
      {
        clubId: 'club-1',
        playerId: 'p-own',
        shirtNumber: 10,
        name: 'Proprio',
        registeredPosition: 'CF',
        overall: 85,
        age: 24,
        salary: 1_000_000n,
        acquiredPrice: 0n,
        isOnLoan: false,
        loanFromClubId: null,
        isPreAllocated: false,
        isLoanedOutByClub: false,
      },
      {
        clubId: 'club-2',
        playerId: 'p-loaned-out',
        shirtNumber: 9,
        name: 'Cedido',
        registeredPosition: 'CF',
        overall: 82,
        age: 22,
        salary: 500_000n,
        acquiredPrice: 0n,
        isOnLoan: true,
        loanFromClubId: 'club-1',
        isPreAllocated: false,
        isLoanedOutByClub: true,
      },
      {
        clubId: 'club-1',
        playerId: 'p-borrowed',
        shirtNumber: 7,
        name: 'EmprestadoDeFora',
        registeredPosition: 'WF',
        overall: 80,
        age: 21,
        salary: 700_000n,
        acquiredPrice: 0n,
        isOnLoan: true,
        loanFromClubId: 'club-9',
        isPreAllocated: false,
        isLoanedOutByClub: false,
      },
    ]);
    getRosterStats.mockResolvedValueOnce(new Map());

    const loanRes = await useCase.execute({
      federationId: 'fed-1',
      userId: 'u-1',
    });
    expect(listSquadPayroll).toHaveBeenCalledWith(
      'fed-1',
      'season-1',
      ['club-1'],
      { includeLoanedOutByOriginClub: true },
    );
    expect(loanRes.viewerClubFinance?.estimatedRoundPayroll).toBe(1_500_000);

    // Caso 2: temporada finished desativa isPreDrawnRoster e não conta prefs/trocas pendentes para admin; staff sem clube retorna viewerClubFinance=null
    jest.clearAllMocks();
    findFedWithOwner.mockResolvedValueOnce({
      federation: fed,
      ownerName: 'Owner',
    });
    findMembers.mockResolvedValueOnce([
      {
        member: new FederationMember(
          {
            federationId: 'fed-1',
            userId: 'u-owner',
            clubId: null,
            role: FederationMemberRole.OWNER,
            status: 'staff',
          },
          'mem-owner',
        ),
        userName: 'Owner',
        username: 'owner',
      },
    ]);
    findSeason.mockResolvedValueOnce({
      id: 'season-1',
      federationId: 'fed-1',
      number: 1,
      name: 'Temporada 01',
      status: 'finished',
      patchLabel: 'PES 6',
      financesConfig: { salariesEnabled: true },
      operationsConfig: {},
      draftConfig: {
        draftMode: 'balanced_auto',
        executionTiming: 'pre_deploy',
      },
      draftStatus: 'completed',
    } as SeasonSummaryDto);
    listClubAccounts.mockResolvedValueOnce(new Map());
    listAuditLogs.mockResolvedValueOnce([]);
    listComps.mockResolvedValueOnce([]);
    listClubs.mockResolvedValueOnce([club1]);
    getRosterStats.mockResolvedValueOnce(new Map());
    countPendingJoins.mockResolvedValueOnce(new Map([['fed-1', 2]]));

    const finishedRes = await useCase.execute({
      federationId: 'fed-1',
      userId: 'u-owner',
    });
    expect(finishedRes.season?.isPreDrawnRoster).toBe(false);
    expect(finishedRes.season?.operationsSummary.trainingEnabled).toBe(true);
    expect(finishedRes.season?.operationsSummary.economyEnabled).toBe(true);
    expect(finishedRes.viewerClubFinance).toBeNull();
    expect(finishedRes.membership.adminPendingActionsCount).toBe(2);
    expect(countPendingPrefs).not.toHaveBeenCalled();
    expect(countPendingChanges).not.toHaveBeenCalled();
    expect(listSquadPayroll).not.toHaveBeenCalled();
  });

  it('MAT-RPT-01 / MAT-DIS-01 / MAT-WO-01 / MAT-AUT-01 / TRN-EVO-01 / MKT-TRF-01 / MKT-TRF-02 / MKT-LOA-01 / FIN-ESC-01 (A17-01, A18-01, A19-01): expõe operationsSummary sincronizado às regras reais sem vazar JSON bruto para MEMBER', async () => {
    const fed = new Federation(
      {
        ownerId: 'u-owner',
        name: 'Liga Real 7C',
        slug: 'liga-real-7c',
        visibility: 'public',
        status: 'open',
        timezone: 'America/Sao_Paulo',
        patchUsed: 'PES 6 Vanilla',
        currencySymbol: 'R$',
        currencyPreset: 'BRL',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: {
          mode: 'self_pick',
          allowPreferenceList: true,
          hidePreDrawnRoster: false,
          respectDivisionsOnDraw: false,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
      },
      'fed-7c',
    );
    findFedWithOwner.mockResolvedValueOnce({
      federation: fed,
      ownerName: 'Owner',
    });
    findMembers.mockResolvedValueOnce([
      {
        member: new FederationMember(
          {
            federationId: 'fed-7c',
            userId: 'u-member',
            clubId: null,
            role: FederationMemberRole.MEMBER,
            status: 'spectator',
          },
          'mem-member',
        ),
        userName: 'Member',
        username: 'member',
      },
    ]);
    findSeason.mockResolvedValueOnce({
      id: 'season-7c',
      federationId: 'fed-7c',
      number: 1,
      name: 'Temporada 01',
      status: 'active',
      launchMode: 'active_season',
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: {
        economyEnabled: true,
        salariesEnabled: false,
        reserveBalanceOnBid: false,
      },
      operationsConfig: {
        resultDetailLevel: 'score_and_scorers',
        registerMode: 'winner',
        approvalMode: 'manual',
        requireScoreScreenshot: false,
        conflictResolver: 'admin',
        woFineEnabled: true,
        woFineAmount: 250_000,
        trainingEnabled: false,
        windowRegime: 'fixed_windows',
        loansEnabled: true,
        allowPlayerSwaps: true,
        directProposalsEnabled: false,
        auctionOpenerRole: 'admin_only',
      },
      draftConfig: {
        draftMode: 'balanced_auto',
        executionTiming: 'pre_deploy',
        serverNonce: 'secret-nonce',
      },
      createdAt: new Date(),
    } as SeasonSummaryDto);
    listClubAccounts.mockResolvedValueOnce(new Map());
    listAuditLogs.mockResolvedValueOnce([]);
    listComps.mockResolvedValueOnce([]);
    listClubs.mockResolvedValueOnce([]);
    getRosterStats.mockResolvedValueOnce(new Map());

    const res = await useCase.execute({
      federationId: 'fed-7c',
      userId: 'u-member',
    });

    expect(res.season?.operationsSummary).toMatchObject({
      matchReporting: {
        resultDetailLevel: 'score_and_scorers',
        registerMode: 'winner',
        approvalMode: 'manual',
        requireScoreScreenshot: false,
        autoConfirmMatchingScore: false,
        playerRatingsMode: 'off',
      },
      conflictResolver: 'admin',
      woFineEnabled: true,
      woFineAmount: 250_000,
      yellowCardSuspensionEnabled: false,
      redCardSuspensionEnabled: false,
      trainingEnabled: false,
      trainingAllowStats: false,
      windowRegime: 'fixed_windows',
      directProposalsEnabled: false,
      allowPlayerSwaps: false,
      loansEnabled: false,
      auctionOpenerRole: 'admin_only',
      reserveBalanceOnBid: false,
      economyEnabled: true,
    });
    expect(res.season).not.toHaveProperty('operationsConfig');
    expect(res.season).not.toHaveProperty('financesConfig');
    expect(res.season).not.toHaveProperty('draftConfig');
  });

  it('FIN-LED-03 / FIN-ESC-01 / FIN-SAL-01 (A19-01): economyEnabled=false fecha marketStatus, desativa woFine/escrow/salários e não consulta folha salarial; season=null retorna null', async () => {
    const fed = new Federation(
      {
        ownerId: 'u-owner',
        name: 'Liga Sem Economia',
        slug: 'liga-sem-economia',
        visibility: 'public',
        status: 'open',
        timezone: 'America/Sao_Paulo',
        patchUsed: 'PES 6 Vanilla',
        currencySymbol: '€',
        currencyPreset: 'EUR',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: {
          mode: 'self_pick',
          allowPreferenceList: true,
          hidePreDrawnRoster: false,
          respectDivisionsOnDraw: false,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
      },
      'fed-no-eco',
    );
    findFedWithOwner.mockResolvedValueOnce({
      federation: fed,
      ownerName: 'Owner',
    });
    findMembers.mockResolvedValueOnce([
      {
        member: new FederationMember(
          {
            federationId: 'fed-no-eco',
            userId: 'u-owner',
            clubId: 'club-1',
            role: FederationMemberRole.OWNER,
            status: 'bound',
          },
          'mem-owner',
        ),
        userName: 'Owner',
        username: 'owner',
      },
    ]);
    findSeason.mockResolvedValueOnce({
      id: 'season-no-eco',
      federationId: 'fed-no-eco',
      number: 1,
      name: 'Temporada 01',
      status: 'active',
      launchMode: 'active_season',
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: {
        economyEnabled: false,
        salariesEnabled: true,
        reserveBalanceOnBid: true,
      },
      operationsConfig: {
        woFineEnabled: true,
        woFineAmount: 500_000,
        windowRegime: 'always_open',
      },
      draftConfig: {
        draftMode: 'balanced_auto',
        executionTiming: 'pre_deploy',
      },
      createdAt: new Date(),
    } as SeasonSummaryDto);
    listClubAccounts.mockResolvedValueOnce(new Map());
    listAuditLogs.mockResolvedValueOnce([]);
    listComps.mockResolvedValueOnce([]);
    listClubs.mockResolvedValueOnce([
      {
        id: 'club-1',
        name: 'Milan',
        abbreviation: 'MIL',
        logoUrl: null,
        divisionCompetitionId: null,
        initialBudget: 0n,
        isEconomyFrozen: false,
        version: 1,
      },
    ]);
    getRosterStats.mockResolvedValueOnce(new Map());

    const noEcoRes = await useCase.execute({
      federationId: 'fed-no-eco',
      userId: 'u-owner',
    });

    expect(noEcoRes.season?.marketStatus).toBe('closed');
    expect(noEcoRes.season?.operationsSummary.economyEnabled).toBe(false);
    expect(noEcoRes.season?.operationsSummary.woFineEnabled).toBe(false);
    expect(noEcoRes.season?.operationsSummary.woFineAmount).toBe(0);
    expect(noEcoRes.season?.operationsSummary.reserveBalanceOnBid).toBe(false);
    expect(noEcoRes.viewerClubFinance?.salariesEnabled).toBe(false);
    expect(listSquadPayroll).not.toHaveBeenCalled();

    // Entre temporadas: season === null
    findFedWithOwner.mockResolvedValueOnce({
      federation: fed,
      ownerName: 'Owner',
    });
    findMembers.mockResolvedValueOnce([
      {
        member: new FederationMember(
          {
            federationId: 'fed-no-eco',
            userId: 'u-owner',
            clubId: null,
            role: FederationMemberRole.OWNER,
            status: 'staff',
          },
          'mem-owner',
        ),
        userName: 'Owner',
        username: 'owner',
      },
    ]);
    findSeason.mockResolvedValueOnce(null);
    listClubAccounts.mockResolvedValueOnce(new Map());
    listAuditLogs.mockResolvedValueOnce([]);

    const noSeasonRes = await useCase.execute({
      federationId: 'fed-no-eco',
      userId: 'u-owner',
    });
    expect(noSeasonRes.season).toBeNull();
    expect(noSeasonRes.viewerClubFinance).toBeNull();
  });

  it('A17-12 / A06-07: popula club.standing real vindo de GetSeasonDashboardStandingsUseCase e soma copas pendentes em adminPendingActionsCount', async () => {
    const fed = new Federation(
      {
        ownerId: 'u1',
        name: 'Liga Ativa',
        slug: 'liga-ativa',
        visibility: 'public',
        status: 'open',
        timezone: 'America/Sao_Paulo',
        patchUsed: 'PES 6',
        currencySymbol: '€',
        currencyPreset: 'EUR',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: {
          mode: 'self_pick',
          allowPreferenceList: false,
          hidePreDrawnRoster: false,
          respectDivisionsOnDraw: false,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
      },
      'fed-live',
    );

    findFedWithOwner.mockResolvedValueOnce({
      federation: fed,
      ownerName: 'Owner',
    });
    findMembers.mockResolvedValueOnce([
      {
        member: new FederationMember(
          {
            federationId: 'fed-live',
            userId: 'u1',
            clubId: 'club-1',
            role: FederationMemberRole.OWNER,
            status: 'bound',
          },
          'mem-1',
        ),
        userName: 'Owner',
        username: 'owner',
      },
    ]);
    findSeason.mockResolvedValueOnce({
      id: 'season-1',
      federationId: 'fed-live',
      number: 1,
      name: 'Temporada 01',
      status: 'active',
      launchMode: 'active_season',
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: {},
      operationsConfig: {},
      draftConfig: {},
      createdAt: new Date(),
    });
    listComps.mockResolvedValueOnce([]);
    getDashboardStandings.mockResolvedValueOnce({
      standingByClubId: new Map([
        [
          'club-1',
          {
            position: 1,
            played: 5,
            points: 13,
            wins: 4,
            draws: 1,
            losses: 0,
          },
        ],
      ]),
      pendingCupParticipantsCount: 2,
    });
    listClubs.mockResolvedValueOnce([
      {
        id: 'club-1',
        federationId: 'fed-live',
        seasonId: 'season-1',
        divisionCompetitionId: 'div-1',
        optClubIndex: 0,
        name: 'Milan',
        abbreviation: 'MIL',
        logoUrl: null,
        primaryColor: null,
        secondaryColor: null,
        initialBudget: 50_000_000n,
        isEconomyFrozen: false,
        version: 1,
      },
    ]);
    getRosterStats.mockResolvedValueOnce(new Map());
    listAuditLogs.mockResolvedValueOnce([]);

    const res = await useCase.execute({
      federationId: 'fed-live',
      userId: 'u1',
    });

    expect(res.clubs[0].standing).toEqual({
      position: 1,
      played: 5,
      points: 13,
      wins: 4,
      draws: 1,
      losses: 0,
    });
    expect(res.membership.adminPendingActionsCount).toBe(2);
  });
});
