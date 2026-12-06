import { Injectable } from '@nestjs/common';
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
      },
      orderBy: {
        createdAt: 'asc',
      },
      take: params.limit,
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
