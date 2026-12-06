import { DomainError } from 'src/shared/domain/errors/domain.error';
import { OutboxEvent } from './outbox-event.entity';
import { OutboxEventStatus } from '../enums/outbox-event-status.enum';

describe('OutboxEvent (Domain Entity)', () => {
  const baseDate = new Date('2026-12-06T22:30:00.000Z');

  it('transita PENDING -> retry -> PROCESSED e bloqueia mutações após estado terminal', () => {
    const event = new OutboxEvent({
      aggregateType: 'auction',
      aggregateId: 'lot-1',
      eventType: 'AuctionSettled',
      payload: { winnerClubId: 'club-1' },
      createdAt: baseDate,
    });

    const retryAt = new Date('2026-12-06T22:31:00.000Z');
    event.markFailed('Timeout temporário', retryAt);
    expect(event.status).toBe(OutboxEventStatus.PENDING);
    expect(event.attempts).toBe(1);
    expect(event.availableAt).toBe(retryAt);

    const processedAt = new Date('2026-12-06T22:32:00.000Z');
    event.markProcessed(processedAt);
    expect(event.status).toBe(OutboxEventStatus.PROCESSED);
    expect(event.processedAt).toBe(processedAt);
    expect(event.lastError).toBeNull();

    expect(() => event.markFailed('Erro tardio')).toThrow(DomainError);
    expect(() => event.markProcessed(new Date())).toThrow(DomainError);
  });

  it('marca FAILED terminal quando sem retryAt e rejeita tentativas negativas', () => {
    const event = new OutboxEvent({
      aggregateType: 'auction',
      aggregateId: 'lot-1',
      eventType: 'AuctionSettled',
      payload: {},
      createdAt: baseDate,
    });

    event.markFailed('Erro permanente');
    expect(event.status).toBe(OutboxEventStatus.FAILED);
    expect(event.attempts).toBe(1);
    expect(() => event.markProcessed(new Date())).toThrow(DomainError);

    expect(
      () =>
        new OutboxEvent({
          aggregateType: 'auction',
          aggregateId: 'lot-1',
          eventType: 'AuctionSettled',
          payload: {},
          attempts: -1,
        }),
    ).toThrow(DomainError);
  });
});
