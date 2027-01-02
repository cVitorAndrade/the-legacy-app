import { Module } from '@nestjs/common';
import { EnvModule } from './shared/infrastructure/env/env.module';
import { SharedKernelModule } from './shared/infrastructure/shared-kernel.module';
import { DatabaseModule } from './shared/infrastructure/database/database.module';
import { ObservabilityModule } from './shared/infrastructure/observability/observability.module';
import { SecurityModule } from './shared/infrastructure/http/security.module';
import { ThrottlingModule } from './shared/infrastructure/http/throttling/throttling.module';
import { RealtimeModule } from './shared/infrastructure/realtime/realtime.module';
import { AuditModule } from './modules/audit/audit.module';
import { HealthModule } from './modules/health/health.module';
import { OutboxModule } from './modules/outbox/outbox.module';
import { UserModule } from './modules/user/user.module';
import { AuthModule } from './modules/auth/auth.module';
import { OptionFileModule } from './modules/option-file/option-file.module';
import { PlayerModule } from './modules/player/player.module';
import { SeasonModule } from './modules/season/season.module';
import { CompetitionModule } from './modules/competition/competition.module';
import { ClubModule } from './modules/club/club.module';
import { FinanceModule } from './modules/finance/finance.module';
import { SquadModule } from './modules/squad/squad.module';
import { DraftModule } from './modules/draft/draft.module';
import { MatchModule } from './modules/match/match.module';
import { FederationModule } from './modules/federation/federation.module';
import { FederationAccessModule } from './modules/federation/infrastructure/authorization/federation-access.module';
import { PrismaFederationAccessChecker } from './modules/federation/infrastructure/authorization/prisma-federation-access-checker.adapter';

@Module({
  imports: [
    EnvModule.forRoot(),
    SharedKernelModule,
    DatabaseModule,
    ObservabilityModule,
    ThrottlingModule,
    SecurityModule.forRoot({
      imports: [FederationAccessModule],
      federationAccessChecker: PrismaFederationAccessChecker,
    }),
    RealtimeModule,
    HealthModule,
    AuditModule,
    OutboxModule,
    UserModule,
    AuthModule,
    OptionFileModule,
    PlayerModule,
    SeasonModule,
    CompetitionModule,
    ClubModule,
    FinanceModule,
    SquadModule,
    DraftModule,
    MatchModule,
    FederationModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
