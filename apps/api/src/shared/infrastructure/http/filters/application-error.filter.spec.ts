import {
  ArgumentsHost,
  BadRequestException,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { CorrelationIdProvider } from 'src/shared/application/observability/protocols/correlation-id-provider.protocol';
import {
  ApplicationError,
  ErrorKind,
} from 'src/shared/domain/errors/application.error';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { ApplicationErrorFilter } from './application-error.filter';

function createMockHost(requestOverrides: Record<string, unknown> = {}) {
  const json = jest.fn<void, [Record<string, unknown>]>();
  const status = jest.fn().mockReturnValue({ json });
  const setHeader = jest.fn();
  const request = {
    method: 'POST',
    url: '/auth/login',
    headers: {},
    ...requestOverrides,
  };
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status, setHeader, headersSent: false }),
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json, setHeader };
}

describe('ApplicationErrorFilter', () => {
  const getCorrelationIdMock = jest.fn<string | null, []>();
  const correlationIdProvider: CorrelationIdProvider = {
    getCorrelationId: getCorrelationIdMock,
  };
  const filter = new ApplicationErrorFilter(correlationIdProvider);
  let errorLogSpy: jest.SpyInstance;
  let warnLogSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    getCorrelationIdMock.mockReturnValue('corr-fixed-123');
    errorLogSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    warnLogSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    errorLogSpy.mockRestore();
    warnLogSpy.mockRestore();
  });

  it.each<[ErrorKind, number]>([
    ['BAD_INPUT', 400],
    ['UNAUTHENTICATED', 401],
    ['FORBIDDEN', 403],
    ['NOT_FOUND', 404],
    ['CONFLICT', 409],
    ['PAYLOAD_TOO_LARGE', 413],
    ['DOMAIN_RULE', 422],
  ])(
    'traduz ErrorKind "%s" para HTTP %i incluindo correlationId e header x-correlation-id',
    (kind, expectedStatus) => {
      const { host, status, json, setHeader } = createMockHost();
      const error = new ApplicationError('Erro de teste.', {
        code: 'TEST_CODE',
        kind,
        details: { sample: true },
      });

      filter.catch(error, host);

      expect(setHeader).toHaveBeenCalledWith(
        'x-correlation-id',
        'corr-fixed-123',
      );
      expect(status).toHaveBeenCalledWith(expectedStatus);
      expect(json).toHaveBeenCalledWith({
        statusCode: expectedStatus,
        error: 'ApplicationError',
        code: 'TEST_CODE',
        message: 'Erro de teste.',
        correlationId: 'corr-fixed-123',
        details: { sample: true },
      });
      expect(errorLogSpy).not.toHaveBeenCalled();
    },
  );

  it('usa 422 por padrão para DomainError e omite details quando ausente', () => {
    getCorrelationIdMock.mockReturnValueOnce(null);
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

  it('preserva envelope estruturado VALIDATION_ERROR do ValidationPipe acrescentando correlationId', () => {
    const { host, status, json } = createMockHost();
    const exception = new BadRequestException({
      statusCode: 400,
      error: 'Bad Request',
      code: 'VALIDATION_ERROR',
      message: 'Dados inválidos na requisição.',
      details: [
        { field: 'leagues[0].pointsWin', code: 'MAX', message: 'máximo 10' },
      ],
    });

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      error: 'Bad Request',
      code: 'VALIDATION_ERROR',
      message: 'Dados inválidos na requisição.',
      correlationId: 'corr-fixed-123',
      details: [
        { field: 'leagues[0].pointsWin', code: 'MAX', message: 'máximo 10' },
      ],
    });
  });

  it('normaliza ThrottlerException para 429 RATE_LIMIT_EXCEEDED e HttpException 404/413 para o envelope canônico', () => {
    const throttleHost = createMockHost();
    filter.catch(new ThrottlerException(), throttleHost.host);
    expect(throttleHost.status).toHaveBeenCalledWith(429);
    expect(throttleHost.json).toHaveBeenCalledWith({
      statusCode: 429,
      error: 'Too Many Requests',
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Muitas tentativas. Aguarde um momento e tente novamente.',
      correlationId: 'corr-fixed-123',
    });
    expect(warnLogSpy).toHaveBeenCalledTimes(1);

    const notFoundHost = createMockHost();
    filter.catch(new NotFoundException('Cannot GET /nope'), notFoundHost.host);
    expect(notFoundHost.status).toHaveBeenCalledWith(404);
    expect(notFoundHost.json).toHaveBeenCalledWith({
      statusCode: 404,
      error: 'Not Found',
      code: 'ROUTE_NOT_FOUND',
      message: 'Recurso não encontrado.',
      correlationId: 'corr-fixed-123',
    });

    const tooLargeHost = createMockHost();
    filter.catch(new PayloadTooLargeException(), tooLargeHost.host);
    expect(tooLargeHost.status).toHaveBeenCalledWith(413);
    expect(tooLargeHost.json).toHaveBeenCalledWith({
      statusCode: 413,
      error: 'Payload Too Large',
      code: 'PAYLOAD_TOO_LARGE',
      message: 'O tamanho da requisição excede o limite permitido.',
      correlationId: 'corr-fixed-123',
    });
  });

  it('normaliza erros de body-parser (entity.too.large e JSON malformado)', () => {
    const largeHost = createMockHost();
    filter.catch({ type: 'entity.too.large', status: 413 }, largeHost.host);
    expect(largeHost.status).toHaveBeenCalledWith(413);
    expect(largeHost.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 413,
        code: 'PAYLOAD_TOO_LARGE',
        correlationId: 'corr-fixed-123',
      }),
    );

    const parseHost = createMockHost();
    const syntaxErr = Object.assign(new SyntaxError('Unexpected token }'), {
      status: 400,
      type: 'entity.parse.failed',
    });
    filter.catch(syntaxErr, parseHost.host);
    expect(parseHost.status).toHaveBeenCalledWith(400);
    expect(parseHost.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        code: 'INVALID_JSON_BODY',
        correlationId: 'corr-fixed-123',
      }),
    );
  });

  it('retorna 500 INTERNAL_SERVER_ERROR genérico sem vazar stack/SQL e loga uma única vez na borda', () => {
    const { host, status, json } = createMockHost({
      user: { id: 'user-7' },
      federationAccess: { federationId: 'fed-9' },
    });
    const rawError = new Error(
      'FATAL: relation "users" violates constraint password_secret',
    );

    filter.catch(rawError, host);

    expect(status).toHaveBeenCalledWith(500);
    const payload = json.mock.calls[0]?.[0];
    expect(payload).toEqual({
      statusCode: 500,
      error: 'Internal Server Error',
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Ocorreu um erro interno inesperado.',
      correlationId: 'corr-fixed-123',
    });
    expect(JSON.stringify(payload)).not.toContain('relation "users"');
    expect(JSON.stringify(payload)).not.toContain('stack');
    expect(errorLogSpy).toHaveBeenCalledTimes(1);
    // Garante que apenas o objeto estruturado é passado (no nestjs-pino, um 2º arg string sobrescreveria msg)
    expect(errorLogSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        msg: 'Erro interno não tratado na borda HTTP',
        correlationId: 'corr-fixed-123',
      }),
    );
    expect((errorLogSpy.mock.calls[0] as unknown[]).length).toBe(1);
  });

  it('OPT-VAL-01 / A03-08: normaliza PayloadTooLargeException do Multer em /option-file/parse para 413 OPT_FILE_TOO_LARGE e mantém PAYLOAD_TOO_LARGE em outras rotas', () => {
    const optHost = createMockHost({
      url: '/option-file/parse',
    });
    filter.catch(new PayloadTooLargeException('File too large'), optHost.host);

    expect(optHost.status).toHaveBeenCalledWith(413);
    expect(optHost.json).toHaveBeenCalledWith({
      statusCode: 413,
      error: 'Payload Too Large',
      code: 'OPT_FILE_TOO_LARGE',
      message: 'O arquivo excede o tamanho máximo permitido de 5 MB.',
      correlationId: 'corr-fixed-123',
    });

    const otherUploadHost = createMockHost({
      url: '/uploads/avatar',
    });
    filter.catch(
      new PayloadTooLargeException('File too large'),
      otherUploadHost.host,
    );

    expect(otherUploadHost.status).toHaveBeenCalledWith(413);
    expect(otherUploadHost.json).toHaveBeenCalledWith({
      statusCode: 413,
      error: 'Payload Too Large',
      code: 'PAYLOAD_TOO_LARGE',
      message: 'O tamanho da requisição excede o limite permitido.',
      correlationId: 'corr-fixed-123',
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
      correlationId: 'corr-fixed-123',
    });
  });
});
