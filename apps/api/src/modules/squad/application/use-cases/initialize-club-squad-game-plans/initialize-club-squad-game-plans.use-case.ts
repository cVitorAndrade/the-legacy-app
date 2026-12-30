import { Injectable } from '@nestjs/common';
import { ParsedOptFormation } from 'src/shared/domain/pes6/pes6-tactics.constants';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { SquadGamePlan } from 'src/modules/squad/domain/entities/squad-game-plan.entity';
import { SQUAD_MIN_PLAYABLE_PLAYERS } from 'src/modules/squad/domain/enums/squad.enum';
import { SquadGamePlanRepository } from 'src/modules/squad/domain/repositories/squad-game-plan.repository';
import {
  SquadSeedPlayerCandidate,
  buildInitialSquadGamePlan364B,
} from 'src/modules/squad/domain/services/pes6-tactics.service';

export interface InitializeClubSquadGamePlanItem {
  clubId: string;
  roster: SquadSeedPlayerCandidate[];
  optFormation?: ParsedOptFormation | null;
  preserveOptStarterSlots?: boolean;
}

export interface InitializeClubSquadGamePlansInput {
  federationId: string;
  seasonId: string;
  clubs: InitializeClubSquadGamePlanItem[];
  createdAt?: Date;
}

/**
 * Inicializa em lote os planos táticos PES 6 (364B) para clubes com >= 11 jogadores
 * e sincroniza `club_players.opt_slot_index` apenas para clubes cujo plano foi efetivamente criado (A16-06).
 * Regra: SQD-TAC-01.
 */
@Injectable()
export class InitializeClubSquadGamePlansUseCase {
  constructor(
    private readonly squadGamePlanRepository: SquadGamePlanRepository,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(input: InitializeClubSquadGamePlansInput): Promise<{
    createdCount: number;
  }> {
    const now = input.createdAt ?? this.clock.now();
    const toCreate: SquadGamePlan[] = [];
    const slotSyncBatches: Array<{
      clubId: string;
      orderedPlayerIds: string[];
    }> = [];

    for (const club of input.clubs) {
      if (club.roster.length < SQUAD_MIN_PLAYABLE_PLAYERS) {
        continue;
      }

      const initialData = buildInitialSquadGamePlan364B({
        roster: club.roster,
        optFormation: club.optFormation ?? null,
        preserveOptStarterSlots: club.preserveOptStarterSlots ?? false,
      });

      const gamePlan = new SquadGamePlan(
        {
          federationId: input.federationId,
          seasonId: input.seasonId,
          clubId: club.clubId,
          ...initialData,
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
        this.random.uuid(),
      );

      toCreate.push(gamePlan);

      const starterSet = new Set(gamePlan.starterPlayerIds);
      const benchIds = [...club.roster]
        .filter((p) => !starterSet.has(p.playerId))
        .sort((a, b) => b.overall - a.overall)
        .map((p) => p.playerId);

      slotSyncBatches.push({
        clubId: club.clubId,
        orderedPlayerIds: [...gamePlan.starterPlayerIds, ...benchIds],
      });
    }

    if (toCreate.length === 0) {
      return { createdCount: 0 };
    }

    // Regra: A16-06 — sincroniza optSlotIndex apenas para clubes cujo SquadGamePlan foi realmente criado
    const createdClubIds =
      await this.squadGamePlanRepository.createMany(toCreate);
    const createdClubIdSet = new Set(createdClubIds);

    for (const batch of slotSyncBatches) {
      if (!createdClubIdSet.has(batch.clubId)) {
        continue;
      }
      await this.squadGamePlanRepository.syncClubPlayerOptSlots({
        federationId: input.federationId,
        seasonId: input.seasonId,
        clubId: batch.clubId,
        orderedPlayerIds: batch.orderedPlayerIds,
        updatedAt: now,
      });
    }

    return { createdCount: createdClubIds.length };
  }
}
