import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import {
  DatabaseHealthIndicator,
  HealthDependencyStatus,
} from '../../domain/protocols/database-health-indicator.protocol';

export const DEFAULT_HEALTH_CHECK_TIMEOUT_MS = 2_000;
export const DATABASE_HEALTH_TIMEOUT_MS = Symbol('DATABASE_HEALTH_TIMEOUT_MS');

@Injectable()
export class PrismaDatabaseHealthIndicator implements DatabaseHealthIndicator {
  private readonly logger = new Logger(PrismaDatabaseHealthIndicator.name);
  private readonly timeoutMs: number;

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(DATABASE_HEALTH_TIMEOUT_MS)
    timeoutMs?: number,
  ) {
    this.timeoutMs =
      typeof timeoutMs === 'number' && timeoutMs > 0
        ? timeoutMs
        : DEFAULT_HEALTH_CHECK_TIMEOUT_MS;
  }

  async check(): Promise<HealthDependencyStatus> {
    let timeoutHandle: NodeJS.Timeout | undefined;

    try {
      await Promise.race([
        this.prisma.$queryRaw`SELECT 1`,
        new Promise<never>((_, reject) => {
          timeoutHandle = setTimeout(() => {
            const timeoutError = new Error('DATABASE_HEALTH_TIMEOUT');
            timeoutError.name = 'DatabaseHealthTimeoutError';
            reject(timeoutError);
          }, this.timeoutMs);
        }),
      ]);
      return 'up';
    } catch (error) {
      this.logger.warn({
        msg: 'Healthcheck PostgreSQL falhou',
        reason:
          error instanceof Error ? error.name : 'UnknownDatabaseHealthError',
      });
      return 'down';
    } finally {
      if (timeoutHandle !== undefined) {
        clearTimeout(timeoutHandle);
      }
    }
  }
}
