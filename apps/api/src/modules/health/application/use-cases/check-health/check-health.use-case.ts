import { Injectable } from '@nestjs/common';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import {
  DatabaseHealthIndicator,
  HealthDependencyStatus,
} from '../../../domain/protocols/database-health-indicator.protocol';
import {
  RedisHealthIndicator,
  RedisHealthStatus,
} from '../../../domain/protocols/redis-health-indicator.protocol';

export interface CheckHealthResponse {
  status: 'ok' | 'error';
  timestamp: string;
  checks: {
    database: HealthDependencyStatus;
    redis: RedisHealthStatus;
  };
}

@Injectable()
export class CheckHealthUseCase {
  constructor(
    private readonly databaseHealthIndicator: DatabaseHealthIndicator,
    private readonly redisHealthIndicator: RedisHealthIndicator,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<CheckHealthResponse> {
    const [database, redis] = await Promise.all([
      this.safeCheckDatabase(),
      this.safeCheckRedis(),
    ]);

    const isHealthy =
      database === 'up' && (redis === 'up' || redis === 'not_configured');

    return {
      status: isHealthy ? 'ok' : 'error',
      timestamp: this.clock.now().toISOString(),
      checks: {
        database,
        redis,
      },
    };
  }

  private async safeCheckDatabase(): Promise<HealthDependencyStatus> {
    try {
      return await this.databaseHealthIndicator.check();
    } catch {
      return 'down';
    }
  }

  private async safeCheckRedis(): Promise<RedisHealthStatus> {
    try {
      return await this.redisHealthIndicator.check();
    } catch {
      return 'down';
    }
  }
}
