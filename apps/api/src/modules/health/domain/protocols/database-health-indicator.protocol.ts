export type HealthDependencyStatus = 'up' | 'down';

export abstract class DatabaseHealthIndicator {
  abstract check(): Promise<HealthDependencyStatus>;
}
