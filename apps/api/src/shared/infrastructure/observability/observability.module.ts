import { Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { CorrelationIdProvider } from 'src/shared/application/observability/protocols/correlation-id-provider.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { ApplicationErrorFilter } from 'src/shared/infrastructure/http/filters/application-error.filter';
import { ClsCorrelationIdAdapter } from './cls-correlation-id.adapter';
import {
  getOrCreateRequestCorrelationId,
  readRequestCorrelationId,
} from './correlation-id';

export const PINO_REDACT_PATHS: readonly string[] = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password',
  '*.passwordHash',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.rawRefreshToken',
  '*.tokenHash',
  '*.secret',
  'password',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'rawRefreshToken',
  'tokenHash',
  'secret',
];

@Global()
@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [EnvConfig],
      useFactory: (envConfig: EnvConfig) => {
        const nodeEnv = envConfig.getNodeEnv();
        const isDevelopment = nodeEnv === 'development';
        const isTest = nodeEnv === 'test';

        return {
          pinoHttp: {
            level: isTest ? 'silent' : isDevelopment ? 'debug' : 'info',
            autoLogging: !isTest,
            genReqId: (req, res) => getOrCreateRequestCorrelationId(req, res),
            redact: {
              paths: [...PINO_REDACT_PATHS],
              censor: '[REDACTED]',
            },
            customProps: (req) => {
              const correlationId =
                readRequestCorrelationId(req) ??
                (typeof req.id === 'string' ? req.id : undefined);
              const authReq = req as {
                user?: { id?: string };
                federationAccess?: { federationId?: string };
              };

              return {
                ...(correlationId ? { correlationId } : {}),
                ...(authReq.user?.id ? { userId: authReq.user.id } : {}),
                ...(authReq.federationAccess?.federationId
                  ? { federationId: authReq.federationAccess.federationId }
                  : {}),
              };
            },
            ...(isDevelopment
              ? {
                  transport: {
                    target: 'pino-pretty',
                    options: {
                      singleLine: true,
                      colorize: true,
                      translateTime: 'SYS:standard',
                    },
                  },
                }
              : {}),
          },
        };
      },
    }),
  ],
  providers: [
    {
      provide: CorrelationIdProvider,
      useClass: ClsCorrelationIdAdapter,
    },
    ApplicationErrorFilter,
    {
      provide: APP_FILTER,
      useExisting: ApplicationErrorFilter,
    },
  ],
  exports: [CorrelationIdProvider, ApplicationErrorFilter],
})
export class ObservabilityModule {}
