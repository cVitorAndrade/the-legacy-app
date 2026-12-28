import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { UpdateSeasonConfigsUseCase } from './application/use-cases/update-season-configs/update-season-configs.use-case';
import { SeasonModule } from './season.module';
import { SeasonRepository } from './domain/repositories/season.repository';
import { PrismaSeasonRepository } from './infrastructure/database/prisma/repositories/prisma-season.repository';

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

describe('SeasonModule', () => {
  it('resolve SeasonRepository para PrismaSeasonRepository', async () => {
    const prismaStub = { $connect: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      imports: [TestEnvModule, SeasonModule],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(SeasonRepository)).toBeInstanceOf(
      PrismaSeasonRepository,
    );
    expect(moduleRef.get(UpdateSeasonConfigsUseCase)).toBeInstanceOf(
      UpdateSeasonConfigsUseCase,
    );
    await moduleRef.close();
  });
});
