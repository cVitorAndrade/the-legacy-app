import { AuditLog as PrismaAuditLog, Prisma } from '@repo/database';
import {
  AuditJsonPayload,
  AuditLog,
} from 'src/modules/audit/domain/entities/audit-log.entity';

function toNullableJsonInput(
  value: AuditJsonPayload | null,
): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (value === null) {
    return Prisma.DbNull;
  }
  return value as Prisma.InputJsonValue;
}

function toAuditJsonPayload(
  value: Prisma.JsonValue | null,
): AuditJsonPayload | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  return value as AuditJsonPayload;
}

export class PrismaAuditLogMapper {
  static toPersistence(auditLog: AuditLog): Prisma.AuditLogCreateInput {
    return {
      id: auditLog.id,
      federationId: auditLog.federationId,
      actorUserId: auditLog.actorUserId,
      actorRole: auditLog.actorRole,
      action: auditLog.action,
      entityType: auditLog.entityType,
      entityId: auditLog.entityId,
      before: toNullableJsonInput(auditLog.before),
      after: toNullableJsonInput(auditLog.after),
      metadata: toNullableJsonInput(auditLog.metadata),
      ipAddress: auditLog.ipAddress,
      correlationId: auditLog.correlationId,
      createdAt: auditLog.createdAt,
    };
  }

  static toDomain(raw: PrismaAuditLog): AuditLog {
    return new AuditLog(
      {
        federationId: raw.federationId,
        actorUserId: raw.actorUserId,
        actorRole: raw.actorRole,
        action: raw.action,
        entityType: raw.entityType,
        entityId: raw.entityId,
        before: toAuditJsonPayload(raw.before),
        after: toAuditJsonPayload(raw.after),
        metadata: toAuditJsonPayload(raw.metadata),
        ipAddress: raw.ipAddress,
        correlationId: raw.correlationId,
        createdAt: raw.createdAt,
      },
      raw.id,
    );
  }
}
