import type { JsonObject } from 'src/shared/domain/types/json.type';

export interface AuditLogSummaryDto {
  id: string;
  federationId: string | null;
  actorUserId: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before: JsonObject | null;
  after: JsonObject | null;
  metadata: JsonObject | null;
  createdAt: Date;
}
