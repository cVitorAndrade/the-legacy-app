import { createHash } from 'crypto';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { OptionFileSnapshotDuplicateSha256Error } from 'src/modules/option-file/application/errors/option-file-snapshot-duplicate-sha256.error';
import {
  CURRENT_OPT_PROJECTION_VERSION,
  OPT_MAX_UPLOAD_BYTES,
} from 'src/modules/option-file/domain/constants/opt-limits.constants';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptionFileBinaryStorage } from 'src/modules/option-file/domain/protocols/option-file-binary-storage.protocol';
import { OptionFileParser } from 'src/modules/option-file/domain/protocols/option-file-parser.protocol';
import { OptionFileSnapshotRepository } from 'src/modules/option-file/domain/repositories/option-file-snapshot.repository';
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
  const findByIdForUserMock = jest.fn();
  const findBySha256Mock = jest.fn();
  const grantUserAccessMock = jest.fn();
  const promoteOfficialMock = jest.fn();
  const promoteMock = jest.fn();
  const updateStorageKeyMock = jest.fn();
  const updateParsedProjectionMock = jest.fn();
  const recordAuditMock = jest.fn();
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
    findByIdForUser: findByIdForUserMock,
    findBySha256: findBySha256Mock,
    findDefaultTemplate: jest.fn(),
    hasDefaultTemplate: jest.fn(),
    findDefaultTemplateCatalog: jest.fn(),
    findCatalogByIdForUser: jest.fn(),
    canUserAccessSnapshot: jest.fn(),
    grantUserAccess: grantUserAccessMock,
    promoteToOfficialTemplate: promoteOfficialMock,
    promoteToDefaultTemplate: promoteMock,
    updateStorageKey: updateStorageKeyMock,
    updateParsedProjection: updateParsedProjectionMock,
  };
  const txManager = {
    execute: executeTxMock,
  } as unknown as TransactionManagerService;
  const recordAuditLogUseCase = {
    execute: recordAuditMock,
  } as unknown as RecordAuditLogUseCase;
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
    recordAuditLogUseCase,
    clock,
    random,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('OPT-VAL-01: reaproveita snapshot atualizado em cache por sha256 sem re-parsear nem regravar quando binário existe no storage', async () => {
    const existing = new OptionFileSnapshot(
      {
        sha256: sampleSha,
        name: 'Cached Vanilla',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        storageKey: `base/${sampleSha}.opt.bin`,
        projectionVersion: CURRENT_OPT_PROJECTION_VERSION,
        clubs: [],
        players: [],
        squads: [],
        formations: [],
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
    expect(existsBinaryMock).toHaveBeenCalledWith(`base/${sampleSha}.opt.bin`);
    expect(parseMock).not.toHaveBeenCalled();
    expect(saveBinaryMock).not.toHaveBeenCalled();
    expect(updateStorageKeyMock).not.toHaveBeenCalled();
    expect(updateParsedProjectionMock).not.toHaveBeenCalled();
    expect(createSnapMock).not.toHaveBeenCalled();
  });

  it('A03-02 [regressão cacheHit legado]: re-parseia e atualiza projeção em transação + audit_log quando projectionVersion está defasada', async () => {
    const legacyCached = new OptionFileSnapshot(
      {
        sha256: sampleSha,
        name: 'Legacy Vanilla',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        storageKey: `base/${sampleSha}.opt.bin`,
        projectionVersion: 1,
        clubs: [],
        players: [],
        squads: [],
        formations: [],
        createdAt: now,
      },
      'snap-legacy',
    );
    const upgraded = new OptionFileSnapshot(
      {
        sha256: sampleSha,
        name: 'Legacy Vanilla',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        storageKey: `base/${sampleSha}.opt.bin`,
        projectionVersion: CURRENT_OPT_PROJECTION_VERSION,
        clubs: [],
        players: [],
        squads: [],
        formations: [],
        createdAt: now,
      },
      'snap-legacy',
    );

    findBySha256Mock.mockResolvedValueOnce(legacyCached);
    existsBinaryMock.mockResolvedValueOnce(true);
    parseMock.mockResolvedValueOnce({
      platform: 'pc_raw',
      sha256: sampleSha,
      containerMeta: null,
      clubs: [],
      players: [],
      squads: [],
      formations: [],
      warnings: [],
    });
    findByIdMock.mockResolvedValueOnce(upgraded);

    const result = await useCase.execute({
      fileName: 'KONAMI-WIN32PES6OPT',
      buffer: sampleBuffer,
      uploadedByUserId: 'user-1',
    });

    expect(result.cacheHit).toBe(true);
    expect(result.snapshot.projectionVersion).toBe(
      CURRENT_OPT_PROJECTION_VERSION,
    );
    expect(parseMock).toHaveBeenCalledTimes(1);
    expect(executeTxMock).toHaveBeenCalledTimes(1);
    expect(updateParsedProjectionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'snap-legacy',
        projectionVersion: CURRENT_OPT_PROJECTION_VERSION,
      }),
    );
    expect(recordAuditMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'OPT_PROJECTION_UPGRADED',
        entityId: 'snap-legacy',
      }),
    );
  });

  it('OPT-EXP-01 [regressão cacheHit]: regrava binário e atualiza storageKey dentro de transação + audit_log quando storageKey estava nulo', async () => {
    const existing = new OptionFileSnapshot(
      {
        sha256: sampleSha,
        name: 'Cached Missing File',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        storageKey: null,
        projectionVersion: CURRENT_OPT_PROJECTION_VERSION,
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
        storageKey: `base/${sampleSha}.opt.bin`,
        projectionVersion: CURRENT_OPT_PROJECTION_VERSION,
        clubs: [],
        players: [],
        squads: [],
        createdAt: now,
      },
      'snap-missing-bin',
    );
    findBySha256Mock.mockResolvedValueOnce(existing);
    saveBinaryMock.mockResolvedValueOnce(`base/${sampleSha}.opt.bin`);
    findByIdMock.mockResolvedValueOnce(repaired);

    const result = await useCase.execute({
      fileName: 'KONAMI-WIN32PES6OPT',
      buffer: sampleBuffer,
      uploadedByUserId: 'user-1',
    });

    expect(result.cacheHit).toBe(true);
    expect(result.snapshot.storageKey).toBe(`base/${sampleSha}.opt.bin`);
    expect(executeTxMock).toHaveBeenCalledTimes(1);
    expect(updateStorageKeyMock).toHaveBeenCalledWith({
      id: 'snap-missing-bin',
      storageKey: `base/${sampleSha}.opt.bin`,
      updatedAt: now,
    });
    expect(recordAuditMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'OPT_BINARY_REPAIRED',
        entityId: 'snap-missing-bin',
      }),
    );
  });

  it('OPT-VAL-01 / PLT-TEN-01 [concorrência + acesso cross-user]: converge idempotentemente para cacheHit e concede acesso ao segundo usuário', async () => {
    const concurrentExisting = new OptionFileSnapshot(
      {
        sha256: sampleSha,
        name: 'Concurrent OPT',
        fileName: 'KONAMI-WIN32PES6OPT',
        platform: 'pc_raw',
        storageKey: `base/${sampleSha}.opt.bin`,
        projectionVersion: CURRENT_OPT_PROJECTION_VERSION,
        isOfficialTemplate: false,
        uploadedByUserId: 'user-1',
        clubs: [],
        players: [],
        squads: [],
        createdAt: now,
      },
      'snap-winner',
    );

    findBySha256Mock
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(concurrentExisting);
    parseMock.mockResolvedValueOnce({
      platform: 'pc_raw',
      sha256: sampleSha,
      containerMeta: null,
      clubs: [],
      players: [],
      squads: [],
      formations: [],
      warnings: [],
    });
    saveBinaryMock.mockResolvedValueOnce(`base/${sampleSha}.opt.bin`);
    createSnapMock.mockRejectedValueOnce(
      new OptionFileSnapshotDuplicateSha256Error(sampleSha),
    );
    existsBinaryMock.mockResolvedValueOnce(true);

    const result = await useCase.execute({
      fileName: 'KONAMI-WIN32PES6OPT',
      buffer: sampleBuffer,
      uploadedByUserId: 'user-2',
    });

    expect(result.cacheHit).toBe(true);
    expect(result.snapshot.id).toBe('snap-winner');
    expect(grantUserAccessMock).toHaveBeenCalledWith({
      snapshotId: 'snap-winner',
      userId: 'user-2',
      grantedAt: now,
    });
  });

  it('OPT-VAL-01 / PLT-AUD-01: promove isOfficialTemplate em cacheHit mesmo sem setAsDefaultTemplate', async () => {
    const communitySnap = new OptionFileSnapshot(
      {
        sha256: sampleSha,
        name: 'Community Patch',
        fileName: 'patch.opt',
        platform: 'pc_raw',
        storageKey: `base/${sampleSha}.opt.bin`,
        projectionVersion: CURRENT_OPT_PROJECTION_VERSION,
        isOfficialTemplate: false,
        isDefaultTemplate: false,
        uploadedByUserId: 'user-1',
        clubs: [],
        players: [],
        squads: [],
        createdAt: now,
      },
      'snap-community',
    );
    const officialSnap = new OptionFileSnapshot(
      {
        sha256: sampleSha,
        name: 'PES 6 Official',
        fileName: 'patch.opt',
        platform: 'pc_raw',
        storageKey: `base/${sampleSha}.opt.bin`,
        projectionVersion: CURRENT_OPT_PROJECTION_VERSION,
        isOfficialTemplate: true,
        isDefaultTemplate: false,
        uploadedByUserId: 'user-1',
        clubs: [],
        players: [],
        squads: [],
        createdAt: now,
      },
      'snap-community',
    );

    findBySha256Mock.mockResolvedValueOnce(communitySnap);
    existsBinaryMock.mockResolvedValueOnce(true);
    findByIdMock.mockResolvedValueOnce(officialSnap);

    const result = await useCase.execute({
      fileName: 'patch.opt',
      name: 'PES 6 Official',
      buffer: sampleBuffer,
      isOfficialTemplate: true,
      setAsDefaultTemplate: false,
    });

    expect(result.cacheHit).toBe(true);
    expect(result.snapshot.isOfficialTemplate).toBe(true);
    expect(promoteOfficialMock).toHaveBeenCalledWith({
      id: 'snap-community',
      name: 'PES 6 Official',
      updatedAt: now,
    });
    expect(promoteMock).not.toHaveBeenCalled();
    expect(recordAuditMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'OPT_OFFICIAL_TEMPLATE_PROMOTED',
        entityId: 'snap-community',
      }),
    );
  });

  it('OPT-VAL-01 / PLT-AUD-01: insere novo snapshot com isDefaultTemplate=false antes de promoteToDefaultTemplate para respeitar índice parcial único', async () => {
    findBySha256Mock.mockResolvedValueOnce(null);
    parseMock.mockResolvedValueOnce({
      platform: 'pc_raw',
      sha256: sampleSha,
      containerMeta: null,
      clubs: [],
      players: [],
      squads: [],
      formations: [],
      warnings: [],
    });
    saveBinaryMock.mockResolvedValueOnce(`base/${sampleSha}.opt.bin`);

    const result = await useCase.execute({
      fileName: 'KONAMI-WIN32PES6OPT',
      name: 'PES 6 Vanilla',
      buffer: sampleBuffer,
      uploadedByUserId: 'admin-1',
      setAsDefaultTemplate: true,
    });

    expect(result.cacheHit).toBe(false);
    expect(result.snapshot.id).toBe('snap-uuid-1');
    expect(result.snapshot.projectionVersion).toBe(
      CURRENT_OPT_PROJECTION_VERSION,
    );
    expect(result.snapshot.isDefaultTemplate).toBe(true);
    expect(executeTxMock).toHaveBeenCalledTimes(1);
    expect(createSnapMock).toHaveBeenCalledTimes(1);
    // Crítico #1: inserção inicial ocorre sempre com isDefaultTemplate=false
    const insertedArg = (
      createSnapMock.mock.calls[0] as [OptionFileSnapshot]
    )[0];
    expect(insertedArg.isDefaultTemplate).toBe(false);
    expect(grantUserAccessMock).toHaveBeenCalledWith({
      snapshotId: 'snap-uuid-1',
      userId: 'admin-1',
      grantedAt: now,
    });
    expect(promoteMock).toHaveBeenCalledWith({
      id: 'snap-uuid-1',
      name: 'PES 6 Vanilla',
      updatedAt: now,
    });
    expect(recordAuditMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'OPT_SNAPSHOT_IMPORTED',
        entityId: 'snap-uuid-1',
        actorUserId: 'admin-1',
      }),
    );
    expect(recordAuditMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'OPT_DEFAULT_TEMPLATE_PROMOTED',
        entityId: 'snap-uuid-1',
      }),
    );
  });

  it('OPT-VAL-01: rejeita arquivo vazio ou acima de 5 MB com ErrorKind corretos antes de acessar repositório/parser', async () => {
    await expect(
      useCase.execute({
        fileName: 'empty.opt',
        buffer: new Uint8Array(0),
      }),
    ).rejects.toMatchObject({
      code: 'OPT_EMPTY_FILE',
      kind: 'BAD_INPUT',
    });

    await expect(
      useCase.execute({
        fileName: 'huge.opt',
        buffer: new Uint8Array(OPT_MAX_UPLOAD_BYTES + 1),
      }),
    ).rejects.toMatchObject({
      code: 'OPT_FILE_TOO_LARGE',
      kind: 'PAYLOAD_TOO_LARGE',
    });

    expect(findBySha256Mock).not.toHaveBeenCalled();
    expect(parseMock).not.toHaveBeenCalled();
  });
});
