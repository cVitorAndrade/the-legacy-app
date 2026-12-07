import { mkdtemp, readFile, rm } from 'fs/promises';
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
    } as unknown as EnvConfig;
    storage = new LocalOptionFileBinaryStorage(envConfig);
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('salva o binário com chave sha256 idempotente e confirma existência', async () => {
    const sha256 = 'b'.repeat(64);
    const buffer = Uint8Array.from([1, 2, 3, 4]);

    const key = await storage.save({ sha256, buffer });
    expect(key).toBe(`${sha256}.opt.bin`);
    expect(await storage.exists(key)).toBe(true);

    // Salvar novamente não corrompe nem falha
    const key2 = await storage.save({ sha256, buffer });
    expect(key2).toBe(key);

    const written = await readFile(join(tempDir, key));
    expect(Uint8Array.from(written)).toEqual(buffer);
  });

  it('bloqueia sha256 inválido e chaves com tentativa de path traversal', async () => {
    await expect(
      storage.save({
        sha256: '../evil',
        buffer: new Uint8Array([1]),
      }),
    ).rejects.toBeInstanceOf(OptParseError);

    expect(await storage.exists('../etc/passwd')).toBe(false);
    expect(await storage.exists(`${'c'.repeat(64)}.opt.bin`)).toBe(false);
  });
});
