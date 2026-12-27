import { Season as PrismaSeason } from '@repo/database';
import { SeasonConflictError } from 'src/modules/season/application/errors/season-conflict.error';
import { Season } from 'src/modules/season/domain/entities/season.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaSeasonRepository } from './prisma-season.repository';

describe('PrismaSeasonRepository', () => {
  const createMock = jest.fn();
  const findManyMock = jest.fn();

  const prismaService = {
    season: {
      create: createMock,
      findMany: findManyMock,
    },
  } as unknown as PrismaService;

  const repository = new PrismaSeasonRepository(prismaService);
  const now = new Date('2026-12-07T00:00:00.000Z');

  function makeRawSeason(overrides: Partial<PrismaSeason> = {}): PrismaSeason {
    return {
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
      manifestSnapshot: null,
      manifestFingerprint: null,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('CMP-TEM-01: persiste e consulta temporada filtrando por federationId, priorizando active antes de draft', async () => {
    const season = new Season(
      {
        federationId: 'fed-1',
        number: 1,
        name: 'Temporada 01',
        launchMode: 'open_registrations',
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

    findManyMock.mockResolvedValueOnce([]);
    expect(await repository.findLatestByFederation('fed-1')).toBeNull();
    expect(findManyMock).toHaveBeenCalledWith({
      where: { federationId: 'fed-1' },
      orderBy: { number: 'desc' },
    });

    // T2 em draft (mais recente) + T1 ativa -> seleciona T1 active
    const t2Draft = makeRawSeason({
      id: 'season-2',
      number: 2,
      name: 'Temporada 02',
      status: 'draft',
    });
    const t1Active = makeRawSeason({
      id: 'season-1',
      number: 1,
      name: 'Temporada 01',
      status: 'active',
    });

    findManyMock.mockResolvedValueOnce([t2Draft, t1Active]);
    const singleSelected = await repository.findLatestByFederation('fed-1');
    expect(singleSelected?.id).toBe('season-1');
    expect(singleSelected?.status).toBe('active');

    // Batch: mesma prioridade por federação ([T2 draft, T1 active] -> T1 active)
    findManyMock.mockResolvedValueOnce([t2Draft, t1Active]);
    const map = await repository.findLatestByFederationIds(['fed-1']);
    expect(map.get('fed-1')?.id).toBe('season-1');
    expect(map.get('fed-1')?.status).toBe('active');

    expect((await repository.findLatestByFederationIds([])).size).toBe(0);

    // CMP-TEM-01: traduz P2002 (temporada ativa duplicada ou número repetido) para SeasonConflictError
    createMock.mockRejectedValueOnce({ code: 'P2002' });
    await expect(repository.create(season)).rejects.toBeInstanceOf(
      SeasonConflictError,
    );
  });
});
