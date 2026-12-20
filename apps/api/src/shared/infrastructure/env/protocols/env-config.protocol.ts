export abstract class EnvConfig {
  abstract getAppPort(): number;
  abstract getNodeEnv(): string;
  abstract getDatabaseUrl(): string;
  abstract getAccessTokenSecret(): string;
  abstract getRefreshTokenSecret(): string;
  abstract getAccessTokenExpiresInMs(): number;
  abstract getRefreshTokenExpiresInMs(): number;
  abstract getWebUrl(): string;
  abstract getOptStorageDir(): string;
  abstract getRedisUrl(): string | null;
}
