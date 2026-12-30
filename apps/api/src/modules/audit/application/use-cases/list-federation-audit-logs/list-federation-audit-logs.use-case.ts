import { Injectable } from '@nestjs/common';
import { AuditLogSummaryDto } from 'src/modules/audit/application/dtos/audit-log-summary.dto';
import {
  AuditLogClubScope,
  AuditLogCursor,
  AuditLogRepository,
} from 'src/modules/audit/domain/repositories/audit-log.repository';

export interface ListFederationAuditLogsRequest {
  federationId: string;
  limit?: number;
  actions?: readonly string[];
  actionPrefixes?: readonly string[];
  actionEntityPairs?: ReadonlyArray<{
    action: string;
    entityType: string;
  }>;
  entityType?: string;
  clubScope?: AuditLogClubScope;
  cursor?: AuditLogCursor;
}

@Injectable()
export class ListFederationAuditLogsUseCase {
  constructor(private readonly auditLogRepository: AuditLogRepository) {}

  async execute(
    request: ListFederationAuditLogsRequest,
  ): Promise<AuditLogSummaryDto[]> {
    const limit = Math.max(1, Math.min(50, request.limit ?? 15));
    const logs = await this.auditLogRepository.findManyByFederation({
      federationId: request.federationId,
      limit,
      ...(request.actions && request.actions.length > 0
        ? { actions: request.actions }
        : {}),
      ...(request.actionPrefixes && request.actionPrefixes.length > 0
        ? { actionPrefixes: request.actionPrefixes }
        : {}),
      ...(request.actionEntityPairs && request.actionEntityPairs.length > 0
        ? { actionEntityPairs: request.actionEntityPairs }
        : {}),
      ...(request.entityType?.trim()
        ? { entityType: request.entityType.trim() }
        : {}),
      ...(request.clubScope ? { clubScope: request.clubScope } : {}),
      ...(request.cursor ? { cursor: request.cursor } : {}),
    });
    return logs.map((log) => ({
      id: log.id,
      federationId: log.federationId,
      actorUserId: log.actorUserId,
      actorRole: log.actorRole,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      before: log.before,
      after: log.after,
      metadata: log.metadata,
      createdAt: log.createdAt,
    }));
  }
}
