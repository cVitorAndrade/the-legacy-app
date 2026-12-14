import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { ClubNotFoundError } from 'src/modules/club/application/errors/club-not-found.error';
import { FindClubsByIdsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { OpenClubManagerTenureUseCase } from 'src/modules/club/application/use-cases/manage-club-tenure/manage-club-tenure.use-case';
import { UpdateClubEconomyUseCase } from 'src/modules/club/application/use-cases/update-club-economy/update-club-economy.use-case';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import {
  ActiveSeasonRequiredError,
  ClubAlreadyClaimedError,
  EnterWithoutClubNotAllowedError,
  MemberAlreadyHasClubError,
  MemberNotFoundError,
  OnboardingModeNotAllowedError,
  WaitlistError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { ListSeasonClubsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

export interface ClaimClubRequest {
  federationId: string;
  clubId: string;
  expectedVersion?: number;
  userId: string;
  userName: string;
  username: string;
  ipAddress?: string | null;
}

// Regra: FED-MEM-03, FED-MEM-07, FED-MEM-09, FED-MEM-11, PLT-AUD-01
@Injectable()
export class ClaimClubUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly clubPreferenceRequestRepository: ClubPreferenceRequestRepository,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly findClubsByIdsUseCase: FindClubsByIdsUseCase,
    private readonly updateClubEconomyUseCase: UpdateClubEconomyUseCase,
    private readonly openClubManagerTenureUseCase: OpenClubManagerTenureUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly clock: Clock,
  ) {}

  async execute(request: ClaimClubRequest): Promise<{
    clubId: string;
    memberId: string;
    version: number;
  }> {
    const federation = await this.federationRepository.findById(
      request.federationId,
    );
    if (!federation) {
      throw new FederationNotFoundError();
    }

    if (federation.clubAssignmentPolicy.mode !== 'self_pick') {
      throw new OnboardingModeNotAllowedError(
        'MODE_NOT_SELF_PICK',
        'Esta federação não permite assumir clubes diretamente. Siga a dinâmica configurada pelo organizador.',
      );
    }

    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      federation.id,
    );
    if (!activeSeason) {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      const member =
        await this.federationMemberRepository.findByUserAndFederation(
          request.userId,
          federation.id,
        );
      if (!member) {
        throw new MemberNotFoundError();
      }
      if (member.clubId !== null) {
        throw new MemberAlreadyHasClubError();
      }

      const [clubs, existingOccupant] = await Promise.all([
        this.findClubsByIdsUseCase.execute(
          [federation.id],
          [request.clubId],
          [activeSeason.id],
        ),
        this.federationMemberRepository.findByClubId(
          federation.id,
          request.clubId,
        ),
      ]);

      const club = clubs[0] ?? null;
      if (!club) {
        throw new ClubNotFoundError();
      }
      if (existingOccupant) {
        throw new ClubAlreadyClaimedError(club.name);
      }

      const now = this.clock.now();
      const wasInWaitlist = member.status === 'waitlist';

      // Lock otimista em Club.version + descongela economia
      const updatedClub = await this.updateClubEconomyUseCase.execute({
        federationId: federation.id,
        clubId: club.id,
        isEconomyFrozen: false,
        expectedVersion: request.expectedVersion ?? club.version,
      });

      const boundMember = member.bindClub({
        clubId: club.id,
        bindingOrigin: 'self_pick',
        now,
      });
      await this.federationMemberRepository.update(boundMember);

      await this.openClubManagerTenureUseCase.execute({
        federationId: federation.id,
        clubId: club.id,
        memberId: boundMember.id,
        startedSeasonId: activeSeason.id,
        bindingOrigin: 'self_pick',
      });

      await this.clubPreferenceRequestRepository.cancelPendingByMember(
        federation.id,
        activeSeason.id,
        boundMember.id,
        now,
      );

      if (wasInWaitlist) {
        await this.federationMemberRepository.compactWaitlistPositions(
          federation.id,
          now,
        );
      }

      const summary = `${request.userName} (@${request.username}) assumiu o comando de ${club.name}.`;
      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: request.userId,
        actorRole: boundMember.role,
        action: 'CLUB_SELF_PICKED',
        entityType: 'club',
        entityId: club.id,
        before: { clubId: null, isEconomyFrozen: club.isEconomyFrozen },
        after: {
          clubId: club.id,
          memberId: boundMember.id,
          bindingOrigin: 'self_pick',
          isEconomyFrozen: false,
          version: updatedClub.version,
        },
        metadata: {
          clubId: club.id,
          actorName: request.userName,
          summary,
        },
        ipAddress: request.ipAddress ?? null,
      });

      await this.enqueueOutboxEventUseCase.execute({
        federationId: federation.id,
        aggregateType: 'club',
        aggregateId: club.id,
        eventType: 'federation.club.claimed',
        payload: {
          clubId: club.id,
          memberId: boundMember.id,
          bindingOrigin: 'self_pick',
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

// Regra: FED-MEM-06, FED-MEM-09
@Injectable()
export class ManageWaitlistAndSpectatorUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly listSeasonClubsUseCase: ListSeasonClubsUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly clock: Clock,
  ) {}

  async joinWaitlist(params: {
    federationId: string;
    userId: string;
    userName: string;
    username: string;
    ipAddress?: string | null;
  }): Promise<{ position: number }> {
    const federation = await this.federationRepository.findById(
      params.federationId,
    );
    if (!federation) {
      throw new FederationNotFoundError();
    }

    if (!federation.clubAssignmentPolicy.allowWaitlistWhenFull) {
      throw new WaitlistError(
        'WAITLIST_DISABLED',
        'A fila de espera não está habilitada nesta federação.',
      );
    }

    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      federation.id,
    );
    if (!activeSeason) {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      // Regra: FED-MEM-06 — serializa entradas concorrentes na fila FIFO
      await this.federationMemberRepository.lockFederationForWaitlist(
        federation.id,
      );

      const [member, seasonClubs, members] = await Promise.all([
        this.federationMemberRepository.findByUserAndFederation(
          params.userId,
          federation.id,
        ),
        this.listSeasonClubsUseCase.execute(federation.id, activeSeason.id),
        this.federationMemberRepository.findManyByFederation(federation.id),
      ]);

      if (!member) {
        throw new MemberNotFoundError();
      }
      if (member.clubId !== null) {
        throw new MemberAlreadyHasClubError();
      }
      if (member.status === 'waitlist' && member.waitlistPosition !== null) {
        return { position: member.waitlistPosition };
      }

      if (seasonClubs.length === 0) {
        throw new WaitlistError(
          'WAITLIST_REQUIRES_FULL_FEDERATION',
          'Esta temporada não possui clubes cadastrados para abertura de fila de espera.',
        );
      }

      const occupiedClubIds = new Set(
        members
          .map((m) => m.member.clubId)
          .filter((id): id is string => id !== null),
      );
      const hasVacantClub = seasonClubs.some(
        (club) => !occupiedClubIds.has(club.id),
      );
      if (hasVacantClub) {
        throw new WaitlistError(
          'WAITLIST_REQUIRES_FULL_FEDERATION',
          'Ainda existem clubes vagos nesta temporada. A fila de espera só é usada quando a federação está lotada.',
        );
      }

      const maxPosition =
        await this.federationMemberRepository.findMaxWaitlistPosition(
          federation.id,
        );
      const nextPosition = maxPosition + 1;
      const now = this.clock.now();
      const updated = member.enterWaitlist({ position: nextPosition, now });
      await this.federationMemberRepository.update(updated);

      const summary = `${params.userName} (@${params.username}) entrou na fila de espera FIFO na posição #${nextPosition}.`;
      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: params.userId,
        actorRole: updated.role,
        action: 'WAITLIST_JOINED',
        entityType: 'federation_member',
        entityId: updated.id,
        before: { status: member.status, waitlistPosition: null },
        after: { status: 'waitlist', waitlistPosition: nextPosition },
        metadata: { actorName: params.userName, summary },
        ipAddress: params.ipAddress ?? null,
      });

      await this.enqueueOutboxEventUseCase.execute({
        federationId: federation.id,
        aggregateType: 'federation_member',
        aggregateId: updated.id,
        eventType: 'federation.waitlist.joined',
        payload: { memberId: updated.id, position: nextPosition },
      });

      return { position: nextPosition };
    });
  }

  async leaveWaitlist(params: {
    federationId: string;
    userId: string;
    userName: string;
    username: string;
    ipAddress?: string | null;
  }): Promise<{ removed: boolean }> {
    return this.transactionManagerService.execute(async () => {
      await this.federationMemberRepository.lockFederationForWaitlist(
        params.federationId,
      );

      const member =
        await this.federationMemberRepository.findByUserAndFederation(
          params.userId,
          params.federationId,
        );
      if (!member) {
        throw new MemberNotFoundError();
      }
      if (member.status !== 'waitlist') {
        return { removed: false };
      }

      const now = this.clock.now();
      const updated = member.leaveWaitlist({ now });
      await this.federationMemberRepository.update(updated);
      await this.federationMemberRepository.compactWaitlistPositions(
        params.federationId,
        now,
      );

      await this.recordAuditLogUseCase.execute({
        federationId: params.federationId,
        actorUserId: params.userId,
        actorRole: updated.role,
        action: 'WAITLIST_LEFT',
        entityType: 'federation_member',
        entityId: updated.id,
        before: {
          status: member.status,
          waitlistPosition: member.waitlistPosition,
        },
        after: { status: updated.status, waitlistPosition: null },
        metadata: {
          actorName: params.userName,
          summary: `${params.userName} (@${params.username}) saiu da fila de espera.`,
        },
        ipAddress: params.ipAddress ?? null,
      });

      return { removed: true };
    });
  }

  async enterWithoutClub(params: {
    federationId: string;
    userId: string;
    userName: string;
    username: string;
    ipAddress?: string | null;
  }): Promise<{ memberId: string; status: string }> {
    const federation = await this.federationRepository.findById(
      params.federationId,
    );
    if (!federation) {
      throw new FederationNotFoundError();
    }

    return this.transactionManagerService.execute(async () => {
      const member =
        await this.federationMemberRepository.findByUserAndFederation(
          params.userId,
          federation.id,
        );
      if (!member) {
        throw new MemberNotFoundError();
      }
      if (member.clubId !== null) {
        throw new MemberAlreadyHasClubError();
      }
      if (
        !federation.clubAssignmentPolicy.allowSpectatorOrAdminWithoutClub &&
        !member.isStaffRole
      ) {
        throw new EnterWithoutClubNotAllowedError();
      }

      const now = this.clock.now();
      let updated = member;
      if (member.status === 'waitlist') {
        updated = member.leaveWaitlist({ now });
        await this.federationMemberRepository.update(updated);
        await this.federationMemberRepository.compactWaitlistPositions(
          federation.id,
          now,
        );
      }

      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: params.userId,
        actorRole: updated.role,
        action: 'ENTERED_WITHOUT_CLUB',
        entityType: 'federation_member',
        entityId: updated.id,
        before: { status: member.status },
        after: { status: updated.status },
        metadata: {
          actorName: params.userName,
          summary: `${params.userName} (@${params.username}) acessou a federação sem clube vinculado.`,
        },
        ipAddress: params.ipAddress ?? null,
      });

      return { memberId: updated.id, status: updated.status };
    });
  }
}
