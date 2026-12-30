import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { SquadGamePlanRepository } from 'src/modules/squad/domain/repositories/squad-game-plan.repository';
import { canUserEditClubSquad } from 'src/modules/squad/domain/services/pes6-tactics.service';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsLiveDraftPending,
  selectActiveOrDraftSeason,
} from 'src/shared/domain/federation/federation-visibility.policy';
import {
  PES6_GAME_PLAN_IDS,
  Pes6GamePlanId,
} from 'src/shared/domain/pes6/pes6-tactics.constants';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import {
  SquadGamePlanWireDto,
  serializeSquadGamePlan,
} from '../../dtos/squad-serialization.dto';
import {
  SquadClubNotFoundError,
  SquadDraftPendingError,
  SquadEditForbiddenError,
  SquadFederationNotFoundError,
  SquadSeasonNotFoundError,
  SquadSeasonReadOnlyError,
  SquadTacticsValidationError,
  SquadTacticsVersionConflictError,
} from '../../errors/squad.errors';
import {
  SquadClubAuditEntry,
  SquadFederationReadPort,
} from '../../ports/squad-federation-read.port';

const VALID_PLAN_IDS: ReadonlySet<string> = new Set(PES6_GAME_PLAN_IDS);

export interface SwitchActiveGamePlanInput {
  federationId: string;
  clubId: string;
  actorUserId: string;
  actorName?: string;
  actorRole: FederationMemberRole;
  actorClubId: string | null;
  ipAddress?: string | null;
  activePlanId: Pes6GamePlanId;
  expectedVersion: number;
}

/**
 * Alterna o marcador `activePlanId` com trava otimista obrigatória e auditoria por `seasonId`,
 * preservando `cbOverlapStarterIndex` vinculado ao Plano A (Normal / Slot 0).
 * Regras: SQD-TAC-01, SQD-AUT-01, PLT-AUD-01.
 */
@Injectable()
export class SwitchActiveGamePlanUseCase {
  constructor(
    private readonly federationReadPort: SquadFederationReadPort,
    private readonly squadGamePlanRepository: SquadGamePlanRepository,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
  ) {}

  async execute(
    input: SwitchActiveGamePlanInput,
  ): Promise<SquadGamePlanWireDto> {
    if (
      !canUserEditClubSquad({
        viewerRole: input.actorRole,
        viewerClubId: input.actorClubId,
        targetClubId: input.clubId,
      })
    ) {
      throw new SquadEditForbiddenError();
    }

    if (!VALID_PLAN_IDS.has(input.activePlanId)) {
      throw new SquadTacticsValidationError([
        {
          field: 'activePlanId',
          message: 'Plano tático inválido. Utilize plan_a, plan_b ou plan_c.',
        },
      ]);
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
    if (
      deriveIsLiveDraftPending(activeSeason) ||
      (await this.federationReadPort.hasActiveDraftSession({
        federationId: federation.id,
        seasonId: activeSeason.id,
      }))
    ) {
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

    const { updatedPlan, auditEntry } =
      await this.transactionManagerService.execute(async () => {
        const existing = await this.squadGamePlanRepository.findBySeasonAndClub(
          {
            federationId: federation.id,
            seasonId: activeSeason.id,
            clubId: targetClub.clubId,
          },
        );
        if (!existing) {
          throw new SquadDraftPendingError();
        }

        if (input.expectedVersion !== existing.version) {
          throw new SquadTacticsVersionConflictError(existing.version);
        }

        const previousPlanId = existing.activePlanId;
        const expectedVersion = existing.version;

        existing.switchActivePlan(input.activePlanId, now);

        const updated = await this.squadGamePlanRepository.saveWithVersion({
          gamePlan: existing,
          expectedVersion,
        });
        if (!updated) {
          throw new SquadTacticsVersionConflictError(expectedVersion);
        }

        const recordedAudit = await this.recordAuditLogUseCase.execute({
          federationId: federation.id,
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          action: 'SQUAD_ACTIVE_PLAN_SWITCHED',
          entityType: 'SquadGamePlan',
          entityId: targetClub.clubId,
          before: {
            seasonId: activeSeason.id,
            activePlanId: previousPlanId,
            version: expectedVersion,
          },
          after: {
            gamePlanId: existing.id,
            seasonId: activeSeason.id,
            clubId: targetClub.clubId,
            clubName: targetClub.name,
            activePlanId: existing.activePlanId,
            formationId: existing.plans[existing.activePlanId].formationId,
            version: existing.version,
          },
          ipAddress: input.ipAddress ?? null,
        });

        const entry: SquadClubAuditEntry = {
          id: recordedAudit.id,
          action: 'SQUAD_ACTIVE_PLAN_SWITCHED',
          actorName: input.actorName?.trim() || 'Gestor',
          summary: `Plano tático selecionado alterado para ${existing.activePlanId.toUpperCase()}.`,
          timestampIso: recordedAudit.createdAt.toISOString(),
        };

        return { updatedPlan: existing, auditEntry: entry };
      });

    return serializeSquadGamePlan(updatedPlan, auditEntry);
  }
}
