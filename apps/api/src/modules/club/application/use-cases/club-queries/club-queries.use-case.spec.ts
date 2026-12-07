import { Club } from 'src/modules/club/domain/entities/club.entity';
import { ClubPlayerRepository } from 'src/modules/club/domain/repositories/club-player.repository';
import { ClubRepository } from 'src/modules/club/domain/repositories/club.repository';
import {
  CountClubsBySeasonsUseCase,
  FindClubsByIdsUseCase,
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
} from './club-queries.use-case';

describe('Club Query Use Cases', () => {
  const club = new Club(
    {
      federationId: 'fed-1',
      seasonId: 'season-1',
      name: 'Arsenal',
      abbreviation: 'ASN',
      initialBudget: 50_000_000n,
    },
    'club-1',
  );

  const findManyBySeason = jest.fn().mockResolvedValue([club]);
  const findByIds = jest.fn().mockResolvedValue([club]);
  const countBySeasonIds = jest
    .fn()
    .mockResolvedValue(new Map([['season-1', 1]]));
  const getRosterStatsByClubIds = jest.fn().mockResolvedValue(new Map());

  const clubRepo = {
    createMany: jest.fn(),
    findManyBySeason,
    findByIds,
    countBySeasonIds,
  } as ClubRepository;

  const clubPlayerRepo = {
    createMany: jest.fn(),
    getRosterStatsByClubIds,
  } as ClubPlayerRepository;

  it('propaga federationId/federationIds em todas as consultas e projeta ClubSummaryDto', async () => {
    const listSeason = new ListSeasonClubsUseCase(clubRepo);
    const findByIdsUc = new FindClubsByIdsUseCase(clubRepo);
    const countUc = new CountClubsBySeasonsUseCase(clubRepo);
    const rosterUc = new GetClubsRosterStatsUseCase(clubPlayerRepo);

    const listed = await listSeason.execute('fed-1', 'season-1');
    expect(listed[0]).toMatchObject({ id: 'club-1', abbreviation: 'ASN' });
    expect(findManyBySeason).toHaveBeenCalledWith('fed-1', 'season-1');

    const byIds = await findByIdsUc.execute(['fed-1'], ['club-1']);
    expect(byIds).toHaveLength(1);
    expect(findByIds).toHaveBeenCalledWith(['fed-1'], ['club-1']);

    const counts = await countUc.execute(['fed-1'], ['season-1']);
    expect(counts.get('season-1')).toBe(1);
    expect(countBySeasonIds).toHaveBeenCalledWith(['fed-1'], ['season-1']);

    await rosterUc.execute(['fed-1'], ['club-1']);
    expect(getRosterStatsByClubIds).toHaveBeenCalledWith(['fed-1'], ['club-1']);
  });
});
