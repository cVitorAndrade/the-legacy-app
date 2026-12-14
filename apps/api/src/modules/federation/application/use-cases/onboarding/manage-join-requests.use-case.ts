import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import {
  FederationJoinNotAllowedError,
  JoinRequestNotFoundError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { FederationJoinRequest } from 'src/modules/federation/domain/entities/federation-join-request.entity';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { FederationJoinRequestRepository } from 'src/modules/federation/domain/repositories/federation-join-request.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

export interface JoinFederationRequest {
  federationId: string;
  userId: string;
  userName: string;
  username: string;
  ipAddress?: string | null;
}

export interface SubmitJoinRequestInput {
  federationId: string;
  userId: string;
  userName: string;
  username: string;
  message?: string | null;
  ipAddress?: string | null;
}

export interface ReviewJoinRequestInput {
  federationId: string;
  requestId: string;
  decision: 'approve' | 'reject';
  actorUserId: string;
  actorName: string;
  actorRole: FederationMemberRole;
  ipAddress?: string | null;
}

export interface JoinRequestResponseDto {
  id: string;
  federationId: string;
  userId: string;
  userName: string;
  username: string;
  message: string | null;
  status: string;
  reviewedBy: string | null;
  reviewedAtIso: string | null;
  createdAtIso: string;
}

// Regra: FED-MEM-01, FED-MEM-12, PLT-TEN-02
@Injectable()
export class JoinFederationUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly federationJoinRequestRepository: FederationJoinRequestRepository,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(request: JoinFederationRequest): Promise<{
    memberId: string;
    role: FederationMemberRole;
    status: string;
    alreadyMember: boolean;
  }> {
    const federation = await this.federationRepository.findById(
      request.federationId,
    );
    if (!federation) {
      throw new FederationNotFoundError();
    }

    const existingMember =
      await this.federationMemberRepository.findByUserAndFederation(
        request.userId,
        federation.id,
      );
    if (existingMember) {
      return {
        memberId: existingMember.id,
        role: existingMember.role,
        status: existingMember.status,
        alreadyMember: true,
      };
    }

    // Regra: PLT-TEN-02 — não revela existência de federação privada a não-membros
    if (federation.visibility === 'private') {
      throw new FederationNotFoundError();
    }

    if (federation.visibility === 'request') {
      throw new FederationJoinNotAllowedError(
        'FEDERATION_REQUIRES_APPROVAL',
        'Esta federação exige aprovação da comissão. Envie um pedido de entrada.',
      );
    }

    const now = this.clock.now();
    const member = new FederationMember(
      {
        federationId: federation.id,
        userId: request.userId,
        clubId: null,
        role: FederationMemberRole.MEMBER,
        status: 'unassigned',
        joinedAt: now,
        updatedAt: now,
      },
      this.random.uuid(),
    );

    await this.transactionManagerService.execute(async () => {
      await this.federationMemberRepository.create(member);

      const pendingRequest =
        await this.federationJoinRequestRepository.findPendingByUser(
          federation.id,
          request.userId,
        );
      if (pendingRequest) {
        await this.federationJoinRequestRepository.update(
          pendingRequest.cancel(now),
        );
      }

      const summary = `${request.userName} (@${request.username}) ingressou na federação pública.`;
      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: request.userId,
        actorRole: member.role,
        action: 'MEMBER_JOINED',
        entityType: 'federation_member',
        entityId: member.id,
        before: null,
        after: {
          memberId: member.id,
          role: member.role,
          status: member.status,
        },
        metadata: { actorName: request.userName, summary },
        ipAddress: request.ipAddress ?? null,
      });

      await this.enqueueOutboxEventUseCase.execute({
        federationId: federation.id,
        aggregateType: 'federation_member',
        aggregateId: member.id,
        eventType: 'federation.member.joined',
        payload: { memberId: member.id, userId: request.userId },
      });
    });

    return {
      memberId: member.id,
      role: member.role,
      status: member.status,
      alreadyMember: false,
    };
  }
}

