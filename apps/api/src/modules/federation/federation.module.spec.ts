import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuditModule } from 'src/modules/audit/audit.module';
import { OutboxModule } from 'src/modules/outbox/outbox.module';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SecurityModule } from 'src/shared/infrastructure/http/security.module';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { DeployFederationUseCase } from './application/use-cases/deploy-federation/deploy-federation.use-case';
import { GetFederationDashboardUseCase } from './application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case';
import { ListPublicFederationsUseCase } from './application/use-cases/list-public-federations/list-public-federations.use-case';
import { ListUserFederationsUseCase } from './application/use-cases/list-user-federations/list-user-federations.use-case';
import { FederationRepository } from './domain/repositories/federation.repository';
import { FederationModule } from './federation.module';
import { PrismaFederationRepository } from './infrastructure/database/prisma/repositories/prisma-federation.repository';
import { FederationController } from './infrastructure/http/controllers/federation.controller';
import { MeFederationsController } from './infrastructure/http/controllers/me-federations.controller';

const envConfigStub: EnvConfig = {
  getAppPort: jest.fn(),
  getNodeEnv: jest.fn().mockReturnValue('test'),
  getDatabaseUrl: jest.fn().mockReturnValue('postgresql://test'),
  getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
  getRefreshTokenSecret: jest.fn().mockReturnValue('refresh-secret'),
  getAccessTokenExpiresInMs: jest.fn().mockReturnValue(900_000),
  getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
  getWebUrl: jest.fn().mockReturnValue('http://localhost:3000'),
  getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
};

@Global()
@Module({
  providers: [{ provide: EnvConfig, useValue: envConfigStub }],
  exports: [EnvConfig],
})
class TestEnvModule {}

describe('FederationModule', () => {
  it('compila o módulo e resolve repositórios, casos de uso e controllers', async () => {
    const prismaStub = { $connect: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      imports: [
        TestEnvModule,
        SharedKernelModule,
        SecurityModule.forRoot(),
        AuditModule,
        OutboxModule,
        FederationModule,
      ],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(FederationRepository)).toBeInstanceOf(
      PrismaFederationRepository,
    );
    expect(moduleRef.get(DeployFederationUseCase)).toBeInstanceOf(
      DeployFederationUseCase,
    );
    expect(moduleRef.get(ListPublicFederationsUseCase)).toBeInstanceOf(
      ListPublicFederationsUseCase,
    );
    expect(moduleRef.get(ListUserFederationsUseCase)).toBeInstanceOf(
      ListUserFederationsUseCase,
    );
    expect(moduleRef.get(GetFederationDashboardUseCase)).toBeInstanceOf(
      GetFederationDashboardUseCase,
    );
    expect(moduleRef.get(FederationController)).toBeInstanceOf(
      FederationController,
    );
    expect(moduleRef.get(MeFederationsController)).toBeInstanceOf(
      MeFederationsController,
    );

    await moduleRef.close();
  });
});
