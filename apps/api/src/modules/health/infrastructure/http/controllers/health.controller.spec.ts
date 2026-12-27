import { HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import type { CorrelationIdProvider } from 'src/shared/application/observability/protocols/correlation-id-provider.protocol';
import { IS_PUBLIC_KEY } from 'src/shared/infrastructure/http/decorators/public.decorator';
import type { CheckHealthUseCase } from '../../../application/use-cases/check-health/check-health.use-case';
import { HealthController } from './health.controller';

function makeResponseMock(): {
  response: Response;
  statusMock: jest.Mock;
} {
  const statusMock = jest.fn().mockReturnThis();
  return {
    response: { status: statusMock } as unknown as Response,
    statusMock,
  };
}

describe('HealthController', () => {
  it('marca GET /health como rota pública (@Public)', () => {
    const checkMethod = Object.getOwnPropertyDescriptor(
      HealthController.prototype,
      'check',
    )?.value as object;
    const isPublic = Reflect.getMetadata(IS_PUBLIC_KEY, checkMethod) as
      | boolean
      | undefined;

    expect(isPublic).toBe(true);
  });

  it('retorna HTTP 200 e payload enxuto sem detalhes internos quando dependências estão saudáveis', async () => {
    const execute = jest.fn().mockResolvedValue({
      status: 'ok',
      timestamp: '2026-12-27T12:00:00.000Z',
      checks: { database: 'up', redis: 'up' },
    });
    const controller = new HealthController({
      execute,
    } as unknown as CheckHealthUseCase);
    const { response, statusMock } = makeResponseMock();

    const payload = await controller.check(response);

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.OK);
    expect(payload).toEqual({
      status: 'ok',
      timestamp: '2026-12-27T12:00:00.000Z',
      checks: { database: 'up', redis: 'up' },
    });
    expect(Object.keys(payload).sort()).toEqual([
      'checks',
      'status',
      'timestamp',
    ]);
  });

  it('retorna HTTP 503 com código estável SERVICE_UNAVAILABLE e correlationId quando alguma dependência falha', async () => {
    const execute = jest.fn().mockResolvedValue({
      status: 'error',
      timestamp: '2026-12-27T12:00:00.000Z',
      checks: { database: 'up', redis: 'down' },
    });
    const correlationIdProvider: CorrelationIdProvider = {
      getCorrelationId: () => 'corr-health-503',
    };
    const controller = new HealthController(
      { execute } as unknown as CheckHealthUseCase,
      correlationIdProvider,
    );
    const { response, statusMock } = makeResponseMock();

    const payload = await controller.check(response);

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
    expect(payload).toEqual({
      statusCode: 503,
      error: 'Service Unavailable',
      code: 'SERVICE_UNAVAILABLE',
      message: 'Serviço temporariamente indisponível.',
      correlationId: 'corr-health-503',
      status: 'error',
      timestamp: '2026-12-27T12:00:00.000Z',
      checks: { database: 'up', redis: 'down' },
    });
  });
});
