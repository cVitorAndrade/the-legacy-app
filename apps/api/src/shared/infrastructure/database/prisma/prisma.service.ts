import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@repo/database';
import { EnvConfig } from '../../env/protocols/env-config.protocol';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly pool: Pool;
  private connected = false;
  private destroyed = false;

  constructor(private readonly envConfig: EnvConfig) {
    const pool = new Pool({
      connectionString: envConfig.getDatabaseUrl(),
    });

    const adapter = new PrismaPg(pool);
    super({ adapter });
    this.pool = pool;
  }

  async onModuleInit() {
    if (this.connected) {
      return;
    }
    this.connected = true;
    await this.$connect();
  }

  async onModuleDestroy() {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    try {
      await this.$disconnect();
    } finally {
      await this.pool.end();
    }
  }
}
