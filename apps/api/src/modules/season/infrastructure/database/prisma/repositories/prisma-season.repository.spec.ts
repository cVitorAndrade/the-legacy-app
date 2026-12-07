import { Season as PrismaSeason } from '@repo/database';
import { Season } from 'src/modules/season/domain/entities/season.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaSeasonRepository } from './prisma-season.repository';

describe('PrismaSeasonRepository', () => {
  const createMock = jest.fn();
  const findFirstMock = jest.fn();
  const findManyMock = jest.fn();

  const prismaService = {
    season: {
      create: createMock,
      findFirst: findFirstMock,
      findMany: findManyMock,
    },
  } as unknown as PrismaService;

  const repository = new PrismaSeasonRepository(prismaService);
  const now = new Date('2026-12-07T00:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('persiste e consulta última temporada sempre filtrando por federationId', async () => {
    const season = new Season(
      {
        federationId: 'fed-1',
        number: 1,
        name: 'Temporada 01',
        launchMode: 'open_registrations',
        patchUsed: 'PES 6 Vanilla',
        setupConfig: {},
        financesConfig: {},
        operationsConfig: {},
        draftConfig: {},
        createdAt: now,
      },
      'season-1',
    );

    await repository.create(season);
    expect(createMock).toHaveBeenCalledTimes(1);

    findFirstMock.mockResolvedValueOnce(null);
    expect(await repository.findLatestByFederation('fed-1')).toBeNull();
    expect(findFirstMock).toHaveBeenCalledWith({
      where: { federationId: 'fed-1' },
      orderBy: { number: 'desc' },
    });

    const raw: PrismaSeason = {
      id: 'season-2',
      federationId: 'fed-1',
      number: 2,
      name: 'Temporada 02',
      status: 'active',
      launchMode: 'active_season',
      patchUsed: 'PES 6 Vanilla',
      optSnapshotId: null,
      baseOptPlatform: null,
      baseOptStorageKey: null,
      baseOptSha256: null,
      baseOptContainerMeta: null,
      currencySymbol: '€',
      currencyPreset: 'EUR',
      rulesVersion: 1,
      setupConfig: {},
      financesConfig: {},
      operationsConfig: {},
      draftConfig: {},
      manifestSnapshot: null,
      manifestFingerprint: null,
      createdAt: now,
      updatedAt: now,
    };

    findManyMock.mockResolvedValueOnce([
      raw,
      { ...raw, id: 'season-1', number: 1 },
    ]);
    const map = await repository.findLatestByFederationIds(['fed-1']);
    expect(map.get('fed-1')?.number).toBe(2);

    expect((await repository.findLatestByFederationIds([])).size).toBe(0);
  });
});
