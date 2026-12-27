import type { CookieSameSite, NodeEnv } from '../schema/env.schema';

export abstract class EnvConfig {
  abstract getAppPort(): number;
  abstract getNodeEnv(): NodeEnv;
  abstract getDatabaseUrl(): string;
  abstract getAccessTokenSecret(): string;
  abstract getAccessTokenExpiresInMs(): number;
  abstract getRefreshTokenExpiresInMs(): number;
  abstract getWebUrl(): string;
  abstract getOptStorageDir(): string;
  abstract getRedisUrl(): string | null;
  abstract getCookieSameSite(): CookieSameSite;
  abstract getCookieDomain(): string | undefined;
  abstract getCorsOrigins(): string[];
  abstract getTrustProxy(): number;
}
