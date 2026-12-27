import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { ProvisionSeasonCompetitionsUseCase } from './application/use-cases/provision-season-competitions/provision-season-competitions.use-case';
import { CompetitionModule } from './competition.module';
import { CompetitionRepository } from './domain/repositories/competition.repository';
import { PrismaCompetitionRepository } from './infrastructure/database/prisma/repositories/prisma-competition.repository';

const envConfigStub: EnvConfig = {
  getAppPort: jest.fn(),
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

describe('CompetitionModule', () => {
  it('resolve CompetitionRepository para PrismaCompetitionRepository', async () => {
    const prismaStub = { $connect: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      imports: [TestEnvModule, SharedKernelModule, CompetitionModule],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(CompetitionRepository)).toBeInstanceOf(
      PrismaCompetitionRepository,
    );
    expect(moduleRef.get(ProvisionSeasonCompetitionsUseCase)).toBeInstanceOf(
      ProvisionSeasonCompetitionsUseCase,
    );
    await moduleRef.close();
  });
});
