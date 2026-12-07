import { Injectable } from '@nestjs/common';
import { AuditLog } from 'src/modules/audit/domain/entities/audit-log.entity';
import { AuditLogRepository } from 'src/modules/audit/domain/repositories/audit-log.repository';

export interface ListFederationAuditLogsRequest {
  federationId: string;
  limit?: number;
}

@Injectable()
export class ListFederationAuditLogsUseCase {
  constructor(private readonly auditLogRepository: AuditLogRepository) {}

  async execute(request: ListFederationAuditLogsRequest): Promise<AuditLog[]> {
    const limit = Math.max(1, Math.min(50, request.limit ?? 15));
    return this.auditLogRepository.findManyByFederation({
      federationId: request.federationId,
      limit,
    });
  }
}
