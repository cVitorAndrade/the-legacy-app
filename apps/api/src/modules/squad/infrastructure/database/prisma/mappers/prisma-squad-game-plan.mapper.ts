import { Prisma, SquadGamePlan as PrismaSquadGamePlan } from '@repo/database';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  PES6_GAME_PLAN_IDS,
  Pes6GamePlanId,
} from 'src/shared/domain/pes6/pes6-tactics.constants';
import { SquadGamePlan } from 'src/modules/squad/domain/entities/squad-game-plan.entity';
import {
  SquadGamePlanPlansMap,
  SquadSetPieces364B,
} from 'src/modules/squad/domain/types/squad-game-plan.types';

const VALID_PLAN_IDS: ReadonlySet<string> = new Set(PES6_GAME_PLAN_IDS);

function parseStringArray(raw: Prisma.JsonValue, field: string): string[] {
  if (!Array.isArray(raw) || raw.some((item) => typeof item !== 'string')) {
    throw new DomainError(
      `Campo "${field}" de SquadGamePlan corrompido no banco de dados.`,
      { code: 'CORRUPTED_SQUAD_GAME_PLAN', details: { field } },
    );
  }
  return raw as string[];
}

function parseQuickStrategies(
  raw: Prisma.JsonValue,
): [number, number, number, number] {
  if (
    !Array.isArray(raw) ||
    raw.length !== 4 ||
    raw.some((item) => typeof item !== 'number')
  ) {
    throw new DomainError(
      'Campo "quickStrategiesJson" de SquadGamePlan corrompido no banco de dados.',
      {
        code: 'CORRUPTED_SQUAD_GAME_PLAN',
        details: { field: 'quickStrategiesJson' },
      },
    );
  }
  return [raw[0], raw[1], raw[2], raw[3]] as [number, number, number, number];
}

function parseSetPieces(raw: Prisma.JsonValue): SquadSetPieces364B {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DomainError(
      'Campo "setPiecesJson" de SquadGamePlan corrompido no banco de dados.',
      {
        code: 'CORRUPTED_SQUAD_GAME_PLAN',
        details: { field: 'setPiecesJson' },
      },
    );
  }
  const obj = raw as Record<string, unknown>;
  const keys: ReadonlyArray<keyof SquadSetPieces364B> = [
    'longFreeKick',
    'shortFreeKick',
    'leftCorner',
    'rightCorner',
    'penalty',
    'captain',
  ];
  for (const key of keys) {
    if (typeof obj[key] !== 'string') {
      throw new DomainError(
        `Chave "${key}" ausente ou inválida em "setPiecesJson".`,
        { code: 'CORRUPTED_SQUAD_GAME_PLAN', details: { field: key } },
      );
    }
  }
  return {
    longFreeKick: obj.longFreeKick as string,
    shortFreeKick: obj.shortFreeKick as string,
    leftCorner: obj.leftCorner as string,
    rightCorner: obj.rightCorner as string,
    penalty: obj.penalty as string,
    captain: obj.captain as string,
  };
}

function parsePlans(raw: Prisma.JsonValue): SquadGamePlanPlansMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DomainError(
      'Campo "plansJson" de SquadGamePlan corrompido no banco de dados.',
      { code: 'CORRUPTED_SQUAD_GAME_PLAN', details: { field: 'plansJson' } },
    );
  }
  const obj = raw as Record<string, unknown>;
  for (const planId of PES6_GAME_PLAN_IDS) {
    const plan = obj[planId];
    if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
      throw new DomainError(
        `Plano "${planId}" ausente ou corrompido em "plansJson".`,
        {
          code: 'CORRUPTED_SQUAD_GAME_PLAN',
          details: { field: `plansJson.${planId}` },
        },
      );
    }
    const planObj = plan as Record<string, unknown>;
    if (
      typeof planObj['formationId'] !== 'string' ||
      !Array.isArray(planObj['slots']) ||
      !planObj['teamSettings'] ||
      typeof planObj['teamSettings'] !== 'object' ||
      Array.isArray(planObj['teamSettings'])
    ) {
      throw new DomainError(
        `Estrutura interna do plano "${planId}" corrompida em "plansJson".`,
        {
          code: 'CORRUPTED_SQUAD_GAME_PLAN',
          details: { field: `plansJson.${planId}` },
        },
      );
    }
  }
  return raw as unknown as SquadGamePlanPlansMap;
}

export class PrismaSquadGamePlanMapper {
  static toPersistence(
    plan: SquadGamePlan,
  ): Prisma.SquadGamePlanUncheckedCreateInput {
    return {
      id: plan.id,
      federationId: plan.federationId,
      seasonId: plan.seasonId,
      clubId: plan.clubId,
      activePlanId: plan.activePlanId,
      starterPlayerIdsJson: [
        ...plan.starterPlayerIds,
      ] as unknown as Prisma.InputJsonValue,
      setPiecesJson: plan.setPieces as unknown as Prisma.InputJsonValue,
      quickStrategiesJson:
        plan.quickStrategies as unknown as Prisma.InputJsonValue,
      cbOverlapStarterIndex: plan.cbOverlapStarterIndex,
      strategyAuto: plan.strategyAuto,
      plansJson: plan.plans as unknown as Prisma.InputJsonValue,
      version: plan.version,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
    };
  }

  static toDomain(raw: PrismaSquadGamePlan): SquadGamePlan {
    if (!VALID_PLAN_IDS.has(raw.activePlanId)) {
      throw new DomainError(
        `Plano ativo corrompido em squad_game_plans: "${raw.activePlanId}".`,
        {
          code: 'CORRUPTED_SQUAD_GAME_PLAN',
          details: { field: 'activePlanId', value: raw.activePlanId },
        },
      );
    }

    return new SquadGamePlan(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        clubId: raw.clubId,
        activePlanId: raw.activePlanId as Pes6GamePlanId,
        starterPlayerIds: parseStringArray(
          raw.starterPlayerIdsJson,
          'starterPlayerIdsJson',
        ),
        setPieces: parseSetPieces(raw.setPiecesJson),
        quickStrategies: parseQuickStrategies(raw.quickStrategiesJson),
        cbOverlapStarterIndex: raw.cbOverlapStarterIndex,
        strategyAuto: raw.strategyAuto,
        plans: parsePlans(raw.plansJson),
        version: raw.version,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }
}
