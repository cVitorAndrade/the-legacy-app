import { Inject, Injectable, Optional } from '@nestjs/common';
import { existsSync } from 'fs';
import { resolve } from 'path';
import { Worker } from 'worker_threads';
import { OPT_MAX_UPLOAD_BYTES } from 'src/modules/option-file/domain/constants/opt-limits.constants';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import {
  OptionFileParser,
  ParseOptionFileInput,
} from 'src/modules/option-file/domain/protocols/option-file-parser.protocol';
import { ParsedOptFileResult } from 'src/modules/option-file/domain/types/opt-snapshot.types';
import type { OptParserWorkerResponse } from '../binary/pes6-opt-parser.worker';

const DEFAULT_MAX_CONCURRENT_WORKERS = 2;
const DEFAULT_WORKER_TIMEOUT_MS = 25_000;

export const OPT_PARSER_ADAPTER_OPTIONS = Symbol('OPT_PARSER_ADAPTER_OPTIONS');

export interface Pes6OptionFileParserAdapterOptions {
  maxConcurrentWorkers?: number;
  workerTimeoutMs?: number;
}

/**
 * Semáforo assíncrono com transferência atômica de permit (sem janela de corrida entre release e microtask).
 * Exportado para testes de estresse/concorrência.
 */
export class AsyncSemaphore {
  private active = 0;
  private readonly queue: Array<() => void> = [];

  constructor(private readonly maxConcurrency: number) {}

  get activeCount(): number {
    return this.active;
  }

  async acquire(): Promise<void> {
    if (this.active < this.maxConcurrency) {
      this.active += 1;
      return;
    }

    // Permit é transferido diretamente por release() mantendo `active` inalterado
    await new Promise<void>((resolveWaiter) => {
      this.queue.push(resolveWaiter);
    });
  }

  release(): void {
    const next = this.queue.shift();
    if (next) {
      next();
      return;
    }
    this.active = Math.max(0, this.active - 1);
  }
}

function createOptParserWorker(input: ParseOptionFileInput): Worker {
  // Cópia isolada de ArrayBuffer para transferir ao worker sem jamais mutar ou destacar o buffer de entrada
  const bufferCopy = new Uint8Array(input.buffer.byteLength);
  bufferCopy.set(input.buffer);

  const compiledJsPath = resolve(
    __dirname,
    '../binary/pes6-opt-parser.worker.js',
  );
  if (__filename.endsWith('.js') && existsSync(compiledJsPath)) {
    return new Worker(compiledJsPath, {
      workerData: {
        fileName: input.fileName,
        buffer: bufferCopy,
      },
      transferList: [bufferCopy.buffer],
    });
  }

  // Fallback para execução direta em TypeScript (Jest / ts-node em desenvolvimento)
  const tsWorkerPath = resolve(
    __dirname,
    '../binary/pes6-opt-parser.worker.ts',
  );
  const apiRootDir = resolve(__dirname, '../../../../..');
  const tsconfigPath = resolve(apiRootDir, 'tsconfig.json');

  const bootstrapSource = `
    const tsNode = require('ts-node');
    const tsconfigPaths = require('tsconfig-paths');
    const { workerData } = require('worker_threads');
    tsNode.register({
      transpileOnly: true,
      project: workerData.__tsconfigPath,
    });
    tsconfigPaths.register({
      baseUrl: workerData.__apiRootDir,
      paths: { 'src/*': ['src/*'] },
    });
    require(workerData.__tsWorkerPath);
  `;

  return new Worker(bootstrapSource, {
    eval: true,
    workerData: {
      fileName: input.fileName,
      buffer: bufferCopy,
      __tsWorkerPath: tsWorkerPath,
      __apiRootDir: apiRootDir,
      __tsconfigPath: tsconfigPath,
    },
    transferList: [bufferCopy.buffer],
  });
}

/**
 * Adaptador que executa o parser binário PES 6 fora do event loop HTTP via `worker_threads`,
 * protegido por semáforo de concorrência e timeout de segurança.
 * Regra: OPT-ISO-01 (A03-01).
 */
@Injectable()
export class Pes6OptionFileParserAdapter implements OptionFileParser {
  private readonly semaphore: AsyncSemaphore;
  private readonly workerTimeoutMs: number;

  constructor(
    @Optional()
    @Inject(OPT_PARSER_ADAPTER_OPTIONS)
    options?: Pes6OptionFileParserAdapterOptions,
  ) {
    const maxConcurrency = Math.max(
      1,
      options?.maxConcurrentWorkers ?? DEFAULT_MAX_CONCURRENT_WORKERS,
    );
    this.semaphore = new AsyncSemaphore(maxConcurrency);
    this.workerTimeoutMs = Math.max(
      100,
      options?.workerTimeoutMs ?? DEFAULT_WORKER_TIMEOUT_MS,
    );
  }

  async parse(input: ParseOptionFileInput): Promise<ParsedOptFileResult> {
    if (input.buffer.byteLength === 0) {
      throw new OptParseError('O arquivo Option File enviado está vazio.', {
        code: 'OPT_EMPTY_FILE',
        offset: 0,
        field: 'file',
      });
    }

    if (input.buffer.byteLength > OPT_MAX_UPLOAD_BYTES) {
      const maxMb = Math.round(OPT_MAX_UPLOAD_BYTES / (1024 * 1024));
      throw new OptParseError(
        `O arquivo excede o tamanho máximo permitido de ${maxMb} MB.`,
        {
          code: 'OPT_FILE_TOO_LARGE',
          offset: 0,
          field: 'fileSize',
          details: {
            maxBytes: OPT_MAX_UPLOAD_BYTES,
            actual: input.buffer.byteLength,
          },
        },
      );
    }

    await this.semaphore.acquire();
    try {
      return await this.runInWorker(input);
    } finally {
      this.semaphore.release();
    }
  }

  private runInWorker(
    input: ParseOptionFileInput,
  ): Promise<ParsedOptFileResult> {
    return new Promise<ParsedOptFileResult>((resolvePromise, rejectPromise) => {
      const worker = createOptParserWorker(input);
      let settled = false;

      const finish = (cb: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutHandle);
        cb();
      };

      const timeoutHandle = setTimeout(() => {
        finish(() => {
          void worker.terminate();
          rejectPromise(
            new OptParseError(
              'Tempo limite excedido ao processar o Option File. Tente novamente com um arquivo válido.',
              {
                code: 'OPT_SNAPSHOT_INVALID',
                field: 'workerTimeout',
                details: { timeoutMs: this.workerTimeoutMs },
              },
            ),
          );
        });
      }, this.workerTimeoutMs);

      worker.once('message', (response: OptParserWorkerResponse) => {
        finish(() => {
          void worker.terminate();
          if (response.ok) {
            resolvePromise(response.result);
            return;
          }

          if (response.error.isOptParseError && response.error.code) {
            rejectPromise(
              new OptParseError(response.error.message, {
                code: response.error.code,
                offset: response.error.offset,
                field: response.error.field,
                details: response.error.details,
              }),
            );
            return;
          }

          rejectPromise(new Error(response.error.message));
        });
      });

      worker.once('error', (error: Error) => {
        finish(() => {
          void worker.terminate();
          rejectPromise(error);
        });
      });

      worker.once('exit', (code: number) => {
        if (!settled) {
          finish(() => {
            rejectPromise(
              new Error(
                `Worker de parsing OPT encerrou inesperadamente sem resposta (código ${code}).`,
              ),
            );
          });
        }
      });
    });
  }
}
