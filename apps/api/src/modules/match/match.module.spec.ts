import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FederationAccessChecker } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { MatchFederationReadPort } from './application/ports/match-federation-read.port';
import {
  MatchRoundClosedHookPort,
  NoopMatchRoundClosedHook,
} from './application/ports/match-round-closed-hook.port';
import { MatchTimerScheduler } from './application/ports/match-timer-scheduler.port';
import { MatchLifecycleOrchestratorService } from './application/services/match-lifecycle-orchestrator.service';
import { ApplyWalkoverUseCase } from './application/use-cases/apply-walkover/apply-walkover.use-case';
import { ConfirmMatchReportUseCase } from './application/use-cases/confirm-match-report/confirm-match-report.use-case';
import { GetFederationMatchesOverviewUseCase } from './application/use-cases/get-federation-matches-overview/get-federation-matches-overview.use-case';
import { GetMatchDetailUseCase } from './application/use-cases/get-match-detail/get-match-detail.use-case';
import { ManageCompetitionRoundsUseCase } from './application/use-cases/manage-competition-rounds/manage-competition-rounds.use-case';
import { ManageConflictEvidenceUseCase } from './application/use-cases/manage-conflict-evidence/manage-conflict-evidence.use-case';
import { ManageMatchScheduleUseCase } from './application/use-cases/manage-match-schedule/manage-match-schedule.use-case';
import { OpenMatchConflictUseCase } from './application/use-cases/open-match-conflict/open-match-conflict.use-case';
import { RectifyMatchUseCase } from './application/use-cases/rectify-match/rectify-match.use-case';
import { ResolveMatchConflictUseCase } from './application/use-cases/resolve-match-conflict/resolve-match-conflict.use-case';
import { SubmitMatchReportUseCase } from './application/use-cases/submit-match-report/submit-match-report.use-case';
import {
  MatchConflictRepository,
  MatchRepository,
  MatchRoundRepository,
  PlayerSuspensionRepository,
} from './domain/repositories/match.repository';
import { PrismaMatchFederationReadAdapter } from './infrastructure/database/prisma/adapters/prisma-match-federation-read.adapter';
import {
  PrismaMatchConflictRepository,
  PrismaMatchRepository,
  PrismaMatchRoundRepository,
  PrismaPlayerSuspensionRepository,
} from './infrastructure/database/prisma/repositories/prisma-match.repository';
import { FederationMatchesController } from './infrastructure/http/controllers/federation-matches.controller';
import { BullMqMatchTimerScheduler } from './infrastructure/queues/bullmq-match-timer.scheduler';
import { MatchModule } from './match.module';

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
      provide: ListFederationAuditLogsUseCase,
      useValue: { execute: jest.fn() },
    },
    {
      provide: EnqueueOutboxEventUseCase,
      useValue: { execute: jest.fn() },
    },
    {
      provide: FederationAccessChecker,
      useValue: { checkAccess: jest.fn() },
    },
  ],
  exports: [
    EnvConfig,
    RecordAuditLogUseCase,
    ListFederationAuditLogsUseCase,
    EnqueueOutboxEventUseCase,
    FederationAccessChecker,
  ],
})
class TestGlobalModule {}

describe('MatchModule', () => {
  it('resolve todos os repositórios, adapters, scheduler, orchestrator, 11 use cases e FederationMatchesController sem banco ou Redis real', async () => {
    const prismaStub = { $connect: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      imports: [TestGlobalModule, SharedKernelModule, MatchModule],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(MatchRepository)).toBeInstanceOf(
      PrismaMatchRepository,
    );
    expect(moduleRef.get(MatchConflictRepository)).toBeInstanceOf(
      PrismaMatchConflictRepository,
    );
    expect(moduleRef.get(PlayerSuspensionRepository)).toBeInstanceOf(
      PrismaPlayerSuspensionRepository,
    );
    expect(moduleRef.get(MatchRoundRepository)).toBeInstanceOf(
      PrismaMatchRoundRepository,
    );
    expect(moduleRef.get(MatchFederationReadPort)).toBeInstanceOf(
      PrismaMatchFederationReadAdapter,
    );
    expect(moduleRef.get(MatchTimerScheduler)).toBeInstanceOf(
      BullMqMatchTimerScheduler,
    );
    expect(moduleRef.get(MatchRoundClosedHookPort)).toBeInstanceOf(
      NoopMatchRoundClosedHook,
    );
    expect(moduleRef.get(MatchLifecycleOrchestratorService)).toBeInstanceOf(
      MatchLifecycleOrchestratorService,
    );
    expect(moduleRef.get(GetFederationMatchesOverviewUseCase)).toBeInstanceOf(
      GetFederationMatchesOverviewUseCase,
    );
    expect(moduleRef.get(GetMatchDetailUseCase)).toBeInstanceOf(
      GetMatchDetailUseCase,
    );
    expect(moduleRef.get(ManageMatchScheduleUseCase)).toBeInstanceOf(
      ManageMatchScheduleUseCase,
    );
    expect(moduleRef.get(SubmitMatchReportUseCase)).toBeInstanceOf(
      SubmitMatchReportUseCase,
    );
    expect(moduleRef.get(ConfirmMatchReportUseCase)).toBeInstanceOf(
      ConfirmMatchReportUseCase,
    );
    expect(moduleRef.get(OpenMatchConflictUseCase)).toBeInstanceOf(
      OpenMatchConflictUseCase,
    );
    expect(moduleRef.get(ResolveMatchConflictUseCase)).toBeInstanceOf(
      ResolveMatchConflictUseCase,
    );
    expect(moduleRef.get(ManageConflictEvidenceUseCase)).toBeInstanceOf(
      ManageConflictEvidenceUseCase,
    );
    expect(moduleRef.get(ApplyWalkoverUseCase)).toBeInstanceOf(
      ApplyWalkoverUseCase,
    );
    expect(moduleRef.get(RectifyMatchUseCase)).toBeInstanceOf(
      RectifyMatchUseCase,
    );
    expect(moduleRef.get(ManageCompetitionRoundsUseCase)).toBeInstanceOf(
      ManageCompetitionRoundsUseCase,
    );
    expect(moduleRef.get(FederationMatchesController)).toBeInstanceOf(
      FederationMatchesController,
    );

    await moduleRef.close();
  });
});
