import { AuditLog } from '../entities/audit-log.entity';

export interface AuditLogCursor {
  createdAt: Date;
  id: string;
}

export interface FindAuditLogsByFederationParams {
  federationId: string;
  limit: number;
  actions?: readonly string[];
  entityType?: string;
  cursor?: AuditLogCursor;
}

export abstract class AuditLogRepository {
  abstract create(auditLog: AuditLog): Promise<void>;
  abstract findManyByFederation(
    params: FindAuditLogsByFederationParams,
  ): Promise<AuditLog[]>;
}
