import { AuditLog } from '../entities/audit-log.entity';

export interface AuditLogCursor {
  createdAt: Date;
  id: string;
}

export interface AuditLogClubScope {
  clubId: string;
  includeActions?: readonly string[];
  includeActionEntityPairs?: ReadonlyArray<{
    action: string;
    entityType: string;
  }>;
}

export interface FindAuditLogsByFederationParams {
  federationId: string;
  limit: number;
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

export abstract class AuditLogRepository {
  abstract create(auditLog: AuditLog): Promise<void>;
  abstract findManyByFederation(
    params: FindAuditLogsByFederationParams,
  ): Promise<AuditLog[]>;
}
