import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { FederationAccessChecker } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { CompetitionFederationReadPort } from './application/ports/competition-federation-read.port';
import { AdvanceCompetitionKnockoutStageUseCase } from './application/use-cases/advance-competition-knockout-stage/advance-competition-knockout-stage.use-case';
import { CompleteCompetitionStageUseCase } from './application/use-cases/complete-competition-stage/complete-competition-stage.use-case';
import { DrawCompetitionParticipantsUseCase } from './application/use-cases/draw-competition-participants/draw-competition-participants.use-case';
import { GetCompetitionRankingUseCase } from './application/use-cases/get-competition-ranking/get-competition-ranking.use-case';
import { GetCompetitionStandingsUseCase } from './application/use-cases/get-competition-standings/get-competition-standings.use-case';
import { GetFederationStandingsOverviewUseCase } from './application/use-cases/get-federation-standings-overview/get-federation-standings-overview.use-case';
import { GetSeasonDashboardStandingsUseCase } from './application/use-cases/get-season-dashboard-standings/get-season-dashboard-standings.use-case';
import { InitializeSeasonLeagueFixturesUseCase } from './application/use-cases/initialize-season-league-fixtures/initialize-season-league-fixtures.use-case';
import { ProvisionSeasonCompetitionsUseCase } from './application/use-cases/provision-season-competitions/provision-season-competitions.use-case';
import { RecalculateStageStandingsUseCase } from './application/use-cases/recalculate-stage-standings/recalculate-stage-standings.use-case';
import { SetCompetitionParticipantsUseCase } from './application/use-cases/set-competition-participants/set-competition-participants.use-case';
import { StartCompetitionUseCase } from './application/use-cases/start-competition/start-competition.use-case';
import { SyncKnockoutTieOutcomeUseCase } from './application/use-cases/sync-knockout-tie-outcome/sync-knockout-tie-outcome.use-case';
import { CompetitionModule } from './competition.module';
import { CompetitionStandingsRepository } from './domain/repositories/competition-standings.repository';
import { CompetitionRepository } from './domain/repositories/competition.repository';
import { PrismaCompetitionFederationReadAdapter } from './infrastructure/database/prisma/adapters/prisma-competition-federation-read.adapter';
import { PrismaCompetitionStandingsRepository } from './infrastructure/database/prisma/repositories/prisma-competition-standings.repository';
import { PrismaCompetitionRepository } from './infrastructure/database/prisma/repositories/prisma-competition.repository';
import { FederationStandingsController } from './infrastructure/http/controllers/federation-standings.controller';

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
  providers: [
    { provide: EnvConfig, useValue: envConfigStub },
    {
      provide: RecordAuditLogUseCase,
      useValue: { execute: jest.fn() },
    },
    {
      provide: FederationAccessChecker,
      useValue: { checkAccess: jest.fn() },
    },
  ],
  exports: [EnvConfig, RecordAuditLogUseCase, FederationAccessChecker],
})
class TestEnvModule {}

describe('CompetitionModule', () => {
  it('resolve todos os repositórios, adapters, use cases e FederationStandingsController', async () => {
    const prismaStub = { $connect: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      imports: [TestEnvModule, SharedKernelModule, CompetitionModule],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(CompetitionRepository)).toBeInstanceOf(
      PrismaCompetitionRepository,
    );
    expect(moduleRef.get(CompetitionStandingsRepository)).toBeInstanceOf(
      PrismaCompetitionStandingsRepository,
    );
    expect(moduleRef.get(CompetitionFederationReadPort)).toBeInstanceOf(
      PrismaCompetitionFederationReadAdapter,
    );
    expect(moduleRef.get(ProvisionSeasonCompetitionsUseCase)).toBeInstanceOf(
      ProvisionSeasonCompetitionsUseCase,
    );
    expect(moduleRef.get(InitializeSeasonLeagueFixturesUseCase)).toBeInstanceOf(
      InitializeSeasonLeagueFixturesUseCase,
    );
    expect(moduleRef.get(GetCompetitionStandingsUseCase)).toBeInstanceOf(
      GetCompetitionStandingsUseCase,
    );
    expect(moduleRef.get(GetFederationStandingsOverviewUseCase)).toBeInstanceOf(
      GetFederationStandingsOverviewUseCase,
    );
    expect(moduleRef.get(GetCompetitionRankingUseCase)).toBeInstanceOf(
      GetCompetitionRankingUseCase,
    );
    expect(moduleRef.get(SetCompetitionParticipantsUseCase)).toBeInstanceOf(
      SetCompetitionParticipantsUseCase,
    );
    expect(moduleRef.get(DrawCompetitionParticipantsUseCase)).toBeInstanceOf(
      DrawCompetitionParticipantsUseCase,
    );
    expect(moduleRef.get(StartCompetitionUseCase)).toBeInstanceOf(
      StartCompetitionUseCase,
    );
    expect(moduleRef.get(RecalculateStageStandingsUseCase)).toBeInstanceOf(
      RecalculateStageStandingsUseCase,
    );
    expect(
      moduleRef.get(AdvanceCompetitionKnockoutStageUseCase),
    ).toBeInstanceOf(AdvanceCompetitionKnockoutStageUseCase);
    expect(moduleRef.get(CompleteCompetitionStageUseCase)).toBeInstanceOf(
      CompleteCompetitionStageUseCase,
    );
    expect(moduleRef.get(SyncKnockoutTieOutcomeUseCase)).toBeInstanceOf(
      SyncKnockoutTieOutcomeUseCase,
    );
    expect(moduleRef.get(GetSeasonDashboardStandingsUseCase)).toBeInstanceOf(
      GetSeasonDashboardStandingsUseCase,
    );
    expect(moduleRef.get(FederationStandingsController)).toBeInstanceOf(
      FederationStandingsController,
    );

    await moduleRef.close();
  });
});
