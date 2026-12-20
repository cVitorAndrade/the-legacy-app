import { OutboxEvent } from 'src/modules/outbox/domain/entities/outbox-event.entity';
import { OutboxEventRepository } from 'src/modules/outbox/domain/repositories/outbox-event.repository';
import { OutboxEventStatus } from 'src/modules/outbox/domain/enums/outbox-event-status.enum';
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

  const enqueueMock = jest.fn<Promise<void>, [OutboxEvent]>();
  const repository: OutboxEventRepository = {
    enqueue: enqueueMock,
    findPending: jest.fn(),
    claimPendingForRelay: jest.fn(),
    save: jest.fn(),
  };

  const useCase = new EnqueueOutboxEventUseCase(repository, clock, random);

  beforeEach(() => {
    jest.clearAllMocks();
    enqueueMock.mockResolvedValue(undefined);
  });

  it('enfileira evento PENDING determinístico e devolve DTO leve', async () => {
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
    });
    expect(enqueueMock).toHaveBeenCalledTimes(1);
    const saved = enqueueMock.mock.calls[0][0];
    expect(saved.attempts).toBe(0);
    expect(saved.federationId).toBe('fed-1');
    expect(saved.correlationId).toBe('corr-1');
  });

  it('respeita availableAt futuro (agendamento adiado) e normaliza opcionais omitidos para null', async () => {
    const scheduledAt = new Date('2026-12-06T23:00:00.000Z');
    const response = await useCase.execute({
      aggregateType: 'auction',
      aggregateId: 'lot-9',
      eventType: 'AuctionClosingSoon',
      payload: { lotId: 'lot-9' },
      availableAt: scheduledAt,
    });

    expect(response).toEqual({
      id: 'outbox-uuid-1',
      status: OutboxEventStatus.PENDING,
      availableAt: scheduledAt,
      createdAt: fixedNow,
    });

    const saved = enqueueMock.mock.calls[0][0];
    expect(saved.federationId).toBeNull();
    expect(saved.correlationId).toBeNull();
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

  it('propaga falha de persistência quando o repositório falha ao enfileirar', async () => {
    enqueueMock.mockRejectedValue(new Error('outbox insert error'));

    await expect(
      useCase.execute({
        aggregateType: 'federation',
        aggregateId: 'fed-1',
        eventType: 'FederationDeployed',
        payload: {},
      }),
    ).rejects.toThrow('outbox insert error');
  });
});
