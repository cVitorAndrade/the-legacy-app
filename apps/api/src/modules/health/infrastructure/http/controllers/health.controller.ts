import {
  Controller,
  Get,
  Header,
  HttpStatus,
  Optional,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { CorrelationIdProvider } from 'src/shared/application/observability/protocols/correlation-id-provider.protocol';
import { Public } from 'src/shared/infrastructure/http/decorators/public.decorator';
import {
  CheckHealthUseCase,
  type CheckHealthResponse,
} from '../../../application/use-cases/check-health/check-health.use-case';

export interface HealthOkResponseDto {
  status: 'ok';
  timestamp: string;
  checks: CheckHealthResponse['checks'];
}

export interface HealthUnavailableResponseDto {
  statusCode: 503;
  error: 'Service Unavailable';
  code: 'SERVICE_UNAVAILABLE';
  message: string;
  correlationId?: string;
  status: 'error';
  timestamp: string;
  checks: CheckHealthResponse['checks'];
}

export type HealthCheckHttpResponseDto =
  | HealthOkResponseDto
  | HealthUnavailableResponseDto;

@Controller('health')
export class HealthController {
  constructor(
    private readonly checkHealthUseCase: CheckHealthUseCase,
    @Optional()
    private readonly correlationIdProvider?: CorrelationIdProvider,
  ) {}

  @Public()
  @Get()
  @Header('Cache-Control', 'no-store')
  async check(
    @Res({ passthrough: true }) response: Response,
  ): Promise<HealthCheckHttpResponseDto> {
    const result = await this.checkHealthUseCase.execute();

    if (result.status === 'error') {
      const correlationId =
        this.correlationIdProvider?.getCorrelationId() ?? undefined;
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
      return {
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        error: 'Service Unavailable',
        code: 'SERVICE_UNAVAILABLE',
        message: 'Serviço temporariamente indisponível.',
        ...(correlationId ? { correlationId } : {}),
        status: 'error',
        timestamp: result.timestamp,
        checks: result.checks,
      };
    }

    response.status(HttpStatus.OK);
    return {
      status: 'ok',
      timestamp: result.timestamp,
      checks: result.checks,
    };
  }
}
