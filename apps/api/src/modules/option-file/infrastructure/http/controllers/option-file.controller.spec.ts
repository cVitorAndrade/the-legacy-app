import { GetDefaultOptionFileCatalogUseCase } from 'src/modules/option-file/application/use-cases/get-default-option-file-catalog/get-default-option-file-catalog.use-case';
import { GetOptionFileSnapshotUseCase } from 'src/modules/option-file/application/use-cases/get-option-file-snapshot/get-option-file-snapshot.use-case';
import { ParseAndStoreOptionFileUseCase } from 'src/modules/option-file/application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { OptionFileController } from './option-file.controller';

describe('OptionFileController', () => {
  const getDefaultExecute = jest.fn();
  const getSnapshotExecute = jest.fn();
  const parseExecute = jest.fn();

  const controller = new OptionFileController(
    {
      execute: getDefaultExecute,
    } as unknown as GetDefaultOptionFileCatalogUseCase,
    { execute: getSnapshotExecute } as unknown as GetOptionFileSnapshotUseCase,
    { execute: parseExecute } as unknown as ParseAndStoreOptionFileUseCase,
  );

  const user: AuthenticatedUser = {
    id: 'user-1',
    email: 'owner@thelegacy.gg',
    name: 'Owner',
    username: 'owner',
    role: 'USER',
    sessionId: 'session-1',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('retorna catálogo vazio quando nenhum template padrão existe ainda', async () => {
    getDefaultExecute.mockResolvedValueOnce(null);
    const result = await controller.getDefaultCatalog();
    expect(result).toEqual({ snapshot: null, clubs: [], players: [] });
  });

  it('projeta catálogo compacto com clubes e jogadores sem expor campos internos', async () => {
    const snap = new OptionFileSnapshot(
      {
        sha256: 'c'.repeat(64),
        name: 'PES 6 Vanilla',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        storageKey: 'secret-internal-key',
        isDefaultTemplate: true,
        isOfficialTemplate: true,
        clubs: [
          {
            optClubIndex: 0,
            name: 'Arsenal',
            abbreviation: 'ASN',
            primaryColorHex: '#ff0000',
            secondaryColorHex: '#ffffff',
            stadiumIndex: 1,
            emblemId: 115,
          },
        ],
        players: [],
        squads: [],
      },
      'snap-1',
    );
    getSnapshotExecute.mockResolvedValueOnce(snap);

    const res = await controller.getSnapshot('snap-1');
    expect(res.snapshot.id).toBe('snap-1');
    expect(
      (res.snapshot as Record<string, unknown>)['storageKey'],
    ).toBeUndefined();
    expect(res.clubs).toHaveLength(1);
  });

  it('rejeita upload ausente ou vazio com OptParseError e delega upload válido ao Use Case', async () => {
    await expect(
      controller.parseOptionFile(undefined, user),
    ).rejects.toBeInstanceOf(OptParseError);

    const snap = new OptionFileSnapshot(
      {
        sha256: 'd'.repeat(64),
        name: 'Patch',
        fileName: 'patch.opt',
        platform: 'pc_raw',
        clubs: [],
        players: [],
        squads: [],
      },
      'snap-2',
    );
    parseExecute.mockResolvedValueOnce({ snapshot: snap, cacheHit: false });

    const res = await controller.parseOptionFile(
      {
        originalname: 'patch.opt',
        size: 10,
        buffer: Buffer.from([1, 2, 3]),
      },
      user,
    );

    expect(res.cacheHit).toBe(false);
    expect(res.snapshot.id).toBe('snap-2');
    expect(parseExecute).toHaveBeenCalledWith({
      fileName: 'patch.opt',
      buffer: Buffer.from([1, 2, 3]),
      uploadedByUserId: 'user-1',
    });
  });
});
