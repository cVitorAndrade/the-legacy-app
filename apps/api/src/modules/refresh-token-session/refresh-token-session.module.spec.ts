import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { RefreshTokenSessionRepository } from './domain/repositories/refresh-token-session.repository';
import { PrismaRefreshTokenSessionRepository } from './infrastructure/database/prisma/repositories/prisma-refresh-token-session.repository';
import { CreateRefreshTokenSessionUseCase } from './application/use-cases/create-refresh-token-session/create-refresh-token-session.use-case';
import { FindRefreshTokenSessionByTokenHashUseCase } from './application/use-cases/find-refresh-token-session-by-token-hash/find-refresh-token-session-by-token-hash.use-case';
import { RevokeRefreshTokenSessionUseCase } from './application/use-cases/revoke-refresh-token-session/revoke-refresh-token-session.use-case';
import { RevokeRefreshTokenSessionIfActiveUseCase } from './application/use-cases/revoke-refresh-token-session-if-active/revoke-refresh-token-session-if-active.use-case';
import { RevokeAllRefreshTokenSessionsByFamilyIdUseCase } from './application/use-cases/revoke-all-refresh-token-sessions-by-family-id/revoke-all-refresh-token-sessions-by-family-id.use-case';
import { RevokeAllRefreshTokenSessionsByUserIdUseCase } from './application/use-cases/revoke-all-refresh-token-sessions-by-user-id/revoke-all-refresh-token-sessions-by-user-id.use-case';
import { UpdateRefreshTokenSessionUseCase } from './application/use-cases/update-refresh-token-session/update-refresh-token-session.use-case';
import { RefreshTokenSessionModule } from './refresh-token-session.module';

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

describe('RefreshTokenSessionModule', () => {
  it('compila o módulo, injeta REFRESH_TOKEN_EXPIRES_IN_MS e resolve todos os casos de uso', async () => {
    const prismaStub = { $connect: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      imports: [TestEnvModule, SharedKernelModule, RefreshTokenSessionModule],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get<number>('REFRESH_TOKEN_EXPIRES_IN_MS')).toBe(
      604_800_000,
    );
    expect(moduleRef.get(RefreshTokenSessionRepository)).toBeInstanceOf(
      PrismaRefreshTokenSessionRepository,
    );
    expect(moduleRef.get(CreateRefreshTokenSessionUseCase)).toBeInstanceOf(
      CreateRefreshTokenSessionUseCase,
    );
    expect(
      moduleRef.get(FindRefreshTokenSessionByTokenHashUseCase),
    ).toBeInstanceOf(FindRefreshTokenSessionByTokenHashUseCase);
    expect(moduleRef.get(RevokeRefreshTokenSessionUseCase)).toBeInstanceOf(
      RevokeRefreshTokenSessionUseCase,
    );
    expect(
      moduleRef.get(RevokeRefreshTokenSessionIfActiveUseCase),
    ).toBeInstanceOf(RevokeRefreshTokenSessionIfActiveUseCase);
    expect(
      moduleRef.get(RevokeAllRefreshTokenSessionsByFamilyIdUseCase),
    ).toBeInstanceOf(RevokeAllRefreshTokenSessionsByFamilyIdUseCase);
    expect(
      moduleRef.get(RevokeAllRefreshTokenSessionsByUserIdUseCase),
    ).toBeInstanceOf(RevokeAllRefreshTokenSessionsByUserIdUseCase);
    expect(moduleRef.get(UpdateRefreshTokenSessionUseCase)).toBeInstanceOf(
      UpdateRefreshTokenSessionUseCase,
    );

    await moduleRef.close();
  });
});
