import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { ListSeasonCompetitionsUseCase } from './application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { ListSeasonsCompetitionsUseCase } from './application/use-cases/list-seasons-competitions/list-seasons-competitions.use-case';
import { ProvisionSeasonCompetitionsUseCase } from './application/use-cases/provision-season-competitions/provision-season-competitions.use-case';
import { CompetitionRepository } from './domain/repositories/competition.repository';
import { PrismaCompetitionRepository } from './infrastructure/database/prisma/repositories/prisma-competition.repository';

@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: CompetitionRepository,
      useClass: PrismaCompetitionRepository,
    },
    ProvisionSeasonCompetitionsUseCase,
    ListSeasonCompetitionsUseCase,
    ListSeasonsCompetitionsUseCase,
  ],
  exports: [
    CompetitionRepository,
    ProvisionSeasonCompetitionsUseCase,
    ListSeasonCompetitionsUseCase,
    ListSeasonsCompetitionsUseCase,
  ],
})
export class CompetitionModule {}
