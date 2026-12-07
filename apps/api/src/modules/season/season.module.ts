import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { SeasonRepository } from './domain/repositories/season.repository';
import { PrismaSeasonRepository } from './infrastructure/database/prisma/repositories/prisma-season.repository';
import { CreateSeasonUseCase } from './application/use-cases/create-season/create-season.use-case';
import { FindActiveSeasonByFederationUseCase } from './application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { FindActiveSeasonsByFederationsUseCase } from './application/use-cases/find-active-seasons-by-federations/find-active-seasons-by-federations.use-case';

@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: SeasonRepository,
      useClass: PrismaSeasonRepository,
    },
    CreateSeasonUseCase,
    FindActiveSeasonByFederationUseCase,
    FindActiveSeasonsByFederationsUseCase,
  ],
  exports: [
    SeasonRepository,
    CreateSeasonUseCase,
    FindActiveSeasonByFederationUseCase,
    FindActiveSeasonsByFederationsUseCase,
  ],
})
export class SeasonModule {}
