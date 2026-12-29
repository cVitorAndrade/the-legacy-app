import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptionFileSnapshotRepository } from 'src/modules/option-file/domain/repositories/option-file-snapshot.repository';
import { GetDefaultOptionFileCatalogUseCase } from './get-default-option-file-catalog.use-case';

describe('GetDefaultOptionFileCatalogUseCase', () => {
  const findDefaultMock = jest.fn();
  const hasDefaultMock = jest.fn();
  const findDefaultCatalogMock = jest.fn();

  const repo: OptionFileSnapshotRepository = {
    create: jest.fn(),
    findById: jest.fn(),
    findByIdForUser: jest.fn(),
    findBySha256: jest.fn(),
    findDefaultTemplate: findDefaultMock,
    hasDefaultTemplate: hasDefaultMock,
    findDefaultTemplateCatalog: findDefaultCatalogMock,
    findCatalogByIdForUser: jest.fn(),
    canUserAccessSnapshot: jest.fn(),
    grantUserAccess: jest.fn(),
    promoteToOfficialTemplate: jest.fn(),
    promoteToDefaultTemplate: jest.fn(),
    updateStorageKey: jest.fn(),
    updateParsedProjection: jest.fn(),
  };

  const useCase = new GetDefaultOptionFileCatalogUseCase(repo);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('retorna o template padrão completo em execute() e projeção leve em executeCatalog()', async () => {
    findDefaultMock.mockResolvedValueOnce(null);
    expect(await useCase.execute()).toBeNull();

    const snap = new OptionFileSnapshot(
      {
        sha256: 'a'.repeat(64),
        name: 'PES 6 Vanilla',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        clubs: [],
        players: [],
        squads: [],
      },
      'snap-default',
    );
    findDefaultMock.mockResolvedValueOnce(snap);
    expect(await useCase.execute()).toBe(snap);

    const lightCatalog = {
      id: 'snap-default',
      sha256: 'a'.repeat(64),
      name: 'PES 6 Vanilla',
      fileName: 'KONAMI-WIN32PES6OPT',
      platform: 'pc_raw' as const,
      projectionVersion: 2,
      isOfficialTemplate: true,
      isDefaultTemplate: true,
      clubsCount: 0,
      playersCount: 0,
      clubs: [],
      players: [],
      warnings: [],
      uploadedByUserId: null,
      createdAt: snap.createdAt,
      updatedAt: snap.updatedAt,
    };
    findDefaultCatalogMock.mockResolvedValueOnce(lightCatalog);
    expect(await useCase.executeCatalog()).toBe(lightCatalog);

    hasDefaultMock.mockResolvedValueOnce(false);
    expect(await useCase.hasDefaultTemplate()).toBe(false);
    hasDefaultMock.mockResolvedValueOnce(true);
    expect(await useCase.hasDefaultTemplate()).toBe(true);
  });
});
