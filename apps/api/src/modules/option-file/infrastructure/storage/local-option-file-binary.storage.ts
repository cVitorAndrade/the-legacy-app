import { Injectable } from '@nestjs/common';
import { access, mkdir, readFile, writeFile } from 'fs/promises';
import { join, resolve, sep } from 'path';
import {
  OptionFileBinaryStorage,
  SaveOptionFileBinaryInput,
} from 'src/modules/option-file/domain/protocols/option-file-binary-storage.protocol';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';

const SAFE_SHA256_REGEX = /^[a-f0-9]{64}$/;
const SAFE_STORAGE_KEY_REGEX = /^[a-f0-9]{64}\.opt\.bin$/;

function isAlreadyExistsError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'EEXIST'
  );
}

function isNotFoundError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'ENOENT'
  );
}

@Injectable()
export class LocalOptionFileBinaryStorage implements OptionFileBinaryStorage {
  constructor(private readonly envConfig: EnvConfig) {}

  private resolveSafePath(fileName: string): string {
    const baseDir = resolve(this.envConfig.getOptStorageDir());
    const basePrefix = baseDir.endsWith(sep) ? baseDir : `${baseDir}${sep}`;
    const targetPath = resolve(join(baseDir, fileName));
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

    const storageKey = `${sha256}.opt.bin`;
    const baseDir = resolve(this.envConfig.getOptStorageDir());
    await mkdir(baseDir, { recursive: true });

    const targetPath = this.resolveSafePath(storageKey);
    try {
      await writeFile(targetPath, input.buffer, { flag: 'wx' });
    } catch (error) {
      if (!isAlreadyExistsError(error)) {
        throw error;
      }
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
