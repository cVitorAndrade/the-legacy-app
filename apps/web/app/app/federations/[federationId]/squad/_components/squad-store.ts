import z from "zod";
import {
  PES6_SPECIAL_SKILLS_CATALOG,
  type Pes6SpecialSkillId,
} from "../../training/_components/training-engine";
import type { ClubSquadState, GamePlanId } from "./squad-engine";

export const FEDERATION_SQUAD_STORAGE_PREFIX =
  "the-legacy:federation-squad:v1:";

const validSkillIds = new Set<string>(
  PES6_SPECIAL_SKILLS_CATALOG.map((item) => item.id),
);

const specialSkillIdSchema = z
  .string()
  .refine((val): val is Pes6SpecialSkillId => validSkillIds.has(val));

const roleCodeSchema = z.enum([
  "GK",
  "SW",
  "CB",
  "LB",
  "RB",
  "LWB",
  "RWB",
  "DMF",
  "CMF",
  "LMF",
  "RMF",
  "AMF",
  "LWF",
  "RWF",
  "SS",
  "CF",
]);

const formationIdSchema = z.enum([
  "4-3-3",
  "4-4-2",
  "4-4-2-diamond",
  "4-2-3-1",
  "4-3-1-2",
  "3-5-2",
  "3-4-3",
  "5-3-2",
  "4-5-1",
]);

const gamePlanIdSchema = z.enum(["plan_a", "plan_b", "plan_c"]);

const pitchSlotSchema = z.object({
  slotId: z.string().min(1),
  defaultRole: roleCodeSchema,
  role: roleCodeSchema,
  defaultX: z.number().finite().min(0).max(100),
  defaultY: z.number().finite().min(0).max(100),
  x: z.number().finite().min(0).max(100),
  y: z.number().finite().min(0).max(100),
  isCustomPosition: z.boolean(),
  playerId: z.string().min(1).nullable(),
});

const setPiecesSchema = z.object({
  captain: z.string().min(1).nullable(),
  shortFreeKick: z.string().min(1).nullable(),
  longFreeKick: z.string().min(1).nullable(),
  leftCorner: z.string().min(1).nullable(),
  rightCorner: z.string().min(1).nullable(),
  penalty: z.string().min(1).nullable(),
});

const quickStrategySchema = z.enum([
  "counter_attack",
  "wing_play",
  "offside_trap",
  "center_attack",
  "side_swap",
  "total_defense",
]);

const instructionsSchema = z.object({
  mentality: z.enum(["defensive", "balanced", "attacking"]),
  defensiveLine: z.enum(["low", "medium", "high"]),
  pressing: z.enum(["conservative", "balanced", "high_press"]),
  buildUp: z.enum(["counter", "balanced", "possession"]),
  quickStrategies: z
    .array(quickStrategySchema)
    .max(4)
    .refine((items) => new Set(items).size === items.length, {
      message: "Estratégias rápidas duplicadas não são permitidas.",
    }),
});

const gamePlanSchema = z.object({
  id: gamePlanIdSchema,
  name: z.string().min(1),
  shortLabel: z.string().min(1),
  description: z.string(),
  formationId: formationIdSchema,
  slots: z.array(pitchSlotSchema).length(11),
  setPieces: setPiecesSchema,
  instructions: instructionsSchema,
});

const pes6StatSchema = z.number().int().min(40).max(99);

const attributesObjectSchema = z.object({
  topSpeed: pes6StatSchema,
  acceleration: pes6StatSchema,
  agility: pes6StatSchema,
  balance: pes6StatSchema,
  jump: pes6StatSchema,
  stamina: pes6StatSchema,
  condition: pes6StatSchema,
  attack: pes6StatSchema,
  shotAccuracy: pes6StatSchema,
  shotPower: pes6StatSchema,
  shotTechnique: pes6StatSchema,
  header: pes6StatSchema,
  freeKickAccuracy: pes6StatSchema,
  curling: pes6StatSchema,
  shortPassAccuracy: pes6StatSchema,
  shortPassSpeed: pes6StatSchema,
  longPassAccuracy: pes6StatSchema,
  longPassSpeed: pes6StatSchema,
  teamwork: pes6StatSchema,
  dribbleAccuracy: pes6StatSchema,
  dribbleSpeed: pes6StatSchema,
  technique: pes6StatSchema,
  weakFootFrequency: pes6StatSchema,
  weakFootAccuracy: pes6StatSchema,
  defense: pes6StatSchema,
  response: pes6StatSchema,
  aggressiveness: pes6StatSchema,
  mentality: pes6StatSchema,
  goalkeepingSkills: pes6StatSchema,
});

