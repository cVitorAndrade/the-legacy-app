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

export interface PromotePrimaryGamePlanInput {
  federationId: string;
  clubId: string;
  actorUserId: string;
  actorName?: string;
  actorRole: FederationMemberRole;
  actorClubId: string | null;
  ipAddress?: string | null;
  sourcePlanId: 'plan_b' | 'plan_c';
  expectedVersion: number;
}

/**
 * Promove `plan_b` ou `plan_c` para o Slot 0 (`plan_a` / Normal) realizando swap completo
 * de formação, slots, setas, mentalidade e ajustes coletivos no bloco de 364B do PES 6.
 * Regras: SQD-TAC-01, OPT-EXP-01, SQD-AUT-01, PLT-AUD-01 (A16-05, D1).
 */
@Injectable()
export class PromotePrimaryGamePlanUseCase {
  constructor(
    private readonly federationReadPort: SquadFederationReadPort,
    private readonly squadGamePlanRepository: SquadGamePlanRepository,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
  ) {}

  async execute(
    input: PromotePrimaryGamePlanInput,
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

    if (input.sourcePlanId !== 'plan_b' && input.sourcePlanId !== 'plan_c') {
      throw new SquadTacticsValidationError([
        {
          field: 'sourcePlanId',
          message:
            'Apenas plan_b ou plan_c podem ser promovidos para o Plano A (Normal).',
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

        const expectedVersion = existing.version;
        const previousPrimaryFormation = existing.plans.plan_a.formationId;
        const promotedSourceFormation =
          existing.plans[input.sourcePlanId].formationId;

        existing.promotePlanToPrimary(input.sourcePlanId, now);

        const updated = await this.squadGamePlanRepository.saveWithVersion({
          gamePlan: existing,
          expectedVersion,
        });
        if (!updated) {
          throw new SquadTacticsVersionConflictError(expectedVersion);
        }

        const sourceLabel =
          input.sourcePlanId === 'plan_b' ? 'Plano B' : 'Plano C';
        const summary = `${sourceLabel} (${promotedSourceFormation}) promovido para Plano A (Normal).`;

        const recordedAudit = await this.recordAuditLogUseCase.execute({
          federationId: federation.id,
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          action: 'SQUAD_PRIMARY_PLAN_PROMOTED',
          entityType: 'SquadGamePlan',
          entityId: targetClub.clubId,
          before: {
            seasonId: activeSeason.id,
            primaryFormationId: previousPrimaryFormation,
            sourcePlanId: input.sourcePlanId,
            sourceFormationId: promotedSourceFormation,
            version: expectedVersion,
          },
          after: {
            gamePlanId: existing.id,
            seasonId: activeSeason.id,
            clubId: targetClub.clubId,
            clubName: targetClub.name,
            sourcePlanId: input.sourcePlanId,
            primaryFormationId: existing.plans.plan_a.formationId,
            swappedTargetFormationId:
              existing.plans[input.sourcePlanId].formationId,
            version: existing.version,
          },
          ipAddress: input.ipAddress ?? null,
        });

        const entry: SquadClubAuditEntry = {
          id: recordedAudit.id,
          action: 'SQUAD_PRIMARY_PLAN_PROMOTED',
          actorName: input.actorName?.trim() || 'Gestor',
          summary,
          timestampIso: recordedAudit.createdAt.toISOString(),
        };

        return { updatedPlan: existing, auditEntry: entry };
      });

    return serializeSquadGamePlan(updatedPlan, auditEntry);
  }
}
