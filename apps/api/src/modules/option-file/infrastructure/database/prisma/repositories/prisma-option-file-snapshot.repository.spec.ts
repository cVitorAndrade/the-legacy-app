import { OptionFileSnapshot as PrismaOptionFileSnapshot } from '@repo/database';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaOptionFileSnapshotRepository } from './prisma-option-file-snapshot.repository';

describe('PrismaOptionFileSnapshotRepository', () => {
  const createMock = jest.fn();
  const findUniqueMock = jest.fn();
  const findFirstMock = jest.fn();
  const updateManyMock = jest.fn();
  const updateMock = jest.fn();

  const prismaService = {
    optionFileSnapshot: {
      create: createMock,
      findUnique: findUniqueMock,
      findFirst: findFirstMock,
      updateMany: updateManyMock,
      update: updateMock,
    },
  } as unknown as PrismaService;

  const repository = new PrismaOptionFileSnapshotRepository(prismaService);
  const sha = 'e'.repeat(64);
  const now = new Date('2026-12-07T00:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('persiste, consulta por id/sha256/default e promove template padrão desmarcando anteriores', async () => {
    const snap = new OptionFileSnapshot(
      {
        sha256: sha,
        name: 'PES 6 Vanilla',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        clubs: [],
        players: [],
        squads: [],
        createdAt: now,
        updatedAt: now,
      },
      'snap-1',
    );

    await repository.create(snap);
    expect(createMock).toHaveBeenCalledTimes(1);

    findUniqueMock.mockResolvedValueOnce(null);
    expect(await repository.findById('missing')).toBeNull();

    const raw: PrismaOptionFileSnapshot = {
      id: 'snap-1',
      sha256: sha,
      name: 'PES 6 Vanilla',
      fileName: 'KONAMI-WIN32PES6OPT',
      platform: 'pc_raw',
      storageKey: null,
      containerMeta: null,
      isOfficialTemplate: true,
      isDefaultTemplate: true,
      clubsCount: 0,
      playersCount: 0,
      clubsJson: [],
      playersJson: [],
      squadsJson: [],
      formationsJson: null,
      warningsJson: [],
      uploadedByUserId: null,
      createdAt: now,
      updatedAt: now,
    };

    findUniqueMock.mockResolvedValueOnce(raw);
    const bySha = await repository.findBySha256(sha.toUpperCase());
    expect(bySha?.id).toBe('snap-1');
    expect(findUniqueMock).toHaveBeenCalledWith({ where: { sha256: sha } });

    findFirstMock.mockResolvedValueOnce(raw);
    const def = await repository.findDefaultTemplate();
    expect(def?.isDefaultTemplate).toBe(true);
    expect(findFirstMock).toHaveBeenCalledWith({
      where: { isDefaultTemplate: true },
      orderBy: { updatedAt: 'desc' },
    });

    await repository.promoteToDefaultTemplate({
      id: 'snap-1',
      name: 'PES 6 Vanilla',
      updatedAt: now,
    });
    expect(updateManyMock).toHaveBeenCalledWith({
      where: { isDefaultTemplate: true, NOT: { id: 'snap-1' } },
      data: { isDefaultTemplate: false, updatedAt: now },
    });
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: 'snap-1' },
      data: {
        name: 'PES 6 Vanilla',
        isOfficialTemplate: true,
        isDefaultTemplate: true,
        updatedAt: now,
      },
    });

    await repository.updateStorageKey({
      id: 'snap-1',
      storageKey: `${sha}.opt.bin`,
      updatedAt: now,
    });
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: 'snap-1' },
      data: { storageKey: `${sha}.opt.bin`, updatedAt: now },
    });
  });
});
