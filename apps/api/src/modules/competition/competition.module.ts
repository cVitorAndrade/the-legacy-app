import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { CompetitionFederationReadPort } from './application/ports/competition-federation-read.port';
import { AdvanceCompetitionKnockoutStageUseCase } from './application/use-cases/advance-competition-knockout-stage/advance-competition-knockout-stage.use-case';
import { CompleteCompetitionStageUseCase } from './application/use-cases/complete-competition-stage/complete-competition-stage.use-case';
import { DrawCompetitionParticipantsUseCase } from './application/use-cases/draw-competition-participants/draw-competition-participants.use-case';
import { GetCompetitionRankingUseCase } from './application/use-cases/get-competition-ranking/get-competition-ranking.use-case';
import { GetCompetitionStandingsUseCase } from './application/use-cases/get-competition-standings/get-competition-standings.use-case';
import { GetFederationStandingsOverviewUseCase } from './application/use-cases/get-federation-standings-overview/get-federation-standings-overview.use-case';
import { GetSeasonDashboardStandingsUseCase } from './application/use-cases/get-season-dashboard-standings/get-season-dashboard-standings.use-case';
import { InitializeSeasonLeagueFixturesUseCase } from './application/use-cases/initialize-season-league-fixtures/initialize-season-league-fixtures.use-case';
import { ListSeasonCompetitionsUseCase } from './application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { ListSeasonsCompetitionsUseCase } from './application/use-cases/list-seasons-competitions/list-seasons-competitions.use-case';
import { ProvisionSeasonCompetitionsUseCase } from './application/use-cases/provision-season-competitions/provision-season-competitions.use-case';
import { RecalculateStageStandingsUseCase } from './application/use-cases/recalculate-stage-standings/recalculate-stage-standings.use-case';
import { SetCompetitionParticipantsUseCase } from './application/use-cases/set-competition-participants/set-competition-participants.use-case';
import { StartCompetitionUseCase } from './application/use-cases/start-competition/start-competition.use-case';
import { SyncKnockoutTieOutcomeUseCase } from './application/use-cases/sync-knockout-tie-outcome/sync-knockout-tie-outcome.use-case';
import { CompetitionStandingsRepository } from './domain/repositories/competition-standings.repository';
import { CompetitionRepository } from './domain/repositories/competition.repository';
import { PrismaCompetitionFederationReadAdapter } from './infrastructure/database/prisma/adapters/prisma-competition-federation-read.adapter';
import { PrismaCompetitionStandingsRepository } from './infrastructure/database/prisma/repositories/prisma-competition-standings.repository';
import { PrismaCompetitionRepository } from './infrastructure/database/prisma/repositories/prisma-competition.repository';
import { FederationStandingsController } from './infrastructure/http/controllers/federation-standings.controller';

@Module({
  imports: [DatabaseModule],
  controllers: [FederationStandingsController],
  providers: [
    {
      provide: CompetitionRepository,
      useClass: PrismaCompetitionRepository,
    },
    {
      provide: CompetitionStandingsRepository,
      useClass: PrismaCompetitionStandingsRepository,
    },
    {
      provide: CompetitionFederationReadPort,
      useClass: PrismaCompetitionFederationReadAdapter,
    },
    ProvisionSeasonCompetitionsUseCase,
    ListSeasonCompetitionsUseCase,
    ListSeasonsCompetitionsUseCase,
    InitializeSeasonLeagueFixturesUseCase,
    GetCompetitionStandingsUseCase,
    GetFederationStandingsOverviewUseCase,
    GetCompetitionRankingUseCase,
    SetCompetitionParticipantsUseCase,
    DrawCompetitionParticipantsUseCase,
    StartCompetitionUseCase,
    RecalculateStageStandingsUseCase,
    AdvanceCompetitionKnockoutStageUseCase,
    CompleteCompetitionStageUseCase,
    SyncKnockoutTieOutcomeUseCase,
    GetSeasonDashboardStandingsUseCase,
  ],
  exports: [
    CompetitionRepository,
    CompetitionStandingsRepository,
    ProvisionSeasonCompetitionsUseCase,
    ListSeasonCompetitionsUseCase,
    ListSeasonsCompetitionsUseCase,
    InitializeSeasonLeagueFixturesUseCase,
    GetCompetitionStandingsUseCase,
    GetFederationStandingsOverviewUseCase,
    GetCompetitionRankingUseCase,
    SetCompetitionParticipantsUseCase,
    DrawCompetitionParticipantsUseCase,
    StartCompetitionUseCase,
    RecalculateStageStandingsUseCase,
    AdvanceCompetitionKnockoutStageUseCase,
    CompleteCompetitionStageUseCase,
    SyncKnockoutTieOutcomeUseCase,
    GetSeasonDashboardStandingsUseCase,
  ],
})
export class CompetitionModule {}
