import { Module } from '@nestjs/common';
import { ClubModule } from 'src/modules/club/club.module';
import { CompetitionModule } from 'src/modules/competition/competition.module';
import { OptionFileModule } from 'src/modules/option-file/option-file.module';
import { PlayerModule } from 'src/modules/player/player.module';
import { SeasonModule } from 'src/modules/season/season.module';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { DeployFederationUseCase } from './application/use-cases/deploy-federation/deploy-federation.use-case';
import { GetFederationDashboardUseCase } from './application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case';
import { ListPublicFederationsUseCase } from './application/use-cases/list-public-federations/list-public-federations.use-case';
import { ListUserFederationsUseCase } from './application/use-cases/list-user-federations/list-user-federations.use-case';
import { FederationInviteRepository } from './domain/repositories/federation-invite.repository';
import { FederationMemberRepository } from './domain/repositories/federation-member.repository';
import { FederationRepository } from './domain/repositories/federation.repository';
import { PrismaFederationInviteRepository } from './infrastructure/database/prisma/repositories/prisma-federation-invite.repository';
import { PrismaFederationMemberRepository } from './infrastructure/database/prisma/repositories/prisma-federation-member.repository';
import { PrismaFederationRepository } from './infrastructure/database/prisma/repositories/prisma-federation.repository';
import { FederationController } from './infrastructure/http/controllers/federation.controller';
import { MeFederationsController } from './infrastructure/http/controllers/me-federations.controller';

@Module({
  imports: [
    DatabaseModule,
    OptionFileModule,
    SeasonModule,
    CompetitionModule,
    ClubModule,
    PlayerModule,
  ],
  controllers: [FederationController, MeFederationsController],
  providers: [
    {
      provide: FederationRepository,
      useClass: PrismaFederationRepository,
    },
    {
      provide: FederationMemberRepository,
      useClass: PrismaFederationMemberRepository,
    },
    {
      provide: FederationInviteRepository,
      useClass: PrismaFederationInviteRepository,
    },
    DeployFederationUseCase,
    ListPublicFederationsUseCase,
    ListUserFederationsUseCase,
    GetFederationDashboardUseCase,
  ],
  exports: [
    FederationRepository,
    FederationMemberRepository,
    FederationInviteRepository,
    DeployFederationUseCase,
    ListPublicFederationsUseCase,
    ListUserFederationsUseCase,
    GetFederationDashboardUseCase,
  ],
})
export class FederationModule {}
