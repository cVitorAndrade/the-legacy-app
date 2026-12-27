import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import { AuditLog } from 'src/modules/audit/domain/entities/audit-log.entity';
import {
  AuditLogRepository,
  FindAuditLogsByFederationParams,
} from 'src/modules/audit/domain/repositories/audit-log.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaAuditLogMapper } from '../mappers/prisma-audit-log.mapper';

@Injectable()
export class PrismaAuditLogRepository implements AuditLogRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async create(auditLog: AuditLog): Promise<void> {
    await this.prismaService.auditLog.create({
      data: PrismaAuditLogMapper.toPersistence(auditLog),
    });
  }

  async findManyByFederation(
    params: FindAuditLogsByFederationParams,
  ): Promise<AuditLog[]> {
    const where: Prisma.AuditLogWhereInput = {
      federationId: params.federationId,
    };

    if (params.actions && params.actions.length > 0) {
      where.action = { in: [...params.actions] };
    }

    const normalizedEntityType = params.entityType?.trim();
    if (normalizedEntityType) {
      where.entityType = normalizedEntityType;
    }

    if (params.cursor) {
      where.OR = [
        { createdAt: { lt: params.cursor.createdAt } },
        {
          createdAt: params.cursor.createdAt,
          id: { lt: params.cursor.id },
        },
      ];
    }

    const rows = await this.prismaService.auditLog.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: params.limit,
    });

    return rows.map((row) => PrismaAuditLogMapper.toDomain(row));
  }
}
