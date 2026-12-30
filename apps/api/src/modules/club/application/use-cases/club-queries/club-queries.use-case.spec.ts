import { Club } from 'src/modules/club/domain/entities/club.entity';
import { SeasonClub } from 'src/modules/club/domain/entities/season-club.entity';
import { ClubPlayerRepository } from 'src/modules/club/domain/repositories/club-player.repository';
import { ClubRepository } from 'src/modules/club/domain/repositories/club.repository';
import {
  CountClubsBySeasonsUseCase,
  FindClubsByIdsUseCase,
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
  ListSeasonSquadPayrollUseCase,
} from './club-queries.use-case';

describe('Club Query Use Cases', () => {
  const club = new Club(
    {
      federationId: 'fed-1',
      name: 'Arsenal',
      abbreviation: 'ASN',
    },
    'club-1',
  );
  const seasonClub = new SeasonClub(
    {
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      divisionCompetitionId: 'comp-1',
      initialBudget: 50_000_000n,
    },
    'sc-1',
  );

  const findManyBySeason = jest.fn().mockResolvedValue([{ club, seasonClub }]);
  const findByIds = jest.fn().mockResolvedValue([club]);
  const findSeasonClubsByClubIds = jest.fn().mockResolvedValue([seasonClub]);
  const countBySeasonIds = jest
    .fn()
    .mockResolvedValue(new Map([['season-1', 1]]));
  const getRosterStatsByClubIds = jest.fn().mockResolvedValue(new Map());
  const listSeasonPayrollPlayers = jest.fn().mockResolvedValue([]);

  const clubRepo = {
    createMany: jest.fn(),
    createManySeasonClubs: jest.fn(),
    findById: jest.fn(),
    updateEconomyState: jest.fn(),
    findManyBySeason,
    findByIds,
    findSeasonClubsByClubIds,
    countBySeasonIds,
  } as ClubRepository;

  const clubPlayerRepo = {
    createMany: jest.fn(),
    getRosterStatsByClubIds,
    listSeasonPayrollPlayers,
  } as ClubPlayerRepository;

  it('propaga federationId/federationIds em todas as consultas e projeta ClubSummaryDto com dados de SeasonClub', async () => {
    const listSeason = new ListSeasonClubsUseCase(clubRepo);
    const findByIdsUc = new FindClubsByIdsUseCase(clubRepo);
    const countUc = new CountClubsBySeasonsUseCase(clubRepo);
    const rosterUc = new GetClubsRosterStatsUseCase(clubPlayerRepo);

    const listed = await listSeason.execute('fed-1', 'season-1');
    expect(listed[0]).toMatchObject({
      id: 'club-1',
      abbreviation: 'ASN',
      seasonId: 'season-1',
      initialBudget: 50_000_000n,
    });
    expect(findManyBySeason).toHaveBeenCalledWith('fed-1', 'season-1');

    const byIds = await findByIdsUc.execute(
      ['fed-1'],
      ['club-1'],
      ['season-1'],
    );
    expect(byIds).toHaveLength(1);
    expect(byIds[0].initialBudget).toBe(50_000_000n);
    expect(findByIds).toHaveBeenCalledWith(['fed-1'], ['club-1']);
    expect(findSeasonClubsByClubIds).toHaveBeenCalledWith(
      ['fed-1'],
      ['season-1'],
      ['club-1'],
    );

    const counts = await countUc.execute(['fed-1'], ['season-1']);
    expect(counts.get('season-1')).toBe(1);
    expect(countBySeasonIds).toHaveBeenCalledWith(['fed-1'], ['season-1']);

    await rosterUc.execute(['fed-1'], ['club-1'], ['season-1']);
    expect(getRosterStatsByClubIds).toHaveBeenCalledWith(
      ['fed-1'],
      ['club-1'],
      ['season-1'],
    );

    const payrollUc = new ListSeasonSquadPayrollUseCase(clubPlayerRepo);
    await payrollUc.execute('fed-1', 'season-1', ['club-1']);
    expect(listSeasonPayrollPlayers).toHaveBeenCalledWith('fed-1', 'season-1', [
      'club-1',
    ]);

    await payrollUc.execute('fed-1', 'season-1', ['club-1'], {
      includeLoanedOutByOriginClub: true,
    });
    expect(listSeasonPayrollPlayers).toHaveBeenCalledWith(
      'fed-1',
      'season-1',
      ['club-1'],
      { includeLoanedOutByOriginClub: true },
    );
  });

  it('A16-06: FindClubsByIdsUseCase preserva a temporada prioritária (primeiro SeasonClub) sem sobrescrever com draft secundário', async () => {
    const seasonClubPriority = new SeasonClub(
      {
        federationId: 'fed-1',
        seasonId: 'season-active',
        clubId: 'club-1',
        divisionCompetitionId: 'comp-1',
        initialBudget: 80_000_000n,
      },
      'sc-active',
    );
    const seasonClubDraft = new SeasonClub(
      {
        federationId: 'fed-1',
        seasonId: 'season-draft',
        clubId: 'club-1',
        divisionCompetitionId: 'comp-2',
        initialBudget: 30_000_000n,
      },
      'sc-draft',
    );

    findSeasonClubsByClubIds.mockResolvedValueOnce([
      seasonClubPriority,
      seasonClubDraft,
    ]);

    const findByIdsUc = new FindClubsByIdsUseCase(clubRepo);
    const result = await findByIdsUc.execute(
      ['fed-1'],
      ['club-1'],
      ['season-active', 'season-draft'],
    );
    expect(result).toHaveLength(1);
    expect(result[0].seasonId).toBe('season-active');
    expect(result[0].initialBudget).toBe(80_000_000n);
  });
});
