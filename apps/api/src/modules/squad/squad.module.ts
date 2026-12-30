import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { SquadFederationReadPort } from './application/ports/squad-federation-read.port';
import { GetClubSquadUseCase } from './application/use-cases/get-club-squad/get-club-squad.use-case';
import { InitializeClubSquadGamePlansUseCase } from './application/use-cases/initialize-club-squad-game-plans/initialize-club-squad-game-plans.use-case';
import { PromotePrimaryGamePlanUseCase } from './application/use-cases/promote-primary-game-plan/promote-primary-game-plan.use-case';
import { ReconcileClubGamePlansUseCase } from './application/use-cases/reconcile-club-game-plans/reconcile-club-game-plans.use-case';
import { SwitchActiveGamePlanUseCase } from './application/use-cases/switch-active-game-plan/switch-active-game-plan.use-case';
import { UpdateClubTacticsUseCase } from './application/use-cases/update-club-tactics/update-club-tactics.use-case';
import { UpdatePlayerShirtNumberUseCase } from './application/use-cases/update-player-shirt-number/update-player-shirt-number.use-case';
import { UpdatePlayerTransferListingUseCase } from './application/use-cases/update-player-transfer-listing/update-player-transfer-listing.use-case';
import { SquadGamePlanRepository } from './domain/repositories/squad-game-plan.repository';
import { PrismaSquadFederationReadAdapter } from './infrastructure/database/prisma/adapters/prisma-squad-federation-read.adapter';
import { PrismaSquadGamePlanRepository } from './infrastructure/database/prisma/repositories/prisma-squad-game-plan.repository';
import { FederationSquadController } from './infrastructure/http/controllers/federation-squad.controller';

@Module({
  imports: [DatabaseModule],
  controllers: [FederationSquadController],
  providers: [
    {
      provide: SquadGamePlanRepository,
      useClass: PrismaSquadGamePlanRepository,
    },
    {
      provide: SquadFederationReadPort,
      useClass: PrismaSquadFederationReadAdapter,
    },
    InitializeClubSquadGamePlansUseCase,
    ReconcileClubGamePlansUseCase,
    GetClubSquadUseCase,
    UpdateClubTacticsUseCase,
    SwitchActiveGamePlanUseCase,
    PromotePrimaryGamePlanUseCase,
    UpdatePlayerShirtNumberUseCase,
    UpdatePlayerTransferListingUseCase,
  ],
  exports: [InitializeClubSquadGamePlansUseCase, ReconcileClubGamePlansUseCase],
})
export class SquadModule {}
