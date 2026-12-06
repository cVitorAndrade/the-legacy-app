import { AuditLog } from '../entities/audit-log.entity';

export interface FindAuditLogsByFederationParams {
  federationId: string;
  limit: number;
}

export abstract class AuditLogRepository {
  abstract create(auditLog: AuditLog): Promise<void>;
  abstract findManyByFederation(
    params: FindAuditLogsByFederationParams,
  ): Promise<AuditLog[]>;
}
