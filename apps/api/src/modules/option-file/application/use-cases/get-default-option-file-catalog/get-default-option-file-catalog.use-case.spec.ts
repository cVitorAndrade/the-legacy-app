import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptionFileSnapshotRepository } from 'src/modules/option-file/domain/repositories/option-file-snapshot.repository';
import { GetDefaultOptionFileCatalogUseCase } from './get-default-option-file-catalog.use-case';

describe('GetDefaultOptionFileCatalogUseCase', () => {
  const findDefaultMock = jest.fn();
  const repo: OptionFileSnapshotRepository = {
    create: jest.fn(),
    findById: jest.fn(),
    findBySha256: jest.fn(),
    findDefaultTemplate: findDefaultMock,
    promoteToDefaultTemplate: jest.fn(),
    updateStorageKey: jest.fn(),
  };

  const useCase = new GetDefaultOptionFileCatalogUseCase(repo);

  it('retorna o template padrão ou null quando nenhum foi importado ainda', async () => {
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
  });
});
