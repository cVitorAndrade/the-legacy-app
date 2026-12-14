import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import {
  CountClubsBySeasonsUseCase,
  FindClubsByIdsUseCase,
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
  ListSeasonSquadPayrollUseCase,
} from './application/use-cases/club-queries/club-queries.use-case';
import {
  CloseClubManagerTenureUseCase,
  OpenClubManagerTenureUseCase,
} from './application/use-cases/manage-club-tenure/manage-club-tenure.use-case';
import { ProvisionSeasonClubsUseCase } from './application/use-cases/provision-season-clubs/provision-season-clubs.use-case';
import { UpdateClubEconomyUseCase } from './application/use-cases/update-club-economy/update-club-economy.use-case';
import { ClubManagerTenureRepository } from './domain/repositories/club-manager-tenure.repository';
import { ClubPlayerRepository } from './domain/repositories/club-player.repository';
import { ClubRepository } from './domain/repositories/club.repository';
import { PrismaClubManagerTenureRepository } from './infrastructure/database/prisma/repositories/prisma-club-manager-tenure.repository';
import { PrismaClubPlayerRepository } from './infrastructure/database/prisma/repositories/prisma-club-player.repository';
import { PrismaClubRepository } from './infrastructure/database/prisma/repositories/prisma-club.repository';

@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: ClubRepository,
      useClass: PrismaClubRepository,
    },
    {
      provide: ClubPlayerRepository,
      useClass: PrismaClubPlayerRepository,
    },
    {
      provide: ClubManagerTenureRepository,
      useClass: PrismaClubManagerTenureRepository,
    },
    ProvisionSeasonClubsUseCase,
    ListSeasonClubsUseCase,
    ListSeasonSquadPayrollUseCase,
    FindClubsByIdsUseCase,
    CountClubsBySeasonsUseCase,
    GetClubsRosterStatsUseCase,
    UpdateClubEconomyUseCase,
    OpenClubManagerTenureUseCase,
    CloseClubManagerTenureUseCase,
  ],
  exports: [
    ClubRepository,
    ClubPlayerRepository,
    ClubManagerTenureRepository,
    ProvisionSeasonClubsUseCase,
    ListSeasonClubsUseCase,
    ListSeasonSquadPayrollUseCase,
    FindClubsByIdsUseCase,
    CountClubsBySeasonsUseCase,
    GetClubsRosterStatsUseCase,
    UpdateClubEconomyUseCase,
    OpenClubManagerTenureUseCase,
    CloseClubManagerTenureUseCase,
  ],
})
export class ClubModule {}
