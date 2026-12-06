import { OutboxEvent as PrismaOutboxEvent, Prisma } from '@repo/database';
import {
  OutboxEvent,
  OutboxPayload,
} from 'src/modules/outbox/domain/entities/outbox-event.entity';
import { OutboxEventStatus } from 'src/modules/outbox/domain/enums/outbox-event-status.enum';

const OUTBOX_STATUS_BY_STRING: Readonly<Record<string, OutboxEventStatus>> = {
  [OutboxEventStatus.PENDING]: OutboxEventStatus.PENDING,
  [OutboxEventStatus.PROCESSED]: OutboxEventStatus.PROCESSED,
  [OutboxEventStatus.FAILED]: OutboxEventStatus.FAILED,
};

function parseStatus(value: string, eventId: string): OutboxEventStatus {
  const status = OUTBOX_STATUS_BY_STRING[value];
  if (!status) {
    throw new Error(
      `Status inválido "${value}" encontrado no evento de outbox "${eventId}".`,
    );
  }
  return status;
}

function parsePayload(value: Prisma.JsonValue, eventId: string): OutboxPayload {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return value as OutboxPayload;
  }
  throw new Error(
    `Payload JSON inválido encontrado no evento de outbox "${eventId}".`,
  );
}

export class PrismaOutboxEventMapper {
  static toPersistence(event: OutboxEvent): Prisma.OutboxEventCreateInput {
    return {
      id: event.id,
      federationId: event.federationId,
      aggregateType: event.aggregateType,
      aggregateId: event.aggregateId,
      eventType: event.eventType,
      payload: event.payload as Prisma.InputJsonValue,
      correlationId: event.correlationId,
      status: event.status,
      attempts: event.attempts,
      availableAt: event.availableAt,
      processedAt: event.processedAt,
      lastError: event.lastError,
      createdAt: event.createdAt,
    };
  }

  static toDomain(raw: PrismaOutboxEvent): OutboxEvent {
    return new OutboxEvent(
      {
        federationId: raw.federationId,
        aggregateType: raw.aggregateType,
        aggregateId: raw.aggregateId,
        eventType: raw.eventType,
        payload: parsePayload(raw.payload, raw.id),
        correlationId: raw.correlationId,
        status: parseStatus(raw.status, raw.id),
        attempts: raw.attempts,
        availableAt: raw.availableAt,
        processedAt: raw.processedAt,
        lastError: raw.lastError,
        createdAt: raw.createdAt,
      },
      raw.id,
    );
  }
}
