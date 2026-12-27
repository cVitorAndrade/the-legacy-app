import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { SquadGamePlan } from 'src/modules/squad/domain/entities/squad-game-plan.entity';
import { SQUAD_MIN_PLAYABLE_PLAYERS } from 'src/modules/squad/domain/enums/squad.enum';
import { SquadGamePlanRepository } from 'src/modules/squad/domain/repositories/squad-game-plan.repository';
import {
  canUserEditClubSquad,
  validateSquadTactics364B,
} from 'src/modules/squad/domain/services/pes6-tactics.service';
import { SquadGamePlanSnapshotData } from 'src/modules/squad/domain/types/squad-game-plan.types';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsLiveDraftPending,
  selectActiveOrDraftSeason,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import {
  SquadGamePlanWireDto,
  serializeSquadGamePlan,
} from '../../dtos/squad-serialization.dto';
import {
  SquadClubNotFoundError,
  SquadDraftPendingError,
  SquadEditForbiddenError,
  SquadFederationNotFoundError,
  SquadInsufficientPlayersError,
  SquadSeasonNotFoundError,
  SquadSeasonReadOnlyError,
  SquadTacticsValidationError,
  SquadTacticsVersionConflictError,
} from '../../errors/squad.errors';
import { SquadFederationReadPort } from '../../ports/squad-federation-read.port';

export interface UpdateClubTacticsInput {
  federationId: string;
  clubId: string;
  actorUserId: string;
  actorRole: FederationMemberRole;
  actorClubId: string | null;
  ipAddress?: string | null;
  expectedVersion: number;
  data: SquadGamePlanSnapshotData;
}

/**
 * Persiste o bloco tático completo PES 6 (364B) com validação rigorosa, trava otimista obrigatória (`version`),
 * leitura do elenco e sincronização de `club_players.opt_slot_index` dentro da mesma transação ACID,
 * mais `audit_log` e `outbox_events`.
 * Regras: SQD-TAC-01, SQD-AUT-01, SQD-ELE-01.
 */
@Injectable()
export class UpdateClubTacticsUseCase {
  constructor(
    private readonly federationReadPort: SquadFederationReadPort,
    private readonly squadGamePlanRepository: SquadGamePlanRepository,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(input: UpdateClubTacticsInput): Promise<SquadGamePlanWireDto> {
    if (
      !canUserEditClubSquad({
        viewerRole: input.actorRole,
        viewerClubId: input.actorClubId,
        targetClubId: input.clubId,
      })
    ) {
      throw new SquadEditForbiddenError();
    }

    const federation = await this.federationReadPort.findFederationMeta(
      input.federationId,
    );
    if (!federation) {
      throw new SquadFederationNotFoundError();
    }

    const seasons = await this.federationReadPort.listSeasonsByFederation(
      federation.id,
    );
    const activeSeason = selectActiveOrDraftSeason(seasons);
    if (!activeSeason) {
      throw new SquadSeasonNotFoundError();
    }
    if (activeSeason.status === 'finished') {
      throw new SquadSeasonReadOnlyError();
    }
    if (deriveIsLiveDraftPending(activeSeason)) {
      throw new SquadDraftPendingError();
    }

    const seasonClubs = await this.federationReadPort.listSeasonClubs(
      federation.id,
      activeSeason.id,
    );
    const targetClub = seasonClubs.find((c) => c.clubId === input.clubId);
    if (!targetClub) {
      throw new SquadClubNotFoundError(input.clubId);
    }

    const now = this.clock.now();

    const savedPlan = await this.transactionManagerService.execute(async () => {
      const roster =
        await this.squadGamePlanRepository.findClubRosterWithPlayers({
          federationId: federation.id,
          seasonId: activeSeason.id,
          clubId: targetClub.clubId,
        });

      if (roster.length < SQUAD_MIN_PLAYABLE_PLAYERS) {
        throw new SquadInsufficientPlayersError(roster.length);
      }

      const rosterPlayerIds = new Set(roster.map((p) => p.playerId));
      const validation = validateSquadTactics364B(input.data, rosterPlayerIds);
      if (!validation.valid) {
        throw new SquadTacticsValidationError(validation.violations);
      }

      const existing = await this.squadGamePlanRepository.findBySeasonAndClub({
        federationId: federation.id,
        seasonId: activeSeason.id,
        clubId: targetClub.clubId,
      });

      const beforeAudit = existing
        ? {
            activePlanId: existing.activePlanId,
            formationId: existing.plans[existing.activePlanId].formationId,
            starterPlayerIds: [...existing.starterPlayerIds],
            version: existing.version,
          }
        : null;

      let resultPlan: SquadGamePlan;

      if (existing) {
        if (input.expectedVersion !== existing.version) {
          throw new SquadTacticsVersionConflictError(existing.version);
        }

        const expectedVersion = existing.version;
        existing.updateTactics({
          data: input.data,
          rosterPlayerIds,
          updatedAt: now,
        });

        const updated = await this.squadGamePlanRepository.saveWithVersion({
          gamePlan: existing,
          expectedVersion,
        });
        if (!updated) {
          throw new SquadTacticsVersionConflictError(expectedVersion);
        }
        resultPlan = existing;
      } else {
        if (input.expectedVersion !== 0) {
          throw new SquadTacticsVersionConflictError(0);
        }
        resultPlan = new SquadGamePlan(
          {
            federationId: federation.id,
            seasonId: activeSeason.id,
            clubId: targetClub.clubId,
            ...input.data,
            version: 1,
            createdAt: now,
            updatedAt: now,
          },
          this.random.uuid(),
        );
        await this.squadGamePlanRepository.create(resultPlan);
      }

      const starterSet = new Set(resultPlan.starterPlayerIds);
      const benchIds = [...roster]
        .filter((p) => !starterSet.has(p.playerId))
        .sort((a, b) => {
          const aSlot = a.optSlotIndex ?? 999;
          const bSlot = b.optSlotIndex ?? 999;
          if (aSlot !== bSlot) return aSlot - bSlot;
          return b.overall - a.overall;
        })
        .map((p) => p.playerId);

      await this.squadGamePlanRepository.syncClubPlayerOptSlots({
        federationId: federation.id,
        seasonId: activeSeason.id,
        clubId: targetClub.clubId,
        orderedPlayerIds: [...resultPlan.starterPlayerIds, ...benchIds],
        updatedAt: now,
      });

      const activePlan = resultPlan.plans[resultPlan.activePlanId];

      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        action: 'SQUAD_TACTICS_UPDATED',
        entityType: 'SquadGamePlan',
        entityId: targetClub.clubId,
        before: beforeAudit,
        after: {
          gamePlanId: resultPlan.id,
          clubId: targetClub.clubId,
          clubName: targetClub.name,
          seasonId: activeSeason.id,
          activePlanId: resultPlan.activePlanId,
          formationId: activePlan.formationId,
          starterPlayerIds: [...resultPlan.starterPlayerIds],
          version: resultPlan.version,
        },
        ipAddress: input.ipAddress ?? null,
      });

      await this.enqueueOutboxEventUseCase.execute({
        federationId: federation.id,
        aggregateType: 'SquadGamePlan',
        aggregateId: resultPlan.id,
        eventType: 'SquadTacticsUpdated',
        payload: {
          federationId: federation.id,
          seasonId: activeSeason.id,
          clubId: targetClub.clubId,
          activePlanId: resultPlan.activePlanId,
          formationId: activePlan.formationId,
          version: resultPlan.version,
        },
      });

      return resultPlan;
    });

    return serializeSquadGamePlan(savedPlan);
  }
}
