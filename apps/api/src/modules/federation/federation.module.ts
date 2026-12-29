import { Module } from '@nestjs/common';
import { ClubModule } from 'src/modules/club/club.module';
import { CompetitionModule } from 'src/modules/competition/competition.module';
import { FinanceModule } from 'src/modules/finance/finance.module';
import { OptionFileModule } from 'src/modules/option-file/option-file.module';
import { PlayerModule } from 'src/modules/player/player.module';
import { SeasonModule } from 'src/modules/season/season.module';
import { SquadModule } from 'src/modules/squad/squad.module';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { ActiveDraftSessionCheckerPort } from './application/ports/active-draft-session-checker.port';
import { DeployFederationUseCase } from './application/use-cases/deploy-federation/deploy-federation.use-case';
import { GetFederationDashboardUseCase } from './application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case';
import { CreateFederationInviteUseCase } from './application/use-cases/invites/create-federation-invite.use-case';
import { ListFederationInvitesUseCase } from './application/use-cases/invites/list-federation-invites.use-case';
import { PreviewFederationInviteUseCase } from './application/use-cases/invites/preview-federation-invite.use-case';
import { RedeemFederationInviteUseCase } from './application/use-cases/invites/redeem-federation-invite.use-case';
import { RevokeFederationInviteUseCase } from './application/use-cases/invites/revoke-federation-invite.use-case';
import { RotateFederationInviteUseCase } from './application/use-cases/invites/rotate-federation-invite.use-case';
import { ListPublicFederationsUseCase } from './application/use-cases/list-public-federations/list-public-federations.use-case';
import { ListUserFederationsUseCase } from './application/use-cases/list-user-federations/list-user-federations.use-case';
import { ResolveFederationBySlugUseCase } from './application/use-cases/resolve-federation-by-slug/resolve-federation-by-slug.use-case';
import {
  ClaimClubUseCase,
  ManageWaitlistAndSpectatorUseCase,
} from './application/use-cases/onboarding/claim-and-waitlist.use-case';
import { GetFederationOnboardingUseCase } from './application/use-cases/onboarding/get-federation-onboarding.use-case';
import { ManageClubChangesUseCase } from './application/use-cases/onboarding/manage-club-changes.use-case';
import { ManageClubDrawUseCase } from './application/use-cases/onboarding/manage-club-draw.use-case';
import { ManageClubPreferencesUseCase } from './application/use-cases/onboarding/manage-club-preferences.use-case';
import {
  JoinFederationUseCase,
  ManageJoinRequestsUseCase,
} from './application/use-cases/onboarding/manage-join-requests.use-case';
import { ClubChangeRequestRepository } from './domain/repositories/club-change-request.repository';
import { ClubDrawSessionRepository } from './domain/repositories/club-draw-session.repository';
import { ClubPreferenceRequestRepository } from './domain/repositories/club-preference-request.repository';
import { DeployIdempotencyRepository } from './domain/repositories/deploy-idempotency.repository';
import { FederationInviteRepository } from './domain/repositories/federation-invite.repository';
import { FederationJoinRequestRepository } from './domain/repositories/federation-join-request.repository';
import { FederationMemberRepository } from './domain/repositories/federation-member.repository';
import { FederationRepository } from './domain/repositories/federation.repository';
import { PrismaActiveDraftSessionCheckerAdapter } from './infrastructure/database/prisma/adapters/prisma-active-draft-session-checker.adapter';
import { PrismaClubChangeRequestRepository } from './infrastructure/database/prisma/repositories/prisma-club-change-request.repository';
import { PrismaClubDrawSessionRepository } from './infrastructure/database/prisma/repositories/prisma-club-draw-session.repository';
import { PrismaClubPreferenceRequestRepository } from './infrastructure/database/prisma/repositories/prisma-club-preference-request.repository';
import { PrismaDeployIdempotencyRepository } from './infrastructure/database/prisma/repositories/prisma-deploy-idempotency.repository';
import { PrismaFederationInviteRepository } from './infrastructure/database/prisma/repositories/prisma-federation-invite.repository';
import { PrismaFederationJoinRequestRepository } from './infrastructure/database/prisma/repositories/prisma-federation-join-request.repository';
import { PrismaFederationMemberRepository } from './infrastructure/database/prisma/repositories/prisma-federation-member.repository';
import { PrismaFederationRepository } from './infrastructure/database/prisma/repositories/prisma-federation.repository';
import {
  FederationInvitesController,
  InvitesController,
} from './infrastructure/http/controllers/federation-invites.controller';
import { FederationOnboardingController } from './infrastructure/http/controllers/federation-onboarding.controller';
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
    FinanceModule,
    SquadModule,
  ],
  controllers: [
    FederationController,
    MeFederationsController,
    FederationInvitesController,
    InvitesController,
    FederationOnboardingController,
  ],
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
    {
      provide: DeployIdempotencyRepository,
      useClass: PrismaDeployIdempotencyRepository,
    },
    {
      provide: FederationJoinRequestRepository,
      useClass: PrismaFederationJoinRequestRepository,
    },
    {
      provide: ClubPreferenceRequestRepository,
      useClass: PrismaClubPreferenceRequestRepository,
    },
    {
      provide: ClubChangeRequestRepository,
      useClass: PrismaClubChangeRequestRepository,
    },
    {
      provide: ClubDrawSessionRepository,
      useClass: PrismaClubDrawSessionRepository,
    },
    {
      provide: ActiveDraftSessionCheckerPort,
      useClass: PrismaActiveDraftSessionCheckerAdapter,
    },
    DeployFederationUseCase,
    ListPublicFederationsUseCase,
    ListUserFederationsUseCase,
    GetFederationDashboardUseCase,
    ResolveFederationBySlugUseCase,
    ListFederationInvitesUseCase,
    CreateFederationInviteUseCase,
    RevokeFederationInviteUseCase,
    RotateFederationInviteUseCase,
    PreviewFederationInviteUseCase,
    RedeemFederationInviteUseCase,
    JoinFederationUseCase,
    ManageJoinRequestsUseCase,
    GetFederationOnboardingUseCase,
    ClaimClubUseCase,
    ManageWaitlistAndSpectatorUseCase,
    ManageClubPreferencesUseCase,
    ManageClubDrawUseCase,
    ManageClubChangesUseCase,
  ],
  exports: [
    FederationRepository,
    FederationMemberRepository,
    FederationInviteRepository,
    DeployIdempotencyRepository,
    FederationJoinRequestRepository,
    ClubPreferenceRequestRepository,
    ClubChangeRequestRepository,
    ClubDrawSessionRepository,
    DeployFederationUseCase,
    ListPublicFederationsUseCase,
    ListUserFederationsUseCase,
    GetFederationDashboardUseCase,
    ResolveFederationBySlugUseCase,
    ListFederationInvitesUseCase,
    CreateFederationInviteUseCase,
    RevokeFederationInviteUseCase,
    RotateFederationInviteUseCase,
    PreviewFederationInviteUseCase,
    RedeemFederationInviteUseCase,
    JoinFederationUseCase,
    ManageJoinRequestsUseCase,
    GetFederationOnboardingUseCase,
    ClaimClubUseCase,
    ManageWaitlistAndSpectatorUseCase,
    ManageClubPreferencesUseCase,
    ManageClubDrawUseCase,
    ManageClubChangesUseCase,
  ],
})
export class FederationModule {}
