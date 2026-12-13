import { createHash } from 'crypto';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import { OptionFileBinaryStorage } from 'src/modules/option-file/domain/protocols/option-file-binary-storage.protocol';
import { OptionFileParser } from 'src/modules/option-file/domain/protocols/option-file-parser.protocol';
import { OptionFileSnapshotRepository } from 'src/modules/option-file/domain/repositories/option-file-snapshot.repository';
import { OPT_MAX_UPLOAD_BYTES } from 'src/modules/option-file/domain/constants/opt-limits.constants';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { PlayerOverallCalculator } from 'src/shared/domain/protocols/player-overall-calculator.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { ParseAndStoreOptionFileUseCase } from './parse-and-store-option-file.use-case';

describe('ParseAndStoreOptionFileUseCase', () => {
  const now = new Date('2026-12-07T00:00:00.000Z');
  const sampleBuffer = Uint8Array.from([1, 2, 3, 4, 5]);
  const sampleSha = createHash('sha256').update(sampleBuffer).digest('hex');

  const parseMock = jest.fn();
  const calcOverallMock = jest.fn().mockReturnValue(88);
  const saveBinaryMock = jest.fn();
  const existsBinaryMock = jest.fn();
  const readBinaryMock = jest.fn();
  const createSnapMock = jest.fn();
  const findByIdMock = jest.fn();
  const findBySha256Mock = jest.fn();
  const promoteMock = jest.fn();
  const updateStorageKeyMock = jest.fn();
  const executeTxMock = jest.fn(async <T>(cb: () => Promise<T>) => cb());

  const parser: OptionFileParser = { parse: parseMock };
  const overallCalculator: PlayerOverallCalculator = {
    calculate: calcOverallMock,
  };
  const binaryStorage: OptionFileBinaryStorage = {
    save: saveBinaryMock,
    exists: existsBinaryMock,
    read: readBinaryMock,
  };
  const snapshotRepo: OptionFileSnapshotRepository = {
    create: createSnapMock,
    findById: findByIdMock,
    findBySha256: findBySha256Mock,
    findDefaultTemplate: jest.fn(),
    promoteToDefaultTemplate: promoteMock,
    updateStorageKey: updateStorageKeyMock,
  };
  const txManager = {
    execute: executeTxMock,
  } as unknown as TransactionManagerService;
  const clock: Clock = { now: () => now, nowMs: () => now.getTime() };
  const random: Random = {
    uuid: () => 'snap-uuid-1',
    next: () => 0,
    nextInt: (min: number) => min,
    createSeeded: jest.fn(),
  };

  const useCase = new ParseAndStoreOptionFileUseCase(
    parser,
    overallCalculator,
    binaryStorage,
    snapshotRepo,
    txManager,
    clock,
    random,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reaproveita snapshot em cache por sha256 sem re-parsear nem regravar quando binário existe no storage', async () => {
    const existing = new OptionFileSnapshot(
      {
        sha256: sampleSha,
        name: 'Cached Vanilla',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        storageKey: `${sampleSha}.opt.bin`,
        clubs: [],
        players: [],
        squads: [],
        createdAt: now,
      },
      'snap-cached',
    );
    findBySha256Mock.mockResolvedValueOnce(existing);
    existsBinaryMock.mockResolvedValueOnce(true);

    const result = await useCase.execute({
      fileName: 'KONAMI-WIN32PES6OPT',
      buffer: sampleBuffer,
      uploadedByUserId: 'user-1',
    });

    expect(result.cacheHit).toBe(true);
    expect(result.snapshot.id).toBe('snap-cached');
    expect(existsBinaryMock).toHaveBeenCalledWith(`${sampleSha}.opt.bin`);
    expect(parseMock).not.toHaveBeenCalled();
    expect(saveBinaryMock).not.toHaveBeenCalled();
    expect(updateStorageKeyMock).not.toHaveBeenCalled();
    expect(createSnapMock).not.toHaveBeenCalled();
  });

  it('OPT-EXP-01 [regressão cacheHit]: regrava binário e atualiza storageKey quando snapshot em cache está sem arquivo no storage', async () => {
    const existing = new OptionFileSnapshot(
      {
        sha256: sampleSha,
        name: 'Cached Missing File',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        storageKey: null,
        clubs: [],
        players: [],
        squads: [],
        createdAt: now,
      },
      'snap-missing-bin',
    );
    const repaired = new OptionFileSnapshot(
      {
        sha256: sampleSha,
        name: 'Cached Missing File',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        storageKey: `${sampleSha}.opt.bin`,
        clubs: [],
        players: [],
        squads: [],
        createdAt: now,
      },
      'snap-missing-bin',
    );
    findBySha256Mock.mockResolvedValueOnce(existing);
    saveBinaryMock.mockResolvedValueOnce(`${sampleSha}.opt.bin`);
    findByIdMock.mockResolvedValueOnce(repaired);

    const result = await useCase.execute({
      fileName: 'KONAMI-WIN32PES6OPT',
      buffer: sampleBuffer,
      uploadedByUserId: 'user-1',
    });

    expect(result.cacheHit).toBe(true);
    expect(result.snapshot.storageKey).toBe(`${sampleSha}.opt.bin`);
    expect(parseMock).not.toHaveBeenCalled();
    expect(saveBinaryMock).toHaveBeenCalledWith({
      sha256: sampleSha,
      buffer: sampleBuffer,
    });
    expect(updateStorageKeyMock).toHaveBeenCalledWith({
      id: 'snap-missing-bin',
      storageKey: `${sampleSha}.opt.bin`,
      updatedAt: now,
    });
  });

  it('OPT-EXP-01 [regressão cacheHit disco ausente]: regrava binário sem chamar updateStorageKey quando storageKey já existe mas arquivo sumiu do disco', async () => {
    const existing = new OptionFileSnapshot(
      {
        sha256: sampleSha,
        name: 'Cached Lost Disk File',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        storageKey: `${sampleSha}.opt.bin`,
        clubs: [],
        players: [],
        squads: [],
        createdAt: now,
      },
      'snap-lost-disk',
    );
    findBySha256Mock.mockResolvedValueOnce(existing);
    existsBinaryMock.mockResolvedValueOnce(false);
    saveBinaryMock.mockResolvedValueOnce(`${sampleSha}.opt.bin`);

    const result = await useCase.execute({
      fileName: 'KONAMI-WIN32PES6OPT',
      buffer: sampleBuffer,
      uploadedByUserId: 'user-1',
    });

    expect(result.cacheHit).toBe(true);
    expect(result.snapshot.id).toBe('snap-lost-disk');
    expect(existsBinaryMock).toHaveBeenCalledWith(`${sampleSha}.opt.bin`);
    expect(saveBinaryMock).toHaveBeenCalledWith({
      sha256: sampleSha,
      buffer: sampleBuffer,
    });
    expect(updateStorageKeyMock).not.toHaveBeenCalled();
    expect(parseMock).not.toHaveBeenCalled();
  });

  it('parseia, salva binário e persiste novo snapshot quando não há cache, promovendo a template padrão quando solicitado', async () => {
    findBySha256Mock.mockResolvedValueOnce(null);
    parseMock.mockReturnValueOnce({
      platform: 'pc_raw',
      sha256: sampleSha,
      containerMeta: null,
      clubs: [],
      players: [],
      squads: [],
      warnings: [],
    });
    saveBinaryMock.mockResolvedValueOnce(`${sampleSha}.opt.bin`);

    const result = await useCase.execute({
      fileName: 'KONAMI-WIN32PES6OPT',
      name: 'PES 6 Vanilla',
      buffer: sampleBuffer,
      setAsDefaultTemplate: true,
    });

    expect(result.cacheHit).toBe(false);
    expect(result.snapshot.id).toBe('snap-uuid-1');
    expect(result.snapshot.isDefaultTemplate).toBe(true);
    expect(parseMock).toHaveBeenCalledTimes(1);
    expect(saveBinaryMock).toHaveBeenCalledWith({
      sha256: sampleSha,
      buffer: sampleBuffer,
    });
    expect(executeTxMock).toHaveBeenCalledTimes(1);
    expect(createSnapMock).toHaveBeenCalledTimes(1);
    expect(promoteMock).toHaveBeenCalledWith({
      id: 'snap-uuid-1',
      name: 'PES 6 Vanilla',
      updatedAt: now,
    });
  });

  it('rejeita arquivo vazio ou acima de 5 MB antes de acessar repositório ou parser', async () => {
    await expect(
      useCase.execute({
        fileName: 'empty.opt',
        buffer: new Uint8Array(0),
      }),
    ).rejects.toBeInstanceOf(OptParseError);

    await expect(
      useCase.execute({
        fileName: 'huge.opt',
        buffer: new Uint8Array(OPT_MAX_UPLOAD_BYTES + 1),
      }),
    ).rejects.toBeInstanceOf(OptParseError);

    expect(findBySha256Mock).not.toHaveBeenCalled();
    expect(parseMock).not.toHaveBeenCalled();
  });
});
