import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuditModule } from 'src/modules/audit/audit.module';
import { OutboxModule } from 'src/modules/outbox/outbox.module';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SecurityModule } from 'src/shared/infrastructure/http/security.module';
import { RealtimeModule } from 'src/shared/infrastructure/realtime/realtime.module';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { DraftFederationContextPort } from './application/ports/draft-federation-context.port';
import { DraftTimerScheduler } from './application/ports/draft-timer-scheduler.port';
import { DraftRoomOrchestratorService } from './application/services/draft-room-orchestrator.service';
import { DraftStateAssemblerService } from './application/services/draft-state-assembler.service';
import { DraftRoomRepository } from './domain/repositories/draft-room.repository';
import { DraftModule } from './draft.module';
import { PrismaDraftFederationContextAdapter } from './infrastructure/database/prisma/adapters/prisma-draft-federation-context.adapter';
import { PrismaDraftRoomRepository } from './infrastructure/database/prisma/repositories/prisma-draft-room.repository';
import { FederationDraftController } from './infrastructure/http/controllers/federation-draft.controller';
import { BullMqDraftTimerScheduler } from './infrastructure/queues/bullmq-draft-timer.scheduler';
import { DraftGateway } from './infrastructure/ws/draft.gateway';

const envConfigStub: EnvConfig = {
  getAppPort: jest.fn(),
  getNodeEnv: jest.fn().mockReturnValue('test'),
  getDatabaseUrl: jest.fn().mockReturnValue('postgresql://test'),
  getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
  getAccessTokenExpiresInMs: jest.fn().mockReturnValue(900_000),
  getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
  getWebUrl: jest.fn().mockReturnValue('http://localhost:3000'),
  getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
  getRedisUrl: jest.fn().mockReturnValue(null),
  getCookieSameSite: jest.fn().mockReturnValue('lax'),
  getCookieDomain: jest.fn().mockReturnValue(undefined),
  getCorsOrigins: jest.fn().mockReturnValue(['http://localhost:3000']),
  getTrustProxy: jest.fn().mockReturnValue(0),
};

@Global()
@Module({
  providers: [{ provide: EnvConfig, useValue: envConfigStub }],
  exports: [EnvConfig],
})
class TestEnvModule {}

describe('DraftModule', () => {
  it('resolve todo o grafo de DI sem banco real nem Redis', async () => {
    const prismaStub = { $connect: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      imports: [
        TestEnvModule,
        SharedKernelModule,
        SecurityModule.forRoot(),
        AuditModule,
        OutboxModule,
        RealtimeModule,
        DraftModule,
      ],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(DraftRoomRepository)).toBeInstanceOf(
      PrismaDraftRoomRepository,
    );
    expect(moduleRef.get(DraftFederationContextPort)).toBeInstanceOf(
      PrismaDraftFederationContextAdapter,
    );
    expect(moduleRef.get(DraftTimerScheduler)).toBeInstanceOf(
      BullMqDraftTimerScheduler,
    );
    expect(moduleRef.get(DraftStateAssemblerService)).toBeInstanceOf(
      DraftStateAssemblerService,
    );
    expect(moduleRef.get(DraftRoomOrchestratorService)).toBeInstanceOf(
      DraftRoomOrchestratorService,
    );
    expect(moduleRef.get(FederationDraftController)).toBeInstanceOf(
      FederationDraftController,
    );
    expect(moduleRef.get(DraftGateway)).toBeInstanceOf(DraftGateway);

    await moduleRef.close();
  });
});
