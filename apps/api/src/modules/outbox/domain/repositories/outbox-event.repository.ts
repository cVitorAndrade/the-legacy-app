import { OutboxEvent } from '../entities/outbox-event.entity';

export interface FindPendingOutboxEventsParams {
  now: Date;
  limit: number;
  eventTypes?: readonly string[];
}

export abstract class OutboxEventRepository {
  abstract enqueue(event: OutboxEvent): Promise<void>;
  abstract findPending(
    params: FindPendingOutboxEventsParams,
  ): Promise<OutboxEvent[]>;
  abstract claimPendingForRelay(
    params: FindPendingOutboxEventsParams,
  ): Promise<OutboxEvent[]>;
  abstract save(event: OutboxEvent): Promise<void>;
}
