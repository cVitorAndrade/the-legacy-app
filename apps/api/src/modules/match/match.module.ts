import { Module } from '@nestjs/common';
import { CompetitionModule } from 'src/modules/competition/competition.module';
import { FinanceModule } from 'src/modules/finance/finance.module';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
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

@Module({
  imports: [DatabaseModule, CompetitionModule, FinanceModule],
  controllers: [FederationMatchesController],
  providers: [
    {
      provide: MatchRepository,
      useClass: PrismaMatchRepository,
    },
    {
      provide: MatchConflictRepository,
      useClass: PrismaMatchConflictRepository,
    },
    {
      provide: PlayerSuspensionRepository,
      useClass: PrismaPlayerSuspensionRepository,
    },
    {
      provide: MatchRoundRepository,
      useClass: PrismaMatchRoundRepository,
    },
    {
      provide: MatchFederationReadPort,
      useClass: PrismaMatchFederationReadAdapter,
    },
    {
      provide: MatchTimerScheduler,
      useClass: BullMqMatchTimerScheduler,
    },
    {
      provide: MatchRoundClosedHookPort,
      useClass: NoopMatchRoundClosedHook,
    },
    MatchLifecycleOrchestratorService,
    GetFederationMatchesOverviewUseCase,
    GetMatchDetailUseCase,
    ManageMatchScheduleUseCase,
    SubmitMatchReportUseCase,
    ConfirmMatchReportUseCase,
    OpenMatchConflictUseCase,
    ResolveMatchConflictUseCase,
    ManageConflictEvidenceUseCase,
    ApplyWalkoverUseCase,
    RectifyMatchUseCase,
    ManageCompetitionRoundsUseCase,
  ],
  exports: [
    MatchRepository,
    MatchConflictRepository,
    PlayerSuspensionRepository,
    MatchRoundRepository,
    MatchLifecycleOrchestratorService,
    GetFederationMatchesOverviewUseCase,
    GetMatchDetailUseCase,
    SubmitMatchReportUseCase,
    ConfirmMatchReportUseCase,
    ResolveMatchConflictUseCase,
    ApplyWalkoverUseCase,
    RectifyMatchUseCase,
    ManageCompetitionRoundsUseCase,
  ],
})
export class MatchModule {}
