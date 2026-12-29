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
  CannotUnassignOwnerClubError,
  ClubAlreadyClaimedError,
  ClubChangeRequestNotFoundError,
  ClubReservedByInviteError,
  DraftInProgressError,
  MemberHasNoClubError,
  MemberNotFoundError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { assertFederationAdminRole } from 'src/modules/federation/application/policies/assert-federation-admin-role';
import { ActiveDraftSessionCheckerPort } from 'src/modules/federation/application/ports/active-draft-session-checker.port';
import { ClubChangeRequest } from 'src/modules/federation/domain/entities/club-change-request.entity';
import { ClubChangeRequestRepository } from 'src/modules/federation/domain/repositories/club-change-request.repository';
import { ClubDrawSessionRepository } from 'src/modules/federation/domain/repositories/club-draw-session.repository';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

function compareCodepoint(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// Regra: FED-MEM-07, FED-MEM-09, FED-MEM-10, FED-MEM-11, FED-INV-01, PLT-AUD-01, T05-05 (A12-04, A12-14)
@Injectable()
export class ManageClubChangesUseCase {
  constructor(
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly federationInviteRepository: FederationInviteRepository,
    private readonly clubChangeRequestRepository: ClubChangeRequestRepository,
    private readonly clubDrawSessionRepository: ClubDrawSessionRepository,
    private readonly activeDraftSessionChecker: ActiveDraftSessionCheckerPort,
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
    if (!activeSeason || activeSeason.status === 'finished') {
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

      const now = this.clock.now();
      let requestedClubName: string | null = null;
      if (requestedClubId) {
        const [clubs, occupant, activeClubLockedInvite] = await Promise.all([
          this.findClubsByIdsUseCase.execute(
            [params.federationId],
            [requestedClubId],
            [activeSeason.id],
          ),
          this.federationMemberRepository.findByClubId(
            params.federationId,
            requestedClubId,
          ),
          this.federationInviteRepository.findActiveClubLockedByClubId(
            params.federationId,
            requestedClubId,
            now,
          ),
        ]);
        const club = clubs[0] ?? null;
        if (!club) {
          throw new ClubNotFoundError();
        }
        if (occupant) {
          throw new ClubAlreadyClaimedError(club.name);
        }
        // Regra: FED-INV-01 — clube reservado por convite club_locked ativo não pode ser alvo de pedido de troca
        if (activeClubLockedInvite) {
          throw new ClubReservedByInviteError(club.name);
        }
        requestedClubName = club.name;
      }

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
        metadata: {
          actorName: params.userName,
          targetMemberId: member.id,
          targetMemberName: params.userName,
          targetMemberUsername: params.username,
          summary,
        },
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
    if (!activeSeason || activeSeason.status === 'finished') {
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
          targetMemberId: member.id,
          targetMemberName: params.userName,
          targetMemberUsername: params.username,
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
    // Regra: T05-05 — defesa em profundidade de RBAC
    assertFederationAdminRole(params.actorRole);

    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      params.federationId,
    );
    if (!activeSeason || activeSeason.status === 'finished') {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      // Regra: FED-MEM-10 (A12-04, A13-05) — lock de temporada + checagem de Draft ativo dentro da transação (anti-TOCTOU)
      if (params.decision === 'approve') {
        await this.clubDrawSessionRepository.lockSeasonForDrawSession(
          params.federationId,
          activeSeason.id,
        );
        const hasActiveDraft =
          await this.activeDraftSessionChecker.hasActiveDraftSession(
            params.federationId,
            activeSeason.id,
          );
        if (hasActiveDraft) {
          throw new DraftInProgressError();
        }
      }

      const existingWithUser =
        await this.clubChangeRequestRepository.findByIdWithUser(
          params.federationId,
          params.requestId,
        );
      if (!existingWithUser) {
        throw new ClubChangeRequestNotFoundError();
      }
      const existing = existingWithUser.request;

      // Regra: A12-04 — não revisar solicitação de temporada encerrada/anterior
      if (existing.seasonId !== activeSeason.id) {
        throw new DomainError(
          'Esta solicitação pertence a uma temporada anterior e não pode ser revisada na temporada atual.',
          { code: 'REQUEST_SEASON_MISMATCH', kind: 'CONFLICT' },
        );
      }

      const targetMemberLabel = `${existingWithUser.memberName} (@${existingWithUser.memberUsername})`;
      const currentClubLookup = await this.findClubsByIdsUseCase.execute(
        [params.federationId],
        [existing.currentClubId],
        [activeSeason.id],
      );
      const currentClub = currentClubLookup[0] ?? null;
      const currentClubName = currentClub?.name ?? existing.currentClubId;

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
            clubId: existing.currentClubId,
            clubName: currentClubName,
            targetMemberId: existing.memberId,
            targetMemberName: existingWithUser.memberName,
            targetMemberUsername: existingWithUser.memberUsername,
            summary: `${params.actorName} recusou a solicitação de troca/liberação de ${currentClubName} feita por ${targetMemberLabel}.`,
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

      let targetClub:
        | Awaited<ReturnType<FindClubsByIdsUseCase['execute']>>[number]
        | null = null;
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
        targetClub = targetClubs[0] ?? null;
        if (!targetClub) {
          throw new ClubNotFoundError();
        }
        if (targetOccupant) {
          throw new ClubAlreadyClaimedError(targetClub.name);
        }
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

      // Encerra mandato anterior (FED-MEM-11)
      await this.closeClubManagerTenureUseCase.closeByMember({
        federationId: params.federationId,
        memberId: member.id,
        endedSeasonId: activeSeason.id,
        endReason: existing.isReleaseOnly
          ? 'club_release_approved'
          : 'club_change_approved',
      });

      let finalClubId: string | null = null;
      let targetClubName: string | null = null;
      let autoRevokedInvitesCount = 0;

      if (targetClub) {
        // Regra: FED-INV-01 (A12-04) — auto-revoga convite club_locked pendente antes de atualizar clubes
        autoRevokedInvitesCount =
          await this.federationInviteRepository.revokeActiveClubLockedByClubId({
            federationId: params.federationId,
            clubId: targetClub.id,
            revokedByUserId: params.actorUserId,
            revokedAt: now,
          });

        // Ordem global determinística de locks: clubs em ordem de codepoint ANTES de federation_members (anti-deadlock)
        const clubUpdates: Array<{
          clubId: string;
          isEconomyFrozen: boolean;
          expectedVersion?: number;
        }> = [
          {
            clubId: existing.currentClubId,
            isEconomyFrozen: true,
            ...(currentClub ? { expectedVersion: currentClub.version } : {}),
          },
          {
            clubId: targetClub.id,
            isEconomyFrozen: false,
            expectedVersion: targetClub.version,
          },
        ].sort((a, b) => compareCodepoint(a.clubId, b.clubId));

        for (const clubUpdate of clubUpdates) {
          await this.updateClubEconomyUseCase.execute({
            federationId: params.federationId,
            clubId: clubUpdate.clubId,
            isEconomyFrozen: clubUpdate.isEconomyFrozen,
            ...(clubUpdate.expectedVersion !== undefined
              ? { expectedVersion: clubUpdate.expectedVersion }
              : {}),
          });
        }

        const rebound = member.rebindClub({
          clubId: targetClub.id,
          bindingOrigin: 'admin_assign',
          now,
        });
        await this.federationMemberRepository.update(rebound, {
          expectedVersion: member.version,
        });

        await this.openClubManagerTenureUseCase.execute({
          federationId: params.federationId,
          clubId: targetClub.id,
          memberId: member.id,
          startedSeasonId: activeSeason.id,
          bindingOrigin: 'admin_assign',
        });

        finalClubId = targetClub.id;
        targetClubName = targetClub.name;
      } else {
        await this.updateClubEconomyUseCase.execute({
          federationId: params.federationId,
          clubId: existing.currentClubId,
          isEconomyFrozen: true,
          ...(currentClub ? { expectedVersion: currentClub.version } : {}),
        });

        const unbound = member.unbindClub({ now });
        await this.federationMemberRepository.update(unbound, {
          expectedVersion: member.version,
        });

        await this.clubDrawSessionRepository.removeCheckinInOpenLobby(
          params.federationId,
          activeSeason.id,
          member.id,
        );
      }

      const action = existing.isReleaseOnly ? 'CLUB_RELEASED' : 'CLUB_CHANGED';
      const summary = existing.isReleaseOnly
        ? `${params.actorName} aprovou a liberação de ${currentClubName} por ${targetMemberLabel}.`
        : `${params.actorName} aprovou a troca de ${currentClubName} para ${targetClubName ?? finalClubId} para ${targetMemberLabel}.`;

      await this.recordAuditLogUseCase.execute({
        federationId: params.federationId,
        actorUserId: params.actorUserId,
        actorRole: params.actorRole,
        action,
        entityType: 'club_change_request',
        entityId: approved.id,
        before: { clubId: existing.currentClubId },
        after: {
          clubId: finalClubId,
          autoRevokedClubLockedInvites: autoRevokedInvitesCount,
        },
        metadata: {
          clubId: finalClubId ?? existing.currentClubId,
          clubName: targetClubName ?? currentClubName,
          previousClubName: currentClubName,
          targetMemberId: member.id,
          targetMemberName: existingWithUser.memberName,
          targetMemberUsername: existingWithUser.memberUsername,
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
    // Regra: T05-05 — defesa em profundidade de RBAC
    assertFederationAdminRole(params.actorRole);

    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      params.federationId,
    );
    if (!activeSeason || activeSeason.status === 'finished') {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      // Regra: FED-MEM-10 (A12-04, A13-05) — lock de temporada + checagem de Draft ativo dentro da transação (anti-TOCTOU)
      await this.clubDrawSessionRepository.lockSeasonForDrawSession(
        params.federationId,
        activeSeason.id,
      );
      const hasActiveDraft =
        await this.activeDraftSessionChecker.hasActiveDraftSession(
          params.federationId,
          activeSeason.id,
        );
      if (hasActiveDraft) {
        throw new DraftInProgressError();
      }

      const memberWithUser =
        await this.federationMemberRepository.findByIdWithUser(
          params.federationId,
          params.memberId,
        );
      if (!memberWithUser) {
        throw new MemberNotFoundError();
      }
      const member = memberWithUser.member;

      // Regra: FED-MEM-10 (A12-04) — admin não pode desvincular clube do owner
      if (
        member.role === FederationMemberRole.OWNER &&
        params.actorRole !== FederationMemberRole.OWNER
      ) {
        throw new CannotUnassignOwnerClubError();
      }

      if (!member.clubId) {
        throw new MemberHasNoClubError();
      }

      const releasedClubId = member.clubId;
      const releasedClubLookup = await this.findClubsByIdsUseCase.execute(
        [params.federationId],
        [releasedClubId],
        [activeSeason.id],
      );
      const releasedClub = releasedClubLookup[0] ?? null;
      const releasedClubName = releasedClub?.name ?? releasedClubId;
      const now = this.clock.now();

      await this.closeClubManagerTenureUseCase.closeByMember({
        federationId: params.federationId,
        memberId: member.id,
        endedSeasonId: activeSeason.id,
        endReason: 'admin_unassigned',
      });

      await this.updateClubEconomyUseCase.execute({
        federationId: params.federationId,
        clubId: releasedClubId,
        isEconomyFrozen: true,
        ...(releasedClub ? { expectedVersion: releasedClub.version } : {}),
      });

      const unbound = member.unbindClub({ now });
      await this.federationMemberRepository.update(unbound, {
        expectedVersion: member.version,
      });

      await this.clubChangeRequestRepository.cancelPendingByMember(
        params.federationId,
        activeSeason.id,
        member.id,
        now,
      );

      await this.clubDrawSessionRepository.removeCheckinInOpenLobby(
        params.federationId,
        activeSeason.id,
        member.id,
      );

      const targetLabel = `${memberWithUser.userName} (@${memberWithUser.username})`;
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
          clubName: releasedClubName,
          targetMemberId: member.id,
          targetMemberName: memberWithUser.userName,
          targetMemberUsername: memberWithUser.username,
          actorName: params.actorName,
          summary: `${params.actorName} desvinculou ${targetLabel} de ${releasedClubName} e congelou a vaga.`,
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
