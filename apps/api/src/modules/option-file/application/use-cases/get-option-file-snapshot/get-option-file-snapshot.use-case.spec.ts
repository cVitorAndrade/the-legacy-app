import { OptionFileSnapshotNotFoundError } from 'src/modules/option-file/application/errors/option-file-snapshot-not-found.error';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptionFileSnapshotRepository } from 'src/modules/option-file/domain/repositories/option-file-snapshot.repository';
import { GetOptionFileSnapshotUseCase } from './get-option-file-snapshot.use-case';

describe('GetOptionFileSnapshotUseCase', () => {
  const findByIdMock = jest.fn();
  const repo: OptionFileSnapshotRepository = {
    create: jest.fn(),
    findById: findByIdMock,
    findBySha256: jest.fn(),
    findDefaultTemplate: jest.fn(),
    promoteToDefaultTemplate: jest.fn(),
    updateStorageKey: jest.fn(),
  };

  const useCase = new GetOptionFileSnapshotUseCase(repo);

  it('retorna o snapshot existente ou lança OptionFileSnapshotNotFoundError (404)', async () => {
    const snap = new OptionFileSnapshot(
      {
        sha256: 'b'.repeat(64),
        name: 'Patch',
        fileName: 'patch.opt',
        platform: 'pc_raw',
        clubs: [],
        players: [],
        squads: [],
      },
      'snap-1',
    );
    findByIdMock.mockResolvedValueOnce(snap);
    expect(await useCase.execute('snap-1')).toBe(snap);

    findByIdMock.mockResolvedValueOnce(null);
    await expect(useCase.execute('missing')).rejects.toBeInstanceOf(
      OptionFileSnapshotNotFoundError,
    );
  });
});
