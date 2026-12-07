import { DomainError } from 'src/shared/domain/errors/domain.error';
import { OutboxEvent } from './outbox-event.entity';
import { OutboxEventStatus } from '../enums/outbox-event-status.enum';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('OutboxEvent (Domain Entity)', () => {
  const baseDate = new Date('2026-12-06T22:30:00.000Z');

  it('inicializa com defaults válidos, faz trim em campos e normaliza opcionais vazios para null', () => {
    const event = new OutboxEvent({
      federationId: '  fed-1  ',
      aggregateType: ' auction ',
      aggregateId: ' lot-1 ',
      eventType: ' AuctionSettled ',
      payload: { winnerClubId: 'club-1' },
      correlationId: '   ',
      createdAt: baseDate,
    });

    expect(event.id).toMatch(UUID_V4_REGEX);
    expect(event.federationId).toBe('fed-1');
    expect(event.aggregateType).toBe('auction');
    expect(event.aggregateId).toBe('lot-1');
    expect(event.eventType).toBe('AuctionSettled');
    expect(event.payload).toEqual({ winnerClubId: 'club-1' });
    expect(event.correlationId).toBeNull();
    expect(event.status).toBe(OutboxEventStatus.PENDING);
    expect(event.attempts).toBe(0);
    expect(event.availableAt).toBe(baseDate);
    expect(event.processedAt).toBeNull();
    expect(event.lastError).toBeNull();
    expect(event.createdAt).toBe(baseDate);
  });

  it('usa timestamp atual como default para createdAt e availableAt quando omitidos', () => {
    const event = new OutboxEvent({
      aggregateType: 'federation',
      aggregateId: 'fed-1',
      eventType: 'FederationCreated',
      payload: { name: 'Master League' },
    });

    expect(event.createdAt).toBeInstanceOf(Date);
    expect(event.availableAt).toBe(event.createdAt);
    expect(event.federationId).toBeNull();
  });

  it('transita PENDING -> retry -> PROCESSED e bloqueia mutações após estado terminal', () => {
    const event = new OutboxEvent({
      aggregateType: 'auction',
      aggregateId: 'lot-1',
      eventType: 'AuctionSettled',
      payload: { winnerClubId: 'club-1' },
      createdAt: baseDate,
    });

    const retryAt = new Date('2026-12-06T22:31:00.000Z');
    event.markFailed('  Timeout temporário  ', retryAt);
    expect(event.status).toBe(OutboxEventStatus.PENDING);
    expect(event.attempts).toBe(1);
    expect(event.availableAt).toBe(retryAt);
    expect(event.lastError).toBe('Timeout temporário');

    const processedAt = new Date('2026-12-06T22:32:00.000Z');
    event.markProcessed(processedAt);
    expect(event.status).toBe(OutboxEventStatus.PROCESSED);
    expect(event.processedAt).toBe(processedAt);
    expect(event.lastError).toBeNull();

    let failAfterProcessed: unknown;
    try {
      event.markFailed('Erro tardio');
    } catch (error) {
      failAfterProcessed = error;
    }
    expect(failAfterProcessed).toBeInstanceOf(DomainError);
    expect(failAfterProcessed).toMatchObject({
      code: 'OUTBOX_EVENT_INVALID_TRANSITION',
      kind: 'CONFLICT',
    });

    let processAfterProcessed: unknown;
    try {
      event.markProcessed(processedAt);
    } catch (error) {
      processAfterProcessed = error;
    }
    expect(processAfterProcessed).toBeInstanceOf(DomainError);
    expect(processAfterProcessed).toMatchObject({
      code: 'OUTBOX_EVENT_INVALID_TRANSITION',
      kind: 'CONFLICT',
    });
  });

  it('marca FAILED terminal quando sem retryAt e rejeita novas transições a partir de FAILED', () => {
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
    expect(event.lastError).toBe('Erro permanente');

    let processAfterFailed: unknown;
    try {
      event.markProcessed(baseDate);
    } catch (error) {
      processAfterFailed = error;
    }
    expect(processAfterFailed).toBeInstanceOf(DomainError);
    expect(processAfterFailed).toMatchObject({
      code: 'OUTBOX_EVENT_INVALID_TRANSITION',
      kind: 'CONFLICT',
    });

    let failAfterFailed: unknown;
    try {
      event.markFailed('Outro erro');
    } catch (error) {
      failAfterFailed = error;
    }
    expect(failAfterFailed).toBeInstanceOf(DomainError);
    expect(failAfterFailed).toMatchObject({
      code: 'OUTBOX_EVENT_INVALID_TRANSITION',
      kind: 'CONFLICT',
    });
  });

  it('rejeita markFailed com mensagem de erro vazia ou só espaços (INVALID_OUTBOX_ERROR_MESSAGE)', () => {
    const event = new OutboxEvent({
      aggregateType: 'auction',
      aggregateId: 'lot-1',
      eventType: 'AuctionSettled',
      payload: {},
      createdAt: baseDate,
    });

    let caught: unknown;
    try {
      event.markFailed('   ');
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(DomainError);
    expect(caught).toMatchObject({
      code: 'INVALID_OUTBOX_ERROR_MESSAGE',
      kind: 'DOMAIN_RULE',
    });
    expect(event.attempts).toBe(0);
    expect(event.status).toBe(OutboxEventStatus.PENDING);
  });

  it.each([
    ['aggregateType vazio', '', 'lot-1', 'AuctionSettled'],
    ['aggregateId vazio', 'auction', '   ', 'AuctionSettled'],
    ['eventType vazio', 'auction', 'lot-1', ''],
  ])(
    'rejeita construção com %s (INVALID_OUTBOX_EVENT)',
    (_label, aggregateType, aggregateId, eventType) => {
      let caught: unknown;
      try {
        new OutboxEvent({
          aggregateType,
          aggregateId,
          eventType,
          payload: {},
        });
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(DomainError);
      expect(caught).toMatchObject({
        code: 'INVALID_OUTBOX_EVENT',
        kind: 'DOMAIN_RULE',
      });
    },
  );

  it.each([-1, 1.5, Number.NaN])(
    'rejeita attempts inválido (%s) com INVALID_OUTBOX_ATTEMPTS',
    (attempts) => {
      let caught: unknown;
      try {
        new OutboxEvent({
          aggregateType: 'auction',
          aggregateId: 'lot-1',
          eventType: 'AuctionSettled',
          payload: {},
          attempts,
        });
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(DomainError);
      expect(caught).toMatchObject({
        code: 'INVALID_OUTBOX_ATTEMPTS',
        kind: 'DOMAIN_RULE',
      });
    },
  );
});
