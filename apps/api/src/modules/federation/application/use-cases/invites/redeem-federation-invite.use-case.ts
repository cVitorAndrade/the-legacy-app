import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { FindClubsByIdsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { OpenClubManagerTenureUseCase } from 'src/modules/club/application/use-cases/manage-club-tenure/manage-club-tenure.use-case';
import { UpdateClubEconomyUseCase } from 'src/modules/club/application/use-cases/update-club-economy/update-club-economy.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import {
  AlreadyHasStaffRoleError,
  InvalidInviteOperationError,
  InviteAlreadyRedeemedError,
  InviteExhaustedError,
  InviteExpiredError,
  InviteNotFoundError,
  InviteRevokedError,
} from 'src/modules/federation/application/errors/federation-invite.errors';
import {
  ActiveSeasonRequiredError,
  ClubAlreadyClaimedError,
  FederationJoinNotAllowedError,
  MemberAlreadyHasClubError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { FederationInviteRedemption } from 'src/modules/federation/domain/entities/federation-invite-redemption.entity';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { ClubDrawSessionRepository } from 'src/modules/federation/domain/repositories/club-draw-session.repository';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationJoinRequestRepository } from 'src/modules/federation/domain/repositories/federation-join-request.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { hasEqualOrHigherStaffRole } from 'src/modules/federation/domain/services/federation-rbac.policy';
import { normalizeInviteCode } from 'src/modules/federation/domain/services/invite-code.service';
import { ListFederationClubAccountsUseCase } from 'src/modules/finance/application/use-cases/list-federation-club-accounts/list-federation-club-accounts.use-case';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { deriveIsLiveDraftPending } from 'src/shared/domain/federation/federation-visibility.policy';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/money/to-safe-monetary-number';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

const MIN_INVITE_CODE_LENGTH = 6;

export type RedeemInviteRedirectTarget =
  | 'onboarding'
  | 'club_bound'
  | 'staff_panel';

export interface RedeemFederationInviteRequest {
  rawCode: string;
  userId: string;
  userName: string;
  username: string;
  ipAddress?: string | null;
}

export interface RedeemFederationInviteResponse {
  federationId: string;
  federationName: string;
  inviteId: string;
  inviteCode: string;
  memberId: string;
  redirectTarget: RedeemInviteRedirectTarget;
  assignedRole: FederationMemberRole;
  isLiveDraftPending: boolean;
  assignedClub: {
    id: string;
    name: string;
    abbreviation: string;
    divisionName: string;
    budget: number;
    currencySymbol: string;
  } | null;
}