const squadPlayerSchema = z.object({
  id: z.string().min(1),
  shirtNumber: z.number().int().min(1).max(99),
  name: z.string().min(1),
  position: roleCodeSchema,
  secondaryPositions: z.array(roleCodeSchema),
  positionCategory: z.enum(["GK", "DEF", "MID", "FWD"]),
  overall: z.number().int().min(40).max(99),
  baseOverall: z.number().int().min(40).max(99),
  age: z.number().int().min(15).max(50),
  preferredFoot: z.enum(["right", "left"]),
  formArrow: z.enum(["up", "slight_up", "flat", "slight_down", "down"]),
  availability: z.enum(["available", "suspended", "injured"]),
  unavailableReason: z.string().nullable(),
  stamina: z.number().int().min(40).max(99),
  attributes: attributesObjectSchema,
  specialSkills: z.array(specialSkillIdSchema),
  salary: z.number().int().min(0),
  marketValue: z.number().int().min(0),
  releaseClause: z.number().int().min(0),
  contractSeasonsLeft: z.number().int().min(0).max(10),
  contractOrigin: z.enum(["base", "draft", "auction", "transfer", "loan"]),
  transferListing: z.enum(["none", "for_sale", "for_loan"]),
  goalsSeason: z.number().int().min(0),
  assistsSeason: z.number().int().min(0),
  matchesSeason: z.number().int().min(0),
  isTrainingActive: z.boolean(),
  trainingDrillLabel: z.string().nullable(),
});

const auditEntrySchema = z.object({
  id: z.string().min(1),
  action: z.enum([
    "formation_changed",
    "lineup_updated",
    "best_xi_applied",
    "best_formation_applied",
    "slot_repositioned",
    "positions_reset",
    "plan_switched",
    "set_pieces_updated",
    "tactics_updated",
    "shirt_number_updated",
    "transfer_status_updated",
  ]),
  actorName: z.string(),
  summary: z.string(),
  timestampIso: z.string(),
});

