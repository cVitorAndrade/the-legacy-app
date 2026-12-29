import { OptionFileSnapshot as PrismaOptionFileSnapshot } from '@repo/database';
import { OptionFileDefaultTemplateConflictError } from 'src/modules/option-file/application/errors/option-file-default-template-conflict.error';
import { OptionFileSnapshotDuplicateSha256Error } from 'src/modules/option-file/application/errors/option-file-snapshot-duplicate-sha256.error';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaOptionFileSnapshotRepository } from './prisma-option-file-snapshot.repository';

describe('PrismaOptionFileSnapshotRepository', () => {
  const createMock = jest.fn();
  const findUniqueMock = jest.fn();
  const findFirstMock = jest.fn();
  const updateManyMock = jest.fn();
  const updateMock = jest.fn();
  const accessCreateManyMock = jest.fn();

  const prismaService = {
    optionFileSnapshot: {
      create: createMock,
      findUnique: findUniqueMock,
      findFirst: findFirstMock,
      updateMany: updateManyMock,
      update: updateMock,
    },
    optionFileSnapshotAccess: {
      createMany: accessCreateManyMock,
    },
  } as unknown as PrismaService;

  const repository = new PrismaOptionFileSnapshotRepository(prismaService);
  const sha = 'e'.repeat(64);
  const now = new Date('2026-12-07T00:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('persiste, consulta por id/sha256/default, concede acesso cross-user e promove template oficial/padrão', async () => {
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
      projectionVersion: 2,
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

    findFirstMock.mockResolvedValueOnce(raw);
    const fullAuthorized = await repository.findByIdForUser('snap-1', 'user-1');
    expect(fullAuthorized?.id).toBe('snap-1');
    const fullAuthWhere = (
      findFirstMock.mock.calls[findFirstMock.mock.calls.length - 1] as [
        { where: { id: string; OR: Array<Record<string, unknown>> } },
      ]
    )[0].where;
    expect(fullAuthWhere.OR).toContainEqual({
      accesses: { some: { userId: 'user-1' } },
    });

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

    findFirstMock.mockResolvedValueOnce({ id: 'snap-1' });
    expect(await repository.hasDefaultTemplate()).toBe(true);
    expect(findFirstMock).toHaveBeenLastCalledWith({
      where: { isDefaultTemplate: true },
      select: { id: true },
    });
    findFirstMock.mockResolvedValueOnce(null);
    expect(await repository.hasDefaultTemplate()).toBe(false);

    // Projeção leve sem squadsJson, formationsJson nem containerMeta (A03-12)
    findFirstMock.mockResolvedValueOnce(raw);
    const catalogProj = await repository.findDefaultTemplateCatalog();
    expect(catalogProj?.projectionVersion).toBe(2);
    const catalogCall = (
      findFirstMock.mock.calls[findFirstMock.mock.calls.length - 1] as [
        { where: Record<string, unknown>; select: Record<string, unknown> },
      ]
    )[0];
    expect(catalogCall.where).toEqual({ isDefaultTemplate: true });
    expect(catalogCall.select.squadsJson).toBeUndefined();
    expect(catalogCall.select.formationsJson).toBeUndefined();
    expect(catalogCall.select.containerMeta).toBeUndefined();

    // Autorização na mesma query (PLT-TEN-01 / A03-01)
    findFirstMock.mockResolvedValueOnce(raw);
    const authorizedProj = await repository.findCatalogByIdForUser(
      'snap-1',
      'user-1',
    );
    expect(authorizedProj?.id).toBe('snap-1');
    const authCall = (
      findFirstMock.mock.calls[findFirstMock.mock.calls.length - 1] as [
        { where: { id: string; OR: unknown[] } },
      ]
    )[0];
    expect(authCall.where.id).toBe('snap-1');
    expect(Array.isArray(authCall.where.OR)).toBe(true);

    findFirstMock.mockResolvedValueOnce({ id: 'snap-1' });
    expect(await repository.canUserAccessSnapshot('snap-1', 'user-1')).toBe(
      true,
    );
    findFirstMock.mockResolvedValueOnce(null);
    expect(await repository.canUserAccessSnapshot('snap-1', 'other')).toBe(
      false,
    );

    // Concessão idempotente de acesso cross-user
    await repository.grantUserAccess({
      snapshotId: 'snap-1',
      userId: 'user-2',
      grantedAt: now,
    });
    expect(accessCreateManyMock).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          snapshotId: 'snap-1',
          userId: 'user-2',
          grantedAt: now,
        }),
      ],
      skipDuplicates: true,
    });

    await repository.updateParsedProjection({
      id: 'snap-1',
      projectionVersion: 2,
      clubsCount: 0,
      playersCount: 0,
      clubs: [],
      players: [],
      squads: [],
      formations: [],
      warnings: [],
      updatedAt: now,
    });
    const updateProjCall = (
      updateMock.mock.calls[updateMock.mock.calls.length - 1] as [
        { where: { id: string }; data: { projectionVersion: number } },
      ]
    )[0];
    expect(updateProjCall.where).toEqual({ id: 'snap-1' });
    expect(updateProjCall.data.projectionVersion).toBe(2);

    await repository.promoteToOfficialTemplate({
      id: 'snap-1',
      name: 'PES 6 Official',
      updatedAt: now,
    });
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: 'snap-1' },
      data: {
        name: 'PES 6 Official',
        isOfficialTemplate: true,
        updatedAt: now,
      },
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

  it('OPT-VAL-01: traduz P2002 por constraint específica (sha256 vs option_file_snapshots_single_default_key)', async () => {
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
      'snap-dup',
    );

    createMock.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['sha256'] },
      message: 'Unique constraint failed on the fields: (`sha256`)',
    });
    await expect(repository.create(snap)).rejects.toBeInstanceOf(
      OptionFileSnapshotDuplicateSha256Error,
    );

    createMock.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['(1)'] },
      message: 'Unique constraint failed on the fields: ((1))',
    });
    await expect(repository.create(snap)).rejects.toBeInstanceOf(
      OptionFileDefaultTemplateConflictError,
    );

    updateManyMock.mockResolvedValueOnce({ count: 0 });
    updateMock.mockRejectedValueOnce({
      code: 'P2002',
      message: 'Unique constraint failed on the fields: ((1))',
    });
    await expect(
      repository.promoteToDefaultTemplate({
        id: 'snap-dup',
        name: 'Conflict',
        updatedAt: now,
      }),
    ).rejects.toBeInstanceOf(OptionFileDefaultTemplateConflictError);
  });
});
