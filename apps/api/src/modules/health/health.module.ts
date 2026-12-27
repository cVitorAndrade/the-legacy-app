import { Module } from '@nestjs/common';
import { CheckHealthUseCase } from './application/use-cases/check-health/check-health.use-case';
import { DatabaseHealthIndicator } from './domain/protocols/database-health-indicator.protocol';
import { RedisHealthIndicator } from './domain/protocols/redis-health-indicator.protocol';
import { HealthController } from './infrastructure/http/controllers/health.controller';
import { PrismaDatabaseHealthIndicator } from './infrastructure/indicators/prisma-database-health.indicator';
import { RedisHealthIndicatorAdapter } from './infrastructure/indicators/redis-health.indicator';

@Module({
  controllers: [HealthController],
  providers: [
    CheckHealthUseCase,
    {
      provide: DatabaseHealthIndicator,
      useClass: PrismaDatabaseHealthIndicator,
    },
    {
      provide: RedisHealthIndicator,
      useClass: RedisHealthIndicatorAdapter,
    },
  ],
  exports: [CheckHealthUseCase],
})
export class HealthModule {}
