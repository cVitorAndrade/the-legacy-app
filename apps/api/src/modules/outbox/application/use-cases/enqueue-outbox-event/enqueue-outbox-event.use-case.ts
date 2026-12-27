import { Injectable, Optional } from '@nestjs/common';
import {
  OutboxEvent,
  OutboxPayload,
} from 'src/modules/outbox/domain/entities/outbox-event.entity';
import { OutboxEventStatus } from 'src/modules/outbox/domain/enums/outbox-event-status.enum';
import { OutboxEventRepository } from 'src/modules/outbox/domain/repositories/outbox-event.repository';
import { CorrelationIdProvider } from 'src/shared/application/observability/protocols/correlation-id-provider.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

// Regra: A01-11 (Decisão Validada #4) — enfileira apenas eventTypes com consumidor registrado
export const ACTIVE_OUTBOX_EVENT_TYPES: ReadonlySet<string> = new Set([
  'DraftRoomUpdated',
]);

export interface EnqueueOutboxEventRequest {
  federationId?: string | null;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: OutboxPayload;
  correlationId?: string | null;
  availableAt?: Date;
}

export interface EnqueueOutboxEventResponse {
  id: string;
  status: OutboxEventStatus;
  availableAt: Date;
  createdAt: Date;
  enqueued: boolean;
}

@Injectable()
export class EnqueueOutboxEventUseCase {
  constructor(
    private readonly outboxEventRepository: OutboxEventRepository,
    private readonly clock: Clock,
    private readonly random: Random,
    @Optional()
    private readonly correlationIdProvider?: CorrelationIdProvider,
  ) {}

  async execute(
    request: EnqueueOutboxEventRequest,
  ): Promise<EnqueueOutboxEventResponse> {
    const now = this.clock.now();
    const resolvedCorrelationId =
      request.correlationId?.trim() ||
      this.correlationIdProvider?.getCorrelationId() ||
      null;

    const event = new OutboxEvent(
      {
        federationId: request.federationId ?? null,
        aggregateType: request.aggregateType,
        aggregateId: request.aggregateId,
        eventType: request.eventType,
        payload: request.payload,
        correlationId: resolvedCorrelationId,
        availableAt: request.availableAt ?? now,
        createdAt: now,
      },
      this.random.uuid(),
    );

    const isActiveEventType = ACTIVE_OUTBOX_EVENT_TYPES.has(event.eventType);
    if (isActiveEventType) {
      await this.outboxEventRepository.enqueue(event);
    }

    return {
      id: event.id,
      status: event.status,
      availableAt: event.availableAt,
      createdAt: event.createdAt,
      enqueued: isActiveEventType,
    };
  }
}
