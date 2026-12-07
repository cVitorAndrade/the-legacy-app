import { Test } from '@nestjs/testing';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { PrismaService } from './prisma/prisma.service';
import { PrismaTransactionManagerService } from './prisma/prisma-transaction-manager.service';
import { DatabaseModule } from './database.module';

describe('DatabaseModule', () => {
  it('resolve TransactionManagerService e direciona o Proxy do PrismaService para txHost.tx quando em transação ou para o cliente real fora dela', async () => {
    const realFindUnique = jest.fn().mockResolvedValue({ source: 'real' });
    const txFindUnique = jest.fn().mockResolvedValue({ source: 'tx' });

    const prismaRealStub = {
      $connect: jest.fn(),
      user: { findUnique: realFindUnique },
    };

    const txHostStub: {
      tx: { user: { findUnique: jest.Mock } } | null;
      withTransaction: jest.Mock;
    } = {
      tx: null,
      withTransaction: jest.fn(<T>(work: () => Promise<T>) => work()),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaRealStub)
      .overrideProvider(TransactionHost)
      .useValue(txHostStub)
      .compile();

    const txManager = moduleRef.get(TransactionManagerService);
    const prismaProxy = moduleRef.get(PrismaService);

    expect(txManager).toBeInstanceOf(PrismaTransactionManagerService);

    await prismaProxy.user.findUnique({ where: { id: 'u1' } });
    expect(realFindUnique).toHaveBeenCalledTimes(1);
    expect(txFindUnique).not.toHaveBeenCalled();

    txHostStub.tx = { user: { findUnique: txFindUnique } };
    await prismaProxy.user.findUnique({ where: { id: 'u2' } });
    expect(txFindUnique).toHaveBeenCalledTimes(1);
    expect(realFindUnique).toHaveBeenCalledTimes(1);

    await moduleRef.close();
  });
});
