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
    const andClauses: Prisma.AuditLogWhereInput[] = [];

    const hasActions = Boolean(params.actions && params.actions.length > 0);
    const hasActionPrefixes = Boolean(
      params.actionPrefixes && params.actionPrefixes.length > 0,
    );
    const hasActionEntityPairs = Boolean(
      params.actionEntityPairs && params.actionEntityPairs.length > 0,
    );

    const actionOr: Prisma.AuditLogWhereInput[] = [];
    if (hasActions) {
      actionOr.push({ action: { in: [...params.actions!] } });
    }
    if (hasActionPrefixes) {
      for (const prefix of params.actionPrefixes!) {
        actionOr.push({ action: { startsWith: prefix } });
      }
    }
    if (hasActionEntityPairs) {
      for (const pair of params.actionEntityPairs!) {
        actionOr.push({ action: pair.action, entityType: pair.entityType });
      }
    }

    if (actionOr.length === 1 && hasActions) {
      where.action = { in: [...params.actions!] };
    } else if (actionOr.length > 0) {
      andClauses.push({ OR: actionOr });
    }

    const normalizedEntityType = params.entityType?.trim();
    if (normalizedEntityType) {
      where.entityType = normalizedEntityType;
    }

    // Regra: PLT-AUD-01 / PLT-TEN-02 (A15-08) — filtra por clube (e eventos globais permitidos) direto no SQL antes do LIMIT
    if (params.clubScope) {
      const clubOr: Prisma.AuditLogWhereInput[] = [
        {
          entityType: 'club_financial_account',
          entityId: params.clubScope.clubId,
        },
        {
          metadata: {
            path: ['clubId'],
            equals: params.clubScope.clubId,
          },
        },
        {
          metadata: {
            path: ['fromClubId'],
            equals: params.clubScope.clubId,
          },
        },
        {
          metadata: {
            path: ['toClubId'],
            equals: params.clubScope.clubId,
          },
        },
      ];

      if (
        params.clubScope.includeActions &&
        params.clubScope.includeActions.length > 0
      ) {
        clubOr.push({
          action: { in: [...params.clubScope.includeActions] },
        });
      }

      if (
        params.clubScope.includeActionEntityPairs &&
        params.clubScope.includeActionEntityPairs.length > 0
      ) {
        for (const pair of params.clubScope.includeActionEntityPairs) {
          clubOr.push({
            action: pair.action,
            entityType: pair.entityType,
          });
        }
      }

      andClauses.push({ OR: clubOr });
    }

    if (params.cursor) {
      const cursorOr: Prisma.AuditLogWhereInput[] = [
        { createdAt: { lt: params.cursor.createdAt } },
        {
          createdAt: params.cursor.createdAt,
          id: { lt: params.cursor.id },
        },
      ];
      if (andClauses.length > 0) {
        andClauses.push({ OR: cursorOr });
      } else {
        where.OR = cursorOr;
      }
    }

    if (andClauses.length > 0) {
      where.AND = andClauses;
    }

    const rows = await this.prismaService.auditLog.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: params.limit,
    });

    return rows.map((row) => PrismaAuditLogMapper.toDomain(row));
  }
}
