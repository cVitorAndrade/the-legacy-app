import { ClubSummaryDto } from 'src/modules/club/application/dtos/club-summary.dto';
import {
  FindClubsByIdsUseCase,
  GetClubsRosterStatsUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { CompetitionSummaryDto } from 'src/modules/competition/application/dtos/competition-summary.dto';
import { ListSeasonsCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-seasons-competitions/list-seasons-competitions.use-case';
import { FederationJoinRequest } from 'src/modules/federation/domain/entities/federation-join-request.entity';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import { ClubChangeRequestRepository } from 'src/modules/federation/domain/repositories/club-change-request.repository';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationJoinRequestRepository } from 'src/modules/federation/domain/repositories/federation-join-request.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { ListFederationClubAccountsUseCase } from 'src/modules/finance/application/use-cases/list-federation-club-accounts/list-federation-club-accounts.use-case';
import { SeasonSummaryDto } from 'src/modules/season/application/dtos/season-summary.dto';
import { FindActiveSeasonsByFederationsUseCase } from 'src/modules/season/application/use-cases/find-active-seasons-by-federations/find-active-seasons-by-federations.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { ListUserFederationsUseCase } from './list-user-federations.use-case';

describe('ListUserFederationsUseCase (A02-01, A02-07, A02-09, A02-16, T05-08)', () => {
  const findMembersMock = jest.fn();
  const findPendingJoinsMock = jest.fn();
  const countPendingJoinsMock = jest.fn();
  const findPendingPrefsMock = jest.fn();
  const countPendingPrefsMock = jest.fn();
  const countPendingChangesMock = jest.fn();
  const findSeasonsMock = jest.fn();
  const listCompsMock = jest.fn();
  const findClubsMock = jest.fn();
  const getRosterStatsMock = jest.fn();
  const listClubAccountsForPairsMock = jest.fn();

  const useCase = new ListUserFederationsUseCase(
    {
      findManyByUser: findMembersMock,
    } as unknown as FederationMemberRepository,
    {
      findPendingByUserAcrossFederations: findPendingJoinsMock,
      countPendingByFederationIds: countPendingJoinsMock,
    } as unknown as FederationJoinRequestRepository,
    {
      findPendingByMemberSeasonPairs: findPendingPrefsMock,
      countPendingByFederationSeasons: countPendingPrefsMock,
    } as unknown as ClubPreferenceRequestRepository,
    {
      countPendingByFederationSeasons: countPendingChangesMock,
    } as unknown as ClubChangeRequestRepository,
    {
      execute: findSeasonsMock,
    } as unknown as FindActiveSeasonsByFederationsUseCase,
    {
      execute: listCompsMock,
    } as unknown as ListSeasonsCompetitionsUseCase,
    { execute: findClubsMock } as unknown as FindClubsByIdsUseCase,
    {
      execute: getRosterStatsMock,
    } as unknown as GetClubsRosterStatsUseCase,
    {
      executeForClubPairs: listClubAccountsForPairsMock,
    } as unknown as ListFederationClubAccountsUseCase,
  );

  const policy = {
    mode: 'self_pick' as const,
    allowPreferenceList: true,
    hidePreDrawnRoster: true,
    respectDivisionsOnDraw: true,
    allowWaitlistWhenFull: true,
    allowSpectatorOrAdminWithoutClub: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    findPendingJoinsMock.mockResolvedValue([]);
    countPendingJoinsMock.mockResolvedValue(new Map());
    findPendingPrefsMock.mockResolvedValue(new Map());
    countPendingPrefsMock.mockResolvedValue(new Map());
    countPendingChangesMock.mockResolvedValue(new Map());
    listClubAccountsForPairsMock.mockResolvedValue(new Map());
  });

  it('FED-MEM-12 (A02-07): retorna memberships vazio preservando pendingJoinRequests quando usuário tem apenas pedidos pendentes', async () => {
    const reqFed = new Federation(
      {
        ownerId: 'owner-1',
        name: 'Liga Sob Aprovação',
        slug: 'liga-sob-aprovacao',
        visibility: 'request',
        status: 'request',
        clubAssignmentMode: 'admin_assign',
        clubAssignmentPolicy: { ...policy, mode: 'admin_assign' },
      },
      'fed-req',
    );
    const createdAt = new Date('2026-12-20T12:00:00.000Z');
    findMembersMock.mockResolvedValueOnce([]);
    findPendingJoinsMock.mockResolvedValueOnce([
      {
        request: new FederationJoinRequest(
          {
            federationId: 'fed-req',
            userId: 'u1',
            message: 'Quero jogar!',
            status: 'pending',
            createdAt,
          },
          'jr-1',
        ),
        federation: reqFed,
        ownerName: 'Comissário Chefe',
      },
    ]);

    const res = await useCase.execute({
      userId: 'u1',
      userName: 'Alex',
      username: 'alex',
    });

    expect(res.memberships).toEqual([]);
    expect(res.pendingJoinRequests).toEqual([
      {
        requestId: 'jr-1',
        federationId: 'fed-req',
        federationName: 'Liga Sob Aprovação',
        federationSlug: 'liga-sob-aprovacao',
        federationLogo: undefined,
        patchLabel: 'PES 6 Vanilla',
        organizerName: 'Comissário Chefe',
        message: 'Quero jogar!',
        createdAtIso: createdAt.toISOString(),
      },
    ]);
  });

  it('FIN-LED-05 / FED-MEM-04 / T05-08 (A02-01, A02-07, A02-09, A02-16): retorna saldo vivo (inclusive negativo), managerId=memberId, preferências reais, pendências admin e sem isDeployedFromWizard', async () => {
    const fed1 = new Federation(
      {
        ownerId: 'u1',
        name: 'Fed Staff',
        slug: 'fed-staff',
        visibility: 'public',
        status: 'open',
        timezone: 'Europe/Lisbon',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: policy,
      },
      'fed-1',
    );
    const fed2 = new Federation(
      {
        ownerId: 'u2',
        name: 'Fed Bound',
        slug: 'fed-bound',
        visibility: 'public',
        status: 'open',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: policy,
      },
      'fed-2',
    );
    const fed3 = new Federation(
      {
        ownerId: 'u3',
        name: 'Fed Comissário',
        slug: 'fed-comm',
        visibility: 'public',
        status: 'open',
        clubAssignmentMode: 'admin_assign',
        clubAssignmentPolicy: { ...policy, mode: 'admin_assign' },
      },
      'fed-3',
    );

    const season1: SeasonSummaryDto = {
      id: 'season-1',
      federationId: 'fed-1',
      number: 1,
      name: 'Temp 01 Staff',
      status: 'active',
      launchMode: 'active_season',
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: {},
      operationsConfig: { windowRegime: 'always_open' },
      draftConfig: {
        draftMode: 'balanced_auto',
        executionTiming: 'pre_deploy',
      },
      createdAt: new Date(),
    };

    const season2: SeasonSummaryDto = {
      id: 'season-2',
      federationId: 'fed-2',
      number: 1,
      name: 'Temp 01',
      status: 'active',
      launchMode: 'active_season',
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: {},
      operationsConfig: { windowRegime: 'always_open' },
      draftConfig: {
        draftMode: 'balanced_auto',
        executionTiming: 'pre_deploy',
      },
      createdAt: new Date(),
    };

    const season3: SeasonSummaryDto = {
      ...season2,
      id: 'season-3',
      federationId: 'fed-3',
    };

    const div: CompetitionSummaryDto = {
      id: 'div-1',
      federationId: 'fed-2',
      seasonId: 'season-2',
      seriesId: 'series-1',
      sourceClientId: null,
      kind: 'league',
      category: null,
      name: 'Série A',
      acronym: 'SRA',
      color: '#9cff93',
      divisionLevel: 1,
      clubsCount: 16,
      format: 'points',
      matchFormat: 'round_trip',
      totalRounds: 30,
      promotionSlots: 0,
      relegationSlots: 0,
      promotionDestinationId: null,
      relegationDestinationId: null,
      scheduleConfig: {},
      status: 'pending',
    };

    const club: ClubSummaryDto = {
      id: 'club-1',
      federationId: 'fed-2',
      seasonId: 'season-2',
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

    findMembersMock.mockResolvedValueOnce([
      {
        member: new FederationMember(
          {
            federationId: 'fed-1',
            userId: 'u1',
            role: FederationMemberRole.OWNER,
            status: 'staff',
          },
          'mem-owner-1',
        ),
        federation: fed1,
        ownerName: 'Alex',
      },
      {
        member: new FederationMember(
          {
            federationId: 'fed-2',
            userId: 'u1',
            clubId: 'club-1',
            role: FederationMemberRole.MEMBER,
            status: 'bound',
            bindingOrigin: 'self_pick',
          },
          'mem-bound-2',
        ),
        federation: fed2,
        ownerName: 'Outro Admin',
      },
      {
        member: new FederationMember(
          {
            federationId: 'fed-3',
            userId: 'u1',
            role: FederationMemberRole.COMMISSIONER,
            status: 'unassigned',
          },
          'mem-comm-3',
        ),
        federation: fed3,
        ownerName: 'Outro Admin 2',
      },
    ]);

    findSeasonsMock.mockResolvedValueOnce(
      new Map([
        ['fed-1', season1],
        ['fed-2', season2],
        ['fed-3', season3],
      ]),
    );
    findClubsMock.mockResolvedValueOnce([club]);
    listClubAccountsForPairsMock.mockResolvedValueOnce(
      new Map([
        [
          'fed-2:club-1',
          {
            clubId: 'club-1',
            accountingBalance: -2_500_000n,
            availableBalance: -7_500_000n,
            escrowReserved: 5_000_000n,
            lastSequence: 12,
            currentRoundNumber: 4,
            version: 12,
          },
        ],
      ]),
    );
    getRosterStatsMock.mockResolvedValueOnce(
      new Map([
        [
          'club-1',
          {
            clubId: 'club-1',
            squadCount: 20,
            averageOvr: 84.5,
            highlightPlayers: [
              {
                playerId: 'p1',
                name: 'Henry',
                position: 'CF',
                overall: 96,
                isPreAllocated: false,
              },
            ],
          },
        ],
      ]),
    );
    listCompsMock.mockResolvedValueOnce(new Map([['season-2', [div]]]));
    findPendingPrefsMock.mockResolvedValueOnce(
      new Map([
        [
          'mem-comm-3',
          {
            preferredClubIds: ['club-a', 'club-b'],
            anyAvailableClub: false,
          },
        ],
      ]),
    );
    // OWNER em fed-1 tem 2 join + 3 prefs + 1 change = 6 pendências; COMMISSIONER em fed-3 recebe sempre 0
    countPendingJoinsMock.mockResolvedValueOnce(new Map([['fed-1', 2]]));
    countPendingPrefsMock.mockResolvedValueOnce(new Map([['fed-1', 3]]));
    countPendingChangesMock.mockResolvedValueOnce(new Map([['fed-1', 1]]));

    const res = await useCase.execute({
      userId: 'u1',
      userName: 'Alex',
      username: 'alex',
    });

    expect(res.memberships).toHaveLength(3);
    const bound = res.memberships[0];
    const staff = res.memberships[1];
    const comm = res.memberships[2];

    expect(bound.federationId).toBe('fed-2');
    expect(bound.memberId).toBe('mem-bound-2');
    // Saldo vivo negativo vindo de ClubFinancialAccount (não initialBudget 50M!)
    expect(bound.club?.budget).toBe(-2_500_000);
    expect(bound.club?.availableBalance).toBe(-7_500_000);
    expect(bound.club?.escrowReserved).toBe(5_000_000);
    // managerId padronizado como memberId (A02-09, T05-08)
    expect(bound.club?.managerId).toBe('mem-bound-2');
    expect(bound.seasonStatus).toBe('active');
    expect('isDeployedFromWizard' in bound).toBe(false);

    expect(staff.federationId).toBe('fed-1');
    expect(staff.timezone).toBe('Europe/Lisbon');
    expect(staff.adminPendingActionsCount).toBe(6);

    // COMMISSIONER não recebe contagem de pendências administrativas
    expect(comm.federationId).toBe('fed-3');
    expect(comm.adminPendingActionsCount).toBe(0);
    expect(comm.hasPendingClubPreference).toBe(true);
    expect(comm.pendingPreferencesCount).toBe(2);

    // Confirma que somente fed-1 (OWNER) entrou na consulta de pendências admin
    expect(countPendingJoinsMock).toHaveBeenCalledWith(['fed-1']);
    expect(listClubAccountsForPairsMock).toHaveBeenCalledWith([
      { federationId: 'fed-2', clubId: 'club-1' },
    ]);
  });

  it('A02-16: mantém divisionId=null e seasonLabel=null quando não existem divisão ou temporada', async () => {
    const fed = new Federation(
      {
        ownerId: 'u1',
        name: 'Fed Sem Temporada',
        slug: 'fed-sem-temp',
        visibility: 'public',
        status: 'open',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: policy,
      },
      'fed-no-season',
    );
    const orphanClub: ClubSummaryDto = {
      id: 'club-orphan',
      federationId: 'fed-no-season',
      seasonId: null,
      divisionCompetitionId: null,
      optClubIndex: 0,
      name: 'Copa FC',
      abbreviation: 'CFC',
      logoUrl: null,
      primaryColor: null,
      secondaryColor: null,
      initialBudget: 10_000_000n,
      isEconomyFrozen: false,
      version: 1,
    };

    findMembersMock.mockResolvedValueOnce([
      {
        member: new FederationMember(
          {
            federationId: 'fed-no-season',
            userId: 'u1',
            clubId: 'club-orphan',
            role: FederationMemberRole.MEMBER,
            status: 'bound',
          },
          'mem-orphan',
        ),
        federation: fed,
        ownerName: 'Admin',
      },
    ]);
    findSeasonsMock.mockResolvedValueOnce(new Map());
    findClubsMock.mockResolvedValueOnce([orphanClub]);
    getRosterStatsMock.mockResolvedValueOnce(new Map());
    listCompsMock.mockResolvedValueOnce(new Map());

    const res = await useCase.execute({
      userId: 'u1',
      userName: 'Alex',
      username: 'alex',
    });

    expect(res.memberships[0]?.seasonLabel).toBeNull();
    expect(res.memberships[0]?.seasonStatus).toBeNull();
    expect(res.memberships[0]?.club?.divisionId).toBeNull();
    expect(res.memberships[0]?.club?.divisionName).toBeNull();
    expect(res.memberships[0]?.club?.divisionLevel).toBeNull();
  });
});
