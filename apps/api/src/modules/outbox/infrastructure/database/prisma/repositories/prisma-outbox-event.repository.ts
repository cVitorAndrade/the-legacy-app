import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import { OutboxEvent } from 'src/modules/outbox/domain/entities/outbox-event.entity';
import { OutboxEventStatus } from 'src/modules/outbox/domain/enums/outbox-event-status.enum';
import {
  FindPendingOutboxEventsParams,
  OutboxEventRepository,
} from 'src/modules/outbox/domain/repositories/outbox-event.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaOutboxEventMapper } from '../mappers/prisma-outbox-event.mapper';

@Injectable()
export class PrismaOutboxEventRepository implements OutboxEventRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async enqueue(event: OutboxEvent): Promise<void> {
    await this.prismaService.outboxEvent.create({
      data: PrismaOutboxEventMapper.toPersistence(event),
    });
  }

  async findPending(
    params: FindPendingOutboxEventsParams,
  ): Promise<OutboxEvent[]> {
    const rows = await this.prismaService.outboxEvent.findMany({
      where: {
        status: OutboxEventStatus.PENDING,
        availableAt: {
          lte: params.now,
        },
        ...(params.eventTypes && params.eventTypes.length > 0
          ? { eventType: { in: [...params.eventTypes] } }
          : {}),
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: params.limit,
    });

    return rows.map((row) => PrismaOutboxEventMapper.toDomain(row));
  }

  /**
   * Regra: consistencia-e-concorrencia — reivindica eventos pendentes dentro de transação
   * usando `FOR UPDATE SKIP LOCKED` para relay concorrente seguro entre múltiplas réplicas.
   */
  async claimPendingForRelay(
    params: FindPendingOutboxEventsParams,
  ): Promise<OutboxEvent[]> {
    const eventTypes =
      params.eventTypes && params.eventTypes.length > 0
        ? [...params.eventTypes]
        : null;

    const lockedIds = eventTypes
      ? await this.prismaService.$queryRaw<Array<{ id: string }>>`
          SELECT id
          FROM outbox_events
          WHERE status = ${OutboxEventStatus.PENDING}
            AND "availableAt" <= ${params.now}
            AND "eventType" IN (${Prisma.join(eventTypes)})
          ORDER BY "createdAt" ASC, id ASC
          LIMIT ${params.limit}
          FOR UPDATE SKIP LOCKED
        `
      : await this.prismaService.$queryRaw<Array<{ id: string }>>`
          SELECT id
          FROM outbox_events
          WHERE status = ${OutboxEventStatus.PENDING}
            AND "availableAt" <= ${params.now}
          ORDER BY "createdAt" ASC, id ASC
          LIMIT ${params.limit}
          FOR UPDATE SKIP LOCKED
        `;

    if (lockedIds.length === 0) {
      return [];
    }

    const ids = lockedIds.map((row) => row.id);
    const rows = await this.prismaService.outboxEvent.findMany({
      where: { id: { in: ids } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => PrismaOutboxEventMapper.toDomain(row));
  }

  async save(event: OutboxEvent): Promise<void> {
    await this.prismaService.outboxEvent.update({
      where: { id: event.id },
      data: {
        status: event.status,
        attempts: event.attempts,
        availableAt: event.availableAt,
        processedAt: event.processedAt,
        lastError: event.lastError,
      },
    });
  }
}
