/**
 * Setup global de testes unitários da API (`apps/api`):
 * Garante paridade estrita com o CI (GitHub Actions), onde não existe arquivo `.env` local
 * nem variáveis secretas pré-carregadas.
 *
 * - Ativa `THE_LEGACY_DISABLE_ENV_FILE=1` para que `EnvModule.forRoot()` passe `ignoreEnvFile: true`.
 * - Remove variáveis de aplicação herdadas do shell antes de carregar qualquer `*.spec.ts`.
 * - Testes E2E (`test/jest-e2e.json`) não carregam este setup e continuam lendo o `.env` real.
 */
process.env.THE_LEGACY_DISABLE_ENV_FILE = '1';

const APP_ENV_KEYS = [
  'API_PORT',
  'DATABASE_URL',
  'ACCESS_TOKEN_SECRET',
  'ACCESS_TOKEN_EXPIRES_IN_MS',
  'REFRESH_TOKEN_EXPIRES_IN_MS',
  'WEB_URL',
  'OPT_STORAGE_DIR',
  'REDIS_URL',
  'COOKIE_SAME_SITE',
  'COOKIE_DOMAIN',
  'CORS_ORIGINS',
  'TRUST_PROXY',
];

for (const key of APP_ENV_KEYS) {
  delete process.env[key];
}
