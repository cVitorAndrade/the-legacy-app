import z from "zod";
import { readStep4MarketStorage } from "../../../new/_shared/wizard-storage-schemas";
import { loadDeployedWizardScenario } from "../../../_shared/federation-invites-store";
import {
  PES6_ATTRIBUTES_CATALOG,
  PES6_SPECIAL_SKILLS_CATALOG,
  type ClubTrainingState,
  type FederationTrainingPolicy,
  type Pes6AttributeKey,
  type Pes6SpecialSkillId,
} from "./training-engine";

export const FEDERATION_TRAINING_STORAGE_PREFIX =
  "the-legacy:federation-training:v2:";

const validAttributeKeys = new Set<string>(
  PES6_ATTRIBUTES_CATALOG.map((item) => item.key),
);
const validSkillIds = new Set<string>(
  PES6_SPECIAL_SKILLS_CATALOG.map((item) => item.id),
);

const attributeKeySchema = z
  .string()
  .refine((val): val is Pes6AttributeKey => validAttributeKeys.has(val));

const specialSkillIdSchema = z
  .string()
  .refine((val): val is Pes6SpecialSkillId => validSkillIds.has(val));

const stationIdSchema = z.enum([
  "finishing",
  "speed_stamina",
  "passing_playmaking",
  "dribbling_wing",
  "defensive_block",
  "goalkeeping",
]);

const statDeltaSchema = z.object({
  key: attributeKeySchema,
  delta: z.number().int().min(1).max(20),
});

const sessionSchema = z.object({
  id: z.string().min(1),
  federationId: z.string().min(1),
  clubId: z.string().min(1),
  playerId: z.string().min(1),
  playerName: z.string().min(1),
  playerPosition: z.string().min(1),
  stationId: stationIdSchema,
  drillId: z.string().min(1),
  drillName: z.string().min(1),
  drillShortLabel: z.string().min(1),
  category: z.enum(["stats", "special_skill"]),
  statDeltas: z.array(statDeltaSchema),
  unlocksSkillId: specialSkillIdSchema.nullable(),
  cyclesRequired: z.number().int().min(1),
  cyclesCompleted: z.number().int().min(0),
  status: z.enum(["in_progress", "ready_to_claim", "completed", "cancelled"]),
  accelerated: z.boolean(),
  startedAtIso: z.string(),
  completedAtIso: z.string().nullable(),
  startedCycleNumber: z.number().int().min(1),
});

const attributesRecordSchema = z
  .record(z.string(), z.number().int().min(40).max(99))
  .refine((record) =>
    PES6_ATTRIBUTES_CATALOG.every((attr) => typeof record[attr.key] === "number"),
  );

const playerSchema = z.object({
  id: z.string().min(1),
  shirtNumber: z.number().int().min(1).max(99),
  name: z.string().min(1),
  position: z.string().min(1),
  positionCategory: z.enum(["GK", "DEF", "MID", "FWD"]),
  overall: z.number().int().min(40).max(99),
  baseOverall: z.number().int().min(40).max(99),
  age: z.number().int().min(15).max(50),
  staminaLoad: z.number().min(0).max(100),
  attributes: attributesRecordSchema,
  specialSkills: z.array(specialSkillIdSchema),
  completedDrillsCount: z.number().int().min(0),
});

const appliedDeltaSchema = z.object({
  key: attributeKeySchema,
  label: z.string().min(1),
  before: z.number().int().min(40).max(99),
  after: z.number().int().min(40).max(99),
});

const completionRecordSchema = z.object({
  id: z.string().min(1),
  sessionId: z.string().min(1),
  playerId: z.string().min(1),
  playerName: z.string().min(1),
  playerPosition: z.string().min(1),
  stationId: stationIdSchema,
  drillName: z.string().min(1),
  category: z.enum(["stats", "special_skill"]),
  appliedDeltas: z.array(appliedDeltaSchema),
  unlockedSkillId: specialSkillIdSchema.nullable(),
  unlockedSkillLabel: z.string().nullable(),
  overallBefore: z.number().int().min(40).max(99),
  overallAfter: z.number().int().min(40).max(99),
  completedAtIso: z.string(),
  cycleNumber: z.number().int().min(1),
  accelerated: z.boolean(),
});

const auditEntrySchema = z.object({
  id: z.string().min(1),
  action: z.enum([
    "session_started",
    "session_accelerated",
    "session_cancelled",
    "cycle_advanced",
    "evolution_applied",
    "auto_assigned",
  ]),
  actorName: z.string(),
  summary: z.string(),
  timestampIso: z.string(),
});

const clubTrainingStateSchema = z.object({
  federationId: z.string().min(1),
  clubId: z.string().min(1),
  trainingGroundName: z.string().min(1),
  currentCycleNumber: z.number().int().min(1),
  players: z.array(playerSchema),
  sessions: z.array(sessionSchema),
  completedHistory: z.array(completionRecordSchema),
  auditLog: z.array(auditEntrySchema),
  version: z.number().int().min(1),
});

function buildStorageKey(federationId: string, clubId: string): string {
  return `${FEDERATION_TRAINING_STORAGE_PREFIX}${federationId}:${clubId}`;
}

export function loadPersistedClubTrainingState(
  federationId: string,
  clubId: string,
): ClubTrainingState | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(
      buildStorageKey(federationId, clubId),
    );
    if (!raw) return null;
    const parsed = clubTrainingStateSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    if (
      parsed.data.federationId !== federationId ||
      parsed.data.clubId !== clubId
    ) {
      return null;
    }
    return {
      ...parsed.data,
      players: parsed.data.players.map((player) => ({
        ...player,
        attributes: player.attributes as ClubTrainingState["players"][number]["attributes"],
      })),
    };
  } catch {
    return null;
  }
}

export function savePersistedClubTrainingState(
  federationId: string,
  clubId: string,
  state: ClubTrainingState,
): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(
      buildStorageKey(federationId, clubId),
      JSON.stringify(state),
    );
  } catch {
    // Ignora falha de quota em storage privado
  }
}

export function loadWizardTrainingPolicyOverride(
  federationId: string,
): Partial<FederationTrainingPolicy> | null {
  if (typeof window === "undefined") return null;

  try {
    const deployed = loadDeployedWizardScenario();
    if (!deployed || deployed.federationId !== federationId) {
      return null;
    }

    const step4 = readStep4MarketStorage();
    const cfg = step4?.config;
    if (!cfg) return null;

    const patch: Partial<FederationTrainingPolicy> = {};
    if (typeof cfg.trainingEnabled === "boolean") {
      patch.trainingEnabled = cfg.trainingEnabled;
      if (!cfg.trainingEnabled) {
        patch.disabledReason =
          "Treinos foram desabilitados na configuração inicial desta federação.";
      }
    }
    if (cfg.trainingProgressBy) {
      patch.progressBy = cfg.trainingProgressBy;
    }
    if (typeof cfg.trainingAllowStats === "boolean") {
      patch.allowStats = cfg.trainingAllowStats;
    }
    if (typeof cfg.trainingAllowSpecialSkills === "boolean") {
      patch.allowSpecialSkills = cfg.trainingAllowSpecialSkills;
    }
    if (cfg.trainingDurationMultiplier) {
      patch.durationMultiplier = cfg.trainingDurationMultiplier;
    }
    if (cfg.trainingClubSlotLimit !== undefined) {
      patch.clubSlotLimit = cfg.trainingClubSlotLimit;
    }

    return patch;
  } catch {
    return null;
  }
}
