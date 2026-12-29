import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuditModule } from 'src/modules/audit/audit.module';
import { OutboxModule } from 'src/modules/outbox/outbox.module';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SecurityModule } from 'src/shared/infrastructure/http/security.module';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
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
import { FederationJoinRequestRepository } from './domain/repositories/federation-join-request.repository';
import { FederationRepository } from './domain/repositories/federation.repository';
import { FederationModule } from './federation.module';
import { PrismaActiveDraftSessionCheckerAdapter } from './infrastructure/database/prisma/adapters/prisma-active-draft-session-checker.adapter';
import { PrismaClubChangeRequestRepository } from './infrastructure/database/prisma/repositories/prisma-club-change-request.repository';
import { PrismaClubDrawSessionRepository } from './infrastructure/database/prisma/repositories/prisma-club-draw-session.repository';
import { PrismaClubPreferenceRequestRepository } from './infrastructure/database/prisma/repositories/prisma-club-preference-request.repository';
import { PrismaDeployIdempotencyRepository } from './infrastructure/database/prisma/repositories/prisma-deploy-idempotency.repository';
import { PrismaFederationJoinRequestRepository } from './infrastructure/database/prisma/repositories/prisma-federation-join-request.repository';
import { PrismaFederationRepository } from './infrastructure/database/prisma/repositories/prisma-federation.repository';
import {
  FederationInvitesController,
  InvitesController,
} from './infrastructure/http/controllers/federation-invites.controller';
import { FederationOnboardingController } from './infrastructure/http/controllers/federation-onboarding.controller';
import { FederationController } from './infrastructure/http/controllers/federation.controller';
import { MeFederationsController } from './infrastructure/http/controllers/me-federations.controller';

const envConfigStub: EnvConfig = {
  getAppPort: jest.fn(),
  getNodeEnv: jest.fn().mockReturnValue('test'),
  getDatabaseUrl: jest.fn().mockReturnValue('postgresql://test'),
  getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
  getAccessTokenExpiresInMs: jest.fn().mockReturnValue(900_000),
  getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
  getWebUrl: jest.fn().mockReturnValue('http://localhost:3000'),
  getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
  getRedisUrl: jest.fn().mockReturnValue(null),
  getCookieSameSite: jest.fn().mockReturnValue('lax'),
  getCookieDomain: jest.fn().mockReturnValue(undefined),
  getCorsOrigins: jest.fn().mockReturnValue(['http://localhost:3000']),
  getTrustProxy: jest.fn().mockReturnValue(0),
};

@Global()
@Module({
  providers: [{ provide: EnvConfig, useValue: envConfigStub }],
  exports: [EnvConfig],
})
class TestEnvModule {}

describe('FederationModule', () => {
  it('compila o módulo e resolve repositórios, casos de uso e controllers', async () => {
    const prismaStub = { $connect: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      imports: [
        TestEnvModule,
        SharedKernelModule,
        SecurityModule.forRoot(),
        AuditModule,
        OutboxModule,
        FederationModule,
      ],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(FederationRepository)).toBeInstanceOf(
      PrismaFederationRepository,
    );
    expect(moduleRef.get(DeployIdempotencyRepository)).toBeInstanceOf(
      PrismaDeployIdempotencyRepository,
    );
    expect(moduleRef.get(DeployFederationUseCase)).toBeInstanceOf(
      DeployFederationUseCase,
    );
    expect(moduleRef.get(ListPublicFederationsUseCase)).toBeInstanceOf(
      ListPublicFederationsUseCase,
    );
    expect(moduleRef.get(ListUserFederationsUseCase)).toBeInstanceOf(
      ListUserFederationsUseCase,
    );
    expect(moduleRef.get(GetFederationDashboardUseCase)).toBeInstanceOf(
      GetFederationDashboardUseCase,
    );
    expect(moduleRef.get(ResolveFederationBySlugUseCase)).toBeInstanceOf(
      ResolveFederationBySlugUseCase,
    );
    expect(moduleRef.get(FederationController)).toBeInstanceOf(
      FederationController,
    );
    expect(moduleRef.get(MeFederationsController)).toBeInstanceOf(
      MeFederationsController,
    );
    expect(moduleRef.get(FederationJoinRequestRepository)).toBeInstanceOf(
      PrismaFederationJoinRequestRepository,
    );
    expect(moduleRef.get(ClubPreferenceRequestRepository)).toBeInstanceOf(
      PrismaClubPreferenceRequestRepository,
    );
    expect(moduleRef.get(ClubChangeRequestRepository)).toBeInstanceOf(
      PrismaClubChangeRequestRepository,
    );
    expect(moduleRef.get(ClubDrawSessionRepository)).toBeInstanceOf(
      PrismaClubDrawSessionRepository,
    );
    expect(moduleRef.get(ActiveDraftSessionCheckerPort)).toBeInstanceOf(
      PrismaActiveDraftSessionCheckerAdapter,
    );
    expect(moduleRef.get(ListFederationInvitesUseCase)).toBeInstanceOf(
      ListFederationInvitesUseCase,
    );
    expect(moduleRef.get(CreateFederationInviteUseCase)).toBeInstanceOf(
      CreateFederationInviteUseCase,
    );
    expect(moduleRef.get(RevokeFederationInviteUseCase)).toBeInstanceOf(
      RevokeFederationInviteUseCase,
    );
    expect(moduleRef.get(RotateFederationInviteUseCase)).toBeInstanceOf(
      RotateFederationInviteUseCase,
    );
    expect(moduleRef.get(PreviewFederationInviteUseCase)).toBeInstanceOf(
      PreviewFederationInviteUseCase,
    );
    expect(moduleRef.get(RedeemFederationInviteUseCase)).toBeInstanceOf(
      RedeemFederationInviteUseCase,
    );
    expect(moduleRef.get(JoinFederationUseCase)).toBeInstanceOf(
      JoinFederationUseCase,
    );
    expect(moduleRef.get(ManageJoinRequestsUseCase)).toBeInstanceOf(
      ManageJoinRequestsUseCase,
    );
    expect(moduleRef.get(GetFederationOnboardingUseCase)).toBeInstanceOf(
      GetFederationOnboardingUseCase,
    );
    expect(moduleRef.get(ClaimClubUseCase)).toBeInstanceOf(ClaimClubUseCase);
    expect(moduleRef.get(ManageWaitlistAndSpectatorUseCase)).toBeInstanceOf(
      ManageWaitlistAndSpectatorUseCase,
    );
    expect(moduleRef.get(ManageClubPreferencesUseCase)).toBeInstanceOf(
      ManageClubPreferencesUseCase,
    );
    expect(moduleRef.get(ManageClubDrawUseCase)).toBeInstanceOf(
      ManageClubDrawUseCase,
    );
    expect(moduleRef.get(ManageClubChangesUseCase)).toBeInstanceOf(
      ManageClubChangesUseCase,
    );
    expect(moduleRef.get(FederationInvitesController)).toBeInstanceOf(
      FederationInvitesController,
    );
    expect(moduleRef.get(InvitesController)).toBeInstanceOf(InvitesController);
    expect(moduleRef.get(FederationOnboardingController)).toBeInstanceOf(
      FederationOnboardingController,
    );

    await moduleRef.close();
  });
});
