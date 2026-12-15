import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import { SquadTacticsVersionConflictError } from 'src/modules/squad/application/errors/squad.errors';
import { SquadGamePlan } from 'src/modules/squad/domain/entities/squad-game-plan.entity';
import {
  SQUAD_TRANSFER_LISTINGS,
  SquadTransferListing,
} from 'src/modules/squad/domain/enums/squad.enum';
import {
  ShirtNumberSwapResult,
  SquadGamePlanRepository,
  SquadRosterPlayerRecord,
} from 'src/modules/squad/domain/repositories/squad-game-plan.repository';
import { findFirstUnusedShirtNumber } from 'src/modules/squad/domain/services/pes6-tactics.service';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  PES6_ATTRIBUTE_8_KEYS,
  PES6_ATTRIBUTE_99_KEYS,
  PES6_FAVOURED_SIDES,
  PES6_INJURY_TOLERANCES,
  PES6_POSITIONS,
  PES6_PREFERRED_FEET,
  PES6_SPECIAL_SKILLS,
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6FavouredSide,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { PES6_OPT_SLOT_MAX } from 'src/shared/domain/pes6/pes6-squad.constants';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaSquadGamePlanMapper } from '../mappers/prisma-squad-game-plan.mapper';

const VALID_POSITIONS = new Set<string>(PES6_POSITIONS);
const VALID_SKILLS = new Set<string>(PES6_SPECIAL_SKILLS);
const VALID_INJURY = new Set<string>(PES6_INJURY_TOLERANCES);
const VALID_FEET = new Set<string>(PES6_PREFERRED_FEET);
const VALID_SIDES = new Set<string>(PES6_FAVOURED_SIDES);
const VALID_LISTINGS = new Set<string>(SQUAD_TRANSFER_LISTINGS);

function parseAttributes99(raw: Prisma.JsonValue): Pes6Attributes99 {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DomainError('Dados de attributes99 corrompidos no banco.', {
      code: 'CORRUPTED_PLAYER_DATA',
    });
  }
  const obj = raw as Record<string, unknown>;
  const out = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) {
    const val = obj[key];
    if (typeof val !== 'number') {
      throw new DomainError(`Atributo "${key}" corrompido no banco.`, {
        code: 'CORRUPTED_PLAYER_DATA',
      });
    }
    out[key] = val;
  }
  return out;
}

function parseAttributes8(raw: Prisma.JsonValue): Pes6Attributes8 {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DomainError('Dados de attributes8 corrompidos no banco.', {
      code: 'CORRUPTED_PLAYER_DATA',
    });
  }
  const obj = raw as Record<string, unknown>;
  const out = {} as Pes6Attributes8;
  for (const key of PES6_ATTRIBUTE_8_KEYS) {
    const val = obj[key];
    if (typeof val !== 'number') {
      throw new DomainError(`Atributo 1-8 "${key}" corrompido no banco.`, {
        code: 'CORRUPTED_PLAYER_DATA',
      });
    }
    out[key] = val;
  }
  return out;
}

function assertEnum<T extends string>(
  value: string,
  valid: ReadonlySet<string>,
  field: string,
): T {
  if (!valid.has(value)) {
    throw new DomainError(`Campo "${field}" corrompido no banco: "${value}".`, {
      code: 'CORRUPTED_PLAYER_DATA',
    });
  }
  return value as T;
}

@Injectable()
export class PrismaSquadGamePlanRepository implements SquadGamePlanRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async create(gamePlan: SquadGamePlan): Promise<void> {
    try {
      await this.prismaService.squadGamePlan.create({
        data: PrismaSquadGamePlanMapper.toPersistence(gamePlan),
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new SquadTacticsVersionConflictError(1);
      }
      throw error;
    }
  }

  async createMany(gamePlans: SquadGamePlan[]): Promise<void> {
    if (gamePlans.length === 0) return;

    await this.prismaService.squadGamePlan.createMany({
      data: gamePlans.map((plan) =>
        PrismaSquadGamePlanMapper.toPersistence(plan),
      ),
      skipDuplicates: true,
    });
  }

