import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { PrismaTransactionManagerService } from './prisma-transaction-manager.service';

describe('PrismaTransactionManagerService', () => {
  const withTransactionMock = jest.fn(<T>(work: () => Promise<T>) => work());
  const txHost = {
    withTransaction: withTransactionMock,
  } as unknown as TransactionHost<TransactionalAdapterPrisma>;

  const service = new PrismaTransactionManagerService(txHost);

  beforeEach(() => {
    jest.clearAllMocks();
    withTransactionMock.mockImplementation(<T>(work: () => Promise<T>) =>
      work(),
    );
  });

  it('executa o callback dentro de txHost.withTransaction e retorna o resultado', async () => {
    const result = await service.execute(() => Promise.resolve({ ok: true }));

    expect(withTransactionMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: true });
  });

  it('propaga erros lançados dentro do bloco transacional', async () => {
    await expect(
      service.execute(() => Promise.reject(new Error('tx rollback'))),
    ).rejects.toThrow('tx rollback');
    expect(withTransactionMock).toHaveBeenCalledTimes(1);
  });
});
