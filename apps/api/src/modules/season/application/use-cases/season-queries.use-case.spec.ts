import { Season } from 'src/modules/season/domain/entities/season.entity';
import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';
import { FindActiveSeasonByFederationUseCase } from './find-active-season-by-federation/find-active-season-by-federation.use-case';
import { FindActiveSeasonsByFederationsUseCase } from './find-active-seasons-by-federations/find-active-seasons-by-federations.use-case';
import { ListFederationSeasonsUseCase } from './list-federation-seasons/list-federation-seasons.use-case';

describe('Season Query Use Cases', () => {
  const season = new Season(
    {
      federationId: 'fed-1',
      number: 1,
      name: 'Temporada 01',
      launchMode: 'active_season',
      setupConfig: {},
      financesConfig: {},
      operationsConfig: {},
      draftConfig: {},
    },
    'season-1',
  );

  const seasonRepo: SeasonRepository = {
    create: jest.fn(),
    updateConfigs: jest.fn(),
    findManyByFederation: jest.fn().mockResolvedValue([season]),
    findLatestByFederation: jest.fn().mockResolvedValue(season),
    findLatestByFederationIds: jest
      .fn()
      .mockResolvedValue(new Map([['fed-1', season]])),
  };

  it('projeta SeasonSummaryDto para consulta única, lista completa e em lote por federationIds', async () => {
    const single = new FindActiveSeasonByFederationUseCase(seasonRepo);
    const listAll = new ListFederationSeasonsUseCase(seasonRepo);
    const batch = new FindActiveSeasonsByFederationsUseCase(seasonRepo);

    const one = await single.execute('fed-1');
    expect(one?.id).toBe('season-1');
    expect(one?.name).toBe('Temporada 01');

    const listed = await listAll.execute('fed-1');
    expect(listed).toHaveLength(1);
    expect(listed[0].id).toBe('season-1');

    const map = await batch.execute(['fed-1']);
    expect(map.get('fed-1')?.id).toBe('season-1');
  });

  it('CMP-TEM-01 (A12-04): FindActiveSeasonByFederationUseCase retorna null para temporada finished por padrão e permite includeFinished=true', async () => {
    const finishedSeason = new Season(
      {
        federationId: 'fed-1',
        number: 1,
        name: 'Temporada 01',
        status: 'finished',
        launchMode: 'active_season',
        setupConfig: {},
        financesConfig: {},
        operationsConfig: {},
        draftConfig: {},
      },
      'season-finished',
    );
    const finishedRepo: SeasonRepository = {
      create: jest.fn(),
      updateConfigs: jest.fn(),
      findManyByFederation: jest.fn().mockResolvedValue([finishedSeason]),
      findLatestByFederation: jest.fn().mockResolvedValue(finishedSeason),
      findLatestByFederationIds: jest
        .fn()
        .mockResolvedValue(new Map([['fed-1', finishedSeason]])),
    };

    const uc = new FindActiveSeasonByFederationUseCase(finishedRepo);
    expect(await uc.execute('fed-1')).toBeNull();
    expect((await uc.execute('fed-1', { includeFinished: true }))?.id).toBe(
      'season-finished',
    );

    const batchUc = new FindActiveSeasonsByFederationsUseCase(finishedRepo);
    expect((await batchUc.execute(['fed-1'])).size).toBe(0);
    expect(
      (await batchUc.execute(['fed-1'], { includeFinished: true })).get('fed-1')
        ?.id,
    ).toBe('season-finished');
  });
});
