import { createHash } from 'crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { LocalOptionFileBinaryStorage } from './local-option-file-binary.storage';

describe('LocalOptionFileBinaryStorage', () => {
  let tempDir: string;
  let storage: LocalOptionFileBinaryStorage;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'legacy-opt-test-'));
    const envConfig = {
      getOptStorageDir: jest.fn().mockReturnValue(tempDir),
      getRedisUrl: jest.fn().mockReturnValue(null),
    } as unknown as EnvConfig;
    storage = new LocalOptionFileBinaryStorage(envConfig);
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('OPT-EXP-01: salva binário atomicamente em base/<sha256>.opt.bin e faz round-trip de leitura', async () => {
    const buffer = Uint8Array.from([1, 2, 3, 4, 5, 6]);
    const sha256 = createHash('sha256').update(buffer).digest('hex');

    const key = await storage.save({ sha256, buffer });
    expect(key).toBe(`base/${sha256}.opt.bin`);
    expect(await storage.exists(key)).toBe(true);

    // Salvar novamente é idempotente quando hash em disco bate
    const key2 = await storage.save({ sha256, buffer });
    expect(key2).toBe(key);

    const written = await readFile(join(tempDir, key));
    expect(Uint8Array.from(written)).toEqual(buffer);

    const readBack = await storage.read(key);
    expect(readBack).toEqual(buffer);
  });

  it('A03-07: repara arquivo truncado/corrompido em disco quando EEXIST tem sha256 divergente', async () => {
    const buffer = Uint8Array.from([10, 20, 30, 40, 50]);
    const sha256 = createHash('sha256').update(buffer).digest('hex');
    const key = `base/${sha256}.opt.bin`;

    await mkdir(join(tempDir, 'base'), { recursive: true });
    await writeFile(join(tempDir, key), Uint8Array.from([10, 20])); // truncado

    const savedKey = await storage.save({ sha256, buffer });
    expect(savedKey).toBe(key);

    const repaired = await storage.read(key);
    expect(repaired).toEqual(buffer);
  });

  it('OPT-EXP-03: suporta leitura de chave legada (<sha256>.opt.bin) e subcaminho exports/<fed>/<season>/v<N>.opt.bin', async () => {
    const legacyKey = `${'d'.repeat(64)}.opt.bin`;
    await writeFile(join(tempDir, legacyKey), Uint8Array.from([7, 8]));
    expect(await storage.exists(legacyKey)).toBe(true);
    expect(await storage.read(legacyKey)).toEqual(Uint8Array.from([7, 8]));

    const fedId = '11111111-1111-4111-8111-111111111111';
    const seasonId = '22222222-2222-4222-8222-222222222222';
    const exportKey = `exports/${fedId}/${seasonId}/v1.opt.bin`;
    await mkdir(join(tempDir, 'exports', fedId, seasonId), { recursive: true });
    await writeFile(join(tempDir, exportKey), Uint8Array.from([9, 9, 9]));

    expect(await storage.exists(exportKey)).toBe(true);
    expect(await storage.read(exportKey)).toEqual(Uint8Array.from([9, 9, 9]));
  });

  it('bloqueia sha256 inválido, chaves com path traversal e lança OPT_BINARY_NOT_FOUND (NOT_FOUND)', async () => {
    await expect(
      storage.save({
        sha256: '../evil',
        buffer: new Uint8Array([1]),
      }),
    ).rejects.toBeInstanceOf(OptParseError);

    // Rejeita SHA-256 sintaticamente válido mas divergente do conteúdo real do buffer
    await expect(
      storage.save({
        sha256: 'a'.repeat(64),
        buffer: new Uint8Array([1, 2, 3]),
      }),
    ).rejects.toMatchObject({
      code: 'OPT_SNAPSHOT_INVALID',
      field: 'sha256',
    });

    // Rejeita segmento UUID malformado (36 hífens) em exports/
    expect(
      await storage.exists(
        `exports/${'-'.repeat(36)}/${'-'.repeat(36)}/v1.opt.bin`,
      ),
    ).toBe(false);

    expect(await storage.exists('../etc/passwd')).toBe(false);
    expect(await storage.exists('base/../evil.opt.bin')).toBe(false);
    expect(await storage.exists(`base/${'c'.repeat(64)}.opt.bin`)).toBe(false);

    await expect(storage.read('../etc/passwd')).rejects.toMatchObject({
      code: 'OPT_SNAPSHOT_INVALID',
      kind: 'DOMAIN_RULE',
    });

    await expect(
      storage.read(`base/${'c'.repeat(64)}.opt.bin`),
    ).rejects.toMatchObject({
      code: 'OPT_BINARY_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  });
});
