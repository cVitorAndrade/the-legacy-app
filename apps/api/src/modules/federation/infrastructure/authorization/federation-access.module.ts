import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { PrismaFederationAccessChecker } from './prisma-federation-access-checker.adapter';

@Module({
  imports: [DatabaseModule],
  providers: [PrismaFederationAccessChecker],
  exports: [PrismaFederationAccessChecker],
})
export class FederationAccessModule {}
