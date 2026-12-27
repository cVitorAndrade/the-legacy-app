import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Logger } from 'nestjs-pino';
import { CorrelationIdProvider } from 'src/shared/application/observability/protocols/correlation-id-provider.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { ApplicationErrorFilter } from 'src/shared/infrastructure/http/filters/application-error.filter';
import { ClsCorrelationIdAdapter } from './cls-correlation-id.adapter';
import { ObservabilityModule, PINO_REDACT_PATHS } from './observability.module';

const envConfigStub: EnvConfig = {
  getAppPort: jest.fn().mockReturnValue(3333),
  getNodeEnv: jest.fn().mockReturnValue('test'),
  getDatabaseUrl: jest.fn().mockReturnValue('postgresql://test'),
  getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
  getAccessTokenExpiresInMs: jest.fn().mockReturnValue(900_000),
  getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
  getWebUrl: jest.fn().mockReturnValue('http://localhost:3000'),
  getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
  getRedisUrl: jest.fn().mockReturnValue(null),
  getCookieSameSite: jest.fn().mockReturnValue('lax'),
  getCookieDomain: jest.fn().mockReturnValue(undefined),
  getCorsOrigins: jest.fn().mockReturnValue(['http://localhost:3000']),
  getTrustProxy: jest.fn().mockReturnValue(0),
};

@Global()
@Module({
  providers: [{ provide: EnvConfig, useValue: envConfigStub }],
  exports: [EnvConfig],
})
class TestEnvModule {}

describe('ObservabilityModule', () => {
  it('registra nestjs-pino Logger, ClsCorrelationIdAdapter, ApplicationErrorFilter e redaction obrigatória de credenciais', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TestEnvModule, ObservabilityModule],
    }).compile();

    expect(moduleRef.get(Logger)).toBeInstanceOf(Logger);
    expect(moduleRef.get(CorrelationIdProvider)).toBeInstanceOf(
      ClsCorrelationIdAdapter,
    );
    expect(moduleRef.get(ApplicationErrorFilter)).toBeInstanceOf(
      ApplicationErrorFilter,
    );
    expect(PINO_REDACT_PATHS).toEqual(
      expect.arrayContaining([
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
        'password',
        'passwordHash',
        'tokenHash',
      ]),
    );

    await moduleRef.close();
  });
});
