import { parentPort, workerData } from 'worker_threads';
import {
  OptParseError,
  OptParseErrorCode,
} from 'src/modules/option-file/domain/errors/opt-parse.error';
import { ParsedOptFileResult } from 'src/modules/option-file/domain/types/opt-snapshot.types';
import { parsePes6OptionFile } from './pes6-opt-payload.parser';

export interface OptParserWorkerPayload {
  fileName: string;
  buffer: Uint8Array;
}

export type OptParserWorkerResponse =
  | {
      ok: true;
      result: ParsedOptFileResult;
    }
  | {
      ok: false;
      error: {
        isOptParseError: boolean;
        message: string;
        code?: OptParseErrorCode;
        offset?: number;
        field?: string;
        details?: Record<string, unknown>;
      };
    };

// Regra: OPT-ISO-01 (A03-01) — parsing CPU-bound isolado fora do event loop HTTP via worker_threads
if (parentPort) {
  const payload = workerData as OptParserWorkerPayload;
  try {
    const result = parsePes6OptionFile(
      payload.fileName,
      payload.buffer instanceof Uint8Array
        ? payload.buffer
        : new Uint8Array(payload.buffer),
    );
    const response: OptParserWorkerResponse = { ok: true, result };
    parentPort.postMessage(response);
  } catch (error: unknown) {
    if (error instanceof OptParseError) {
      const response: OptParserWorkerResponse = {
        ok: false,
        error: {
          isOptParseError: true,
          message: error.message,
          code: error.code as OptParseErrorCode,
          offset: error.offset,
          field: error.field,
          details: error.details,
        },
      };
      parentPort.postMessage(response);
    } else {
      const response: OptParserWorkerResponse = {
        ok: false,
        error: {
          isOptParseError: false,
          message:
            error instanceof Error
              ? error.message
              : 'Erro inesperado ao processar o Option File no worker.',
        },
      };
      parentPort.postMessage(response);
    }
  }
}
