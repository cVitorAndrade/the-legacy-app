import { envSchema } from './env.schema';

describe('envSchema', () => {
  const validRawEnv = {
    API_PORT: '3333',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/thelegacy',
    ACCESS_TOKEN_SECRET: 'access-secret',
    REFRESH_TOKEN_SECRET: 'refresh-secret',
    ACCESS_TOKEN_EXPIRES_IN_MS: '900000',
    REFRESH_TOKEN_EXPIRES_IN_MS: '604800000',
    WEB_URL: 'http://localhost:3000',
  };

  it('valida variáveis válidas, faz coerção numérica e aplica NODE_ENV development por padrão', () => {
    const parsed = envSchema.parse(validRawEnv);

    expect(parsed).toEqual({
      API_PORT: 3333,
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/thelegacy',
      ACCESS_TOKEN_SECRET: 'access-secret',
      REFRESH_TOKEN_SECRET: 'refresh-secret',
      ACCESS_TOKEN_EXPIRES_IN_MS: 900_000,
      REFRESH_TOKEN_EXPIRES_IN_MS: 604_800_000,
      WEB_URL: 'http://localhost:3000',
      OPT_STORAGE_DIR: './uploads/opt',
      REDIS_URL: '',
    });
  });

  it('preserva NODE_ENV, OPT_STORAGE_DIR e REDIS_URL explícitos quando fornecidos', () => {
    const parsed = envSchema.parse({
      ...validRawEnv,
      NODE_ENV: 'production',
      OPT_STORAGE_DIR: '/var/data/opt',
      REDIS_URL: 'redis://redis:6379',
    });

    expect(parsed.NODE_ENV).toBe('production');
    expect(parsed.OPT_STORAGE_DIR).toBe('/var/data/opt');
    expect(parsed.REDIS_URL).toBe('redis://redis:6379');
  });

  it.each([
    'API_PORT',
    'DATABASE_URL',
    'ACCESS_TOKEN_SECRET',
    'REFRESH_TOKEN_SECRET',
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
    ['API_PORT', 'not-a-number'],
    ['ACCESS_TOKEN_EXPIRES_IN_MS', 'abc'],
    ['REFRESH_TOKEN_EXPIRES_IN_MS', 'xyz'],
  ])('rejeita valor não numérico para %s', (key, badValue) => {
    const result = envSchema.safeParse({
      ...validRawEnv,
      [key]: badValue,
    });

    expect(result.success).toBe(false);
  });
});
