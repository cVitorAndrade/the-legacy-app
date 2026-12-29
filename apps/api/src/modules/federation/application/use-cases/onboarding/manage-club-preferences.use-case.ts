import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { ClubNotFoundError } from 'src/modules/club/application/errors/club-not-found.error';
import {
  FindClubsByIdsUseCase,
  ListSeasonClubsUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { OpenClubManagerTenureUseCase } from 'src/modules/club/application/use-cases/manage-club-tenure/manage-club-tenure.use-case';
import { UpdateClubEconomyUseCase } from 'src/modules/club/application/use-cases/update-club-economy/update-club-economy.use-case';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import {
  ActiveSeasonRequiredError,
  ClubAlreadyClaimedError,
  ClubReservedByInviteError,
  MemberAlreadyHasClubError,
  MemberNotFoundError,
  OnboardingModeNotAllowedError,
  PreferenceRequestNotFoundError,
  WaitlistError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { assertFederationAdminRole } from 'src/modules/federation/application/policies/assert-federation-admin-role';
import { ClubPreferenceRequest } from 'src/modules/federation/domain/entities/club-preference-request.entity';
import { ClubDrawSessionRepository } from 'src/modules/federation/domain/repositories/club-draw-session.repository';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

// Regra: FED-MEM-04, FED-MEM-05, FED-MEM-06, FED-MEM-07, FED-MEM-09, FED-MEM-11, FED-MEM-12, FED-INV-01, PLT-AUD-01, T05-05
@Injectable()
export class ManageClubPreferencesUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly federationInviteRepository: FederationInviteRepository,
    private readonly clubPreferenceRequestRepository: ClubPreferenceRequestRepository,
    private readonly clubDrawSessionRepository: ClubDrawSessionRepository,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly listSeasonClubsUseCase: ListSeasonClubsUseCase,
    private readonly findClubsByIdsUseCase: FindClubsByIdsUseCase,
    private readonly updateClubEconomyUseCase: UpdateClubEconomyUseCase,
    private readonly openClubManagerTenureUseCase: OpenClubManagerTenureUseCase,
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
    preferredClubIds: string[];
    anyAvailableClub: boolean;
    note?: string | null;
    ipAddress?: string | null;
  }): Promise<{ requestId: string; status: string }> {
    const federation = await this.federationRepository.findById(
      params.federationId,
    );
    if (!federation) {
      throw new FederationNotFoundError();
    }

    const policy = federation.clubAssignmentPolicy;
    if (policy.mode !== 'admin_assign') {
      throw new OnboardingModeNotAllowedError(
        'MODE_NOT_ADMIN_ASSIGN',
        'Esta federação não utiliza pedidos de preferência para atribuição de clube.',
      );
    }

    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      federation.id,
    );
    if (!activeSeason || activeSeason.status === 'finished') {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      const now = this.clock.now();
      const [member, seasonClubs, members, activeClubLockedInvites] =
        await Promise.all([
          this.federationMemberRepository.findByUserAndFederation(
            params.userId,
            federation.id,
          ),
          this.listSeasonClubsUseCase.execute(federation.id, activeSeason.id),
          this.federationMemberRepository.findManyByFederation(federation.id),
          this.federationInviteRepository.listActiveClubLockedByFederation(
            federation.id,
            now,
          ),
        ]);

      if (!member) {
        throw new MemberNotFoundError();
      }
      if (member.clubId !== null) {
        throw new MemberAlreadyHasClubError();
      }

      // Regra: A12-08 — impede sobreposição simultânea entre fila FIFO e ClubPreferenceRequest
      if (member.status === 'waitlist') {
        throw new WaitlistError(
          'WAITLIST_CONFLICTS_WITH_PREFERENCE',
          'Você já está na fila de espera FIFO. Saia da fila antes de enviar um pedido de preferências de clube.',
          'CONFLICT',
        );
      }

      const validClubIds = new Set(seasonClubs.map((c) => c.id));
      const occupiedClubIds = new Set(
        members
          .map((m) => m.member.clubId)
          .filter((id): id is string => id !== null),
      );
      const reservedClubIds = new Set(
        activeClubLockedInvites
          .map((invite) => invite.targetClubId)
          .filter((id): id is string => id !== null),
      );
      const hasVacantClubs = seasonClubs.some(
        (club) =>
          !occupiedClubIds.has(club.id) && !reservedClubIds.has(club.id),
      );
      if (!hasVacantClubs) {
        throw new DomainError(
          'Não há clubes vagos disponíveis nesta temporada para envio de preferências. Utilize a fila de espera.',
          { code: 'NO_VACANT_CLUBS_FOR_PREFERENCE', kind: 'DOMAIN_RULE' },
        );
      }

      const effectivePreferredIds = policy.allowPreferenceList
        ? params.preferredClubIds.map((id) => id.trim()).filter(Boolean)
        : [];
      const effectiveAnyAvailable = policy.allowPreferenceList
        ? params.anyAvailableClub
        : true;

      for (const clubId of effectivePreferredIds) {
        if (!validClubIds.has(clubId)) {
          throw new ClubNotFoundError();
        }
        if (occupiedClubIds.has(clubId)) {
          const clubName = seasonClubs.find((c) => c.id === clubId)?.name;
          throw new ClubAlreadyClaimedError(clubName);
        }
        // Regra: FED-INV-01 — clubes reservados por convite club_locked ativo não podem ser escolhidos em preferências
        if (reservedClubIds.has(clubId)) {
          const clubName = seasonClubs.find((c) => c.id === clubId)?.name;
          throw new ClubReservedByInviteError(clubName);
        }
      }

      const preferenceRequest = new ClubPreferenceRequest(
        {
          federationId: federation.id,
          seasonId: activeSeason.id,
          memberId: member.id,
          preferredClubIds: effectivePreferredIds,
          anyAvailableClub: effectiveAnyAvailable,
          note: params.note ?? null,
          status: 'pending',
          createdAt: now,
          updatedAt: now,
        },
        this.random.uuid(),
      );

      // Substitui eventual pedido pendente anterior do mesmo membro na temporada
      await this.clubPreferenceRequestRepository.cancelPendingByMember(
        federation.id,
        activeSeason.id,
        member.id,
        now,
      );
      await this.clubPreferenceRequestRepository.create(preferenceRequest);

      const summary = `${params.userName} (@${params.username}) enviou pedido de preferências de clube à comissão.`;
      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: params.userId,
        actorRole: member.role,
        action: 'PREFERENCE_SUBMITTED',
        entityType: 'club_preference_request',
        entityId: preferenceRequest.id,
        before: null,
        after: {
          preferredClubIds: preferenceRequest.preferredClubIds,
          anyAvailableClub: preferenceRequest.anyAvailableClub,
          note: preferenceRequest.note,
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
        federationId: federation.id,
        aggregateType: 'club_preference_request',
        aggregateId: preferenceRequest.id,
        eventType: 'federation.club_preference.submitted',
        payload: {
          requestId: preferenceRequest.id,
          memberId: member.id,
          seasonId: activeSeason.id,
        },
      });

      return {
        requestId: preferenceRequest.id,
        status: preferenceRequest.status,
      };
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
        await this.clubPreferenceRequestRepository.findPendingByMember(
          params.federationId,
          activeSeason.id,
          member.id,
        );
      if (!existing) {
        throw new PreferenceRequestNotFoundError();
      }

      const now = this.clock.now();
      const cancelled = existing.cancel(now);
      const transitioned =
        await this.clubPreferenceRequestRepository.update(cancelled);
      if (!transitioned) {
        throw new DomainError(
          'Esta solicitação de preferências já foi encerrada anteriormente.',
          { code: 'PREFERENCE_REQUEST_NOT_PENDING', kind: 'CONFLICT' },
        );
      }

      await this.recordAuditLogUseCase.execute({
        federationId: params.federationId,
        actorUserId: params.userId,
        actorRole: member.role,
        action: 'PREFERENCE_CANCELLED',
        entityType: 'club_preference_request',
        entityId: cancelled.id,
        before: { status: existing.status },
        after: { status: cancelled.status },
        metadata: {
          actorName: params.userName,
          targetMemberId: member.id,
          targetMemberName: params.userName,
          targetMemberUsername: params.username,
          summary: `${params.userName} (@${params.username}) cancelou a solicitação de preferências de clube.`,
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
    clubId?: string | null;
    actorUserId: string;
    actorName: string;
    actorRole: FederationMemberRole;
    ipAddress?: string | null;
  }): Promise<{
    requestId: string;
    status: string;
    assignedClubId: string | null;
  }> {
    // Regra: T05-05 — defesa em profundidade de RBAC
    assertFederationAdminRole(params.actorRole);

    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      params.federationId,
    );
    if (!activeSeason || activeSeason.status === 'finished') {
      throw new ActiveSeasonRequiredError();
    }

    if (params.decision === 'reject') {
      return this.transactionManagerService.execute(async () => {
        const existingWithUser =
          await this.clubPreferenceRequestRepository.findByIdWithUser(
            params.federationId,
            params.requestId,
          );
        if (!existingWithUser) {
          throw new PreferenceRequestNotFoundError();
        }
        const existing = existingWithUser.request;

        // Regra: A12-04 — não revisar pedido de temporada anterior
        if (existing.seasonId !== activeSeason.id) {
          throw new DomainError(
            'Esta solicitação pertence a uma temporada anterior e não pode ser revisada na temporada atual.',
            { code: 'REQUEST_SEASON_MISMATCH', kind: 'CONFLICT' },
          );
        }

        const now = this.clock.now();
        const rejected = existing.reject({
          resolvedByUserId: params.actorUserId,
          now,
        });
        const transitioned =
          await this.clubPreferenceRequestRepository.update(rejected);
        if (!transitioned) {
          throw new DomainError(
            'Esta solicitação de preferências já foi encerrada anteriormente.',
            { code: 'PREFERENCE_REQUEST_NOT_PENDING', kind: 'CONFLICT' },
          );
        }

        const targetLabel = `${existingWithUser.memberName} (@${existingWithUser.memberUsername})`;
        await this.recordAuditLogUseCase.execute({
          federationId: params.federationId,
          actorUserId: params.actorUserId,
          actorRole: params.actorRole,
          action: 'PREFERENCE_REJECTED',
          entityType: 'club_preference_request',
          entityId: rejected.id,
          before: { status: existing.status },
          after: { status: rejected.status },
          metadata: {
            actorName: params.actorName,
            targetMemberId: existing.memberId,
            targetMemberName: existingWithUser.memberName,
            targetMemberUsername: existingWithUser.memberUsername,
            summary: `${params.actorName} recusou a solicitação de preferência de clube de ${targetLabel}.`,
          },
          ipAddress: params.ipAddress ?? null,
        });

        return {
          requestId: rejected.id,
          status: rejected.status,
          assignedClubId: null,
        };
      });
    }

    const targetClubId = params.clubId?.trim();
    if (!targetClubId) {
      throw new ClubNotFoundError();
    }

    const existing = await this.clubPreferenceRequestRepository.findById(
      params.federationId,
      params.requestId,
    );
    if (!existing) {
      throw new PreferenceRequestNotFoundError();
    }
    if (existing.seasonId !== activeSeason.id) {
      throw new DomainError(
        'Esta solicitação pertence a uma temporada anterior e não pode ser aprovada na temporada atual.',
        { code: 'REQUEST_SEASON_MISMATCH', kind: 'CONFLICT' },
      );
    }
    if (existing.status !== 'pending') {
      throw new DomainError(
        'Esta solicitação de preferências já foi encerrada anteriormente.',
        { code: 'PREFERENCE_REQUEST_NOT_PENDING', kind: 'CONFLICT' },
      );
    }

    const assigned = await this.assignClubToMember({
      federationId: params.federationId,
      memberId: existing.memberId,
      clubId: targetClubId,
      preferenceRequestId: existing.id,
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      ipAddress: params.ipAddress,
    });

    return {
      requestId: existing.id,
      status: 'approved',
      assignedClubId: assigned.clubId,
    };
  }

  async assignClubToMember(params: {
    federationId: string;
    memberId: string;
    clubId: string;
    preferenceRequestId?: string;
    actorUserId: string;
    actorName: string;
    actorRole: FederationMemberRole;
    ipAddress?: string | null;
  }): Promise<{ clubId: string; memberId: string; version: number }> {
    // Regra: T05-05 — defesa em profundidade de RBAC
    assertFederationAdminRole(params.actorRole);

    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      params.federationId,
    );
    if (!activeSeason || activeSeason.status === 'finished') {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      // Regra: A12-04, A13-05 — ordem global de locks: federations -> seasons -> ... -> clubs -> members
      await this.federationMemberRepository.lockFederationForWaitlist(
        params.federationId,
      );
      await this.clubDrawSessionRepository.lockSeasonForDrawSession(
        params.federationId,
        activeSeason.id,
      );

      const [memberWithUser, clubs, currentOccupant] = await Promise.all([
        this.federationMemberRepository.findByIdWithUser(
          params.federationId,
          params.memberId,
        ),
        this.findClubsByIdsUseCase.execute(
          [params.federationId],
          [params.clubId],
          [activeSeason.id],
        ),
        this.federationMemberRepository.findByClubId(
          params.federationId,
          params.clubId,
        ),
      ]);

      if (!memberWithUser) {
        throw new MemberNotFoundError();
      }
      const member = memberWithUser.member;
      if (member.clubId !== null) {
        throw new MemberAlreadyHasClubError(
          'Este membro já comanda um clube nesta federação.',
        );
      }

      const club = clubs[0] ?? null;
      if (!club) {
        throw new ClubNotFoundError();
      }
      if (currentOccupant) {
        throw new ClubAlreadyClaimedError(club.name);
      }

      const now = this.clock.now();
      const wasInWaitlist = member.status === 'waitlist';

      // Transiciona o pedido explícito de preferência atomicamente ANTES de vincular o clube (evita corrida approve vs reject/cancel)
      if (params.preferenceRequestId) {
        const pendingPreference =
          await this.clubPreferenceRequestRepository.findById(
            params.federationId,
            params.preferenceRequestId,
          );
        if (!pendingPreference) {
          throw new PreferenceRequestNotFoundError();
        }
        if (pendingPreference.seasonId !== activeSeason.id) {
          throw new DomainError(
            'Esta solicitação pertence a uma temporada anterior e não pode ser aprovada na temporada atual.',
            { code: 'REQUEST_SEASON_MISMATCH', kind: 'CONFLICT' },
          );
        }
        const approved = pendingPreference.approve({
          assignedClubId: club.id,
          resolvedByUserId: params.actorUserId,
          now,
        });
        const transitioned =
          await this.clubPreferenceRequestRepository.update(approved);
        if (!transitioned) {
          throw new DomainError(
            'Esta solicitação de preferências já foi encerrada anteriormente.',
            { code: 'PREFERENCE_REQUEST_NOT_PENDING', kind: 'CONFLICT' },
          );
        }
      }

      // Regra: FED-INV-01 (A12-04) — auto-revoga convite club_locked pendente na mesma transação
      const autoRevokedInvitesCount =
        await this.federationInviteRepository.revokeActiveClubLockedByClubId({
          federationId: params.federationId,
          clubId: club.id,
          revokedByUserId: params.actorUserId,
          revokedAt: now,
        });

      const updatedClub = await this.updateClubEconomyUseCase.execute({
        federationId: params.federationId,
        clubId: club.id,
        isEconomyFrozen: false,
        expectedVersion: club.version,
      });

      const boundMember = member.bindClub({
        clubId: club.id,
        bindingOrigin: 'admin_assign',
        now,
      });
      await this.federationMemberRepository.update(boundMember, {
        expectedVersion: member.version,
      });

      await this.openClubManagerTenureUseCase.execute({
        federationId: params.federationId,
        clubId: club.id,
        memberId: boundMember.id,
        startedSeasonId: activeSeason.id,
        bindingOrigin: 'admin_assign',
      });

      // Se foi atribuição direta sem preferenceRequestId, encerra eventual pedido pendente do membro
      if (!params.preferenceRequestId) {
        const pendingPreference =
          await this.clubPreferenceRequestRepository.findPendingByMember(
            params.federationId,
            activeSeason.id,
            boundMember.id,
          );
        if (pendingPreference && pendingPreference.status === 'pending') {
          const approved = pendingPreference.approve({
            assignedClubId: club.id,
            resolvedByUserId: params.actorUserId,
            now,
          });
          await this.clubPreferenceRequestRepository.update(approved);
        }
      }

      // Regra: FED-MEM-05 (A12-06, A13-05) — limpa check-in órfão de club_draw no lobby aberto
      await this.clubDrawSessionRepository.removeCheckinInOpenLobby(
        params.federationId,
        activeSeason.id,
        boundMember.id,
      );

      if (wasInWaitlist) {
        await this.federationMemberRepository.compactWaitlistPositions(
          params.federationId,
          now,
        );
      }

      const targetLabel = `${memberWithUser.userName} (@${memberWithUser.username})`;
      const summary = `${params.actorName} atribuiu o comando de ${club.name} para ${targetLabel}.`;
      await this.recordAuditLogUseCase.execute({
        federationId: params.federationId,
        actorUserId: params.actorUserId,
        actorRole: params.actorRole,
        action: 'ADMIN_ASSIGNED',
        entityType: 'club',
        entityId: club.id,
        before: { clubId: null, isEconomyFrozen: club.isEconomyFrozen },
        after: {
          clubId: club.id,
          memberId: boundMember.id,
          bindingOrigin: 'admin_assign',
          isEconomyFrozen: false,
          autoRevokedClubLockedInvites: autoRevokedInvitesCount,
          version: updatedClub.version,
        },
        metadata: {
          clubId: club.id,
          clubName: club.name,
          targetMemberId: boundMember.id,
          targetMemberName: memberWithUser.userName,
          targetMemberUsername: memberWithUser.username,
          actorName: params.actorName,
          summary,
        },
        ipAddress: params.ipAddress ?? null,
      });

      await this.enqueueOutboxEventUseCase.execute({
        federationId: params.federationId,
        aggregateType: 'club',
        aggregateId: club.id,
        eventType: 'federation.club.admin_assigned',
        payload: {
          clubId: club.id,
          memberId: boundMember.id,
          assignedByUserId: params.actorUserId,
        },
      });

      return {
        clubId: club.id,
        memberId: boundMember.id,
        version: updatedClub.version,
      };
    });
  }
}
