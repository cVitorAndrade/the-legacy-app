import { Prisma, Season as PrismaSeason } from '@repo/database';
import { SeasonConflictError } from 'src/modules/season/application/errors/season-conflict.error';
import { Season } from 'src/modules/season/domain/entities/season.entity';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaSeasonRepository } from './prisma-season.repository';

describe('PrismaSeasonRepository', () => {
  const createMock = jest.fn();
  const updateManyMock = jest.fn();
  const findManyMock = jest.fn();
  const queryRawMock = jest.fn();

  const prismaService = {
    $queryRaw: queryRawMock,
    season: {
      create: createMock,
      updateMany: updateManyMock,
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

    // Batch otimizado (A02-10): DISTINCT ON via $queryRaw retorna apenas a temporada prioritária por federação
    queryRawMock.mockResolvedValueOnce([t1Active]);
    const map = await repository.findLatestByFederationIds(['fed-1']);
    expect(queryRawMock).toHaveBeenCalledTimes(1);
    expect(map.get('fed-1')?.id).toBe('season-1');
    expect(map.get('fed-1')?.status).toBe('active');

    expect((await repository.findLatestByFederationIds([])).size).toBe(0);
    expect(queryRawMock).toHaveBeenCalledTimes(1);

    // CMP-TEM-01: traduz P2002 (temporada ativa duplicada ou número repetido) para SeasonConflictError
    createMock.mockRejectedValueOnce({ code: 'P2002' });
    await expect(repository.create(season)).rejects.toBeInstanceOf(
      SeasonConflictError,
    );
  });

  it('PLT-TEN-01 / A11-05: updateConfigs filtra por (id, federationId), aplica Prisma.DbNull e falha quando count !== 1', async () => {
    updateManyMock.mockResolvedValueOnce({ count: 1 });
    await repository.updateConfigs({
      id: 'season-1',
      federationId: 'fed-1',
      setupConfig: { selectedClubIds: ['club-1'] },
      financesConfig: { salariesEnabled: true },
      operationsConfig: { windowRegime: 'always_open' },
      draftConfig: { isDrawLocked: true },
      manifestSnapshot: null,
      manifestFingerprint: 'a'.repeat(64),
      updatedAt: now,
    });

    expect(updateManyMock).toHaveBeenCalledTimes(1);
    const updateCall = (
      updateManyMock.mock.calls[0] as [
        {
          where: { id: string; federationId: string };
          data: { manifestSnapshot: unknown; manifestFingerprint: string };
        },
      ]
    )[0];
    expect(updateCall.where).toEqual({ id: 'season-1', federationId: 'fed-1' });
    expect(updateCall.data.manifestSnapshot).toBe(Prisma.DbNull);
    expect(updateCall.data.manifestFingerprint).toBe('a'.repeat(64));

    updateManyMock.mockResolvedValueOnce({ count: 0 });
    await expect(
      repository.updateConfigs({
        id: 'season-1',
        federationId: 'other-fed',
        setupConfig: {},
        financesConfig: {},
        operationsConfig: {},
        draftConfig: {},
        manifestSnapshot: { manifestVersion: 2 },
        manifestFingerprint: null,
        updatedAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);
  });
});
