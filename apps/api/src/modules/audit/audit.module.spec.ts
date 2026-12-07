import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { AuditLogRepository } from './domain/repositories/audit-log.repository';
import { PrismaAuditLogRepository } from './infrastructure/database/prisma/repositories/prisma-audit-log.repository';
import { ListFederationAuditLogsUseCase } from './application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import { RecordAuditLogUseCase } from './application/use-cases/record-audit-log/record-audit-log.use-case';
import { AuditModule } from './audit.module';

describe('AuditModule', () => {
  it('compila o módulo e resolve AuditLogRepository e RecordAuditLogUseCase', async () => {
    const prismaStub = { $connect: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      imports: [SharedKernelModule, AuditModule],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(AuditLogRepository)).toBeInstanceOf(
      PrismaAuditLogRepository,
    );
    expect(moduleRef.get(RecordAuditLogUseCase)).toBeInstanceOf(
      RecordAuditLogUseCase,
    );
    expect(moduleRef.get(ListFederationAuditLogsUseCase)).toBeInstanceOf(
      ListFederationAuditLogsUseCase,
    );

    await moduleRef.close();
  });
});
