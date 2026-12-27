import { Injectable } from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import {
  access,
  mkdir,
  readFile,
  rename,
  unlink,
  writeFile,
} from 'fs/promises';
import { dirname, isAbsolute, join, resolve, sep } from 'path';
import {
  OptionFileBinaryStorage,
  SaveOptionFileBinaryInput,
} from 'src/modules/option-file/domain/protocols/option-file-binary-storage.protocol';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';

const SAFE_SHA256_REGEX = /^[a-f0-9]{64}$/;
const UUID_SEGMENT =
  '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
// Regra: OPT-EXP-01, OPT-EXP-03 (A03-07) — permite base/<sha256>.opt.bin, exports/<uuid>/<uuid>/v<N>.opt.bin e chave legada <sha256>.opt.bin
const SAFE_STORAGE_KEY_REGEX = new RegExp(
  `^(?:(?:base\\/)?[a-f0-9]{64}\\.opt\\.bin|exports\\/${UUID_SEGMENT}\\/${UUID_SEGMENT}\\/v[1-9]\\d*\\.opt\\.bin)$`,
);

/** Raiz do app `apps/api` para resolver default relativo independente de `process.cwd()` (A03-07). */
const API_PACKAGE_ROOT = resolve(__dirname, '../../../../..');

function isNotFoundError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'ENOENT'
  );
}

function isRenameCollisionError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return false;
  }
  const code = (error as { code?: unknown }).code;
  return code === 'EEXIST' || code === 'EPERM';
}

function sha256Hex(buffer: Uint8Array): string {
  return createHash('sha256').update(buffer).digest('hex');
}

@Injectable()
export class LocalOptionFileBinaryStorage implements OptionFileBinaryStorage {
  constructor(private readonly envConfig: EnvConfig) {}

  private resolveBaseDir(): string {
    const configured = this.envConfig.getOptStorageDir().trim();
    if (isAbsolute(configured)) {
      return resolve(configured);
    }
    return resolve(API_PACKAGE_ROOT, configured);
  }

  private resolveSafePath(storageKey: string): string {
    const baseDir = this.resolveBaseDir();
    const basePrefix = baseDir.endsWith(sep) ? baseDir : `${baseDir}${sep}`;
    const targetPath = resolve(join(baseDir, storageKey));
    if (!targetPath.startsWith(basePrefix)) {
      throw new OptParseError(
        'Chave de armazenamento OPT inválida (path traversal bloqueado).',
        {
          code: 'OPT_SNAPSHOT_INVALID',
          field: 'storageKey',
        },
      );
    }
    return targetPath;
  }

  async save(input: SaveOptionFileBinaryInput): Promise<string> {
    const sha256 = input.sha256.trim().toLowerCase();
    if (!SAFE_SHA256_REGEX.test(sha256)) {
      throw new OptParseError(
        'Hash SHA-256 inválido para gravação do binário.',
        {
          code: 'OPT_SNAPSHOT_INVALID',
          field: 'sha256',
        },
      );
    }

    if (sha256Hex(input.buffer) !== sha256) {
      throw new OptParseError(
        'O conteúdo do binário não corresponde ao SHA-256 informado.',
        {
          code: 'OPT_SNAPSHOT_INVALID',
          field: 'sha256',
        },
      );
    }

    const storageKey = `base/${sha256}.opt.bin`;
    const targetPath = this.resolveSafePath(storageKey);
    await mkdir(dirname(targetPath), { recursive: true });

    // Verifica integridade se já existir no disco — repara arquivo truncado/corrompido (A03-07)
    try {
      const existingContent = await readFile(targetPath);
      if (sha256Hex(existingContent) === sha256) {
        return storageKey;
      }
    } catch (error) {
      if (!isNotFoundError(error)) {
        throw error;
      }
    }

    // Escrita atômica: arquivo temporário no mesmo diretório seguido de rename()
    const tempPath = `${targetPath}.tmp.${randomUUID()}`;
    try {
      await writeFile(tempPath, input.buffer, { flag: 'wx' });
      await rename(tempPath, targetPath);
    } catch (error) {
      await unlink(tempPath).catch(() => undefined);
      if (isRenameCollisionError(error)) {
        const existingAfterRace = await readFile(targetPath).catch(() => null);
        if (existingAfterRace && sha256Hex(existingAfterRace) === sha256) {
          return storageKey;
        }
      }
      throw error;
    }

    return storageKey;
  }

  async exists(storageKey: string): Promise<boolean> {
    if (!SAFE_STORAGE_KEY_REGEX.test(storageKey)) {
      return false;
    }

    try {
      await access(this.resolveSafePath(storageKey));
      return true;
    } catch {
      return false;
    }
  }

  async read(storageKey: string): Promise<Uint8Array> {
    if (!SAFE_STORAGE_KEY_REGEX.test(storageKey)) {
      throw new OptParseError(
        'Chave de armazenamento OPT inválida (formato ou path traversal bloqueado).',
        {
          code: 'OPT_SNAPSHOT_INVALID',
          field: 'storageKey',
        },
      );
    }

    const targetPath = this.resolveSafePath(storageKey);
    try {
      const content = await readFile(targetPath);
      return Uint8Array.from(content);
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new OptParseError(
          'Arquivo binário Option File não encontrado no armazenamento.',
          {
            code: 'OPT_BINARY_NOT_FOUND',
            field: 'storageKey',
            details: { storageKey },
          },
        );
      }
      throw error;
    }
  }
}
