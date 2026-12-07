import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { OutboxEventRepository } from './domain/repositories/outbox-event.repository';
import { PrismaOutboxEventRepository } from './infrastructure/database/prisma/repositories/prisma-outbox-event.repository';
import { EnqueueOutboxEventUseCase } from './application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { OutboxModule } from './outbox.module';

describe('OutboxModule', () => {
  it('compila o módulo e resolve OutboxEventRepository e EnqueueOutboxEventUseCase', async () => {
    const prismaStub = { $connect: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      imports: [SharedKernelModule, OutboxModule],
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

    await moduleRef.close();
  });
});
