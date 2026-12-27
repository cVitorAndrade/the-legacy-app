export type ErrorKind =
  | 'BAD_INPUT'
  | 'DOMAIN_RULE'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE';

export interface ApplicationErrorOptions {
  code?: string;
  kind?: ErrorKind;
  details?: Record<string, unknown>;
}

export class ApplicationError extends Error {
  public readonly code: string;
  public readonly kind: ErrorKind;
  public readonly details?: Record<string, unknown>;

  constructor(message: string, options?: ApplicationErrorOptions) {
    super(message);
    this.name = this.constructor.name;
    this.code = options?.code ?? 'APPLICATION_ERROR';
    this.kind = options?.kind ?? 'BAD_INPUT';
    this.details = options?.details;
  }
}