const clubSquadStateSchema = z
  .object({
    federationId: z.string().min(1),
    clubId: z.string().min(1),
    clubName: z.string().min(1),
    activePlanId: gamePlanIdSchema,
    plans: z.object({
      plan_a: gamePlanSchema,
      plan_b: gamePlanSchema,
      plan_c: gamePlanSchema,
    }),
    players: z.array(squadPlayerSchema),
    auditLog: z.array(auditEntrySchema),
    version: z.number().int().min(1),
  })
  .superRefine((data, ctx) => {
    // 1. Unicidade de IDs e camisas no elenco
    const playerIds = new Set<string>();
    const shirtNumbers = new Set<number>();
    for (let i = 0; i < data.players.length; i += 1) {
      const player = data.players[i]!;
      if (playerIds.has(player.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["players", i, "id"],
          message: `Jogador duplicado: ${player.id}`,
        });
      }
      playerIds.add(player.id);

      if (shirtNumbers.has(player.shirtNumber)) {
        ctx.addIssue({
          code: "custom",
          path: ["players", i, "shirtNumber"],
          message: `Camisa duplicada: #${player.shirtNumber}`,
        });
      }
      shirtNumbers.add(player.shirtNumber);
    }

    // 2. Integridade de cada plano de jogo (chaves, 11 vagas únicas, 1 GK fixo, referências válidas)
    const planKeys: readonly GamePlanId[] = ["plan_a", "plan_b", "plan_c"];
    for (const key of planKeys) {
      const plan = data.plans[key];
      if (plan.id !== key) {
        ctx.addIssue({
          code: "custom",
          path: ["plans", key, "id"],
          message: `Identificador do plano incompatível com a chave ${key}.`,
        });
      }

      const slotIds = new Set<string>();
      const starterIds = new Set<string>();
      let gkCount = 0;

      for (let sIdx = 0; sIdx < plan.slots.length; sIdx += 1) {
        const slot = plan.slots[sIdx]!;
        if (slotIds.has(slot.slotId)) {
          ctx.addIssue({
            code: "custom",
            path: ["plans", key, "slots", sIdx, "slotId"],
            message: `Vaga duplicada: ${slot.slotId}`,
          });
        }
        slotIds.add(slot.slotId);

        if (slot.defaultRole === "GK") {
          gkCount += 1;
          if (slot.role !== "GK" || slot.isCustomPosition) {
            ctx.addIssue({
              code: "custom",
              path: ["plans", key, "slots", sIdx],
              message: "Vaga de goleiro não pode ser reposicionada ou alterada.",
            });
          }
        }

        if (slot.playerId !== null) {
          if (!playerIds.has(slot.playerId)) {
            ctx.addIssue({
              code: "custom",
              path: ["plans", key, "slots", sIdx, "playerId"],
              message: `Titular inexistente no elenco: ${slot.playerId}`,
            });
          }
          if (starterIds.has(slot.playerId)) {
            ctx.addIssue({
              code: "custom",
              path: ["plans", key, "slots", sIdx, "playerId"],
              message: `Jogador escalado em duas vagas simultâneas: ${slot.playerId}`,
            });
          }
          starterIds.add(slot.playerId);
        }
      }

      if (gkCount !== 1) {
        ctx.addIssue({
          code: "custom",
          path: ["plans", key, "slots"],
          message: "Cada plano deve possuir exatamente 1 vaga de goleiro.",
        });
      }

      // Integridade referencial das bolas paradas (somente titulares do plano)
      for (const [spKey, assignedId] of Object.entries(plan.setPieces)) {
        if (assignedId !== null && !starterIds.has(assignedId)) {
          ctx.addIssue({
            code: "custom",
            path: ["plans", key, "setPieces", spKey],
            message: `Cobrador ${assignedId} não está entre os titulares do plano.`,
          });
        }
      }
    }
  });

export function buildSquadStorageKey(
  federationId: string,
  clubId: string,
): string {
  return `${FEDERATION_SQUAD_STORAGE_PREFIX}${encodeURIComponent(federationId)}:${encodeURIComponent(clubId)}`;
}

/**
 * Valida payload externo de elenco contra o schema e o escopo multi-tenant.
 */
export function parsePersistedClubSquadState(
  raw: unknown,
  expectedFederationId: string,
  expectedClubId: string,
): ClubSquadState | null {
  const parsed = clubSquadStateSchema.safeParse(raw);
  if (!parsed.success) return null;
  if (
    parsed.data.federationId !== expectedFederationId ||
    parsed.data.clubId !== expectedClubId
  ) {
    return null;
  }
  return parsed.data;
}

export function loadPersistedClubSquadState(
  federationId: string,
  clubId: string,
): ClubSquadState | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(
      buildSquadStorageKey(federationId, clubId),
    );
    if (!raw) return null;
    return parsePersistedClubSquadState(
      JSON.parse(raw) as unknown,
      federationId,
      clubId,
    );
  } catch {
    return null;
  }
}

export function savePersistedClubSquadState(
  federationId: string,
  clubId: string,
  state: ClubSquadState,
): boolean {
  if (typeof window === "undefined") return false;
  if (state.federationId !== federationId || state.clubId !== clubId) {
    return false;
  }

  try {
    window.sessionStorage.setItem(
      buildSquadStorageKey(federationId, clubId),
      JSON.stringify(state),
    );
    return true;
  } catch {
    return false;
  }
}
