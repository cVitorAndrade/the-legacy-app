import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { FindClubsByIdsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { FederationInviteConflictError } from 'src/modules/federation/application/errors/federation-invite-conflict.error';
import { InvalidInviteOperationError } from 'src/modules/federation/application/errors/federation-invite.errors';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import { ActiveSeasonRequiredError } from 'src/modules/federation/application/errors/federation-onboarding.errors';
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
import { assertFederationAdminRole } from 'src/modules/federation/application/policies/assert-federation-admin-role';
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

const MAX_CODE_COLLISION_RETRIES = 5;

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

// Regra: FED-INV-01, FED-INV-03, FED-INV-06, PLT-AUD-01, T05-05, A12-10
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
    // Regra: T05-05, FED-INV-03 — defesa em profundidade de RBAC
    assertFederationAdminRole(request.actorRole);

    const federation = await this.federationRepository.findById(
      request.federationId,
    );
    if (!federation) {
      throw new FederationNotFoundError();
    }

    const now = this.clock.now();

    // Regra: FED-INV-03, FED-INV-06 (A12-10) — rejeitar combinações inconsistentes sem silenciar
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
    } else if (
      request.targetRole !== undefined &&
      request.targetRole !== FederationMemberRole.MEMBER
    ) {
      throw new InvalidInviteOperationError(
        'Apenas convites de Staff podem definir papel administrativo; convites gerais e diretos atribuem member.',
        'INVALID_STAFF_ROLE',
      );
    }

    const trimmedTargetClubId = request.targetClubId?.trim() || null;
    if (request.kind !== 'club_locked' && trimmedTargetClubId !== null) {
      throw new InvalidInviteOperationError(
        'Apenas convites diretos de clube (club_locked) podem informar targetClubId.',
        'CLUB_NOT_ALLOWED',
      );
    }

    if (
      request.kind === 'club_locked' &&
      request.maxUses !== undefined &&
      request.maxUses !== null &&
      request.maxUses !== 1
    ) {
      throw new InvalidInviteOperationError(
        'Convites diretos de clube (club_locked) devem ser sempre de uso único (maxUses = 1).',
        'INVALID_MAX_USES',
      );
    }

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

    if (request.kind === 'club_locked' && !trimmedTargetClubId) {
      throw new InvalidInviteOperationError(
        'Selecione qual clube vago será vinculado a este convite.',
        'CLUB_REQUIRED',
      );
    }

    // Regra: A12-10 — retry em colisão P2002 de código gerado envolvendo toda a transação
    // (garante rollback limpo no PostgreSQL antes de gerar novo código).
    for (let attempt = 1; attempt <= MAX_CODE_COLLISION_RETRIES; attempt += 1) {
      const clubLookup = new Map<string, InviteClubLookupItem>();

      try {
        const createdInvite = await this.transactionManagerService.execute(
          async () => {
            let targetClubName: string | null = null;

            if (request.kind === 'club_locked' && trimmedTargetClubId) {
              const activeSeason =
                await this.findActiveSeasonByFederationUseCase.execute(
                  federation.id,
                );
              if (!activeSeason || activeSeason.status === 'finished') {
                throw new ActiveSeasonRequiredError();
              }

              const [
                clubs,
                existingOccupant,
                existingActiveInvite,
                competitions,
              ] = await Promise.all([
                this.findClubsByIdsUseCase.execute(
                  [federation.id],
                  [trimmedTargetClubId],
                  [activeSeason.id],
                ),
                this.federationMemberRepository.findByClubId(
                  federation.id,
                  trimmedTargetClubId,
                ),
                this.federationInviteRepository.findActiveClubLockedByClubId(
                  federation.id,
                  trimmedTargetClubId,
                  now,
                ),
                this.listSeasonCompetitionsUseCase.execute(
                  federation.id,
                  activeSeason.id,
                ),
              ]);

              const targetClub = clubs[0] ?? null;
              if (!targetClub) {
                throw new InvalidInviteOperationError(
                  'O clube selecionado não existe nesta temporada da federação.',
                  'CLUB_NOT_FOUND',
                  'NOT_FOUND',
                );
              }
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
                competitions.find(
                  (c) => c.id === targetClub.divisionCompetitionId,
                )?.name ?? 'Divisão Principal';
              targetClubName = targetClub.name;
              clubLookup.set(targetClub.id, {
                id: targetClub.id,
                name: targetClub.name,
                abbreviation: targetClub.abbreviation,
                divisionName,
                isOccupied: false,
              });

              // Regra: FED-INV-01 — libera índice único parcial caso haja club_locked expirado
              await this.federationInviteRepository.revokeExpiredClubLockedByClubId(
                federation.id,
                targetClub.id,
                now,
              );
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
                targetClubId: trimmedTargetClubId,
                maxUses: resolvedMaxUses,
                usedCount: 0,
                expiresAt,
                createdAt: now,
                updatedAt: now,
              },
              this.random.uuid(),
            );

            await this.federationInviteRepository.create(invite);

            const summary =
              invite.kind === 'club_locked' && targetClubName
                ? `${request.actorName} gerou convite direto (${invite.code}) para assumir ${targetClubName}.`
                : invite.kind === 'staff'
                  ? `${request.actorName} gerou convite de Staff (${invite.code}) para o papel ${invite.targetRole}.`
                  : `${request.actorName} gerou convite geral (${invite.code}) — "${invite.label}".`;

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

            return invite;
          },
        );

        return {
          invite: mapInviteWithDetailsToResponse({
            record: {
              invite: createdInvite,
              createdByName: request.actorName,
              revokedByName: null,
              redemptions: [],
            },
            clubLookup,
            now,
          }),
        };
      } catch (error: unknown) {
        if (error instanceof FederationInviteConflictError) {
          if (error.conflictField === 'target_club') {
            throw new InvalidInviteOperationError(
              'Este clube já possui um convite direto ativo. Revogue ou rotacione o existente antes de gerar outro.',
              'CLUB_ALREADY_HAS_ACTIVE_INVITE',
              'CONFLICT',
            );
          }
          if (
            error.conflictField === 'code' &&
            attempt < MAX_CODE_COLLISION_RETRIES
          ) {
            continue;
          }
        }
        throw error;
      }
    }

    throw new FederationInviteConflictError();
  }
}
