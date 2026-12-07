import { ArgumentsHost } from '@nestjs/common';
import {
  ApplicationError,
  ErrorKind,
} from 'src/shared/domain/errors/application.error';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { ApplicationErrorFilter } from './application-error.filter';

function createMockHost() {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
}

describe('ApplicationErrorFilter', () => {
  const filter = new ApplicationErrorFilter();

  it.each<[ErrorKind, number]>([
    ['BAD_INPUT', 400],
    ['UNAUTHENTICATED', 401],
    ['FORBIDDEN', 403],
    ['NOT_FOUND', 404],
    ['CONFLICT', 409],
    ['DOMAIN_RULE', 422],
  ])('traduz ErrorKind "%s" para HTTP %i', (kind, expectedStatus) => {
    const { host, status, json } = createMockHost();
    const error = new ApplicationError('Erro de teste.', {
      code: 'TEST_CODE',
      kind,
      details: { sample: true },
    });

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(expectedStatus);
    expect(json).toHaveBeenCalledWith({
      statusCode: expectedStatus,
      error: 'ApplicationError',
      code: 'TEST_CODE',
      message: 'Erro de teste.',
      details: { sample: true },
    });
  });

  it('usa 422 por padrão para DomainError e omite details quando ausente', () => {
    const { host, status, json } = createMockHost();
    const error = new DomainError('Regra violada.', {
      code: 'RULE_BROKEN',
    });

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(422);
    expect(json).toHaveBeenCalledWith({
      statusCode: 422,
      error: 'DomainError',
      code: 'RULE_BROKEN',
      message: 'Regra violada.',
    });
  });

  it('faz fallback para HTTP 400 caso um kind desconhecido chegue em runtime', () => {
    const { host, status, json } = createMockHost();
    const error = new ApplicationError('Kind inesperado.', {
      code: 'UNKNOWN_KIND',
      kind: 'UNMAPPED_KIND' as unknown as ErrorKind,
    });

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      error: 'ApplicationError',
      code: 'UNKNOWN_KIND',
      message: 'Kind inesperado.',
    });
  });
});
