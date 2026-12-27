import { DomainError } from 'src/shared/domain/errors/domain.error';

export type PlayerValidationErrorCode =
  | 'INVALID_PLAYER_ATTRIBUTE_99'
  | 'INVALID_PLAYER_ATTRIBUTE_8'
  | 'INVALID_PLAYER_POSITION'
  | 'INVALID_PLAYER_SPECIAL_SKILL'
  | 'INVALID_PLAYER_METADATA'
  | 'DUPLICATE_OPT_PLAYER_ID';

export class InvalidPlayerAttributeError extends DomainError {
  constructor(
    message: string,
    code: PlayerValidationErrorCode,
    details?: Record<string, unknown>,
  ) {
    super(message, {
      code,
      details,
    });
  }
}
