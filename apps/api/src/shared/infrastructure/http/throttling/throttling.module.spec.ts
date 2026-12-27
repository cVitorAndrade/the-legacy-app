import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { HttpThrottlerGuard } from './http-throttler.guard';
import { RedisThrottlerStorage } from './redis-throttler.storage';
import { ThrottlingModule } from './throttling.module';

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

describe('ThrottlingModule', () => {
  it('compila o módulo e resolve RedisThrottlerStorage e HttpThrottlerGuard sem dependência circular', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TestEnvModule, SharedKernelModule, ThrottlingModule],
    }).compile();

    expect(moduleRef.get(RedisThrottlerStorage)).toBeInstanceOf(
      RedisThrottlerStorage,
    );
    expect(moduleRef.get(HttpThrottlerGuard)).toBeInstanceOf(
      HttpThrottlerGuard,
    );

    await moduleRef.close();
  });
});
