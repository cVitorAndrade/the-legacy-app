import {
  DeployIdempotencyKeyConflictError,
  InvalidDeployIdempotencyKeyError,
} from './deploy-idempotency.errors';

describe('DeployIdempotencyErrors (A11-06)', () => {
  it('A11-06: expõe code, kind e details canônicos para conflito e chave inválida', () => {
    const conflictWithKey = new DeployIdempotencyKeyConflictError(
      'deploy-key-01',
    );
    expect(conflictWithKey.code).toBe('IDEMPOTENCY_KEY_CONFLICT');
    expect(conflictWithKey.kind).toBe('CONFLICT');
    expect(conflictWithKey.details).toEqual({
      idempotencyKey: 'deploy-key-01',
    });

    const conflictWithoutKey = new DeployIdempotencyKeyConflictError();
    expect(conflictWithoutKey.code).toBe('IDEMPOTENCY_KEY_CONFLICT');
    expect(conflictWithoutKey.kind).toBe('CONFLICT');
    expect(conflictWithoutKey.details).toBeUndefined();

    const invalidKey = new InvalidDeployIdempotencyKeyError();
    expect(invalidKey.code).toBe('INVALID_IDEMPOTENCY_KEY');
    expect(invalidKey.kind).toBe('BAD_INPUT');
  });
});
