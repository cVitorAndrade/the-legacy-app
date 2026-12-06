import { Injectable } from '@nestjs/common';
import {
  OutboxEvent,
  OutboxPayload,
} from 'src/modules/outbox/domain/entities/outbox-event.entity';
import { OutboxEventStatus } from 'src/modules/outbox/domain/enums/outbox-event-status.enum';
import { OutboxEventRepository } from 'src/modules/outbox/domain/repositories/outbox-event.repository';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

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
}

@Injectable()
export class EnqueueOutboxEventUseCase {
  constructor(
    private readonly outboxEventRepository: OutboxEventRepository,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: EnqueueOutboxEventRequest,
  ): Promise<EnqueueOutboxEventResponse> {
    const now = this.clock.now();
    const event = new OutboxEvent(
      {
        federationId: request.federationId ?? null,
        aggregateType: request.aggregateType,
        aggregateId: request.aggregateId,
        eventType: request.eventType,
        payload: request.payload,
        correlationId: request.correlationId ?? null,
        availableAt: request.availableAt ?? now,
        createdAt: now,
      },
      this.random.uuid(),
    );

    await this.outboxEventRepository.enqueue(event);

    return {
      id: event.id,
      status: event.status,
      availableAt: event.availableAt,
      createdAt: event.createdAt,
    };
  }
}
