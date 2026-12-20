import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { OutboxRelayService } from './application/services/outbox-relay.service';
import { OutboxEventRepository } from './domain/repositories/outbox-event.repository';
import { PrismaOutboxEventRepository } from './infrastructure/database/prisma/repositories/prisma-outbox-event.repository';
import { EnqueueOutboxEventUseCase } from './application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { OutboxModule } from './outbox.module';

function makeGlobalEnvModule(nodeEnv: string) {
  const envStub: Pick<EnvConfig, 'getNodeEnv'> = {
    getNodeEnv: jest.fn().mockReturnValue(nodeEnv),
  };

  @Global()
  @Module({
    providers: [{ provide: EnvConfig, useValue: envStub }],
    exports: [EnvConfig],
  })
  class TestEnvModule {}

  return TestEnvModule;
}

describe('OutboxModule', () => {
  it('compila o módulo, resolve providers e não inicia polling em NODE_ENV=test', async () => {
    const prismaStub = { $connect: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      imports: [makeGlobalEnvModule('test'), SharedKernelModule, OutboxModule],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    const relay = moduleRef.get(OutboxRelayService);
    const startPollingSpy = jest.spyOn(relay, 'startSafetyPolling');

    await moduleRef.init();

    expect(moduleRef.get(OutboxEventRepository)).toBeInstanceOf(
      PrismaOutboxEventRepository,
    );
    expect(moduleRef.get(EnqueueOutboxEventUseCase)).toBeInstanceOf(
      EnqueueOutboxEventUseCase,
    );
    expect(relay).toBeInstanceOf(OutboxRelayService);
    expect(startPollingSpy).not.toHaveBeenCalled();

    await moduleRef.close();
  });

  it('inicia safety polling em onApplicationBootstrap fora de test e encerra em beforeApplicationShutdown', async () => {
    const prismaStub = { $connect: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      imports: [
        makeGlobalEnvModule('development'),
        SharedKernelModule,
        OutboxModule,
      ],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    const relay = moduleRef.get(OutboxRelayService);
    const startPollingSpy = jest.spyOn(relay, 'startSafetyPolling');
    const shutdownSpy = jest.spyOn(relay, 'beforeApplicationShutdown');

    await moduleRef.init();
    expect(startPollingSpy).toHaveBeenCalledWith(3_000);

    await moduleRef.close();
    expect(shutdownSpy).toHaveBeenCalledTimes(1);
  });
});
