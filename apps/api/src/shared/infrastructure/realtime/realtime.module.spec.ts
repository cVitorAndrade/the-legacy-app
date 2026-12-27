import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { RealtimePublisher } from 'src/shared/application/realtime/protocols/realtime-publisher.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { InProcessRealtimePublisherAdapter } from './adapters/in-process-realtime-publisher.adapter';
import { WsRateLimiterService } from './adapters/ws-rate-limiter.service';
import { RealtimeModule } from './realtime.module';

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

describe('RealtimeModule', () => {
  it('resolve bindings de DI sem Redis real', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TestEnvModule, SharedKernelModule, RealtimeModule],
    }).compile();

    expect(moduleRef.get(RealtimePublisher)).toBeInstanceOf(
      InProcessRealtimePublisherAdapter,
    );
    expect(moduleRef.get(WsRateLimiterService)).toBeInstanceOf(
      WsRateLimiterService,
    );
    await moduleRef.close();
  });
});
