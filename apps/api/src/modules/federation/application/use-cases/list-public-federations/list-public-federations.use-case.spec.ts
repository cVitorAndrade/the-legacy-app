import { CountClubsBySeasonsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { CompetitionSummaryDto } from 'src/modules/competition/application/dtos/competition-summary.dto';
import { ListSeasonsCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-seasons-competitions/list-seasons-competitions.use-case';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { SeasonSummaryDto } from 'src/modules/season/application/dtos/season-summary.dto';
import { FindActiveSeasonsByFederationsUseCase } from 'src/modules/season/application/use-cases/find-active-seasons-by-federations/find-active-seasons-by-federations.use-case';
import { ListPublicFederationsUseCase } from './list-public-federations.use-case';

describe('ListPublicFederationsUseCase', () => {
  const findPublicMock = jest.fn();
  const countOccupiedMock = jest.fn();
  const findSeasonsMock = jest.fn();
  const listCompsMock = jest.fn();
  const countClubsMock = jest.fn();

  const useCase = new ListPublicFederationsUseCase(
    {
      findPublicFederations: findPublicMock,
    } as unknown as FederationRepository,
    {
      countOccupiedClubsByFederationIds: countOccupiedMock,
    } as unknown as FederationMemberRepository,
    {
      execute: findSeasonsMock,
    } as unknown as FindActiveSeasonsByFederationsUseCase,
    {
      execute: listCompsMock,
    } as unknown as ListSeasonsCompetitionsUseCase,
    {
      execute: countClubsMock,
    } as unknown as CountClubsBySeasonsUseCase,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('retorna catálogo enriquecido com ocupação, passa federationIds explicitamente e aplica filtros opcionais', async () => {
    const fed = new Federation(
      {
        ownerId: 'u1',
        name: 'Master Liga Brasil',
        slug: 'master-liga-brasil',
        description: 'Comunidade PES 6',
        visibility: 'public',
        status: 'open',
        verified: true,
        formatLabel: 'Master Liga',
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
      financesConfig: {},
      operationsConfig: {},
      draftConfig: {},
      createdAt: new Date(),
    };
    const comp: CompetitionSummaryDto = {
      id: 'comp-1',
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

    findPublicMock.mockResolvedValue([
      { federation: fed, ownerName: 'Comissão MLB' },
    ]);
    findSeasonsMock.mockResolvedValue(new Map([['fed-1', season]]));
    countOccupiedMock.mockResolvedValue(new Map([['fed-1', 6]]));
    listCompsMock.mockResolvedValue(new Map([['season-1', [comp]]]));
    countClubsMock.mockResolvedValue(new Map([['season-1', 16]]));

    const all = await useCase.execute();
    expect(all).toHaveLength(1);
    expect(all[0].participants).toEqual({ current: 6, max: 16 });
    expect(all[0].details.organizer).toBe('Comissão MLB');
    expect(all[0].details.competitions).toHaveLength(1);
    expect(listCompsMock).toHaveBeenCalledWith(['fed-1'], ['season-1']);
    expect(countClubsMock).toHaveBeenCalledWith(['fed-1'], ['season-1']);

    const filteredOut = await useCase.execute({ search: 'inexistente' });
    expect(filteredOut).toHaveLength(0);
  });
});
