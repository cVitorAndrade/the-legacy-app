import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { AuditLogRepository } from './domain/repositories/audit-log.repository';
import { PrismaAuditLogRepository } from './infrastructure/database/prisma/repositories/prisma-audit-log.repository';
import { RecordAuditLogUseCase } from './application/use-cases/record-audit-log/record-audit-log.use-case';
import { ListFederationAuditLogsUseCase } from './application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';

@Global()
@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: AuditLogRepository,
      useClass: PrismaAuditLogRepository,
    },
    RecordAuditLogUseCase,
    ListFederationAuditLogsUseCase,
  ],
  exports: [RecordAuditLogUseCase, ListFederationAuditLogsUseCase],
})
export class AuditModule {}
