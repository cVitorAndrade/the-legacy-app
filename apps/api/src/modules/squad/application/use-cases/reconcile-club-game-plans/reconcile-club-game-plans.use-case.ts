import { Injectable } from '@nestjs/common';
import { SQUAD_MIN_PLAYABLE_PLAYERS } from 'src/modules/squad/domain/enums/squad.enum';
import { SquadGamePlanRepository } from 'src/modules/squad/domain/repositories/squad-game-plan.repository';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { SquadTacticsVersionConflictError } from '../../errors/squad.errors';

export interface ReconcileClubGamePlansInput {
  federationId: string;
  seasonId: string;
  clubIds: readonly string[];
  updatedAt?: Date;
}

export interface ReconcileClubGamePlansItemResult {
  clubId: string;
  reconciled: boolean;
  replacedPlayerIds: string[];
  reason:
    | 'updated'
    | 'already_consistent'
    | 'no_game_plan'
    | 'insufficient_players';
}

/**
 * Reconcilia `SquadGamePlan` e `club_players.opt_slot_index` após transferências, empréstimos,
 * dispensas ou aposentadorias, substituindo titulares removidos pelo melhor reserva disponível.
 * Regras: SQD-TAC-01, SQD-ELE-03 (A16-06).
 */
@Injectable()
export class ReconcileClubGamePlansUseCase {
  constructor(
    private readonly squadGamePlanRepository: SquadGamePlanRepository,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
  ) {}

  async execute(input: ReconcileClubGamePlansInput): Promise<{
    results: ReconcileClubGamePlansItemResult[];
  }> {
    const uniqueClubIds = Array.from(new Set(input.clubIds)).sort((a, b) =>
      a.localeCompare(b),
    );
    if (uniqueClubIds.length === 0) {
      return { results: [] };
    }

    const now = input.updatedAt ?? this.clock.now();

    const results = await this.transactionManagerService.execute(async () => {
      const output: ReconcileClubGamePlansItemResult[] = [];

      for (const clubId of uniqueClubIds) {
        await this.squadGamePlanRepository.lockClubRosterForUpdate({
          federationId: input.federationId,
          seasonId: input.seasonId,
          clubId,
        });

        const existing = await this.squadGamePlanRepository.findBySeasonAndClub(
          {
            federationId: input.federationId,
            seasonId: input.seasonId,
            clubId,
          },
        );
        if (!existing) {
          output.push({
            clubId,
            reconciled: false,
            replacedPlayerIds: [],
            reason: 'no_game_plan',
          });
          continue;
        }

        const roster =
          await this.squadGamePlanRepository.findClubRosterWithPlayers({
            federationId: input.federationId,
            seasonId: input.seasonId,
            clubId,
          });
        if (roster.length < SQUAD_MIN_PLAYABLE_PLAYERS) {
          output.push({
            clubId,
            reconciled: false,
            replacedPlayerIds: [],
            reason: 'insufficient_players',
          });
          continue;
        }

        const expectedVersion = existing.version;
        const outcome = existing.reconcileWithRoster({
          roster: roster.map((p) => ({
            playerId: p.playerId,
            optSlotIndex: p.optSlotIndex,
            registeredPosition: p.registeredPosition,
            playablePositions: p.playablePositions,
            overall: p.overall,
            attributes99: p.attributes99,
          })),
          updatedAt: now,
        });

        if (outcome.changed) {
          const updated = await this.squadGamePlanRepository.saveWithVersion({
            gamePlan: existing,
            expectedVersion,
          });
          if (!updated) {
            throw new SquadTacticsVersionConflictError(expectedVersion);
          }

          const starterSet = new Set(existing.starterPlayerIds);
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
            federationId: input.federationId,
            seasonId: input.seasonId,
            clubId,
            orderedPlayerIds: [...existing.starterPlayerIds, ...benchIds],
            updatedAt: now,
          });

          output.push({
            clubId,
            reconciled: true,
            replacedPlayerIds: outcome.replacedPlayerIds,
            reason: 'updated',
          });
        } else {
          output.push({
            clubId,
            reconciled: false,
            replacedPlayerIds: [],
            reason: 'already_consistent',
          });
        }
      }

      return output;
    });

    return { results };
  }
}
