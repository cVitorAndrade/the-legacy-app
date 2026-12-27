import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { IdentityRepository } from './domain/repositories/identity.repository';
import { PrismaIdentityRepository } from './infrastructure/database/prisma/repositories/prisma-identity.repository';
import { CreateIdentityUseCase } from './application/use-cases/create-identity/create-identity.use-case';
import { FindIdentityByProviderAndUserIdUseCase } from './application/use-cases/find-identity-by-provider-and-user-id/find-identity-by-provider-and-user-id.use-case';
import { IdentityModule } from './identity.module';

describe('IdentityModule', () => {
  it('compila o módulo e resolve repositório e casos de uso exportados', async () => {
    const prismaStub = { $connect: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      imports: [SharedKernelModule, IdentityModule],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(IdentityRepository)).toBeInstanceOf(
      PrismaIdentityRepository,
    );
    expect(moduleRef.get(CreateIdentityUseCase)).toBeInstanceOf(
      CreateIdentityUseCase,
    );
    expect(
      moduleRef.get(FindIdentityByProviderAndUserIdUseCase),
    ).toBeInstanceOf(FindIdentityByProviderAndUserIdUseCase);

    await moduleRef.close();
  });
});
