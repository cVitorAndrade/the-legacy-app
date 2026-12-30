import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import { SquadTacticsVersionConflictError } from 'src/modules/squad/application/errors/squad.errors';
import { SquadGamePlan } from 'src/modules/squad/domain/entities/squad-game-plan.entity';
import {
  SQUAD_TRANSFER_LISTINGS,
  SquadTransferListing,
} from 'src/modules/squad/domain/enums/squad.enum';
import {
  LockedClubPlayerListingRecord,
  ShirtNumberSwapResult,
  SquadGamePlanRepository,
  SquadLoanedOutPayrollRecord,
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

interface RawLockedListingRow {
  clubPlayerId: string;
  playerId: string;
  playerName: string;
  isOnLoan: boolean;
  isRetired: boolean;
  transferListing: string;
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

  async createMany(gamePlans: SquadGamePlan[]): Promise<string[]> {
    if (gamePlans.length === 0) return [];

    // Regra: A16-06 — identifica clubes que já possuem plano para não sobrescrever `optSlotIndex` existente
    const first = gamePlans[0];
    const targetClubIds = gamePlans.map((plan) => plan.clubId);
    const existingRows = await this.prismaService.squadGamePlan.findMany({
      where: {
        federationId: first.federationId,
        seasonId: first.seasonId,
        clubId: { in: targetClubIds },
      },
      select: { clubId: true },
    });
    const existingClubIds = new Set(existingRows.map((row) => row.clubId));
    const toInsert = gamePlans.filter(
      (plan) => !existingClubIds.has(plan.clubId),
    );
    if (toInsert.length === 0) {
      return [];
    }

    await this.prismaService.squadGamePlan.createMany({
      data: toInsert.map((plan) =>
        PrismaSquadGamePlanMapper.toPersistence(plan),
      ),
      skipDuplicates: true,
    });

    return toInsert.map((plan) => plan.clubId);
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

  async lockClubRosterForUpdate(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
  }): Promise<void> {
    await this.prismaService.$queryRaw`
      SELECT id
      FROM club_players
      WHERE "federationId" = ${params.federationId}
        AND "seasonId" = ${params.seasonId}
        AND "clubId" = ${params.clubId}
      ORDER BY id ASC
      FOR UPDATE
    `;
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
      const playablePositions = p.playablePositions.map((pos) =>
        assertEnum<Pes6Position>(pos, VALID_POSITIONS, 'playablePositions'),
      );
      const rawBasePlayable = Array.isArray(p.basePlayablePositions)
        ? p.basePlayablePositions
        : [];
      const basePlayablePositions =
        rawBasePlayable.length > 0
          ? rawBasePlayable.map((pos) =>
              assertEnum<Pes6Position>(
                pos,
                VALID_POSITIONS,
                'basePlayablePositions',
              ),
            )
          : [...playablePositions];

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
        playablePositions,
        basePlayablePositions,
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
        growthType: p.growthType ?? null,
        retiringAtSeasonEnd: p.retiringAtSeasonEnd === true,
        overall: p.overall,
        baseOverall: p.baseOverall,
        isRetired: p.isRetired,
      };
    });
  }

  async findLoanedOutPlayersForPayroll(params: {
    federationId: string;
    seasonId: string;
    originClubId: string;
  }): Promise<SquadLoanedOutPayrollRecord[]> {
    const rows = await this.prismaService.clubPlayer.findMany({
      where: {
        federationId: params.federationId,
        seasonId: params.seasonId,
        isOnLoan: true,
        loanFromClubId: params.originClubId,
        clubId: { not: params.originClubId },
      },
      select: {
        playerId: true,
        salary: true,
        closingOverall: true,
        player: {
          select: {
            overall: true,
          },
        },
      },
    });

    return rows.map((row) => ({
      playerId: row.playerId,
      overall: row.player.overall,
      closingOverall: row.closingOverall,
      salary: row.salary,
    }));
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
    await this.lockClubRosterForUpdate({
      federationId: params.federationId,
      seasonId: params.seasonId,
      clubId: params.clubId,
    });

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

  async lockAndFindClubPlayerForListing(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
    playerId: string;
  }): Promise<LockedClubPlayerListingRecord | null> {
    const rows = await this.prismaService.$queryRaw<RawLockedListingRow[]>`
      SELECT
        cp."id" AS "clubPlayerId",
        cp."playerId" AS "playerId",
        p."name" AS "playerName",
        cp."isOnLoan" AS "isOnLoan",
        p."isRetired" AS "isRetired",
        cp."transferListing" AS "transferListing"
      FROM "club_players" cp
      INNER JOIN "players" p ON p."id" = cp."playerId"
      WHERE cp."federationId" = ${params.federationId}
        AND cp."seasonId" = ${params.seasonId}
        AND cp."clubId" = ${params.clubId}
        AND cp."playerId" = ${params.playerId}
      FOR UPDATE OF cp
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      clubPlayerId: row.clubPlayerId,
      playerId: row.playerId,
      playerName: row.playerName,
      isOnLoan: row.isOnLoan === true,
      isRetired: row.isRetired === true,
      transferListing: assertEnum<SquadTransferListing>(
        row.transferListing,
        VALID_LISTINGS,
        'transferListing',
      ),
    };
  }

  async savePlayerTransferListing(params: {
    federationId: string;
    clubPlayerId: string;
    transferListing: SquadTransferListing;
    updatedAt: Date;
  }): Promise<void> {
    await this.prismaService.clubPlayer.update({
      where: {
        id: params.clubPlayerId,
        federationId: params.federationId,
      },
      data: {
        transferListing: params.transferListing,
        updatedAt: params.updatedAt,
      },
    });
  }

  /**
   * Regra: SQD-TAC-01, OPT-EXP-01 (A16-06) — sincronização em lote (2 queries atômicas sob FOR UPDATE),
   * eliminando N+1 de 32 UPDATEs, limpando sobras para NULL e prevenindo colisão no índice único parcial.
   */
  async syncClubPlayerOptSlots(params: {
    federationId: string;
    seasonId: string;
    clubId: string;
    orderedPlayerIds: string[];
    updatedAt: Date;
  }): Promise<void> {
    await this.lockClubRosterForUpdate({
      federationId: params.federationId,
      seasonId: params.seasonId,
      clubId: params.clubId,
    });

    // 1. Limpa todos os slots do clube primeiro (garante zero colisão com UNIQUE parcial durante swaps e limpa sobras)
    await this.prismaService.$executeRaw`
      UPDATE "club_players"
      SET "optSlotIndex" = NULL,
          "updatedAt" = ${params.updatedAt}
      WHERE "federationId" = ${params.federationId}
        AND "seasonId" = ${params.seasonId}
        AND "clubId" = ${params.clubId}
        AND "optSlotIndex" IS NOT NULL
    `;

    const cappedPlayerIds: string[] = [];
    const seen = new Set<string>();
    for (const playerId of params.orderedPlayerIds) {
      if (cappedPlayerIds.length > PES6_OPT_SLOT_MAX) break;
      if (seen.has(playerId)) continue;
      seen.add(playerId);
      cappedPlayerIds.push(playerId);
    }

    if (cappedPlayerIds.length === 0) {
      return;
    }

    const slotIndices = cappedPlayerIds.map((_, idx) => idx);

    // 2. Atribui os novos slots 0..N-1 em um único batch UPDATE ... FROM UNNEST
    await this.prismaService.$executeRaw`
      UPDATE "club_players" AS cp
      SET "optSlotIndex" = v.slot_idx,
          "updatedAt" = ${params.updatedAt}
      FROM (
        SELECT
          UNNEST(${cappedPlayerIds}::text[]) AS player_id,
          UNNEST(${slotIndices}::int[]) AS slot_idx
      ) AS v
      WHERE cp."federationId" = ${params.federationId}
        AND cp."seasonId" = ${params.seasonId}
        AND cp."clubId" = ${params.clubId}
        AND cp."playerId" = v.player_id
    `;
  }
}
