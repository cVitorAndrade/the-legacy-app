import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { AuthController } from './infrastructure/http/controllers/auth.controller';
import { LocalRegisterUseCase } from './application/use-cases/local-register/local-register.use-case';
import { LocalLoginUseCase } from './application/use-cases/local-login/local-login.use-case';
import { RefreshTokenUseCase } from './application/use-cases/refresh-token/refresh-token.use-case';
import { LogoutUseCase } from './application/use-cases/logout/logout.use-case';
import { AuthModule } from './auth.module';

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
  getRedisUrl: jest.fn().mockReturnValue(null),
};

@Global()
@Module({
  providers: [{ provide: EnvConfig, useValue: envConfigStub }],
  exports: [EnvConfig],
})
class TestEnvModule {}

describe('AuthModule', () => {
  it('compila o módulo integrando UserModule, IdentityModule, RefreshTokenSessionModule e CryptographyModule', async () => {
    const prismaStub = { $connect: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      imports: [TestEnvModule, SharedKernelModule, AuthModule],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(AuthController)).toBeInstanceOf(AuthController);
    expect(moduleRef.get(LocalRegisterUseCase)).toBeInstanceOf(
      LocalRegisterUseCase,
    );
    expect(moduleRef.get(LocalLoginUseCase)).toBeInstanceOf(LocalLoginUseCase);
    expect(moduleRef.get(RefreshTokenUseCase)).toBeInstanceOf(
      RefreshTokenUseCase,
    );
    expect(moduleRef.get(LogoutUseCase)).toBeInstanceOf(LogoutUseCase);

    await moduleRef.close();
  });
});
