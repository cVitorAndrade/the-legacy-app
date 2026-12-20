import { Module } from '@nestjs/common';
import { FinanceModule } from 'src/modules/finance/finance.module';
import { SquadModule } from 'src/modules/squad/squad.module';
import { CryptographyModule } from 'src/shared/infrastructure/cryptography/cryptography.module';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { DraftFederationContextPort } from './application/ports/draft-federation-context.port';
import { DraftTimerScheduler } from './application/ports/draft-timer-scheduler.port';
import { DraftRoomOrchestratorService } from './application/services/draft-room-orchestrator.service';
import { DraftStateAssemblerService } from './application/services/draft-state-assembler.service';
import { DraftRoomRepository } from './domain/repositories/draft-room.repository';
import { PrismaDraftFederationContextAdapter } from './infrastructure/database/prisma/adapters/prisma-draft-federation-context.adapter';
import { PrismaDraftRoomRepository } from './infrastructure/database/prisma/repositories/prisma-draft-room.repository';
import { FederationDraftController } from './infrastructure/http/controllers/federation-draft.controller';
import { BullMqDraftTimerScheduler } from './infrastructure/queues/bullmq-draft-timer.scheduler';
import { DraftGateway } from './infrastructure/ws/draft.gateway';

@Module({
  imports: [CryptographyModule, DatabaseModule, FinanceModule, SquadModule],
  controllers: [FederationDraftController],
  providers: [
    {
      provide: DraftRoomRepository,
      useClass: PrismaDraftRoomRepository,
    },
    {
      provide: DraftFederationContextPort,
      useClass: PrismaDraftFederationContextAdapter,
    },
    {
      provide: DraftTimerScheduler,
      useClass: BullMqDraftTimerScheduler,
    },
    DraftStateAssemblerService,
    DraftRoomOrchestratorService,
    DraftGateway,
  ],
  exports: [DraftRoomOrchestratorService],
})
export class DraftModule {}
