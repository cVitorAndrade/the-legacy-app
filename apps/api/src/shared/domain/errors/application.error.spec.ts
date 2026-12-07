import { ApplicationError } from './application.error';
import { DomainError } from './domain.error';

describe('ApplicationError & DomainError', () => {
  it('ApplicationError usa code APPLICATION_ERROR e kind BAD_INPUT por padrão', () => {
    const error = new ApplicationError('Entrada inválida.');

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(ApplicationError);
    expect(error.name).toBe('ApplicationError');
    expect(error.message).toBe('Entrada inválida.');
    expect(error.code).toBe('APPLICATION_ERROR');
    expect(error.kind).toBe('BAD_INPUT');
    expect(error.details).toBeUndefined();
  });

  it('ApplicationError preserva code, kind e details customizados', () => {
    const error = new ApplicationError('Recurso em conflito.', {
      code: 'CUSTOM_CONFLICT',
      kind: 'CONFLICT',
      details: { field: 'email' },
    });

    expect(error.code).toBe('CUSTOM_CONFLICT');
    expect(error.kind).toBe('CONFLICT');
    expect(error.details).toEqual({ field: 'email' });
  });

  it('DomainError herda de ApplicationError com code DOMAIN_RULE_VIOLATION e kind DOMAIN_RULE por padrão', () => {
    const error = new DomainError('Regra de domínio violada.');

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(ApplicationError);
    expect(error).toBeInstanceOf(DomainError);
    expect(error.name).toBe('DomainError');
    expect(error.code).toBe('DOMAIN_RULE_VIOLATION');
    expect(error.kind).toBe('DOMAIN_RULE');
    expect(error.details).toBeUndefined();
  });

  it('DomainError permite sobrescrever code, kind e details', () => {
    const error = new DomainError('Transição inválida.', {
      code: 'INVALID_TRANSITION',
      kind: 'CONFLICT',
      details: { from: 'PROCESSED', to: 'PENDING' },
    });

    expect(error.code).toBe('INVALID_TRANSITION');
    expect(error.kind).toBe('CONFLICT');
    expect(error.details).toEqual({ from: 'PROCESSED', to: 'PENDING' });
  });
});
