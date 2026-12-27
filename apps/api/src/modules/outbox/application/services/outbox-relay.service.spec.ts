import { OutboxEvent } from 'src/modules/outbox/domain/entities/outbox-event.entity';
import { OutboxEventStatus } from 'src/modules/outbox/domain/enums/outbox-event-status.enum';
import { OutboxEventRepository } from 'src/modules/outbox/domain/repositories/outbox-event.repository';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { OutboxRelayService } from './outbox-relay.service';

describe('OutboxRelayService (consistencia-e-concorrencia / AUC-RT-01)', () => {
  const NOW = new Date('2026-12-15T12:00:00.000Z');
  const clock: Clock = { now: () => NOW, nowMs: () => NOW.getTime() };
  const nextMock = jest.fn<number, []>().mockReturnValue(0.5);
  const random: Random = {
    next: nextMock,
    nextInt: jest.fn(),
    uuid: jest.fn(),
    createSeeded: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    nextMock.mockReturnValue(0.5);
  });

  it('reivindica item por transação curta (limit: 1) com FOR UPDATE SKIP LOCKED, despacha handler e marca PROCESSED', async () => {
    const txManager: TransactionManagerService = {
      execute: jest.fn(async <T>(cb: () => Promise<T>) => cb()),
    };

    const event = new OutboxEvent(
      {
        federationId: 'fed-1',
        aggregateType: 'DraftSession',
        aggregateId: 'sess-1',
        eventType: 'DraftRoomUpdated',
        payload: { sequence: 5 },
        createdAt: NOW,
      },
      'outbox-1',
    );
    const claimPendingForRelay = jest
      .fn()
      .mockResolvedValueOnce([event])
      .mockResolvedValue([]);
    const save = jest.fn().mockResolvedValue(undefined);
    const repo: jest.Mocked<OutboxEventRepository> = {
      enqueue: jest.fn(),
      findPending: jest.fn(),
      claimPendingForRelay,
      save,
    };

    const relay = new OutboxRelayService(repo, txManager, clock, random);
    const handler = jest.fn();
    relay.registerHandler('DraftRoomUpdated', handler);

    const processed = await relay.flushRegistered();

    expect(processed).toBe(1);
    expect(handler).toHaveBeenCalledWith(event);
    expect(event.status).toBe(OutboxEventStatus.PROCESSED);
    expect(claimPendingForRelay).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 1 }),
    );
    expect(save).toHaveBeenCalledTimes(1);
    relay.onModuleDestroy();
  });

  it('aplica backoff exponencial com jitter determinístico via Random, trata error.message vazio e marca FAILED após MAX_RELAY_ATTEMPTS', async () => {
    const txManager: TransactionManagerService = {
      execute: jest.fn(async <T>(cb: () => Promise<T>) => cb()),
    };

    const emptyErrorEvent = new OutboxEvent(
      {
        federationId: 'fed-1',
        aggregateType: 'DraftSession',
        aggregateId: 'sess-1',
        eventType: 'DraftRoomUpdated',
        payload: { sequence: 6 },
        attempts: 0,
        createdAt: NOW,
      },
      'outbox-2',
    );
    const exhaustedEvent = new OutboxEvent(
      {
        federationId: 'fed-1',
        aggregateType: 'DraftSession',
        aggregateId: 'sess-1',
        eventType: 'DraftRoomUpdated',
        payload: { sequence: 7 },
        attempts: 4,
        createdAt: NOW,
      },
      'outbox-3',
    );
    const repo: jest.Mocked<OutboxEventRepository> = {
      enqueue: jest.fn(),
      findPending: jest.fn(),
      claimPendingForRelay: jest
        .fn()
        .mockResolvedValueOnce([emptyErrorEvent])
        .mockResolvedValueOnce([exhaustedEvent])
        .mockResolvedValue([]),
      save: jest.fn().mockResolvedValue(undefined),
    };

    const relay = new OutboxRelayService(repo, txManager, clock, random);
    relay.registerHandler('DraftRoomUpdated', () => {
      throw new Error('');
    });

    const processed = await relay.flushRegistered();

    expect(processed).toBe(0);
    expect(emptyErrorEvent.status).toBe(OutboxEventStatus.PENDING);
    expect(emptyErrorEvent.attempts).toBe(1);
    expect(emptyErrorEvent.lastError).toBe(
      'Erro desconhecido no processamento do outbox.',
    );
    // nextAttempt=1 => baseDelayMs=2000, maxJitter=500, random=0.5 => jitter=250 => +2250ms
    expect(emptyErrorEvent.availableAt.getTime()).toBe(NOW.getTime() + 2_250);

    expect(exhaustedEvent.status).toBe(OutboxEventStatus.FAILED);
    expect(exhaustedEvent.attempts).toBe(5);
    relay.onModuleDestroy();
  });

  it('aborta handler que excede timeout por item sem derrubar outros eventos do lote', async () => {
    const txManager: TransactionManagerService = {
      execute: jest.fn(async <T>(cb: () => Promise<T>) => cb()),
    };

    const slowEvent = new OutboxEvent(
      {
        federationId: 'fed-1',
        aggregateType: 'DraftSession',
        aggregateId: 'sess-1',
        eventType: 'DraftRoomUpdated',
        payload: { sequence: 1 },
        createdAt: NOW,
      },
      'outbox-slow',
    );
    const fastEvent = new OutboxEvent(
      {
        federationId: 'fed-1',
        aggregateType: 'DraftSession',
        aggregateId: 'sess-1',
        eventType: 'DraftRoomUpdated',
        payload: { sequence: 2 },
        createdAt: NOW,
      },
      'outbox-fast',
    );
    const repo: jest.Mocked<OutboxEventRepository> = {
      enqueue: jest.fn(),
      findPending: jest.fn(),
      claimPendingForRelay: jest
        .fn()
        .mockResolvedValueOnce([slowEvent])
        .mockResolvedValueOnce([fastEvent])
        .mockResolvedValue([]),
      save: jest.fn().mockResolvedValue(undefined),
    };

    const relay = new OutboxRelayService(repo, txManager, clock, random, 20);
    relay.registerHandler('DraftRoomUpdated', async (evt) => {
      if (evt.id === 'outbox-slow') {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    });

    const processed = await relay.flushRegistered();

    expect(processed).toBe(1);
    expect(slowEvent.status).toBe(OutboxEventStatus.PENDING);
    expect(slowEvent.lastError).toContain('Timeout');
    expect(fastEvent.status).toBe(OutboxEventStatus.PROCESSED);
    relay.onModuleDestroy();
  });

  it('AUC-RT-01: re-drena eventos quando flushRegistered é chamado concorrentemente durante outro flush em andamento', async () => {
    const txManager: TransactionManagerService = {
      execute: jest.fn(async <T>(cb: () => Promise<T>) => cb()),
    };

    const event1 = new OutboxEvent(
      {
        federationId: 'fed-1',
        aggregateType: 'DraftSession',
        aggregateId: 'sess-1',
        eventType: 'DraftRoomUpdated',
        payload: { sequence: 10 },
        createdAt: NOW,
      },
      'outbox-10',
    );
    const event2 = new OutboxEvent(
      {
        federationId: 'fed-1',
        aggregateType: 'DraftSession',
        aggregateId: 'sess-1',
        eventType: 'DraftRoomUpdated',
        payload: { sequence: 11 },
        createdAt: NOW,
      },
      'outbox-11',
    );

    let releaseFirstClaim: (() => void) | null = null;
    const claimPendingForRelay = jest
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<OutboxEvent[]>((resolve) => {
            releaseFirstClaim = () => resolve([event1]);
          }),
      )
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([event2])
      .mockResolvedValue([]);

    const repo: jest.Mocked<OutboxEventRepository> = {
      enqueue: jest.fn(),
      findPending: jest.fn(),
      claimPendingForRelay,
      save: jest.fn().mockResolvedValue(undefined),
    };

    const relay = new OutboxRelayService(repo, txManager, clock, random);
    const receivedSequences: number[] = [];
    relay.registerHandler('DraftRoomUpdated', (evt) => {
      receivedSequences.push(Number(evt.payload['sequence']));
    });

    const firstFlush = relay.flushRegistered();
    const concurrentFlush = await relay.flushRegistered();
    expect(concurrentFlush).toBe(0);

    releaseFirstClaim!();
    const totalProcessed = await firstFlush;

    expect(totalProcessed).toBe(2);
    expect(receivedSequences).toEqual([10, 11]);
    relay.onModuleDestroy();
  });
});
