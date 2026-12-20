import {
  Global,
  Module,
  OnApplicationBootstrap,
  Optional,
} from '@nestjs/common';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { OutboxRelayService } from './application/services/outbox-relay.service';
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
    OutboxRelayService,
  ],
  exports: [EnqueueOutboxEventUseCase, OutboxRelayService],
})
export class OutboxModule implements OnApplicationBootstrap {
  constructor(
    private readonly outboxRelayService: OutboxRelayService,
    @Optional() private readonly envConfig?: EnvConfig,
  ) {}

  onApplicationBootstrap(): void {
    if (this.envConfig && this.envConfig.getNodeEnv() !== 'test') {
      this.outboxRelayService.startSafetyPolling(3_000);
    }
  }
}
