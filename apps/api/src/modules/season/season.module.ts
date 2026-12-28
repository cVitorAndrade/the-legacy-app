import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { SeasonRepository } from './domain/repositories/season.repository';
import { PrismaSeasonRepository } from './infrastructure/database/prisma/repositories/prisma-season.repository';
import { CreateSeasonUseCase } from './application/use-cases/create-season/create-season.use-case';
import { FindActiveSeasonByFederationUseCase } from './application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { FindActiveSeasonsByFederationsUseCase } from './application/use-cases/find-active-seasons-by-federations/find-active-seasons-by-federations.use-case';
import { ListFederationSeasonsUseCase } from './application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { UpdateSeasonConfigsUseCase } from './application/use-cases/update-season-configs/update-season-configs.use-case';

@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: SeasonRepository,
      useClass: PrismaSeasonRepository,
    },
    CreateSeasonUseCase,
    UpdateSeasonConfigsUseCase,
    FindActiveSeasonByFederationUseCase,
    FindActiveSeasonsByFederationsUseCase,
    ListFederationSeasonsUseCase,
  ],
  exports: [
    SeasonRepository,
    CreateSeasonUseCase,
    UpdateSeasonConfigsUseCase,
    FindActiveSeasonByFederationUseCase,
    FindActiveSeasonsByFederationsUseCase,
    ListFederationSeasonsUseCase,
  ],
})
export class SeasonModule {}
