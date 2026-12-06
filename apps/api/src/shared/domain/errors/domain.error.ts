import { ApplicationError, ApplicationErrorOptions } from './application.error';

export class DomainError extends ApplicationError {
  constructor(message: string, options?: ApplicationErrorOptions) {
    super(message, {
      code: options?.code ?? 'DOMAIN_RULE_VIOLATION',
      kind: options?.kind ?? 'DOMAIN_RULE',
      details: options?.details,
    });
  }
}
