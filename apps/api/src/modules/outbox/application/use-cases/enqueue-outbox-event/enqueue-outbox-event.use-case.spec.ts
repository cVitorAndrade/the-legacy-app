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
    save: jest.fn(),
  };

  const useCase = new EnqueueOutboxEventUseCase(repository, clock, random);

  beforeEach(() => {
    jest.clearAllMocks();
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
  });

  it('rejeita evento sem eventType com DomainError', async () => {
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
});
