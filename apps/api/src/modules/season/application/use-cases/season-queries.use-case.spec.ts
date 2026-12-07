import { Season } from 'src/modules/season/domain/entities/season.entity';
import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';
import { FindActiveSeasonByFederationUseCase } from './find-active-season-by-federation/find-active-season-by-federation.use-case';
import { FindActiveSeasonsByFederationsUseCase } from './find-active-seasons-by-federations/find-active-seasons-by-federations.use-case';

describe('Season Query Use Cases', () => {
  const season = new Season(
    {
      federationId: 'fed-1',
      number: 1,
      name: 'Temporada 01',
      launchMode: 'active_season',
      patchUsed: 'PES 6 Vanilla',
      setupConfig: {},
      financesConfig: {},
      operationsConfig: {},
      draftConfig: {},
    },
    'season-1',
  );

  const seasonRepo: SeasonRepository = {
    create: jest.fn(),
    findLatestByFederation: jest.fn().mockResolvedValue(season),
    findLatestByFederationIds: jest
      .fn()
      .mockResolvedValue(new Map([['fed-1', season]])),
  };

  it('projeta SeasonSummaryDto para consulta única e em lote por federationIds', async () => {
    const single = new FindActiveSeasonByFederationUseCase(seasonRepo);
    const batch = new FindActiveSeasonsByFederationsUseCase(seasonRepo);

    const one = await single.execute('fed-1');
    expect(one?.id).toBe('season-1');
    expect(one?.patchUsed).toBe('PES 6 Vanilla');

    const map = await batch.execute(['fed-1']);
    expect(map.get('fed-1')?.id).toBe('season-1');
  });
});