// Regra: FED-INV-02, FED-INV-03, FED-INV-05, FED-INV-06, FED-MEM-05, FED-MEM-07, FED-MEM-09, FED-MEM-11, FED-MEM-12, PLT-AUD-01
@Injectable()
export class RedeemFederationInviteUseCase {
  constructor(
    private readonly federationInviteRepository: FederationInviteRepository,
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly federationJoinRequestRepository: FederationJoinRequestRepository,
    private readonly clubPreferenceRequestRepository: ClubPreferenceRequestRepository,
    private readonly clubDrawSessionRepository: ClubDrawSessionRepository,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly findClubsByIdsUseCase: FindClubsByIdsUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly listFederationClubAccountsUseCase: ListFederationClubAccountsUseCase,
    private readonly updateClubEconomyUseCase: UpdateClubEconomyUseCase,
    private readonly openClubManagerTenureUseCase: OpenClubManagerTenureUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: RedeemFederationInviteRequest,
  ): Promise<RedeemFederationInviteResponse> {
    const normalizedCode = normalizeInviteCode(request.rawCode);
    if (normalizedCode.length < MIN_INVITE_CODE_LENGTH) {
      throw new InviteNotFoundError();
    }

    return this.transactionManagerService.execute(async () => {
      const invite =
        await this.federationInviteRepository.findByCode(normalizedCode);
      if (!invite) {
        throw new InviteNotFoundError();
      }

      const federation = await this.federationRepository.findById(
        invite.federationId,
      );
      if (!federation) {
        throw new InviteNotFoundError();
      }

      const now = this.clock.now();

      const alreadyRedeemed =
        await this.federationInviteRepository.hasUserRedeemedInvite(
          invite.id,
          request.userId,
        );
      if (alreadyRedeemed) {
        throw new InviteAlreadyRedeemedError();
      }

      if (invite.revokedAt !== null) {
        throw new InviteRevokedError();
      }
      if (
        invite.expiresAt !== null &&
        invite.expiresAt.getTime() <= now.getTime()
      ) {
        throw new InviteExpiredError();
      }
      if (invite.maxUses !== null && invite.usedCount >= invite.maxUses) {
        throw new InviteExhaustedError();
      }

      // Serializa alterações de fila FIFO e vínculos de clube na ordem global (federations -> seasons -> ...)
      let existingMember: FederationMember | null;
      const activeSeason =
        await this.findActiveSeasonByFederationUseCase.execute(federation.id);
      const isLiveDraftPending = deriveIsLiveDraftPending(activeSeason);

      if (invite.kind === 'club_locked') {
        await this.federationMemberRepository.lockFederationForWaitlist(
          federation.id,
        );
        if (activeSeason && activeSeason.status !== 'finished') {
          // Regra: A13-05 — serializa com check-ins de club_draw na ordem global (federations -> seasons -> ...)
          await this.clubDrawSessionRepository.lockSeasonForDrawSession(
            federation.id,
            activeSeason.id,
          );
        }
        existingMember =
          await this.federationMemberRepository.findByUserAndFederation(
            request.userId,
            federation.id,
          );
      } else {
        const initialExistingMember =
          await this.federationMemberRepository.findByUserAndFederation(
            request.userId,
            federation.id,
          );
        if (initialExistingMember?.status === 'waitlist') {
          await this.federationMemberRepository.lockFederationForWaitlist(
            federation.id,
          );
          existingMember =
            await this.federationMemberRepository.findByUserAndFederation(
              request.userId,
              federation.id,
            );
        } else {
          existingMember = initialExistingMember;
        }
      }

      let resolvedMember: FederationMember;
      let assignedClub: RedeemFederationInviteResponse['assignedClub'] = null;
      let assignedClubId: string | null = null;
      let assignedClubWasFrozen = true;
      let redirectTarget: RedeemInviteRedirectTarget = 'onboarding';

      if (invite.kind === 'club_locked') {
        if (!invite.targetClubId) {
          throw new InvalidInviteOperationError(
            'Convite direto sem clube vinculado.',
            'CLUB_REQUIRED',
          );
        }

        if (existingMember?.clubId) {
          throw new MemberAlreadyHasClubError(
            'Você já comanda um clube nesta federação. Solicite troca ou liberação à comissão antes de resgatar um convite de clube.',
          );
        }

        if (!activeSeason || activeSeason.status === 'finished') {
          throw new ActiveSeasonRequiredError();
        }

        const [clubs, currentOccupant, competitions, clubAccountsById] =
          await Promise.all([
            this.findClubsByIdsUseCase.execute(
              [federation.id],
              [invite.targetClubId],
              [activeSeason.id],
            ),
            this.federationMemberRepository.findByClubId(
              federation.id,
              invite.targetClubId,
            ),
            this.listSeasonCompetitionsUseCase.execute(
              federation.id,
              activeSeason.id,
            ),
            this.listFederationClubAccountsUseCase.execute(federation.id),
          ]);

        const targetClub = clubs[0] ?? null;
        if (!targetClub) {
          throw new InvalidInviteOperationError(
            'O clube vinculado a este convite não existe nesta temporada da federação.',
            'CLUB_NOT_FOUND',
            'NOT_FOUND',
          );
        }
        if (currentOccupant) {
          throw new ClubAlreadyClaimedError(targetClub.name);
        }

        // Consome o convite atomicamente antes de aplicar o vínculo (sem expectedVersion no WHERE)
        const consumed =
          await this.federationInviteRepository.incrementUsedCountAtomically({
            federationId: federation.id,
            inviteId: invite.id,
            maxUses: invite.maxUses,
            now,
          });
        if (!consumed) {
          await this.throwConsumeFailure(federation.id, invite.id, now);
        }

        assignedClubWasFrozen = targetClub.isEconomyFrozen;

        // Ordem determinística de locks: descongela economia do clube + versão otimista antes de atualizar membro (FED-MEM-07)
        await this.updateClubEconomyUseCase.execute({
          federationId: federation.id,
          clubId: targetClub.id,
          isEconomyFrozen: false,
          expectedVersion: targetClub.version,
        });

        const wasInWaitlist = existingMember?.status === 'waitlist';
        if (existingMember) {
          resolvedMember = existingMember.bindClub({
            clubId: targetClub.id,
            bindingOrigin: 'club_invite',
            now,
          });
          await this.federationMemberRepository.update(resolvedMember, {
            expectedVersion: existingMember.version,
          });
        } else {
          resolvedMember = new FederationMember(
            {
              federationId: federation.id,
              userId: request.userId,
              clubId: targetClub.id,
              role: FederationMemberRole.MEMBER,
              status: 'bound',
              bindingOrigin: 'club_invite',
              joinedAt: now,
              updatedAt: now,
            },
            this.random.uuid(),
          );
          await this.federationMemberRepository.create(resolvedMember);
        }

        // Registra histórico de técnico (FED-MEM-11)
        await this.openClubManagerTenureUseCase.execute({
          federationId: federation.id,
          clubId: targetClub.id,
          memberId: resolvedMember.id,
          startedSeasonId: activeSeason.id,
          bindingOrigin: 'club_invite',
        });

        await this.clubPreferenceRequestRepository.cancelPendingByMember(
          federation.id,
          activeSeason.id,
          resolvedMember.id,
          now,
        );

        // Regra: FED-MEM-05 (A13-05) — limpa check-in órfão de club_draw ao assumir clube via convite
        await this.clubDrawSessionRepository.removeCheckinInOpenLobby(
          federation.id,
          activeSeason.id,
          resolvedMember.id,
        );

        if (wasInWaitlist) {
          await this.federationMemberRepository.compactWaitlistPositions(
            federation.id,
            now,
          );
        }

        const divisionName =
          competitions.find((c) => c.id === targetClub.divisionCompetitionId)
            ?.name ?? 'Divisão Principal';
        const financialAccount = clubAccountsById.get(targetClub.id) ?? null;
        const liveBalance =
          financialAccount?.accountingBalance ?? targetClub.initialBudget;

        assignedClubId = targetClub.id;
        assignedClub = {
          id: targetClub.id,
          name: targetClub.name,
          abbreviation: targetClub.abbreviation,
          divisionName,
          budget: bigIntToSafeMonetaryNumber(liveBalance),
          currencySymbol: federation.currencySymbol,
        };
        redirectTarget = 'club_bound';
      } else if (invite.kind === 'staff') {
        const staffRole =
          invite.targetRole === FederationMemberRole.ADMIN
            ? FederationMemberRole.ADMIN
            : FederationMemberRole.COMMISSIONER;

        // Regra: FED-INV-05 (A12-05) — não queimar usedCount se o membro já possui papel igual ou superior
        if (
          existingMember &&
          hasEqualOrHigherStaffRole(existingMember.role, staffRole)
        ) {
          throw new AlreadyHasStaffRoleError();
        }

        const consumed =
          await this.federationInviteRepository.incrementUsedCountAtomically({
            federationId: federation.id,
            inviteId: invite.id,
            maxUses: invite.maxUses,
            now,
          });
        if (!consumed) {
          await this.throwConsumeFailure(federation.id, invite.id, now);
        }

        if (existingMember) {
          const wasInWaitlist = existingMember.status === 'waitlist';
          resolvedMember = existingMember.promoteStaffRole({
            targetRole: staffRole,
            now,
          });
          await this.federationMemberRepository.update(resolvedMember, {
            expectedVersion: existingMember.version,
          });
          if (wasInWaitlist) {
            await this.federationMemberRepository.compactWaitlistPositions(
              federation.id,
              now,
            );
          }
        } else {
          resolvedMember = new FederationMember(
            {
              federationId: federation.id,
              userId: request.userId,
              clubId: null,
              role: staffRole,
              status: 'staff',
              joinedAt: now,
              updatedAt: now,
            },
            this.random.uuid(),
          );
          await this.federationMemberRepository.create(resolvedMember);
        }
        redirectTarget = 'staff_panel';
      } else {
        // Regra: FED-INV-05 (A12-05) — membro já filiado não consome usedCount de convite geral
        if (existingMember) {
          throw new FederationJoinNotAllowedError(
            'ALREADY_FEDERATION_MEMBER',
            'Você já faz parte desta federação e não precisa resgatar um convite geral.',
            'CONFLICT',
          );
        }

        const consumed =
          await this.federationInviteRepository.incrementUsedCountAtomically({
            federationId: federation.id,
            inviteId: invite.id,
            maxUses: invite.maxUses,
            now,
          });
        if (!consumed) {
          await this.throwConsumeFailure(federation.id, invite.id, now);
        }

        resolvedMember = new FederationMember(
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
        await this.federationMemberRepository.create(resolvedMember);
        redirectTarget = 'onboarding';
      }

      // Regra: FED-MEM-12, FED-INV-02 (A12-05) — cancela eventual FederationJoinRequest pendente do usuário
      const pendingJoinRequest =
        await this.federationJoinRequestRepository.findPendingByUser(
          federation.id,
          request.userId,
        );
      if (pendingJoinRequest) {
        await this.federationJoinRequestRepository.update(
          pendingJoinRequest.cancel(now),
        );
      }

      const redemption = new FederationInviteRedemption(
        {
          federationId: federation.id,
          inviteId: invite.id,
          userId: request.userId,
          memberId: resolvedMember.id,
          assignedClubId,
          assignedRole: resolvedMember.role,
          redeemedAt: now,
        },
        this.random.uuid(),
      );
      await this.federationInviteRepository.createRedemption(redemption);

      // Regra: A12-05 — lê usedCount atualizado no banco dentro da transação para auditoria fiel sob concorrência
      const refreshedInvite = await this.federationInviteRepository.findById(
        federation.id,
        invite.id,
      );
      const afterUsedCount = refreshedInvite?.usedCount ?? invite.usedCount + 1;
      const beforeUsedCount = Math.max(0, afterUsedCount - 1);

      const summary = assignedClub
        ? `${request.userName} (@${request.username}) resgatou ${invite.code} e assumiu ${assignedClub.name}.`
        : invite.kind === 'staff'
          ? `${request.userName} (@${request.username}) resgatou ${invite.code} e ingressou como ${resolvedMember.role}.`
          : `${request.userName} (@${request.username}) resgatou o convite geral ${invite.code}.`;

      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: request.userId,
        actorRole: resolvedMember.role,
        action: 'INVITE_REDEEMED',
        entityType: 'federation_invite',
        entityId: invite.id,
        before: {
          usedCount: beforeUsedCount,
        },
        after: {
          code: invite.code,
          usedCount: afterUsedCount,
          memberId: resolvedMember.id,
          assignedClubId,
          assignedRole: resolvedMember.role,
        },
        metadata: {
          code: invite.code,
          actorName: request.userName,
          summary,
        },
        ipAddress: request.ipAddress ?? null,
      });

      if (assignedClub) {
        await this.recordAuditLogUseCase.execute({
          federationId: federation.id,
          actorUserId: request.userId,
          actorRole: resolvedMember.role,
          action: 'CLUB_INVITE_CLAIMED',
          entityType: 'club',
          entityId: assignedClub.id,
          before: { clubId: null, isEconomyFrozen: assignedClubWasFrozen },
          after: {
            clubId: assignedClub.id,
            memberId: resolvedMember.id,
            bindingOrigin: 'club_invite',
            isEconomyFrozen: false,
          },
          metadata: {
            clubId: assignedClub.id,
            actorName: request.userName,
            summary,
          },
          ipAddress: request.ipAddress ?? null,
        });
      }

      await this.enqueueOutboxEventUseCase.execute({
        federationId: federation.id,
        aggregateType: 'federation_invite',
        aggregateId: invite.id,
        eventType: 'federation.invite.redeemed',
        payload: {
          inviteId: invite.id,
          code: invite.code,
          memberId: resolvedMember.id,
          assignedClubId,
          assignedRole: resolvedMember.role,
          redirectTarget,
        },
      });

      return {
        federationId: federation.id,
        federationName: federation.name,
        inviteId: invite.id,
        inviteCode: invite.code,
        memberId: resolvedMember.id,
        redirectTarget,
        assignedRole: resolvedMember.role,
        isLiveDraftPending,
        assignedClub,
      };
    });
  }

  private async throwConsumeFailure(
    federationId: string,
    inviteId: string,
    now: Date,
  ): Promise<never> {
    const latest = await this.federationInviteRepository.findById(
      federationId,
      inviteId,
    );
    if (latest?.revokedAt !== null && latest?.revokedAt !== undefined) {
      throw new InviteRevokedError();
    }
    if (
      latest?.expiresAt !== null &&
      latest?.expiresAt !== undefined &&
      latest.expiresAt.getTime() <= now.getTime()
    ) {
      throw new InviteExpiredError();
    }
    throw new InviteExhaustedError();
  }
}
