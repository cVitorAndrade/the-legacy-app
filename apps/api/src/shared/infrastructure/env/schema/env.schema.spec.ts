import { envSchema } from './env.schema';

describe('envSchema', () => {
  const strongSecret = 'a'.repeat(32);
  const validRawEnv = {
    API_PORT: '3333',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/thelegacy',
    ACCESS_TOKEN_SECRET: strongSecret,
    ACCESS_TOKEN_EXPIRES_IN_MS: '900000',
    REFRESH_TOKEN_EXPIRES_IN_MS: '604800000',
    WEB_URL: 'http://localhost:3000',
  };

  it('valida variáveis válidas, aplica defaults seguros (NODE_ENV=development, COOKIE_SAME_SITE=lax) e remove REFRESH_TOKEN_SECRET', () => {
    const parsed = envSchema.parse(validRawEnv);

    expect(parsed).toEqual({
      API_PORT: 3333,
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/thelegacy',
      ACCESS_TOKEN_SECRET: strongSecret,
      ACCESS_TOKEN_EXPIRES_IN_MS: 900_000,
      REFRESH_TOKEN_EXPIRES_IN_MS: 604_800_000,
      WEB_URL: 'http://localhost:3000',
      OPT_STORAGE_DIR: './uploads/opt',
      REDIS_URL: '',
      COOKIE_SAME_SITE: 'lax',
      COOKIE_DOMAIN: '',
      CORS_ORIGINS: '',
      TRUST_PROXY: undefined,
    });
  });

  it('preserva envs explícitas em produção (COOKIE_SAME_SITE, COOKIE_DOMAIN, CORS_ORIGINS, TRUST_PROXY, REDIS_URL)', () => {
    const parsed = envSchema.parse({
      ...validRawEnv,
      NODE_ENV: 'production',
      OPT_STORAGE_DIR: '/var/data/opt',
      REDIS_URL: 'redis://redis:6379',
      COOKIE_SAME_SITE: 'strict',
      COOKIE_DOMAIN: 'thelegacy.gg',
      CORS_ORIGINS: 'https://thelegacy.gg, https://admin.thelegacy.gg',
      TRUST_PROXY: '1',
    });

    expect(parsed.NODE_ENV).toBe('production');
    expect(parsed.OPT_STORAGE_DIR).toBe('/var/data/opt');
    expect(parsed.REDIS_URL).toBe('redis://redis:6379');
    expect(parsed.COOKIE_SAME_SITE).toBe('strict');
    expect(parsed.COOKIE_DOMAIN).toBe('thelegacy.gg');
    expect(parsed.CORS_ORIGINS).toBe(
      'https://thelegacy.gg, https://admin.thelegacy.gg',
    );
    expect(parsed.TRUST_PROXY).toBe(1);
  });

  it('A03-07: exige caminho absoluto em OPT_STORAGE_DIR quando NODE_ENV=production', () => {
    expect(
      envSchema.safeParse({
        ...validRawEnv,
        NODE_ENV: 'production',
        OPT_STORAGE_DIR: './uploads/opt',
      }).success,
    ).toBe(false);

    expect(
      envSchema.safeParse({
        ...validRawEnv,
        NODE_ENV: 'production',
        OPT_STORAGE_DIR: '/var/lib/the-legacy/opt',
      }).success,
    ).toBe(true);
  });

  it('IDN-SES-02: rejeita typo em NODE_ENV (ex.: "prod" ou "Production") que desativaria cookie secure', () => {
    expect(
      envSchema.safeParse({ ...validRawEnv, NODE_ENV: 'prod' }).success,
    ).toBe(false);
    expect(
      envSchema.safeParse({ ...validRawEnv, NODE_ENV: 'Production' }).success,
    ).toBe(false);
  });

  it('rejeita ACCESS_TOKEN_SECRET com menos de 32 chars fora de test, mas aceita em test', () => {
    expect(
      envSchema.safeParse({
        ...validRawEnv,
        NODE_ENV: 'development',
        ACCESS_TOKEN_SECRET: 'a'.repeat(31),
      }).success,
    ).toBe(false);

    expect(
      envSchema.safeParse({
        ...validRawEnv,
        NODE_ENV: 'production',
        ACCESS_TOKEN_SECRET: 'a'.repeat(31),
      }).success,
    ).toBe(false);

    expect(
      envSchema.safeParse({
        ...validRawEnv,
        NODE_ENV: 'test',
        ACCESS_TOKEN_SECRET: 'short-test-secret',
      }).success,
    ).toBe(true);
  });

  it.each([
    'API_PORT',
    'DATABASE_URL',
    'ACCESS_TOKEN_SECRET',
    'ACCESS_TOKEN_EXPIRES_IN_MS',
    'REFRESH_TOKEN_EXPIRES_IN_MS',
    'WEB_URL',
  ])(
    'rejeita configuração quando a variável obrigatória %s está ausente',
    (key) => {
      const incomplete: Record<string, unknown> = { ...validRawEnv };
      delete incomplete[key];

      const result = envSchema.safeParse(incomplete);
      expect(result.success).toBe(false);
    },
  );

  it.each([
    ['API_PORT', '0'],
    ['API_PORT', '65536'],
    ['API_PORT', ''],
    ['API_PORT', 'not-a-number'],
    ['ACCESS_TOKEN_EXPIRES_IN_MS', '0'],
    ['ACCESS_TOKEN_EXPIRES_IN_MS', '-100'],
    ['ACCESS_TOKEN_EXPIRES_IN_MS', 'abc'],
    ['REFRESH_TOKEN_EXPIRES_IN_MS', '0'],
    ['REFRESH_TOKEN_EXPIRES_IN_MS', 'xyz'],
    ['DATABASE_URL', ''],
    ['DATABASE_URL', 'not-a-url'],
    ['WEB_URL', ''],
    ['WEB_URL', 'ftp://invalid.scheme'],
    ['REDIS_URL', 'http://wrong-scheme:6379'],
    ['COOKIE_SAME_SITE', 'invalid'],
    ['CORS_ORIGINS', 'https://ok.gg, notaurl'],
    ['TRUST_PROXY', '-1'],
    ['TRUST_PROXY', 'abc'],
  ])('rejeita valor inválido para %s = "%s"', (key, badValue) => {
    const result = envSchema.safeParse({
      ...validRawEnv,
      [key]: badValue,
    });

    expect(result.success).toBe(false);
  });
});