  async findBySeasonAndClub(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
  }): Promise<SquadGamePlan | null> {
    const raw = await this.prismaService.squadGamePlan.findFirst({
      where: {
        federationId: params.federationId,
        seasonId: params.seasonId,
        clubId: params.clubId,
      },
    });
    return raw ? PrismaSquadGamePlanMapper.toDomain(raw) : null;
  }

  async saveWithVersion(params: {
    gamePlan: SquadGamePlan;
    expectedVersion: number;
  }): Promise<boolean> {
    const persisted = PrismaSquadGamePlanMapper.toPersistence(params.gamePlan);
    const result = await this.prismaService.squadGamePlan.updateMany({
      where: {
        id: params.gamePlan.id,
        federationId: params.gamePlan.federationId,
        seasonId: params.gamePlan.seasonId,
        clubId: params.gamePlan.clubId,
        version: params.expectedVersion,
      },
      data: {
        activePlanId: persisted.activePlanId,
        starterPlayerIdsJson: persisted.starterPlayerIdsJson,
        setPiecesJson: persisted.setPiecesJson,
        quickStrategiesJson: persisted.quickStrategiesJson,
        cbOverlapStarterIndex: persisted.cbOverlapStarterIndex,
        strategyAuto: persisted.strategyAuto,
        plansJson: persisted.plansJson,
        version: persisted.version,
        updatedAt: persisted.updatedAt,
      },
    });
    return result.count === 1;
  }

  async findClubRosterWithPlayers(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
  }): Promise<SquadRosterPlayerRecord[]> {
    const rows = await this.prismaService.clubPlayer.findMany({
      where: {
        federationId: params.federationId,
        seasonId: params.seasonId,
        clubId: params.clubId,
      },
      include: {
        player: true,
        loanFromClub: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [{ optSlotIndex: 'asc' }, { shirtNumber: 'asc' }],
    });

    return rows.map((row) => {
      const p = row.player;

      return {
        clubPlayerId: row.id,
        playerId: row.playerId,
        optPlayerId: p.optPlayerId,
        optSlotIndex: row.optSlotIndex,
        shirtNumber: row.shirtNumber,
        acquiredPrice: row.acquiredPrice,
        salary: row.salary,
        isPreAllocated: row.isPreAllocated,
        isOnLoan: row.isOnLoan,
        loanFromClubId: row.loanFromClubId,
        loanFromClubName: row.loanFromClub?.name ?? null,
        transferListing: assertEnum<SquadTransferListing>(
          row.transferListing,
          VALID_LISTINGS,
          'transferListing',
        ),
        releaseClause: row.releaseClause,
        closingOverall: row.closingOverall,
        closingAge: row.closingAge,
        name: p.name,
        shirtName: p.shirtName,
        originalClubName: p.originalClubName,
        nationality: p.nationality,
        nationalityCode: p.nationalityCode,
        age: p.age,
        heightCm: p.heightCm,
        weightKg: p.weightKg,
        preferredFoot: assertEnum<Pes6PreferredFoot>(
          p.preferredFoot,
          VALID_FEET,
          'preferredFoot',
        ),
        favouredSide: assertEnum<Pes6FavouredSide>(
          p.favouredSide,
          VALID_SIDES,
          'favouredSide',
        ),
        injuryTolerance: assertEnum<Pes6InjuryTolerance>(
          p.injuryTolerance,
          VALID_INJURY,
          'injuryTolerance',
        ),
        registeredPosition: assertEnum<Pes6Position>(
          p.registeredPosition,
          VALID_POSITIONS,
          'registeredPosition',
        ),
        playablePositions: p.playablePositions.map((pos) =>
          assertEnum<Pes6Position>(pos, VALID_POSITIONS, 'playablePositions'),
        ),
        attributes99: parseAttributes99(p.attributes99),
        baseAttributes99: parseAttributes99(p.baseAttributes99),
        attributes8: parseAttributes8(p.attributes8),
        baseAttributes8: parseAttributes8(p.baseAttributes8),
        specialSkills: p.specialSkills.map((skill) =>
          assertEnum<Pes6SpecialSkill>(skill, VALID_SKILLS, 'specialSkills'),
        ),
        baseSpecialSkills: p.baseSpecialSkills.map((skill) =>
          assertEnum<Pes6SpecialSkill>(
            skill,
            VALID_SKILLS,
            'baseSpecialSkills',
          ),
        ),
        overall: p.overall,
        baseOverall: p.baseOverall,
        isRetired: p.isRetired,
      };
    });
  }

  /**
   * Regra: SQD-ELE-02 / consistencia-e-concorrencia — adquire lock pessimista ordenado (`FOR UPDATE`)
   * sobre os vínculos do clube antes de executar a troca atômica de camisa via número temporário livre (1..99),
   * preservando UNIQUE(season_id, club_id, shirt_number), CHECK(1..99) e prevenindo deadlocks/P2002.
   */
  async updatePlayerShirtNumberAtomicSwap(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
    playerId: string;
    newShirtNumber: number;
    tempFreeShirtNumber: number | null;
    updatedAt: Date;
  }): Promise<ShirtNumberSwapResult | null> {
    await this.prismaService.$queryRaw`
      SELECT id
      FROM club_players
      WHERE "federationId" = ${params.federationId}
        AND "seasonId" = ${params.seasonId}
        AND "clubId" = ${params.clubId}
      ORDER BY id ASC
      FOR UPDATE
    `;

    const clubRows = await this.prismaService.clubPlayer.findMany({
      where: {
        federationId: params.federationId,
        seasonId: params.seasonId,
        clubId: params.clubId,
      },
      include: {
        player: {
          select: {
            name: true,
          },
        },
      },
    });

    const targetRow = clubRows.find((r) => r.playerId === params.playerId);
    if (!targetRow) {
      return null;
    }

    const previousShirtNumber = targetRow.shirtNumber;
    if (previousShirtNumber === params.newShirtNumber) {
      return {
        playerId: targetRow.playerId,
        playerName: targetRow.player.name,
        previousShirtNumber,
        newShirtNumber: params.newShirtNumber,
        swappedWithPlayerId: null,
        swappedWithPlayerName: null,
      };
    }

    const occupant = clubRows.find(
      (r) =>
        r.shirtNumber === params.newShirtNumber &&
        r.playerId !== params.playerId,
    );

    if (!occupant) {
      await this.prismaService.clubPlayer.update({
        where: { id: targetRow.id, federationId: params.federationId },
        data: {
          shirtNumber: params.newShirtNumber,
          updatedAt: params.updatedAt,
        },
      });
      return {
        playerId: targetRow.playerId,
        playerName: targetRow.player.name,
        previousShirtNumber,
        newShirtNumber: params.newShirtNumber,
        swappedWithPlayerId: null,
        swappedWithPlayerName: null,
      };
    }

    const usedNow = new Set(clubRows.map((r) => r.shirtNumber));
    const safeTempShirt =
      params.tempFreeShirtNumber !== null &&
      !usedNow.has(params.tempFreeShirtNumber)
        ? params.tempFreeShirtNumber
        : findFirstUnusedShirtNumber(usedNow);

    if (safeTempShirt === null) {
      throw new DomainError(
        'Não há número de camisa temporário disponível (1..99) para concluir a troca.',
        { code: 'NO_TEMP_SHIRT_AVAILABLE' },
      );
    }

    // 3 passos seguros sob lock pessimista + mesma transação (respeita UNIQUE e CHECK 1..99)
    await this.prismaService.clubPlayer.update({
      where: { id: occupant.id, federationId: params.federationId },
      data: { shirtNumber: safeTempShirt, updatedAt: params.updatedAt },
    });
    await this.prismaService.clubPlayer.update({
      where: { id: targetRow.id, federationId: params.federationId },
      data: {
        shirtNumber: params.newShirtNumber,
        updatedAt: params.updatedAt,
      },
    });
    await this.prismaService.clubPlayer.update({
      where: { id: occupant.id, federationId: params.federationId },
      data: {
        shirtNumber: previousShirtNumber,
        updatedAt: params.updatedAt,
      },
    });

    return {
      playerId: targetRow.playerId,
      playerName: targetRow.player.name,
      previousShirtNumber,
      newShirtNumber: params.newShirtNumber,
      swappedWithPlayerId: occupant.playerId,
      swappedWithPlayerName: occupant.player.name,
    };
  }

  async updatePlayerTransferListing(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
    playerId: string;
    transferListing: SquadTransferListing;
    updatedAt: Date;
  }): Promise<{ previousListing: SquadTransferListing } | null> {
    const existing = await this.prismaService.clubPlayer.findFirst({
      where: {
        federationId: params.federationId,
        seasonId: params.seasonId,
        clubId: params.clubId,
        playerId: params.playerId,
      },
      select: {
        id: true,
        transferListing: true,
      },
    });
    if (!existing) {
      return null;
    }

    const previousListing = assertEnum<SquadTransferListing>(
      existing.transferListing,
      VALID_LISTINGS,
      'transferListing',
    );

    if (previousListing !== params.transferListing) {
      await this.prismaService.clubPlayer.update({
        where: { id: existing.id, federationId: params.federationId },
        data: {
          transferListing: params.transferListing,
          updatedAt: params.updatedAt,
        },
      });
    }

    return { previousListing };
  }

  async syncClubPlayerOptSlots(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
    orderedPlayerIds: string[];
    updatedAt: Date;
  }): Promise<void> {
    for (
      let slotIndex = 0;
      slotIndex < params.orderedPlayerIds.length &&
      slotIndex <= PES6_OPT_SLOT_MAX;
      slotIndex++
    ) {
      const playerId = params.orderedPlayerIds[slotIndex];
      await this.prismaService.clubPlayer.updateMany({
        where: {
          federationId: params.federationId,
          seasonId: params.seasonId,
          clubId: params.clubId,
          playerId,
        },
        data: {
          optSlotIndex: slotIndex,
          updatedAt: params.updatedAt,
        },
      });
    }
  }
}
