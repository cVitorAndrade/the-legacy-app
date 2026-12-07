import { ConfigService } from '@nestjs/config';
import { EnvVariables } from '../schema/env.schema';
import { NestEnvConfigAdapter } from './nest-env-config';

describe('NestEnvConfigAdapter', () => {
  const values: EnvVariables = {
    API_PORT: 3333,
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://localhost:5432/db',
    ACCESS_TOKEN_SECRET: 'access-sec',
    REFRESH_TOKEN_SECRET: 'refresh-sec',
    ACCESS_TOKEN_EXPIRES_IN_MS: 900_000,
    REFRESH_TOKEN_EXPIRES_IN_MS: 604_800_000,
    WEB_URL: 'https://thelegacy.gg',
    OPT_STORAGE_DIR: '/data/opt',
  };

  const getMock = jest.fn((key: keyof EnvVariables) => values[key]);
  const configService = {
    get: getMock,
  } as unknown as ConfigService<EnvVariables, true>;

  const adapter = new NestEnvConfigAdapter(configService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('expõe cada variável de ambiente delegando para a chave correta do ConfigService', () => {
    expect(adapter.getAppPort()).toBe(3333);
    expect(adapter.getNodeEnv()).toBe('production');
    expect(adapter.getDatabaseUrl()).toBe('postgresql://localhost:5432/db');
    expect(adapter.getAccessTokenSecret()).toBe('access-sec');
    expect(adapter.getRefreshTokenSecret()).toBe('refresh-sec');
    expect(adapter.getAccessTokenExpiresInMs()).toBe(900_000);
    expect(adapter.getRefreshTokenExpiresInMs()).toBe(604_800_000);
    expect(adapter.getWebUrl()).toBe('https://thelegacy.gg');
    expect(adapter.getOptStorageDir()).toBe('/data/opt');

    expect(getMock).toHaveBeenCalledWith('API_PORT', { infer: true });
    expect(getMock).toHaveBeenCalledWith('NODE_ENV', { infer: true });
    expect(getMock).toHaveBeenCalledWith('DATABASE_URL', { infer: true });
    expect(getMock).toHaveBeenCalledWith('ACCESS_TOKEN_SECRET', {
      infer: true,
    });
    expect(getMock).toHaveBeenCalledWith('REFRESH_TOKEN_SECRET', {
      infer: true,
    });
    expect(getMock).toHaveBeenCalledWith('ACCESS_TOKEN_EXPIRES_IN_MS', {
      infer: true,
    });
    expect(getMock).toHaveBeenCalledWith('REFRESH_TOKEN_EXPIRES_IN_MS', {
      infer: true,
    });
    expect(getMock).toHaveBeenCalledWith('WEB_URL');
    expect(getMock).toHaveBeenCalledWith('OPT_STORAGE_DIR', { infer: true });
  });
});
