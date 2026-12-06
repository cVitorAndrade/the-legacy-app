import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { OutboxEventRepository } from './domain/repositories/outbox-event.repository';
import { PrismaOutboxEventRepository } from './infrastructure/database/prisma/repositories/prisma-outbox-event.repository';
import { EnqueueOutboxEventUseCase } from './application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';

@Global()
@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: OutboxEventRepository,
      useClass: PrismaOutboxEventRepository,
    },
    EnqueueOutboxEventUseCase,
  ],
  exports: [EnqueueOutboxEventUseCase],
})
export class OutboxModule {}
