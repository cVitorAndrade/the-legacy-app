import { Injectable, Optional } from '@nestjs/common';
import {
  AuditJsonPayload,
  AuditLog,
} from 'src/modules/audit/domain/entities/audit-log.entity';
import { AuditLogRepository } from 'src/modules/audit/domain/repositories/audit-log.repository';
import { CorrelationIdProvider } from 'src/shared/application/observability/protocols/correlation-id-provider.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

export interface RecordAuditLogRequest {
  federationId?: string | null;
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before?: AuditJsonPayload | null;
  after?: AuditJsonPayload | null;
  metadata?: AuditJsonPayload | null;
  ipAddress?: string | null;
  correlationId?: string | null;
}

export interface RecordAuditLogResponse {
  id: string;
  createdAt: Date;
}

@Injectable()
export class RecordAuditLogUseCase {
  constructor(
    private readonly auditLogRepository: AuditLogRepository,
    private readonly clock: Clock,
    private readonly random: Random,
    @Optional()
    private readonly correlationIdProvider?: CorrelationIdProvider,
  ) {}

  async execute(
    request: RecordAuditLogRequest,
  ): Promise<RecordAuditLogResponse> {
    const resolvedCorrelationId =
      request.correlationId?.trim() ||
      this.correlationIdProvider?.getCorrelationId() ||
      null;

    const auditLog = new AuditLog(
      {
        federationId: request.federationId ?? null,
        actorUserId: request.actorUserId ?? null,
        actorRole: request.actorRole ?? null,
        action: request.action,
        entityType: request.entityType,
        entityId: request.entityId,
        before: request.before ?? null,
        after: request.after ?? null,
        metadata: request.metadata ?? null,
        ipAddress: request.ipAddress ?? null,
        correlationId: resolvedCorrelationId,
        createdAt: this.clock.now(),
      },
      this.random.uuid(),
    );

    await this.auditLogRepository.create(auditLog);

    return {
      id: auditLog.id,
      createdAt: auditLog.createdAt,
    };
  }
}