// Regra: FED-MEM-12, PLT-TEN-02
@Injectable()
export class ManageJoinRequestsUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly federationJoinRequestRepository: FederationJoinRequestRepository,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async submit(
    input: SubmitJoinRequestInput,
  ): Promise<{ joinRequest: JoinRequestResponseDto }> {
    const federation = await this.federationRepository.findById(
      input.federationId,
    );
    if (!federation || federation.visibility === 'private') {
      throw new FederationNotFoundError();
    }

    const existingMember =
      await this.federationMemberRepository.findByUserAndFederation(
        input.userId,
        federation.id,
      );
    if (existingMember) {
      throw new FederationJoinNotAllowedError(
        'ALREADY_FEDERATION_MEMBER',
        'Você já é membro desta federação.',
        'CONFLICT',
      );
    }

    if (federation.visibility === 'public') {
      throw new FederationJoinNotAllowedError(
        'FEDERATION_IS_PUBLIC',
        'Esta federação é aberta — entre diretamente sem precisar solicitar aprovação.',
      );
    }

    const now = this.clock.now();
    const joinRequest = new FederationJoinRequest(
      {
        federationId: federation.id,
        userId: input.userId,
        message: input.message ?? null,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      },
      this.random.uuid(),
    );

    await this.transactionManagerService.execute(async () => {
      await this.federationJoinRequestRepository.create(joinRequest);

      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: input.userId,
        actorRole: null,
        action: 'JOIN_REQUEST_SUBMITTED',
        entityType: 'federation_join_request',
        entityId: joinRequest.id,
        before: null,
        after: { status: joinRequest.status, message: joinRequest.message },
        metadata: {
          actorName: input.userName,
          summary: `${input.userName} (@${input.username}) solicitou entrada na federação.`,
        },
        ipAddress: input.ipAddress ?? null,
      });

      await this.enqueueOutboxEventUseCase.execute({
        federationId: federation.id,
        aggregateType: 'federation_join_request',
        aggregateId: joinRequest.id,
        eventType: 'federation.join_request.submitted',
        payload: { requestId: joinRequest.id, userId: input.userId },
      });
    });

    return {
      joinRequest: {
        id: joinRequest.id,
        federationId: joinRequest.federationId,
        userId: joinRequest.userId,
        userName: input.userName,
        username: input.username,
        message: joinRequest.message,
        status: joinRequest.status,
        reviewedBy: null,
        reviewedAtIso: null,
        createdAtIso: joinRequest.createdAt.toISOString(),
      },
    };
  }

  async cancelMine(params: {
    federationId: string;
    userId: string;
    userName: string;
    ipAddress?: string | null;
  }): Promise<{ cancelledRequestId: string }> {
    return this.transactionManagerService.execute(async () => {
      const existing =
        await this.federationJoinRequestRepository.findPendingByUser(
          params.federationId,
          params.userId,
        );
      if (!existing) {
        throw new JoinRequestNotFoundError();
      }

      const now = this.clock.now();
      const cancelled = existing.cancel(now);
      const transitioned =
        await this.federationJoinRequestRepository.update(cancelled);
      if (!transitioned) {
        throw new DomainError(
          'Este pedido de entrada já foi analisado ou cancelado.',
          { code: 'JOIN_REQUEST_NOT_PENDING', kind: 'CONFLICT' },
        );
      }

      await this.recordAuditLogUseCase.execute({
        federationId: params.federationId,
        actorUserId: params.userId,
        actorRole: null,
        action: 'JOIN_REQUEST_CANCELLED',
        entityType: 'federation_join_request',
        entityId: cancelled.id,
        before: { status: existing.status },
        after: { status: cancelled.status },
        metadata: {
          actorName: params.userName,
          summary: `${params.userName} cancelou o pedido de entrada na federação.`,
        },
        ipAddress: params.ipAddress ?? null,
      });

      return { cancelledRequestId: cancelled.id };
    });
  }

  async list(federationId: string): Promise<{
    joinRequests: JoinRequestResponseDto[];
  }> {
    const rows =
      await this.federationJoinRequestRepository.listByFederation(federationId);
    return {
      joinRequests: rows.map((row) => ({
        id: row.request.id,
        federationId: row.request.federationId,
        userId: row.request.userId,
        userName: row.userName,
        username: row.username,
        message: row.request.message,
        status: row.request.status,
        reviewedBy: row.reviewedByName,
        reviewedAtIso: row.request.reviewedAt?.toISOString() ?? null,
        createdAtIso: row.request.createdAt.toISOString(),
      })),
    };
  }

  async review(input: ReviewJoinRequestInput): Promise<{
    requestId: string;
    status: string;
    createdMemberId: string | null;
  }> {
    return this.transactionManagerService.execute(async () => {
      const existing = await this.federationJoinRequestRepository.findById(
        input.federationId,
        input.requestId,
      );
      if (!existing) {
        throw new JoinRequestNotFoundError();
      }

      const now = this.clock.now();
      const updated =
        input.decision === 'approve'
          ? existing.approve({ reviewedByUserId: input.actorUserId, now })
          : existing.reject({ reviewedByUserId: input.actorUserId, now });

      const transitioned =
        await this.federationJoinRequestRepository.update(updated);
      if (!transitioned) {
        throw new DomainError(
          'Este pedido de entrada já foi analisado ou cancelado.',
          { code: 'JOIN_REQUEST_NOT_PENDING', kind: 'CONFLICT' },
        );
      }

      let createdMemberId: string | null = null;
      if (input.decision === 'approve') {
        const existingMember =
          await this.federationMemberRepository.findByUserAndFederation(
            existing.userId,
            input.federationId,
          );
        if (!existingMember) {
          const member = new FederationMember(
            {
              federationId: input.federationId,
              userId: existing.userId,
              clubId: null,
              role: FederationMemberRole.MEMBER,
              status: 'unassigned',
              joinedAt: now,
              updatedAt: now,
            },
            this.random.uuid(),
          );
          await this.federationMemberRepository.create(member);
          createdMemberId = member.id;
        }
      }

      const action =
        input.decision === 'approve'
          ? 'JOIN_REQUEST_APPROVED'
          : 'JOIN_REQUEST_REJECTED';

      await this.recordAuditLogUseCase.execute({
        federationId: input.federationId,
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        action,
        entityType: 'federation_join_request',
        entityId: updated.id,
        before: { status: existing.status },
        after: { status: updated.status, createdMemberId },
        metadata: {
          actorName: input.actorName,
          summary:
            input.decision === 'approve'
              ? `${input.actorName} aprovou o pedido de entrada.`
              : `${input.actorName} recusou o pedido de entrada.`,
        },
        ipAddress: input.ipAddress ?? null,
      });

      await this.enqueueOutboxEventUseCase.execute({
        federationId: input.federationId,
        aggregateType: 'federation_join_request',
        aggregateId: updated.id,
        eventType:
          input.decision === 'approve'
            ? 'federation.join_request.approved'
            : 'federation.join_request.rejected',
        payload: {
          requestId: updated.id,
          userId: existing.userId,
          createdMemberId,
        },
      });

      return {
        requestId: updated.id,
        status: updated.status,
        createdMemberId,
      };
    });
  }
}
