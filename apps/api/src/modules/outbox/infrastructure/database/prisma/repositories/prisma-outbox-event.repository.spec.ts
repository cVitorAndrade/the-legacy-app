import { OutboxEvent as PrismaOutboxEvent } from '@repo/database';
import { OutboxEvent } from 'src/modules/outbox/domain/entities/outbox-event.entity';
import { OutboxEventStatus } from 'src/modules/outbox/domain/enums/outbox-event-status.enum';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaOutboxEventRepository } from './prisma-outbox-event.repository';

describe('PrismaOutboxEventRepository', () => {
  const createMock = jest.fn();
  const findManyMock = jest.fn();
  const updateMock = jest.fn();
  const queryRawMock = jest.fn();

  const prismaService = {
    $queryRaw: queryRawMock,
    outboxEvent: {
      create: createMock,
      findMany: findManyMock,
      update: updateMock,
    },
  } as unknown as PrismaService;

  const repository = new PrismaOutboxEventRepository(prismaService);
  const createdAt = new Date('2026-12-06T22:30:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('enfileira evento via prismaService.outboxEvent.create', async () => {
    const event = new OutboxEvent(
      {
        federationId: 'fed-1',
        aggregateType: 'auction',
        aggregateId: 'lot-1',
        eventType: 'AuctionSettled',
        payload: { price: 100 },
        createdAt,
      },
      'outbox-1',
    );
    createMock.mockResolvedValue(undefined);

    await repository.enqueue(event);

    expect(createMock).toHaveBeenCalledWith({
      data: {
        id: 'outbox-1',
        federationId: 'fed-1',
        aggregateType: 'auction',
        aggregateId: 'lot-1',
        eventType: 'AuctionSettled',
        payload: { price: 100 },
        correlationId: null,
        status: OutboxEventStatus.PENDING,
        attempts: 0,
        availableAt: createdAt,
        processedAt: null,
        lastError: null,
        createdAt,
      },
    });
  });

  it('consulta eventos PENDING com availableAt <= now em ordem FIFO (createdAt asc) respeitando limit', async () => {
    const now = new Date('2026-12-06T22:40:00.000Z');
    const rawRow: PrismaOutboxEvent = {
      id: 'outbox-1',
      federationId: 'fed-1',
      aggregateType: 'auction',
      aggregateId: 'lot-1',
      eventType: 'AuctionSettled',
      payload: { price: 100 },
      correlationId: 'corr-1',
      status: OutboxEventStatus.PENDING,
      attempts: 1,
      availableAt: createdAt,
      processedAt: null,
      lastError: 'retry',
      createdAt,
    };
    findManyMock.mockResolvedValue([rawRow]);

    const pending = await repository.findPending({ now, limit: 50 });

    expect(findManyMock).toHaveBeenCalledWith({
      where: {
        status: OutboxEventStatus.PENDING,
        availableAt: { lte: now },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 50,
    });
    expect(pending).toHaveLength(1);
    expect(pending[0]).toBeInstanceOf(OutboxEvent);
    expect(pending[0].id).toBe('outbox-1');
    expect(pending[0].attempts).toBe(1);
  });

  it('atualiza apenas colunas mutáveis de processamento em save() sem sobrescrever payload imutável', async () => {
    const processedAt = new Date('2026-12-06T22:45:00.000Z');
    const event = new OutboxEvent(
      {
        aggregateType: 'auction',
        aggregateId: 'lot-1',
        eventType: 'AuctionSettled',
        payload: { price: 100 },
        createdAt,
      },
      'outbox-1',
    );
    event.markProcessed(processedAt);
    updateMock.mockResolvedValue(undefined);

    await repository.save(event);

    expect(updateMock).toHaveBeenCalledWith({
      where: { id: 'outbox-1' },
      data: {
        status: OutboxEventStatus.PROCESSED,
        attempts: 0,
        availableAt: createdAt,
        processedAt,
        lastError: null,
      },
    });
  });

  it('reivindica eventos PENDING com FOR UPDATE SKIP LOCKED filtrando por eventTypes quando informado', async () => {
    const now = new Date('2026-12-06T22:50:00.000Z');
    queryRawMock.mockResolvedValueOnce([{ id: 'outbox-9' }]);
    findManyMock.mockResolvedValueOnce([
      {
        id: 'outbox-9',
        federationId: 'fed-1',
        aggregateType: 'DraftSession',
        aggregateId: 'sess-1',
        eventType: 'DraftRoomUpdated',
        payload: { sequence: 2 },
        correlationId: null,
        status: OutboxEventStatus.PENDING,
        attempts: 0,
        availableAt: createdAt,
        processedAt: null,
        lastError: null,
        createdAt,
      },
    ]);

    const claimed = await repository.claimPendingForRelay({
      now,
      limit: 10,
      eventTypes: ['DraftRoomUpdated'],
    });

    expect(queryRawMock).toHaveBeenCalledTimes(1);
    expect(claimed).toHaveLength(1);
    expect(claimed[0].id).toBe('outbox-9');

    // Lista vazia de IDs travados -> não chama findMany
    queryRawMock.mockResolvedValueOnce([]);
    const empty = await repository.claimPendingForRelay({ now, limit: 10 });
    expect(empty).toEqual([]);
    expect(findManyMock).toHaveBeenCalledTimes(1);
  });
});
