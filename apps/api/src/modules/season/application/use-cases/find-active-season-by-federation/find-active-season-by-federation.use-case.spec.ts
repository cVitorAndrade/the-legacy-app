import { Season } from 'src/modules/season/domain/entities/season.entity';
import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';
import { FindActiveSeasonByFederationUseCase } from './find-active-season-by-federation.use-case';

describe('FindActiveSeasonByFederationUseCase (CMP-TEM-01, A12-04)', () => {
  const buildSeason = (status: 'draft' | 'active' | 'finished') =>
    new Season(
      {
        federationId: 'fed-1',
        number: 1,
        name: 'Temporada 01',
        status,
        launchMode: 'active_season',
        setupConfig: {},
        financesConfig: {},
        operationsConfig: {},
        draftConfig: {},
      },
      `season-${status}`,
    );

  const buildRepo = (season: Season | null): SeasonRepository => ({
    create: jest.fn(),
    updateConfigs: jest.fn(),
    findManyByFederation: jest.fn().mockResolvedValue(season ? [season] : []),
    findLatestByFederation: jest.fn().mockResolvedValue(season),
    findLatestByFederationIds: jest
      .fn()
      .mockResolvedValue(season ? new Map([['fed-1', season]]) : new Map()),
  });

  it('CMP-TEM-01: retorna temporada draft ou active por padrão e null quando não existe temporada', async () => {
    const emptyUc = new FindActiveSeasonByFederationUseCase(buildRepo(null));
    expect(await emptyUc.execute('fed-1')).toBeNull();

    const draftUc = new FindActiveSeasonByFederationUseCase(
      buildRepo(buildSeason('draft')),
    );
    expect((await draftUc.execute('fed-1'))?.id).toBe('season-draft');

    const activeUc = new FindActiveSeasonByFederationUseCase(
      buildRepo(buildSeason('active')),
    );
    expect((await activeUc.execute('fed-1'))?.id).toBe('season-active');
  });

  it('CMP-TEM-01 (A12-04): oculta temporada finished por padrão para proteger mutações e retorna quando includeFinished=true', async () => {
    const finishedUc = new FindActiveSeasonByFederationUseCase(
      buildRepo(buildSeason('finished')),
    );

    expect(await finishedUc.execute('fed-1')).toBeNull();
    expect(
      await finishedUc.execute('fed-1', { includeFinished: false }),
    ).toBeNull();

    const historical = await finishedUc.execute('fed-1', {
      includeFinished: true,
    });
    expect(historical?.id).toBe('season-finished');
    expect(historical?.status).toBe('finished');
  });
});
