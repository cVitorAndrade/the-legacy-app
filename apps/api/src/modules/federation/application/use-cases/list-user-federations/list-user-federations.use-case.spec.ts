import { ClubSummaryDto } from 'src/modules/club/application/dtos/club-summary.dto';
import {
  FindClubsByIdsUseCase,
  GetClubsRosterStatsUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { CompetitionSummaryDto } from 'src/modules/competition/application/dtos/competition-summary.dto';
import { ListSeasonsCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-seasons-competitions/list-seasons-competitions.use-case';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { SeasonSummaryDto } from 'src/modules/season/application/dtos/season-summary.dto';
import { FindActiveSeasonsByFederationsUseCase } from 'src/modules/season/application/use-cases/find-active-seasons-by-federations/find-active-seasons-by-federations.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { ListUserFederationsUseCase } from './list-user-federations.use-case';

describe('ListUserFederationsUseCase', () => {
  const findMembersMock = jest.fn();
  const findSeasonsMock = jest.fn();
  const listCompsMock = jest.fn();
  const findClubsMock = jest.fn();
  const getRosterStatsMock = jest.fn();

  const useCase = new ListUserFederationsUseCase(
    {
      findManyByUser: findMembersMock,
    } as unknown as FederationMemberRepository,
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
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('retorna lista vazia quando usuário não possui filiações e ordena bound antes de staff passando federationIds explicitamente', async () => {
    findMembersMock.mockResolvedValueOnce([]);
    expect(
      await useCase.execute({
        userId: 'u1',
        userName: 'Alex',
        username: 'alex',
      }),
    ).toEqual([]);

    const policy = {
      mode: 'self_pick' as const,
      allowPreferenceList: true,
      hidePreDrawnRoster: true,
      respectDivisionsOnDraw: true,
      allowWaitlistWhenFull: true,
      allowSpectatorOrAdminWithoutClub: true,
    };

    const fed1 = new Federation(
      {
        ownerId: 'u1',
        name: 'Fed Staff',
        slug: 'fed-staff',
        visibility: 'public',
        status: 'open',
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
        member: new FederationMember({
          federationId: 'fed-1',
          userId: 'u1',
          role: FederationMemberRole.OWNER,
          status: 'staff',
        }),
        federation: fed1,
        ownerName: 'Alex',
      },
      {
        member: new FederationMember({
          federationId: 'fed-2',
          userId: 'u1',
          clubId: 'club-1',
          role: FederationMemberRole.MEMBER,
          status: 'bound',
          bindingOrigin: 'self_pick',
        }),
        federation: fed2,
        ownerName: 'Outro Admin',
      },
    ]);
    findSeasonsMock.mockResolvedValueOnce(new Map([['fed-2', season2]]));
    findClubsMock.mockResolvedValueOnce([club]);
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

    const res = await useCase.execute({
      userId: 'u1',
      userName: 'Alex',
      username: 'alex',
    });

    expect(res).toHaveLength(2);
    expect(res[0].federationId).toBe('fed-2');
    expect(res[0].club?.squadCount).toBe(20);
    expect(res[0].club?.averageOvr).toBe(84.5);
    expect(res[0].marketStatus).toBe('open');
    expect(res[1].federationId).toBe('fed-1');
    expect(res[1].status).toBe('staff');
    expect(findClubsMock).toHaveBeenCalledWith(
      ['fed-1', 'fed-2'],
      ['club-1'],
      ['season-2'],
    );
    expect(getRosterStatsMock).toHaveBeenCalledWith(
      ['fed-1', 'fed-2'],
      ['club-1'],
      ['season-2'],
    );
    expect(listCompsMock).toHaveBeenCalledWith(
      ['fed-1', 'fed-2'],
      ['season-2'],
    );
  });
});
