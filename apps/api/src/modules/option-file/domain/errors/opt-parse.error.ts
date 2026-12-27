import { ErrorKind } from 'src/shared/domain/errors/application.error';
import { DomainError } from 'src/shared/domain/errors/domain.error';

export type OptParseErrorCode =
  | 'OPT_EMPTY_FILE'
  | 'OPT_FILE_TOO_LARGE'
  | 'OPT_PS2_MAX_NOT_YET_SUPPORTED'
  | 'OPT_INVALID_SIZE'
  | 'OPT_INVALID_MAGIC'
  | 'OPT_INVALID_PS2_GAME_ID'
  | 'OPT_CHECKSUM_MISMATCH'
  | 'OPT_SNAPSHOT_INVALID'
  | 'OPT_BINARY_NOT_FOUND';

// Regra: contratos-de-api (A03-08) — mapeamento explícito de ErrorKind por código de erro OPT
const OPT_PARSE_ERROR_KIND_BY_CODE: Readonly<
  Record<OptParseErrorCode, ErrorKind>
> = {
  OPT_EMPTY_FILE: 'BAD_INPUT',
  OPT_FILE_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  OPT_BINARY_NOT_FOUND: 'NOT_FOUND',
  OPT_PS2_MAX_NOT_YET_SUPPORTED: 'DOMAIN_RULE',
  OPT_INVALID_SIZE: 'DOMAIN_RULE',
  OPT_INVALID_MAGIC: 'DOMAIN_RULE',
  OPT_INVALID_PS2_GAME_ID: 'DOMAIN_RULE',
  OPT_CHECKSUM_MISMATCH: 'DOMAIN_RULE',
  OPT_SNAPSHOT_INVALID: 'DOMAIN_RULE',
};

export class OptParseError extends DomainError {
  readonly offset?: number;
  readonly field?: string;

  constructor(
    message: string,
    options: {
      code: OptParseErrorCode;
      offset?: number;
      field?: string;
      details?: Record<string, unknown>;
    },
  ) {
    const details = {
      ...(options.offset !== undefined ? { offset: options.offset } : {}),
      ...(options.field !== undefined ? { field: options.field } : {}),
      ...(options.details ?? {}),
    };

    super(message, {
      code: options.code,
      kind: OPT_PARSE_ERROR_KIND_BY_CODE[options.code],
      details: Object.keys(details).length > 0 ? details : undefined,
    });
    this.offset = options.offset;
    this.field = options.field;
  }
}
