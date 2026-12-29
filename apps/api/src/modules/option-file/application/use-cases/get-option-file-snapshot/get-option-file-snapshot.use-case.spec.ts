import { OptionFileSnapshotNotFoundError } from 'src/modules/option-file/application/errors/option-file-snapshot-not-found.error';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptionFileSnapshotRepository } from 'src/modules/option-file/domain/repositories/option-file-snapshot.repository';
import { GetOptionFileSnapshotUseCase } from './get-option-file-snapshot.use-case';

describe('GetOptionFileSnapshotUseCase', () => {
  const findByIdMock = jest.fn();
  const findByIdForUserMock = jest.fn();
  const canUserAccessSnapshotMock = jest.fn();
  const findCatalogByIdForUserMock = jest.fn();

  const repo: OptionFileSnapshotRepository = {
    create: jest.fn(),
    findById: findByIdMock,
    findByIdForUser: findByIdForUserMock,
    findBySha256: jest.fn(),
    findDefaultTemplate: jest.fn(),
    hasDefaultTemplate: jest.fn(),
    findDefaultTemplateCatalog: jest.fn(),
    findCatalogByIdForUser: findCatalogByIdForUserMock,
    canUserAccessSnapshot: canUserAccessSnapshotMock,
    grantUserAccess: jest.fn(),
    promoteToOfficialTemplate: jest.fn(),
    promoteToDefaultTemplate: jest.fn(),
    updateStorageKey: jest.fn(),
    updateParsedProjection: jest.fn(),
  };

  const useCase = new GetOptionFileSnapshotUseCase(repo);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('PLT-TEN-01 / PLT-TEN-02 / A03-01: execute é fail-closed e aplica autorização na consulta antes de carregar JSONBs pesados', async () => {
    const authorizedSnap = new OptionFileSnapshot(
      {
        sha256: 'b'.repeat(64),
        name: 'Private Patch',
        fileName: 'patch.opt',
        platform: 'pc_raw',
        isOfficialTemplate: false,
        uploadedByUserId: 'owner-1',
        clubs: [],
        players: [],
        squads: [],
      },
      'snap-private',
    );

    findByIdForUserMock.mockResolvedValueOnce(authorizedSnap);
    expect(await useCase.execute('snap-private', 'owner-1')).toBe(
      authorizedSnap,
    );
    expect(findByIdForUserMock).toHaveBeenCalledWith('snap-private', 'owner-1');
    expect(findByIdMock).not.toHaveBeenCalled();

    // Terceiro sem vínculo → 404 sem carregar snapshot nem vazar existência (anti-IDOR)
    findByIdForUserMock.mockResolvedValueOnce(null);
    await expect(
      useCase.execute('snap-private', 'intruder-1'),
    ).rejects.toBeInstanceOf(OptionFileSnapshotNotFoundError);
    expect(findByIdMock).not.toHaveBeenCalled();
  });

  it('PLT-TEN-01 / A03-01 / A03-12: executeCatalog usa projeção leve autorizada e lança 404 quando não autorizado ou ausente', async () => {
    const projection = {
      id: 'snap-1',
      sha256: 'c'.repeat(64),
      name: 'Patch',
      fileName: 'patch.opt',
      platform: 'pc_raw' as const,
      projectionVersion: 2,
      isOfficialTemplate: false,
      isDefaultTemplate: false,
      clubsCount: 0,
      playersCount: 0,
      clubs: [],
      players: [],
      warnings: [],
      uploadedByUserId: 'user-1',
      createdAt: new Date('2026-12-07T00:00:00.000Z'),
      updatedAt: new Date('2026-12-07T00:00:00.000Z'),
    };
    findCatalogByIdForUserMock.mockResolvedValueOnce(projection);
    expect(await useCase.executeCatalog('snap-1', 'user-1')).toBe(projection);

    findCatalogByIdForUserMock.mockResolvedValueOnce(null);
    await expect(
      useCase.executeCatalog('snap-1', 'intruder-1'),
    ).rejects.toBeInstanceOf(OptionFileSnapshotNotFoundError);
  });
});
