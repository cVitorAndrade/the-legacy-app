import { Module, Global, forwardRef } from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'http';
import { ClsModule } from 'nestjs-cls';
import { ClsPluginTransactional } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { TransactionHost } from '@nestjs-cls/transactional';
import { PrismaService } from './prisma/prisma.service';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { PrismaTransactionManagerService } from './prisma/prisma-transaction-manager.service';
import {
  CORRELATION_ID_HEADER,
  getOrCreateRequestCorrelationId,
} from 'src/shared/infrastructure/observability/correlation-id';

const NEST_LIFECYCLE_HOOKS = new Set<PropertyKey>([
  'onModuleInit',
  'onModuleDestroy',
  'onApplicationBootstrap',
  'beforeApplicationShutdown',
  'onApplicationShutdown',
]);

@Global()
@Module({
  imports: [
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        generateId: true,
        idGenerator: (req: IncomingMessage) =>
          getOrCreateRequestCorrelationId(req),
        setup: (cls, _req: IncomingMessage, res: ServerResponse) => {
          const correlationId = cls.getId();
          if (
            correlationId &&
            typeof res.setHeader === 'function' &&
            !res.headersSent
          ) {
            res.setHeader(CORRELATION_ID_HEADER, correlationId);
          }
        },
      },
      plugins: [
        new ClsPluginTransactional({
          imports: [forwardRef(() => DatabaseModule)],
          adapter: new TransactionalAdapterPrisma({
            prismaInjectionToken: 'PRISMA_REAL_CLIENT',
          }),
        }),
      ],
    }),
  ],
  providers: [
    {
      provide: 'PRISMA_REAL_CLIENT',
      useClass: PrismaService,
    },
    {
      provide: PrismaService,
      inject: ['PRISMA_REAL_CLIENT', TransactionHost],
      useFactory: (
        prismaReal: PrismaService,
        txHost: TransactionHost<TransactionalAdapterPrisma>,
      ) => {
        return new Proxy(prismaReal, {
          get(target, prop) {
            if (NEST_LIFECYCLE_HOOKS.has(prop)) {
              return undefined;
            }
            const client = txHost.tx || target;
            return Reflect.get(client, prop) as unknown;
          },
        });
      },
    },
    {
      provide: TransactionManagerService,
      useClass: PrismaTransactionManagerService,
    },
  ],
  exports: [PrismaService, TransactionManagerService, 'PRISMA_REAL_CLIENT'],
})
export class DatabaseModule {}
