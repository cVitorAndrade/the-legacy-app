import { INestApplicationContext, Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import type { Server, ServerOptions } from 'socket.io';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';

/**
 * Adaptador Socket.IO com suporte opcional ao `@socket.io/redis-adapter` para escala horizontal.
 * Quando `REDIS_URL` não está configurado ou o Redis não responde na subida, degrada com segurança
 * para o adapter padrão em memória sem derrubar a API.
 */
export class RedisIoAdapter extends IoAdapter {
  private readonly adapterLogger = new Logger(RedisIoAdapter.name);
  private adapterConstructor: ReturnType<typeof createAdapter> | null = null;
  private pubClient: Redis | null = null;
  private subClient: Redis | null = null;

  constructor(
    app: INestApplicationContext,
    private readonly envConfig: EnvConfig,
  ) {
    super(app);
  }

  async connectToRedisIfConfigured(): Promise<boolean> {
    const redisUrl = this.envConfig.getRedisUrl();
    const nodeEnv = this.envConfig.getNodeEnv();
    if (!redisUrl || nodeEnv === 'test') {
      return false;
    }

    try {
      const pubClient = new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 2,
      });
      const subClient = pubClient.duplicate();

      // Atribui antes do connect() para garantir desconexão no catch em caso de falha parcial/total
      this.pubClient = pubClient;
      this.subClient = subClient;

      pubClient.on('error', (err) => {
        this.adapterLogger.warn(
          `Socket.IO Redis pubClient error: ${err.message}`,
        );
      });
      subClient.on('error', (err) => {
        this.adapterLogger.warn(
          `Socket.IO Redis subClient error: ${err.message}`,
        );
      });

      await Promise.all([pubClient.connect(), subClient.connect()]);
      this.adapterConstructor = createAdapter(pubClient, subClient);
      this.adapterLogger.log('Socket.IO conectado ao Redis Adapter.');
      return true;
    } catch (error) {
      this.adapterLogger.warn(
        `Redis indisponível para Socket.IO adapter (usando modo local): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      await this.disconnectRedis();
      return false;
    }
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    const corsOrigins = this.envConfig.getCorsOrigins();
    const server = super.createIOServer(port, {
      // Detecção rápida de quedas silenciosas de rede (10s ping + 8s timeout em vez de 45s).
      // Não habilita `connectionStateRecovery` em memória porque o catch-up durável e seguro
      // por tenant (`PLT-TEN-02` / `AUC-RT-01`) usa PostgreSQL (`draft:connected` + `draft:sync`).
      pingInterval: 10_000,
      pingTimeout: 8_000,
      connectTimeout: 10_000,
      ...options,
      cors: {
        origin: corsOrigins.length === 1 ? corsOrigins[0] : corsOrigins,
        credentials: true,
      },
    }) as Server;

    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
    }

    return server;
  }

  override async close(
    server: Parameters<IoAdapter['close']>[0],
  ): Promise<void> {
    try {
      await super.close(server);
    } finally {
      await this.disconnectRedis();
    }
  }

  async disconnectRedis(): Promise<void> {
    const clients = [this.pubClient, this.subClient];
    this.pubClient = null;
    this.subClient = null;
    this.adapterConstructor = null;
    for (const client of clients) {
      if (!client) continue;
      try {
        await client.quit();
      } catch {
        client.disconnect();
      }
    }
  }
}
