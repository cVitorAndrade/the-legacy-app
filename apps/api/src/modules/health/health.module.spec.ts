import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { CheckHealthUseCase } from './application/use-cases/check-health/check-health.use-case';
import { DatabaseHealthIndicator } from './domain/protocols/database-health-indicator.protocol';
import { RedisHealthIndicator } from './domain/protocols/redis-health-indicator.protocol';
import { HealthModule } from './health.module';
import { HealthController } from './infrastructure/http/controllers/health.controller';
import { PrismaDatabaseHealthIndicator } from './infrastructure/indicators/prisma-database-health.indicator';
import { RedisHealthIndicatorAdapter } from './infrastructure/indicators/redis-health.indicator';

const envConfigStub: EnvConfig = {
  getAppPort: jest.fn().mockReturnValue(3001),
  getNodeEnv: jest.fn().mockReturnValue('test'),
  getDatabaseUrl: jest.fn().mockReturnValue('postgresql://test'),
  getAccessTokenSecret: jest.fn().mockReturnValue('secret'),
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

const prismaStub = {
  $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
};

@Global()
@Module({
  providers: [
    { provide: EnvConfig, useValue: envConfigStub },
    { provide: PrismaService, useValue: prismaStub },
  ],
  exports: [EnvConfig, PrismaService],
})
class TestInfraModule {}

describe('HealthModule', () => {
  it('compila o módulo e resolve controller, use case e indicadores de banco/Redis', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TestInfraModule, SharedKernelModule, HealthModule],
    }).compile();

    expect(moduleRef.get(HealthController)).toBeInstanceOf(HealthController);
    expect(moduleRef.get(CheckHealthUseCase)).toBeInstanceOf(
      CheckHealthUseCase,
    );
    expect(moduleRef.get(DatabaseHealthIndicator)).toBeInstanceOf(
      PrismaDatabaseHealthIndicator,
    );
    expect(moduleRef.get(RedisHealthIndicator)).toBeInstanceOf(
      RedisHealthIndicatorAdapter,
    );

    await moduleRef.close();
  });
});
