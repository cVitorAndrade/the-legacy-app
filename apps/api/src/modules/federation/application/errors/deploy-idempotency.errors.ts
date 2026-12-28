import { ApplicationError } from 'src/shared/domain/errors/application.error';

/**
 * Regra: A11-06, consistencia-e-concorrencia — Reuso de Idempotency-Key de deploy com payload divergente.
 */
export class DeployIdempotencyKeyConflictError extends ApplicationError {
  constructor(idempotencyKey?: string) {
    super(
      'A chave de idempotência informada já foi utilizada para outro payload de publicação de federação.',
      {
        code: 'IDEMPOTENCY_KEY_CONFLICT',
        kind: 'CONFLICT',
        details: idempotencyKey ? { idempotencyKey } : undefined,
      },
    );
  }
}

/**
 * Regra: A11-06, contratos-de-api — Validação estrita do header Idempotency-Key (4..160 chars).
 */
export class InvalidDeployIdempotencyKeyError extends ApplicationError {
  constructor(
    message = 'O cabeçalho Idempotency-Key deve conter entre 4 e 160 caracteres sem quebras de linha.',
  ) {
    super(message, {
      code: 'INVALID_IDEMPOTENCY_KEY',
      kind: 'BAD_INPUT',
    });
  }
}
