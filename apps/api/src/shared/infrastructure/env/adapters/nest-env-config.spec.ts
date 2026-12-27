import { ConfigService } from '@nestjs/config';
import { EnvVariables } from '../schema/env.schema';
import { NestEnvConfigAdapter } from './nest-env-config';

describe('NestEnvConfigAdapter', () => {
  const values: EnvVariables = {
    API_PORT: 3333,
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://localhost:5432/db',
    ACCESS_TOKEN_SECRET: 'a'.repeat(32),
    ACCESS_TOKEN_EXPIRES_IN_MS: 900_000,
    REFRESH_TOKEN_EXPIRES_IN_MS: 604_800_000,
    WEB_URL: 'https://thelegacy.gg',
    OPT_STORAGE_DIR: '/data/opt',
    REDIS_URL: 'redis://redis:6379',
    COOKIE_SAME_SITE: 'lax',
    COOKIE_DOMAIN: 'thelegacy.gg',
    CORS_ORIGINS: 'https://thelegacy.gg, https://app.thelegacy.gg',
    TRUST_PROXY: 1,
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
    expect(adapter.getAccessTokenSecret()).toBe('a'.repeat(32));
    expect(adapter.getAccessTokenExpiresInMs()).toBe(900_000);
    expect(adapter.getRefreshTokenExpiresInMs()).toBe(604_800_000);
    expect(adapter.getWebUrl()).toBe('https://thelegacy.gg');
    expect(adapter.getOptStorageDir()).toBe('/data/opt');
    expect(adapter.getRedisUrl()).toBe('redis://redis:6379');
    expect(adapter.getCookieSameSite()).toBe('lax');
    expect(adapter.getCookieDomain()).toBe('thelegacy.gg');
    expect(adapter.getCorsOrigins()).toEqual([
      'https://thelegacy.gg',
      'https://app.thelegacy.gg',
    ]);
    expect(adapter.getTrustProxy()).toBe(1);
  });

  it('aplica fallbacks corretos para REDIS_URL, COOKIE_DOMAIN, CORS_ORIGINS e TRUST_PROXY por ambiente', () => {
    const devValues: EnvVariables = {
      ...values,
      NODE_ENV: 'development',
      REDIS_URL: '   ',
      COOKIE_DOMAIN: '   ',
      CORS_ORIGINS: '',
      TRUST_PROXY: undefined,
    };
    const devAdapter = new NestEnvConfigAdapter({
      get: jest.fn((key: keyof EnvVariables) => devValues[key]),
    } as unknown as ConfigService<EnvVariables, true>);

    expect(devAdapter.getRedisUrl()).toBeNull();
    expect(devAdapter.getCookieDomain()).toBeUndefined();
    expect(devAdapter.getCorsOrigins()).toEqual(['https://thelegacy.gg']);
    expect(devAdapter.getTrustProxy()).toBe(0);

    const prodDefaultTrustProxy: EnvVariables = {
      ...devValues,
      NODE_ENV: 'production',
    };
    const prodAdapter = new NestEnvConfigAdapter({
      get: jest.fn((key: keyof EnvVariables) => prodDefaultTrustProxy[key]),
    } as unknown as ConfigService<EnvVariables, true>);

    expect(prodAdapter.getTrustProxy()).toBe(1);
  });

  it('normaliza origens CORS removendo barras finais e paths via URL.origin', () => {
    const trailingSlashValues: EnvVariables = {
      ...values,
      WEB_URL: 'https://thelegacy.gg/',
      CORS_ORIGINS: 'https://thelegacy.gg/app, https://admin.thelegacy.gg/',
    };
    const trailingAdapter = new NestEnvConfigAdapter({
      get: jest.fn((key: keyof EnvVariables) => trailingSlashValues[key]),
    } as unknown as ConfigService<EnvVariables, true>);

    expect(trailingAdapter.getCorsOrigins()).toEqual([
      'https://thelegacy.gg',
      'https://admin.thelegacy.gg',
    ]);

    const fallbackValues: EnvVariables = {
      ...trailingSlashValues,
      CORS_ORIGINS: '',
    };
    const fallbackAdapter = new NestEnvConfigAdapter({
      get: jest.fn((key: keyof EnvVariables) => fallbackValues[key]),
    } as unknown as ConfigService<EnvVariables, true>);

    expect(fallbackAdapter.getCorsOrigins()).toEqual(['https://thelegacy.gg']);
  });
});
