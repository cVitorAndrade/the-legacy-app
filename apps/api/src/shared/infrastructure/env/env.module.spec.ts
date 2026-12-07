import { Test } from '@nestjs/testing';
import { EnvConfig } from './protocols/env-config.protocol';
import { NestEnvConfigAdapter } from './adapters/nest-env-config';
import { EnvModule } from './env.module';

describe('EnvModule', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      API_PORT: '3999',
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://test:test@localhost:5432/thelegacy_test',
      ACCESS_TOKEN_SECRET: 'unit-access-secret',
      REFRESH_TOKEN_SECRET: 'unit-refresh-secret',
      ACCESS_TOKEN_EXPIRES_IN_MS: '900000',
      REFRESH_TOKEN_EXPIRES_IN_MS: '604800000',
      WEB_URL: 'http://localhost:3000',
    };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('compila módulo global validando variáveis via envSchema e expõe EnvConfig', async () => {
    const dynamicModule = EnvModule.forRoot();
    expect(dynamicModule.global).toBe(true);
    expect(dynamicModule.exports).toContain(EnvConfig);

    const moduleRef = await Test.createTestingModule({
      imports: [dynamicModule],
    }).compile();

    const envConfig = moduleRef.get(EnvConfig);
    expect(envConfig).toBeInstanceOf(NestEnvConfigAdapter);
    expect(envConfig.getAppPort()).toBe(3999);
    expect(envConfig.getNodeEnv()).toBe('test');
    expect(envConfig.getAccessTokenExpiresInMs()).toBe(900_000);
    expect(envConfig.getRefreshTokenExpiresInMs()).toBe(604_800_000);
    expect(envConfig.getWebUrl()).toBe('http://localhost:3000');

    await moduleRef.close();
  });
});
