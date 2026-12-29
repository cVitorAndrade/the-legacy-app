import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { FindClubsByIdsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { FederationInviteConflictError } from 'src/modules/federation/application/errors/federation-invite-conflict.error';
import {
  InvalidInviteOperationError,
  InviteNotFoundError,
  InviteRevokedError,
  InviteVersionConflictError,
} from 'src/modules/federation/application/errors/federation-invite.errors';
import { ActiveSeasonRequiredError } from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { FederationInvite } from 'src/modules/federation/domain/entities/federation-invite.entity';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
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

const MAX_CODE_COLLISION_RETRIES = 5;

export interface RotateFederationInviteRequest {
  federationId: string;
  inviteId: string;
  expectedVersion?: number;
  actorUserId: string;
  actorName: string;
  actorRole: FederationMemberRole;
  ipAddress?: string | null;
}

export interface RotateFederationInviteResponse {
  revokedInviteId: string;
  invite: FederationInviteResponseDto;
}

// Regra: FED-INV-01, FED-INV-04, FED-INV-05, PLT-AUD-01, T05-05, A12-10
@Injectable()
export class RotateFederationInviteUseCase {
  constructor(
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
    request: RotateFederationInviteRequest,
  ): Promise<RotateFederationInviteResponse> {
    // Regra: T05-05, FED-INV-03 — defesa em profundidade de RBAC
    assertFederationAdminRole(request.actorRole);

    const now = this.clock.now();

    for (let attempt = 1; attempt <= MAX_CODE_COLLISION_RETRIES; attempt += 1) {
      const clubLookup = new Map<string, InviteClubLookupItem>();

      try {
        const result = await this.transactionManagerService.execute(
          async () => {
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

            if (existing.kind === 'club_locked' && existing.targetClubId) {
              const activeSeason =
                await this.findActiveSeasonByFederationUseCase.execute(
                  request.federationId,
                );
              if (!activeSeason || activeSeason.status === 'finished') {
                throw new ActiveSeasonRequiredError();
              }

              const [clubs, existingOccupant, competitions] = await Promise.all(
                [
                  this.findClubsByIdsUseCase.execute(
                    [request.federationId],
                    [existing.targetClubId],
                    [activeSeason.id],
                  ),
                  this.federationMemberRepository.findByClubId(
                    request.federationId,
                    existing.targetClubId,
                  ),
                  this.listSeasonCompetitionsUseCase.execute(
                    request.federationId,
                    activeSeason.id,
                  ),
                ],
              );

              const targetClub = clubs[0] ?? null;
              if (!targetClub) {
                throw new InvalidInviteOperationError(
                  'O clube vinculado ao convite não existe mais nesta temporada da federação.',
                  'CLUB_NOT_FOUND',
                  'NOT_FOUND',
                );
              }
              if (existingOccupant) {
                throw new InvalidInviteOperationError(
                  `${targetClub.name} já possui técnico vinculado e não pode receber novo convite direto.`,
                  'CLUB_ALREADY_OCCUPIED',
                  'CONFLICT',
                );
              }

              const otherActive =
                await this.federationInviteRepository.findActiveClubLockedByClubId(
                  request.federationId,
                  targetClub.id,
                  now,
                );
              if (otherActive && otherActive.id !== existing.id) {
                throw new InvalidInviteOperationError(
                  `${targetClub.name} já possui outro convite direto ativo.`,
                  'CLUB_ALREADY_HAS_ACTIVE_INVITE',
                  'CONFLICT',
                );
              }

              const divisionName =
                competitions.find(
                  (c) => c.id === targetClub.divisionCompetitionId,
                )?.name ?? 'Divisão Principal';
              clubLookup.set(targetClub.id, {
                id: targetClub.id,
                name: targetClub.name,
                abbreviation: targetClub.abbreviation,
                divisionName,
                isOccupied: false,
              });
            }

            // Preserva a mesma duração configurada originalmente (ou sem expiração)
            let nextExpiresAt: Date | null = null;
            if (existing.expiresAt !== null) {
              const originalDurationMs =
                existing.expiresAt.getTime() - existing.createdAt.getTime();
              const effectiveDurationMs =
                originalDurationMs > 0 ? originalDurationMs : 72 * 3_600_000;
              nextExpiresAt = new Date(now.getTime() + effectiveDurationMs);
            }

            const replacement = new FederationInvite(
              {
                federationId: existing.federationId,
                createdByUserId: request.actorUserId,
                kind: existing.kind,
                code: generateInviteCode(this.random),
                label: existing.label,
                targetRole: existing.targetRole,
                targetClubId: existing.targetClubId,
                maxUses: existing.maxUses,
                usedCount: 0,
                expiresAt: nextExpiresAt,
                createdAt: now,
                updatedAt: now,
              },
              this.random.uuid(),
            );

            const revoked =
              await this.federationInviteRepository.revokeWithVersion({
                federationId: existing.federationId,
                inviteId: existing.id,
                expectedVersion,
                revokedByUserId: request.actorUserId,
                revokedAt: now,
              });
            if (!revoked) {
              throw new InviteVersionConflictError();
            }

            if (
              replacement.kind === 'club_locked' &&
              replacement.targetClubId
            ) {
              await this.federationInviteRepository.revokeExpiredClubLockedByClubId(
                existing.federationId,
                replacement.targetClubId,
                now,
              );
            }

            await this.federationInviteRepository.create(replacement);

            const summary = `${request.actorName} rotacionou ${existing.code} para o novo código ${replacement.code}.`;

            await this.recordAuditLogUseCase.execute({
              federationId: existing.federationId,
              actorUserId: request.actorUserId,
              actorRole: request.actorRole,
              action: 'INVITE_ROTATED',
              entityType: 'federation_invite',
              entityId: replacement.id,
              before: {
                previousInviteId: existing.id,
                previousCode: existing.code,
              },
              after: {
                newInviteId: replacement.id,
                code: replacement.code,
                kind: replacement.kind,
                targetClubId: replacement.targetClubId,
                expiresAt: replacement.expiresAt?.toISOString() ?? null,
              },
              metadata: {
                code: replacement.code,
                previousCode: existing.code,
                actorName: request.actorName,
                summary,
              },
              ipAddress: request.ipAddress ?? null,
            });

            await this.enqueueOutboxEventUseCase.execute({
              federationId: existing.federationId,
              aggregateType: 'federation_invite',
              aggregateId: replacement.id,
              eventType: 'federation.invite.rotated',
              payload: {
                revokedInviteId: existing.id,
                newInviteId: replacement.id,
                newCode: replacement.code,
              },
            });

            return {
              revokedInviteId: existing.id,
              replacement,
            };
          },
        );

        return {
          revokedInviteId: result.revokedInviteId,
          invite: mapInviteWithDetailsToResponse({
            record: {
              invite: result.replacement,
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
              'Este clube já possui outro convite direto ativo.',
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
