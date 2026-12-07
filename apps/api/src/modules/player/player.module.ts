import { Module } from '@nestjs/common';
import { PlayerOverallCalculator } from 'src/shared/domain/protocols/player-overall-calculator.protocol';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { ProvisionFederationPlayersUseCase } from './application/use-cases/provision-federation-players/provision-federation-players.use-case';
import { PlayerRepository } from './domain/repositories/player.repository';
import { Pes6PlayerOverallCalculatorAdapter } from './infrastructure/adapters/pes6-player-overall-calculator.adapter';
import { PrismaPlayerRepository } from './infrastructure/database/prisma/repositories/prisma-player.repository';

@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: PlayerRepository,
      useClass: PrismaPlayerRepository,
    },
    {
      provide: PlayerOverallCalculator,
      useClass: Pes6PlayerOverallCalculatorAdapter,
    },
    ProvisionFederationPlayersUseCase,
  ],
  exports: [
    PlayerRepository,
    PlayerOverallCalculator,
    ProvisionFederationPlayersUseCase,
  ],
})
export class PlayerModule {}
