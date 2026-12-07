import { OutboxEvent as PrismaOutboxEvent } from '@repo/database';
import { OutboxEvent } from 'src/modules/outbox/domain/entities/outbox-event.entity';
import { OutboxEventStatus } from 'src/modules/outbox/domain/enums/outbox-event-status.enum';
import { PrismaOutboxEventMapper } from './prisma-outbox-event.mapper';

describe('PrismaOutboxEventMapper', () => {
  const createdAt = new Date('2026-12-06T22:30:00.000Z');
  const availableAt = new Date('2026-12-06T22:35:00.000Z');
  const processedAt = new Date('2026-12-06T22:36:00.000Z');

  it.each([
    OutboxEventStatus.PENDING,
    OutboxEventStatus.PROCESSED,
    OutboxEventStatus.FAILED,
  ])('realiza round-trip fiel para status %s', (status) => {
    const entity = new OutboxEvent(
      {
        federationId: 'fed-1',
        aggregateType: 'auction',
        aggregateId: 'lot-1',
        eventType: 'AuctionSettled',
        payload: { clubId: 'club-1', price: 500 },
        correlationId: 'corr-1',
        status,
        attempts: status === OutboxEventStatus.PENDING ? 0 : 2,
        availableAt,
        processedAt:
          status === OutboxEventStatus.PROCESSED ? processedAt : null,
        lastError: status === OutboxEventStatus.FAILED ? 'Fatal error' : null,
        createdAt,
      },
      'outbox-1',
    );

    const persistence = PrismaOutboxEventMapper.toPersistence(entity);
    expect(persistence).toEqual({
      id: 'outbox-1',
      federationId: 'fed-1',
      aggregateType: 'auction',
      aggregateId: 'lot-1',
      eventType: 'AuctionSettled',
      payload: { clubId: 'club-1', price: 500 },
      correlationId: 'corr-1',
      status,
      attempts: status === OutboxEventStatus.PENDING ? 0 : 2,
      availableAt,
      processedAt: status === OutboxEventStatus.PROCESSED ? processedAt : null,
      lastError: status === OutboxEventStatus.FAILED ? 'Fatal error' : null,
      createdAt,
    });

    const restored = PrismaOutboxEventMapper.toDomain(
      persistence as PrismaOutboxEvent,
    );
    expect(restored).toBeInstanceOf(OutboxEvent);
    expect(PrismaOutboxEventMapper.toPersistence(restored)).toEqual(
      persistence,
    );
  });

  it('lança erro descritivo quando o registro do banco contém status desconhecido', () => {
    const corrupted: PrismaOutboxEvent = {
      id: 'outbox-bad-status',
      federationId: 'fed-1',
      aggregateType: 'auction',
      aggregateId: 'lot-1',
      eventType: 'AuctionSettled',
      payload: { ok: true },
      correlationId: null,
      status: 'UNKNOWN_STATUS',
      attempts: 0,
      availableAt,
      processedAt: null,
      lastError: null,
      createdAt,
    };

    expect(() => PrismaOutboxEventMapper.toDomain(corrupted)).toThrow(
      'Status inválido "UNKNOWN_STATUS" encontrado no evento de outbox "outbox-bad-status".',
    );
  });

  it.each<[string, PrismaOutboxEvent['payload']]>([
    ['null', null],
    ['array', ['a', 'b']],
    ['primitivo string', 'raw-string'],
    ['primitivo numérico', 42],
  ])(
    'lança erro descritivo quando o payload JSON no banco é %s (não-objeto)',
    (_label, payload) => {
      const corrupted: PrismaOutboxEvent = {
        id: 'outbox-bad-payload',
        federationId: 'fed-1',
        aggregateType: 'auction',
        aggregateId: 'lot-1',
        eventType: 'AuctionSettled',
        payload,
        correlationId: null,
        status: OutboxEventStatus.PENDING,
        attempts: 0,
        availableAt,
        processedAt: null,
        lastError: null,
        createdAt,
      };

      expect(() => PrismaOutboxEventMapper.toDomain(corrupted)).toThrow(
        'Payload JSON inválido encontrado no evento de outbox "outbox-bad-payload".',
      );
    },
  );
});
