import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { ClubNotFoundError } from 'src/modules/club/application/errors/club-not-found.error';
import { FindClubsByIdsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import {
  CloseClubManagerTenureUseCase,
  OpenClubManagerTenureUseCase,
} from 'src/modules/club/application/use-cases/manage-club-tenure/manage-club-tenure.use-case';
import { UpdateClubEconomyUseCase } from 'src/modules/club/application/use-cases/update-club-economy/update-club-economy.use-case';
import {
  ActiveSeasonRequiredError,
  ClubAlreadyClaimedError,
  ClubChangeRequestNotFoundError,
  MemberHasNoClubError,
  MemberNotFoundError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { ClubChangeRequest } from 'src/modules/federation/domain/entities/club-change-request.entity';
import { ClubChangeRequestRepository } from 'src/modules/federation/domain/repositories/club-change-request.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

// Regra: FED-MEM-07, FED-MEM-09, FED-MEM-10, FED-MEM-11, PLT-AUD-01
@Injectable()
export class ManageClubChangesUseCase {
  constructor(
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly clubChangeRequestRepository: ClubChangeRequestRepository,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly findClubsByIdsUseCase: FindClubsByIdsUseCase,
    private readonly updateClubEconomyUseCase: UpdateClubEconomyUseCase,
    private readonly openClubManagerTenureUseCase: OpenClubManagerTenureUseCase,
    private readonly closeClubManagerTenureUseCase: CloseClubManagerTenureUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async submit(params: {
    federationId: string;
    userId: string;
    userName: string;
    username: string;
    requestedClubId?: string | null;
    reason?: string | null;
    ipAddress?: string | null;
  }): Promise<{ requestId: string; status: string }> {
    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      params.federationId,
    );
    if (!activeSeason) {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      const member =
        await this.federationMemberRepository.findByUserAndFederation(
          params.userId,
          params.federationId,
        );
      if (!member) {
        throw new MemberNotFoundError();
      }
      if (!member.clubId) {
        throw new MemberHasNoClubError(
          'Você não possui clube vinculado para solicitar troca ou liberação.',
        );
      }

      const requestedClubId = params.requestedClubId?.trim() || null;
      if (requestedClubId && requestedClubId === member.clubId) {
        throw new DomainError(
          'O clube desejado na troca deve ser diferente do seu clube atual.',
          { code: 'SAME_CLUB_CHANGE_REQUEST' },
        );
      }

      let requestedClubName: string | null = null;
      if (requestedClubId) {
        const [clubs, occupant] = await Promise.all([
          this.findClubsByIdsUseCase.execute(
            [params.federationId],
            [requestedClubId],
            [activeSeason.id],
          ),
          this.federationMemberRepository.findByClubId(
            params.federationId,
            requestedClubId,
          ),
        ]);
        const club = clubs[0] ?? null;
        if (!club) {
          throw new ClubNotFoundError();
        }
        if (occupant) {
          throw new ClubAlreadyClaimedError(club.name);
        }
        requestedClubName = club.name;
      }

      const now = this.clock.now();
      const changeRequest = new ClubChangeRequest(
        {
          federationId: params.federationId,
          seasonId: activeSeason.id,
          memberId: member.id,
          currentClubId: member.clubId,
          requestedClubId,
          reason: params.reason ?? null,
          status: 'pending',
          createdAt: now,
          updatedAt: now,
        },
        this.random.uuid(),
      );

      await this.clubChangeRequestRepository.create(changeRequest);

      const summary = requestedClubName
        ? `${params.userName} (@${params.username}) solicitou troca para ${requestedClubName}.`
        : `${params.userName} (@${params.username}) solicitou liberação do clube atual.`;

      await this.recordAuditLogUseCase.execute({
        federationId: params.federationId,
        actorUserId: params.userId,
        actorRole: member.role,
        action: 'CLUB_CHANGE_REQUESTED',
        entityType: 'club_change_request',
        entityId: changeRequest.id,
        before: { currentClubId: member.clubId },
        after: {
          currentClubId: member.clubId,
          requestedClubId,
          reason: changeRequest.reason,
        },
        metadata: { actorName: params.userName, summary },
        ipAddress: params.ipAddress ?? null,
      });

      await this.enqueueOutboxEventUseCase.execute({
        federationId: params.federationId,
        aggregateType: 'club_change_request',
        aggregateId: changeRequest.id,
        eventType: 'federation.club_change.requested',
        payload: {
          requestId: changeRequest.id,
          memberId: member.id,
          currentClubId: member.clubId,
          requestedClubId,
        },
      });

      return { requestId: changeRequest.id, status: changeRequest.status };
    });
  }

  async cancelMine(params: {
    federationId: string;
    userId: string;
    userName: string;
    username: string;
    ipAddress?: string | null;
  }): Promise<{ cancelledRequestId: string }> {
    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      params.federationId,
    );
    if (!activeSeason) {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      const member =
        await this.federationMemberRepository.findByUserAndFederation(
          params.userId,
          params.federationId,
        );
      if (!member) {
        throw new MemberNotFoundError();
      }

      const existing =
        await this.clubChangeRequestRepository.findPendingByMember(
          params.federationId,
          activeSeason.id,
          member.id,
        );
      if (!existing) {
        throw new ClubChangeRequestNotFoundError();
      }

      const now = this.clock.now();
      const cancelled = existing.cancel(now);
      const transitioned =
        await this.clubChangeRequestRepository.update(cancelled);
      if (!transitioned) {
        throw new DomainError(
          'Esta solicitação de troca ou liberação já foi analisada ou cancelada.',
          { code: 'CLUB_CHANGE_REQUEST_NOT_PENDING', kind: 'CONFLICT' },
        );
      }

      await this.recordAuditLogUseCase.execute({
        federationId: params.federationId,
        actorUserId: params.userId,
        actorRole: member.role,
        action: 'CLUB_CHANGE_CANCELLED',
        entityType: 'club_change_request',
        entityId: cancelled.id,
        before: { status: existing.status },
        after: { status: cancelled.status },
        metadata: {
          actorName: params.userName,
          summary: `${params.userName} (@${params.username}) cancelou a solicitação de troca/liberação de clube.`,
        },
        ipAddress: params.ipAddress ?? null,
      });

      return { cancelledRequestId: cancelled.id };
    });
  }

  async review(params: {
    federationId: string;
    requestId: string;
    decision: 'approve' | 'reject';
    actorUserId: string;
    actorName: string;
    actorRole: FederationMemberRole;
    ipAddress?: string | null;
  }): Promise<{
    requestId: string;
    status: string;
    newClubId: string | null;
  }> {
    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      params.federationId,
    );
    if (!activeSeason) {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      const existing = await this.clubChangeRequestRepository.findById(
        params.federationId,
        params.requestId,
      );
      if (!existing) {
        throw new ClubChangeRequestNotFoundError();
      }

      const now = this.clock.now();
      if (params.decision === 'reject') {
        const rejected = existing.reject({
          reviewedByUserId: params.actorUserId,
          now,
        });
        const transitioned =
          await this.clubChangeRequestRepository.update(rejected);
        if (!transitioned) {
          throw new DomainError(
            'Esta solicitação de troca ou liberação já foi analisada ou cancelada.',
            { code: 'CLUB_CHANGE_REQUEST_NOT_PENDING', kind: 'CONFLICT' },
          );
        }

        await this.recordAuditLogUseCase.execute({
          federationId: params.federationId,
          actorUserId: params.actorUserId,
          actorRole: params.actorRole,
          action: 'CLUB_CHANGE_REJECTED',
          entityType: 'club_change_request',
          entityId: rejected.id,
          before: { status: existing.status },
          after: { status: rejected.status },
          metadata: {
            actorName: params.actorName,
            summary: `${params.actorName} recusou a solicitação de troca/liberação de clube.`,
          },
          ipAddress: params.ipAddress ?? null,
        });

        return {
          requestId: rejected.id,
          status: rejected.status,
          newClubId: existing.currentClubId,
        };
      }

      const member = await this.federationMemberRepository.findById(
        params.federationId,
        existing.memberId,
      );
      if (!member) {
        throw new MemberNotFoundError();
      }
      if (member.clubId !== existing.currentClubId) {
        throw new MemberHasNoClubError(
          'O técnico não comanda mais o clube indicado nesta solicitação.',
        );
      }

      const approved = existing.approve({
        reviewedByUserId: params.actorUserId,
        now,
      });

      // Transição condicional atômica ANTES de alterar clubes/mandatos (evita corrida approve vs reject/cancel)
      const transitioned =
        await this.clubChangeRequestRepository.update(approved);
      if (!transitioned) {
        throw new DomainError(
          'Esta solicitação de troca ou liberação já foi analisada ou cancelada.',
          { code: 'CLUB_CHANGE_REQUEST_NOT_PENDING', kind: 'CONFLICT' },
        );
      }

      // Encerra mandato anterior + congela economia do clube liberado (FED-MEM-07, FED-MEM-11)
      await this.closeClubManagerTenureUseCase.closeByMember({
        federationId: params.federationId,
        memberId: member.id,
        endedSeasonId: activeSeason.id,
        endReason: existing.isReleaseOnly
          ? 'club_release_approved'
          : 'club_change_approved',
      });

      await this.updateClubEconomyUseCase.execute({
        federationId: params.federationId,
        clubId: existing.currentClubId,
        isEconomyFrozen: true,
      });

      let finalClubId: string | null = null;
      if (existing.requestedClubId) {
        const [targetClubs, targetOccupant] = await Promise.all([
          this.findClubsByIdsUseCase.execute(
            [params.federationId],
            [existing.requestedClubId],
            [activeSeason.id],
          ),
          this.federationMemberRepository.findByClubId(
            params.federationId,
            existing.requestedClubId,
          ),
        ]);
        const targetClub = targetClubs[0] ?? null;
        if (!targetClub) {
          throw new ClubNotFoundError();
        }
        if (targetOccupant) {
          throw new ClubAlreadyClaimedError(targetClub.name);
        }

        const unbound = member.unbindClub({ now });
        const rebound = unbound.bindClub({
          clubId: targetClub.id,
          bindingOrigin: 'admin_assign',
          now,
        });
        await this.federationMemberRepository.update(rebound);

        await this.updateClubEconomyUseCase.execute({
          federationId: params.federationId,
          clubId: targetClub.id,
          isEconomyFrozen: false,
          expectedVersion: targetClub.version,
        });

        await this.openClubManagerTenureUseCase.execute({
          federationId: params.federationId,
          clubId: targetClub.id,
          memberId: member.id,
          startedSeasonId: activeSeason.id,
          bindingOrigin: 'admin_assign',
        });

        finalClubId = targetClub.id;
      } else {
        const unbound = member.unbindClub({ now });
        await this.federationMemberRepository.update(unbound);
      }

      const action = existing.isReleaseOnly ? 'CLUB_RELEASED' : 'CLUB_CHANGED';
      const summary = existing.isReleaseOnly
        ? `${params.actorName} aprovou a liberação de clube do técnico.`
        : `${params.actorName} aprovou a troca de clube do técnico.`;

      await this.recordAuditLogUseCase.execute({
        federationId: params.federationId,
        actorUserId: params.actorUserId,
        actorRole: params.actorRole,
        action,
        entityType: 'club_change_request',
        entityId: approved.id,
        before: { clubId: existing.currentClubId },
        after: { clubId: finalClubId },
        metadata: {
          clubId: finalClubId ?? existing.currentClubId,
          actorName: params.actorName,
          summary,
        },
        ipAddress: params.ipAddress ?? null,
      });

      await this.enqueueOutboxEventUseCase.execute({
        federationId: params.federationId,
        aggregateType: 'club_change_request',
        aggregateId: approved.id,
        eventType: existing.isReleaseOnly
          ? 'federation.club.released'
          : 'federation.club.changed',
        payload: {
          requestId: approved.id,
          memberId: member.id,
          previousClubId: existing.currentClubId,
          newClubId: finalClubId,
        },
      });

      return {
        requestId: approved.id,
        status: approved.status,
        newClubId: finalClubId,
      };
    });
  }

  async unassignMemberClub(params: {
    federationId: string;
    memberId: string;
    actorUserId: string;
    actorName: string;
    actorRole: FederationMemberRole;
    ipAddress?: string | null;
  }): Promise<{ memberId: string; releasedClubId: string }> {
    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      params.federationId,
    );

    return this.transactionManagerService.execute(async () => {
      const member = await this.federationMemberRepository.findById(
        params.federationId,
        params.memberId,
      );
      if (!member) {
        throw new MemberNotFoundError();
      }
      if (!member.clubId) {
        throw new MemberHasNoClubError();
      }

      const releasedClubId = member.clubId;
      const now = this.clock.now();

      await this.closeClubManagerTenureUseCase.closeByMember({
        federationId: params.federationId,
        memberId: member.id,
        endedSeasonId: activeSeason?.id ?? null,
        endReason: 'admin_unassigned',
      });

      await this.updateClubEconomyUseCase.execute({
        federationId: params.federationId,
        clubId: releasedClubId,
        isEconomyFrozen: true,
      });

      const unbound = member.unbindClub({ now });
      await this.federationMemberRepository.update(unbound);

      if (activeSeason) {
        await this.clubChangeRequestRepository.cancelPendingByMember(
          params.federationId,
          activeSeason.id,
          member.id,
          now,
        );
      }

      await this.recordAuditLogUseCase.execute({
        federationId: params.federationId,
        actorUserId: params.actorUserId,
        actorRole: params.actorRole,
        action: 'CLUB_RELEASED',
        entityType: 'club',
        entityId: releasedClubId,
        before: { memberId: member.id, clubId: releasedClubId },
        after: { memberId: member.id, clubId: null, isEconomyFrozen: true },
        metadata: {
          clubId: releasedClubId,
          actorName: params.actorName,
          summary: `${params.actorName} desvinculou o técnico do clube e congelou a vaga.`,
        },
        ipAddress: params.ipAddress ?? null,
      });

      await this.enqueueOutboxEventUseCase.execute({
        federationId: params.federationId,
        aggregateType: 'club',
        aggregateId: releasedClubId,
        eventType: 'federation.club.unassigned_by_admin',
        payload: {
          memberId: member.id,
          releasedClubId,
          actorUserId: params.actorUserId,
        },
      });

      return { memberId: member.id, releasedClubId };
    });
  }
}
