import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { OutboxRelayService } from './application/services/outbox-relay.service';
import { OutboxEventRepository } from './domain/repositories/outbox-event.repository';
import { PrismaOutboxEventRepository } from './infrastructure/database/prisma/repositories/prisma-outbox-event.repository';
import { EnqueueOutboxEventUseCase } from './application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { OutboxModule } from './outbox.module';

describe('OutboxModule', () => {
  it('compila o módulo e resolve OutboxEventRepository, EnqueueOutboxEventUseCase e OutboxRelayService', async () => {
    const prismaStub = { $connect: jest.fn() };
    const envStub: Pick<EnvConfig, 'getNodeEnv'> = {
      getNodeEnv: jest.fn().mockReturnValue('test'),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [SharedKernelModule, OutboxModule],
      providers: [{ provide: EnvConfig, useValue: envStub }],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(OutboxEventRepository)).toBeInstanceOf(
      PrismaOutboxEventRepository,
    );
    expect(moduleRef.get(EnqueueOutboxEventUseCase)).toBeInstanceOf(
      EnqueueOutboxEventUseCase,
    );
    expect(moduleRef.get(OutboxRelayService)).toBeInstanceOf(
      OutboxRelayService,
    );

    await moduleRef.close();
  });
});
