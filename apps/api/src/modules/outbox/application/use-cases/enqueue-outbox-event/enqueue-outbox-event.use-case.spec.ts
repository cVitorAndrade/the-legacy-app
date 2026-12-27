import { OutboxEvent } from 'src/modules/outbox/domain/entities/outbox-event.entity';
import { OutboxEventRepository } from 'src/modules/outbox/domain/repositories/outbox-event.repository';
import { OutboxEventStatus } from 'src/modules/outbox/domain/enums/outbox-event-status.enum';
import { CorrelationIdProvider } from 'src/shared/application/observability/protocols/correlation-id-provider.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { EnqueueOutboxEventUseCase } from './enqueue-outbox-event.use-case';

describe('EnqueueOutboxEventUseCase', () => {
  const fixedNow = new Date('2026-12-06T22:30:00.000Z');
  const clock: Clock = {
    now: () => fixedNow,
    nowMs: () => fixedNow.getTime(),
  };

  const random: Random = {
    next: jest.fn(),
    nextInt: jest.fn(),
    uuid: jest.fn().mockReturnValue('outbox-uuid-1'),
    createSeeded: jest.fn(),
  };

  const getCorrelationIdMock = jest
    .fn<string | null, []>()
    .mockReturnValue(null);
  const correlationIdProvider: CorrelationIdProvider = {
    getCorrelationId: getCorrelationIdMock,
  };

  const enqueueMock = jest.fn<Promise<void>, [OutboxEvent]>();
  const repository: OutboxEventRepository = {
    enqueue: enqueueMock,
    findPending: jest.fn(),
    claimPendingForRelay: jest.fn(),
    save: jest.fn(),
  };

  const useCase = new EnqueueOutboxEventUseCase(
    repository,
    clock,
    random,
    correlationIdProvider,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    enqueueMock.mockResolvedValue(undefined);
    getCorrelationIdMock.mockReturnValue(null);
  });

  it('enfileira evento da allowlist (DraftRoomUpdated) com correlationId do CLS em fallback e devolve DTO leve', async () => {
    getCorrelationIdMock.mockReturnValueOnce('corr-from-cls');

    const response = await useCase.execute({
      federationId: 'fed-1',
      aggregateType: 'DraftSession',
      aggregateId: 'sess-1',
      eventType: 'DraftRoomUpdated',
      payload: { sequence: 1 },
    });

    expect(response).toEqual({
      id: 'outbox-uuid-1',
      status: OutboxEventStatus.PENDING,
      availableAt: fixedNow,
      createdAt: fixedNow,
      enqueued: true,
    });
    expect(enqueueMock).toHaveBeenCalledTimes(1);
    const saved = enqueueMock.mock.calls[0][0];
    expect(saved.attempts).toBe(0);
    expect(saved.federationId).toBe('fed-1');
    expect(saved.correlationId).toBe('corr-from-cls');
  });

  it('ignora persistência (allowlist A01-11) para eventType sem consumidor registrado sem falhar', async () => {
    const response = await useCase.execute({
      federationId: 'fed-1',
      aggregateType: 'federation',
      aggregateId: 'fed-1',
      eventType: 'FederationDeployed',
      payload: { seasonId: 'season-1' },
      correlationId: 'corr-1',
    });

    expect(response).toEqual({
      id: 'outbox-uuid-1',
      status: OutboxEventStatus.PENDING,
      availableAt: fixedNow,
      createdAt: fixedNow,
      enqueued: false,
    });
    expect(enqueueMock).not.toHaveBeenCalled();
  });

  it('respeita availableAt futuro e correlationId explícito para evento permitido', async () => {
    const scheduledAt = new Date('2026-12-06T23:00:00.000Z');
    const response = await useCase.execute({
      aggregateType: 'DraftSession',
      aggregateId: 'sess-9',
      eventType: 'DraftRoomUpdated',
      payload: { sequence: 9 },
      correlationId: 'corr-explicit',
      availableAt: scheduledAt,
    });

    expect(response).toEqual({
      id: 'outbox-uuid-1',
      status: OutboxEventStatus.PENDING,
      availableAt: scheduledAt,
      createdAt: fixedNow,
      enqueued: true,
    });

    const saved = enqueueMock.mock.calls[0][0];
    expect(saved.federationId).toBeNull();
    expect(saved.correlationId).toBe('corr-explicit');
    expect(saved.availableAt).toBe(scheduledAt);
  });

  it('rejeita evento sem eventType com DomainError sem enfileirar', async () => {
    await expect(
      useCase.execute({
        aggregateType: 'federation',
        aggregateId: 'fed-1',
        eventType: '',
        payload: {},
      }),
    ).rejects.toThrow(DomainError);
    expect(enqueueMock).not.toHaveBeenCalled();
  });

  it('propaga falha de persistência quando o repositório falha ao enfileirar evento ativo', async () => {
    enqueueMock.mockRejectedValue(new Error('outbox insert error'));

    await expect(
      useCase.execute({
        aggregateType: 'DraftSession',
        aggregateId: 'sess-1',
        eventType: 'DraftRoomUpdated',
        payload: {},
      }),
    ).rejects.toThrow('outbox insert error');
  });
});
