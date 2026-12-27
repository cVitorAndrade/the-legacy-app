import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import {
  CloseClubManagerTenureUseCase,
  OpenClubManagerTenureUseCase,
} from './application/use-cases/manage-club-tenure/manage-club-tenure.use-case';
import { ProvisionSeasonClubsUseCase } from './application/use-cases/provision-season-clubs/provision-season-clubs.use-case';
import { UpdateClubEconomyUseCase } from './application/use-cases/update-club-economy/update-club-economy.use-case';
import { ClubModule } from './club.module';
import { ClubManagerTenureRepository } from './domain/repositories/club-manager-tenure.repository';
import { ClubPlayerRepository } from './domain/repositories/club-player.repository';
import { ClubRepository } from './domain/repositories/club.repository';
import { PrismaClubManagerTenureRepository } from './infrastructure/database/prisma/repositories/prisma-club-manager-tenure.repository';
import { PrismaClubPlayerRepository } from './infrastructure/database/prisma/repositories/prisma-club-player.repository';
import { PrismaClubRepository } from './infrastructure/database/prisma/repositories/prisma-club.repository';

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

describe('ClubModule', () => {
  it('resolve ClubRepository e ClubPlayerRepository', async () => {
    const prismaStub = { $connect: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      imports: [TestEnvModule, SharedKernelModule, ClubModule],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(ClubRepository)).toBeInstanceOf(PrismaClubRepository);
    expect(moduleRef.get(ClubPlayerRepository)).toBeInstanceOf(
      PrismaClubPlayerRepository,
    );
    expect(moduleRef.get(ClubManagerTenureRepository)).toBeInstanceOf(
      PrismaClubManagerTenureRepository,
    );
    expect(moduleRef.get(ProvisionSeasonClubsUseCase)).toBeInstanceOf(
      ProvisionSeasonClubsUseCase,
    );
    expect(moduleRef.get(UpdateClubEconomyUseCase)).toBeInstanceOf(
      UpdateClubEconomyUseCase,
    );
    expect(moduleRef.get(OpenClubManagerTenureUseCase)).toBeInstanceOf(
      OpenClubManagerTenureUseCase,
    );
    expect(moduleRef.get(CloseClubManagerTenureUseCase)).toBeInstanceOf(
      CloseClubManagerTenureUseCase,
    );
    await moduleRef.close();
  });
});
