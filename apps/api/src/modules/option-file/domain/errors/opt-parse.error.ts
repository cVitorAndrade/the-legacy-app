import { DomainError } from 'src/shared/domain/errors/domain.error';

export type OptParseErrorCode =
  | 'OPT_EMPTY_FILE'
  | 'OPT_FILE_TOO_LARGE'
  | 'OPT_UNSUPPORTED_FORMAT'
  | 'OPT_PS2_MAX_NOT_YET_SUPPORTED'
  | 'OPT_INVALID_SIZE'
  | 'OPT_INVALID_MAGIC'
  | 'OPT_INVALID_PS2_GAME_ID'
  | 'OPT_CHECKSUM_MISMATCH'
  | 'OPT_SNAPSHOT_INVALID'
  | 'OPT_BINARY_NOT_FOUND';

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
    super(message, {
      code: options.code,
      details: {
        ...(options.offset !== undefined ? { offset: options.offset } : {}),
        ...(options.field !== undefined ? { field: options.field } : {}),
        ...(options.details ?? {}),
      },
    });
    this.offset = options.offset;
    this.field = options.field;
  }
}
