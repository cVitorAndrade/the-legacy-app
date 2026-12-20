import { OutboxEvent } from 'src/modules/outbox/domain/entities/outbox-event.entity';
import { OutboxEventStatus } from 'src/modules/outbox/domain/enums/outbox-event-status.enum';
import { OutboxEventRepository } from 'src/modules/outbox/domain/repositories/outbox-event.repository';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { OutboxRelayService } from './outbox-relay.service';

describe('OutboxRelayService (consistencia-e-concorrencia / AUC-RT-01)', () => {
  const NOW = new Date('2026-12-15T12:00:00.000Z');
  const clock: Clock = { now: () => NOW, nowMs: () => NOW.getTime() };
  const txManager: TransactionManagerService = {
    execute: jest.fn(async <T>(cb: () => Promise<T>) => cb()),
  };

  it('reivindica eventos registrados com FOR UPDATE SKIP LOCKED, despacha handler e marca PROCESSED', async () => {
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
    const repo: jest.Mocked<OutboxEventRepository> = {
      enqueue: jest.fn(),
      findPending: jest.fn(),
      claimPendingForRelay: jest.fn().mockResolvedValue([event]),
      save: jest.fn().mockResolvedValue(undefined),
    };

    const relay = new OutboxRelayService(repo, txManager, clock);
    const handler = jest.fn();
    relay.registerHandler('DraftRoomUpdated', handler);

    const processed = await relay.flushRegistered();

    expect(processed).toBe(1);
    expect(handler).toHaveBeenCalledWith(event);
    expect(event.status).toBe(OutboxEventStatus.PROCESSED);
    expect(repo.save.mock.calls).toHaveLength(1);
    relay.onModuleDestroy();
  });

  it('agenda retry exponencial em erro transitório e marca FAILED após exceder MAX_RELAY_ATTEMPTS', async () => {
    const transientEvent = new OutboxEvent(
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
        .mockResolvedValue([transientEvent, exhaustedEvent]),
      save: jest.fn().mockResolvedValue(undefined),
    };

    const relay = new OutboxRelayService(repo, txManager, clock);
    relay.registerHandler('DraftRoomUpdated', () => {
      throw new Error('broker offline');
    });

    const processed = await relay.flushRegistered();

    expect(processed).toBe(0);
    expect(transientEvent.status).toBe(OutboxEventStatus.PENDING);
    expect(transientEvent.attempts).toBe(1);
    expect(transientEvent.availableAt.getTime()).toBeGreaterThan(NOW.getTime());

    expect(exhaustedEvent.status).toBe(OutboxEventStatus.FAILED);
    expect(exhaustedEvent.attempts).toBe(5);
    relay.onModuleDestroy();
  });

  it('AUC-RT-01: re-drena eventos quando flushRegistered é chamado concorrentemente durante outro flush em andamento', async () => {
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
      .mockResolvedValueOnce([event2])
      .mockResolvedValue([]);

    const repo: jest.Mocked<OutboxEventRepository> = {
      enqueue: jest.fn(),
      findPending: jest.fn(),
      claimPendingForRelay,
      save: jest.fn().mockResolvedValue(undefined),
    };

    const relay = new OutboxRelayService(repo, txManager, clock);
    const receivedSequences: number[] = [];
    relay.registerHandler('DraftRoomUpdated', (evt) => {
      receivedSequences.push(Number(evt.payload['sequence']));
    });

    const firstFlush = relay.flushRegistered();
    // Segunda chamada enquanto a primeira ainda está em andamento
    const concurrentFlush = await relay.flushRegistered();
    expect(concurrentFlush).toBe(0);

    releaseFirstClaim!();
    const totalProcessed = await firstFlush;

    expect(totalProcessed).toBe(2);
    expect(receivedSequences).toEqual([10, 11]);
    expect(claimPendingForRelay).toHaveBeenCalledTimes(2);
    relay.onModuleDestroy();
  });
});
