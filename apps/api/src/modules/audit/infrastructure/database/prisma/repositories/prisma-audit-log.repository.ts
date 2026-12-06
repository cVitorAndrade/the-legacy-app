import { Injectable } from '@nestjs/common';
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
    const rows = await this.prismaService.auditLog.findMany({
      where: {
        federationId: params.federationId,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: params.limit,
    });

    return rows.map((row) => PrismaAuditLogMapper.toDomain(row));
  }
}
