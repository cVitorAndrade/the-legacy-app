import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { FindClubsByIdsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { InvalidInviteOperationError } from 'src/modules/federation/application/errors/federation-invite.errors';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import {
  FederationInvite,
  MAX_INVITE_EXPIRY_HOURS,
  MAX_INVITE_MAX_USES,
  MIN_INVITE_EXPIRY_HOURS,
  MIN_INVITE_MAX_USES,
} from 'src/modules/federation/domain/entities/federation-invite.entity';
import { FederationInviteKind } from 'src/modules/federation/domain/enums/federation.enum';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { generateInviteCode } from 'src/modules/federation/domain/services/invite-code.service';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import {
  FederationInviteResponseDto,
  InviteClubLookupItem,
  mapInviteWithDetailsToResponse,
} from './invite-projection.helper';

export {
  MAX_INVITE_EXPIRY_HOURS,
  MAX_INVITE_MAX_USES,
  MIN_INVITE_EXPIRY_HOURS,
  MIN_INVITE_MAX_USES,
};

export interface CreateFederationInviteRequest {
  federationId: string;
  actorUserId: string;
  actorName: string;
  actorRole: FederationMemberRole;
  ipAddress?: string | null;
  kind: FederationInviteKind;
  label: string;
  targetRole?: FederationMemberRole;
  targetClubId?: string | null;
  maxUses?: number | null;
  expiresInHours?: number | null;
}

// Regra: FED-INV-01, FED-INV-03, FED-INV-06, PLT-AUD-01
@Injectable()
export class CreateFederationInviteUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationInviteRepository: FederationInviteRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly findClubsByIdsUseCase: FindClubsByIdsUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: CreateFederationInviteRequest,
  ): Promise<{ invite: FederationInviteResponseDto }> {
    const federation = await this.federationRepository.findById(
      request.federationId,
    );
    if (!federation) {
      throw new FederationNotFoundError();
    }

    const now = this.clock.now();

    // Validação de papel alvo
    let resolvedRole: FederationMemberRole = FederationMemberRole.MEMBER;
    if (request.kind === 'staff') {
      if (
        request.targetRole !== FederationMemberRole.ADMIN &&
        request.targetRole !== FederationMemberRole.COMMISSIONER
      ) {
        throw new InvalidInviteOperationError(
          'Convites de Staff devem atribuir o papel de Comissário ou Administrador.',
          'INVALID_STAFF_ROLE',
        );
      }
      resolvedRole = request.targetRole;
    }

    // Validação de limite de usos
    const resolvedMaxUses =
      request.kind === 'club_locked' ? 1 : (request.maxUses ?? null);
    if (
      resolvedMaxUses !== null &&
      (!Number.isInteger(resolvedMaxUses) ||
        resolvedMaxUses < MIN_INVITE_MAX_USES ||
        resolvedMaxUses > MAX_INVITE_MAX_USES)
    ) {
      throw new InvalidInviteOperationError(
        `O limite de usos deve ser um número inteiro entre ${MIN_INVITE_MAX_USES} e ${MAX_INVITE_MAX_USES} (ou ilimitado).`,
        'INVALID_MAX_USES',
      );
    }

    // Validação de expiração
    const expiresInHours = request.expiresInHours ?? null;
    if (
      expiresInHours !== null &&
      (!Number.isInteger(expiresInHours) ||
        expiresInHours < MIN_INVITE_EXPIRY_HOURS ||
        expiresInHours > MAX_INVITE_EXPIRY_HOURS)
    ) {
      throw new InvalidInviteOperationError(
        `A validade deve estar entre ${MIN_INVITE_EXPIRY_HOURS}h e ${MAX_INVITE_EXPIRY_HOURS}h (90 dias).`,
        'INVALID_EXPIRY_HOURS',
      );
    }

    const expiresAt =
      expiresInHours !== null
        ? new Date(now.getTime() + expiresInHours * 3_600_000)
        : null;

    const clubLookup = new Map<string, InviteClubLookupItem>();
    let targetClubId: string | null = null;
    let targetClubName: string | null = null;

    if (request.kind === 'club_locked') {
      targetClubId = request.targetClubId?.trim() || null;
      if (!targetClubId) {
        throw new InvalidInviteOperationError(
          'Selecione qual clube vago será vinculado a este convite.',
          'CLUB_REQUIRED',
        );
      }

      const activeSeason =
        await this.findActiveSeasonByFederationUseCase.execute(federation.id);
      const clubs = await this.findClubsByIdsUseCase.execute(
        [federation.id],
        [targetClubId],
        activeSeason ? [activeSeason.id] : undefined,
      );
      const targetClub = clubs[0] ?? null;
      if (!targetClub) {
        throw new InvalidInviteOperationError(
          'O clube selecionado não existe nesta federação.',
          'CLUB_NOT_FOUND',
          'NOT_FOUND',
        );
      }

      const [existingOccupant, existingActiveInvite, competitions] =
        await Promise.all([
          this.federationMemberRepository.findByClubId(
            federation.id,
            targetClub.id,
          ),
          this.federationInviteRepository.findActiveClubLockedByClubId(
            federation.id,
            targetClub.id,
            now,
          ),
          activeSeason
            ? this.listSeasonCompetitionsUseCase.execute(
                federation.id,
                activeSeason.id,
              )
            : Promise.resolve([]),
        ]);

      if (existingOccupant) {
        throw new InvalidInviteOperationError(
          `${targetClub.name} já possui técnico vinculado. Libere a vaga ou escolha outro clube.`,
          'CLUB_ALREADY_OCCUPIED',
          'CONFLICT',
        );
      }

      if (existingActiveInvite) {
        throw new InvalidInviteOperationError(
          `${targetClub.name} já possui um convite direto ativo. Revogue ou rotacione o existente antes de gerar outro.`,
          'CLUB_ALREADY_HAS_ACTIVE_INVITE',
          'CONFLICT',
        );
      }

      const divisionName =
        competitions.find((c) => c.id === targetClub.divisionCompetitionId)
          ?.name ?? 'Divisão Principal';
      targetClubName = targetClub.name;
      clubLookup.set(targetClub.id, {
        id: targetClub.id,
        name: targetClub.name,
        abbreviation: targetClub.abbreviation,
        divisionName,
        isOccupied: false,
      });
    }

    const code = generateInviteCode(this.random);
    const invite = new FederationInvite(
      {
        federationId: federation.id,
        createdByUserId: request.actorUserId,
        kind: request.kind,
        code,
        label: request.label,
        targetRole: resolvedRole,
        targetClubId,
        maxUses: resolvedMaxUses,
        usedCount: 0,
        expiresAt,
        createdAt: now,
        updatedAt: now,
      },
      this.random.uuid(),
    );

    const summary =
      invite.kind === 'club_locked' && targetClubName
        ? `${request.actorName} gerou convite direto (${invite.code}) para assumir ${targetClubName}.`
        : invite.kind === 'staff'
          ? `${request.actorName} gerou convite de Staff (${invite.code}) para o papel ${invite.targetRole}.`
          : `${request.actorName} gerou convite geral (${invite.code}) — "${invite.label}".`;

    await this.transactionManagerService.execute(async () => {
      // Regra: FED-INV-01 — revoga automaticamente eventuais convites club_locked expirados para liberar o índice único parcial
      if (invite.kind === 'club_locked' && invite.targetClubId) {
        await this.federationInviteRepository.revokeExpiredClubLockedByClubId(
          federation.id,
          invite.targetClubId,
          now,
        );
      }

      await this.federationInviteRepository.create(invite);

      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'INVITE_CREATED',
        entityType: 'federation_invite',
        entityId: invite.id,
        before: null,
        after: {
          code: invite.code,
          kind: invite.kind,
          label: invite.label,
          targetRole: invite.targetRole,
          targetClubId: invite.targetClubId,
          maxUses: invite.maxUses,
          expiresAt: invite.expiresAt?.toISOString() ?? null,
        },
        metadata: {
          code: invite.code,
          actorName: request.actorName,
          summary,
        },
        ipAddress: request.ipAddress ?? null,
      });

      await this.enqueueOutboxEventUseCase.execute({
        federationId: federation.id,
        aggregateType: 'federation_invite',
        aggregateId: invite.id,
        eventType: 'federation.invite.created',
        payload: {
          inviteId: invite.id,
          code: invite.code,
          kind: invite.kind,
          targetClubId: invite.targetClubId,
        },
      });
    });

    return {
      invite: mapInviteWithDetailsToResponse({
        record: {
          invite,
          createdByName: request.actorName,
          revokedByName: null,
          redemptions: [],
        },
        clubLookup,
        now,
      }),
    };
  }
}
