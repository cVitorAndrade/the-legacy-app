import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  InviteNotFoundError,
  InviteRevokedError,
  InviteVersionConflictError,
} from 'src/modules/federation/application/errors/federation-invite.errors';
import { assertFederationAdminRole } from 'src/modules/federation/application/policies/assert-federation-admin-role';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

export interface RevokeFederationInviteRequest {
  federationId: string;
  inviteId: string;
  expectedVersion?: number;
  actorUserId: string;
  actorName: string;
  actorRole: FederationMemberRole;
  ipAddress?: string | null;
}

export interface RevokeFederationInviteResponse {
  inviteId: string;
  code: string;
  revokedAtIso: string;
  version: number;
}

// Regra: FED-INV-04, FED-INV-05, PLT-AUD-01
@Injectable()
export class RevokeFederationInviteUseCase {
  constructor(
    private readonly federationInviteRepository: FederationInviteRepository,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly clock: Clock,
  ) {}

  async execute(
    request: RevokeFederationInviteRequest,
  ): Promise<RevokeFederationInviteResponse> {
    // Regra: T05-05, FED-INV-03 — defesa em profundidade de RBAC
    assertFederationAdminRole(request.actorRole);

    const existing = await this.federationInviteRepository.findById(
      request.federationId,
      request.inviteId,
    );
    if (!existing) {
      throw new InviteNotFoundError();
    }

    if (existing.revokedAt !== null) {
      throw new InviteRevokedError();
    }

    const expectedVersion = request.expectedVersion ?? existing.version;
    if (existing.version !== expectedVersion) {
      throw new InviteVersionConflictError();
    }

    const now = this.clock.now();
    // Valida transição no domínio puro
    const revoked = existing.revoke({
      revokedByUserId: request.actorUserId,
      now,
    });

    await this.transactionManagerService.execute(async () => {
      const updated = await this.federationInviteRepository.revokeWithVersion({
        federationId: request.federationId,
        inviteId: existing.id,
        expectedVersion,
        revokedByUserId: request.actorUserId,
        revokedAt: now,
      });

      if (!updated) {
        throw new InviteVersionConflictError();
      }

      const summary = `${request.actorName} revogou o convite ${existing.code} ("${existing.label}").`;

      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'INVITE_REVOKED',
        entityType: 'federation_invite',
        entityId: existing.id,
        before: {
          revokedAt: null,
          version: existing.version,
        },
        after: {
          code: existing.code,
          revokedAt: now.toISOString(),
          revokedByUserId: request.actorUserId,
          version: revoked.version,
        },
        metadata: {
          code: existing.code,
          actorName: request.actorName,
          summary,
        },
        ipAddress: request.ipAddress ?? null,
      });

      await this.enqueueOutboxEventUseCase.execute({
        federationId: request.federationId,
        aggregateType: 'federation_invite',
        aggregateId: existing.id,
        eventType: 'federation.invite.revoked',
        payload: {
          inviteId: existing.id,
          code: existing.code,
        },
      });
    });

    return {
      inviteId: revoked.id,
      code: revoked.code,
      revokedAtIso: now.toISOString(),
      version: revoked.version,
    };
  }
}
