import { Logger } from '@nestjs/common';
import type { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaDatabaseHealthIndicator } from './prisma-database-health.indicator';

describe('PrismaDatabaseHealthIndicator', () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('retorna up quando SELECT 1 no PostgreSQL completa com sucesso', async () => {
    const queryRaw = jest.fn().mockResolvedValue([{ '?column?': 1 }]);
    const prisma = { $queryRaw: queryRaw } as unknown as PrismaService;
    const sut = new PrismaDatabaseHealthIndicator(prisma, 500);

    const status = await sut.check();

    expect(status).toBe('up');
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('retorna down quando SELECT 1 rejeita com erro de conexão sem vazar credenciais no log', async () => {
    const queryRaw = jest
      .fn()
      .mockRejectedValue(new Error('ECONNREFUSED postgresql://secret'));
    const prisma = { $queryRaw: queryRaw } as unknown as PrismaService;
    const sut = new PrismaDatabaseHealthIndicator(prisma, 500);

    const status = await sut.check();

    expect(status).toBe('down');
    expect(warnSpy).toHaveBeenCalledWith({
      msg: 'Healthcheck PostgreSQL falhou',
      reason: 'Error',
    });
  });

  it('retorna down e registra DatabaseHealthTimeoutError quando SELECT 1 excede o timeout configurado', async () => {
    let resolvePending: (() => void) | undefined;
    const queryRaw = jest.fn(
      () =>
        new Promise((resolve) => {
          resolvePending = () => resolve([]);
        }),
    );
    const prisma = { $queryRaw: queryRaw } as unknown as PrismaService;
    const sut = new PrismaDatabaseHealthIndicator(prisma, 25);

    const status = await sut.check();
    resolvePending?.();

    expect(status).toBe('down');
    expect(warnSpy).toHaveBeenCalledWith({
      msg: 'Healthcheck PostgreSQL falhou',
      reason: 'DatabaseHealthTimeoutError',
    });
  });
});
