export type RedisHealthStatus = 'up' | 'down' | 'not_configured';

export abstract class RedisHealthIndicator {
  abstract check(): Promise<RedisHealthStatus>;
}
