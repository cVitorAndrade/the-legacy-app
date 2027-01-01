import type {
  TrainingDurationMultiplier,
  TrainingProgressMode,
} from "@repo/contracts";
import type { UserFederationRole } from "../app/app/federations/_shared/user-memberships";
import type {
  Pes6AttributeKey,
  Pes6Attributes,
  Pes6SpecialSkillId,
  TrainingStationId,
} from "./pes6";
import type { PositionCategory } from "./players";

export type {
  TrainingDurationMultiplier,
  TrainingProgressMode,
  TrainingStationId,
};

export type TrainingProgressBy = TrainingProgressMode;

/**
 * Regra: A19-08 — tipos compartilhados do Centro de Treinamento promovidos para `apps/web/types/training.ts`.
 */
export type TrainingDrillCategory = "stats" | "special_skill";

export type TrainingSessionStatus =
  | "in_progress"
  | "ready_to_claim"
  | "completed"
  | "cancelled";

export type TrainingViewTab = "pitch" | "board";

export type SquadPositionFilter = "ALL" | PositionCategory;

export type SquadAvailabilityFilter = "all" | "available" | "training";

export interface DeployModalState {
  stationId: TrainingStationId;
  playerId: string | null;
}

export interface TrainingStatDelta {
  key: Pes6AttributeKey;
  delta: number;
}

export interface TrainingDrillDefinition {
  id: string;
  stationId: TrainingStationId;
  category: TrainingDrillCategory;
  name: string;
  shortLabel: string;
  fieldDescription: string;
  baseCycles: number;
  statDeltas: readonly TrainingStatDelta[];
  unlocksSkillId: Pes6SpecialSkillId | null;
  idealCategories: readonly PositionCategory[];
}

export interface TrainingStationDefinition {
  id: TrainingStationId;
  name: string;
  shortName: string;
  zoneLabel: string;
  fieldPropLabel: string;
  description: string;
  accent: "primary" | "secondary" | "quaternary" | "tertiary";
  idealCategories: readonly PositionCategory[];
}

export interface FederationTrainingPolicy {
  trainingEnabled: boolean;
  progressBy: TrainingProgressBy;
  allowStats: boolean;
  allowSpecialSkills: boolean;
  allowPositions?: boolean;
  durationMultiplier: TrainingDurationMultiplier;
  clubSlotLimit: number | null;
  maxAttributeCap: number;
  disabledReason?: string;
}

export interface TrainingRosterPlayer {
  id: string;
  shirtNumber: number;
  name: string;
  position: string;
  positionCategory: PositionCategory;
  overall: number;
  baseOverall: number;
  age: number;
  staminaLoad: number;
  attributes: Pes6Attributes;
  specialSkills: Pes6SpecialSkillId[];
  completedDrillsCount: number;
}

export interface TrainingSession {
  id: string;
  federationId: string;
  clubId: string;
  playerId: string;
  playerName: string;
  playerPosition: string;
  stationId: TrainingStationId;
  drillId: string;
  drillName: string;
  drillShortLabel: string;
  category: TrainingDrillCategory;
  statDeltas: readonly TrainingStatDelta[];
  unlocksSkillId: Pes6SpecialSkillId | null;
  cyclesRequired: number;
  cyclesCompleted: number;
  status: TrainingSessionStatus;
  accelerated: boolean;
  startedAtIso: string;
  completedAtIso: string | null;
  startedCycleNumber: number;
}

export interface TrainingCompletionRecord {
  id: string;
  sessionId: string;
  playerId: string;
  playerName: string;
  playerPosition: string;
  stationId: TrainingStationId;
  drillName: string;
  category: TrainingDrillCategory;
  appliedDeltas: Array<{
    key: Pes6AttributeKey;
    label: string;
    before: number;
    after: number;
  }>;
  unlockedSkillId: Pes6SpecialSkillId | null;
  unlockedSkillLabel: string | null;
  overallBefore: number;
  overallAfter: number;
  completedAtIso: string;
  cycleNumber: number;
  accelerated: boolean;
}

export interface TrainingAuditEntry {
  id: string;
  action:
    | "session_started"
    | "session_accelerated"
    | "session_cancelled"
    | "cycle_advanced"
    | "evolution_applied"
    | "auto_assigned";
  actorName: string;
  summary: string;
  timestampIso: string;
}

export interface ClubTrainingState {
  federationId: string;
  clubId: string;
  trainingGroundName: string;
  currentCycleNumber: number;
  players: TrainingRosterPlayer[];
  sessions: TrainingSession[];
  completedHistory: TrainingCompletionRecord[];
  auditLog: TrainingAuditEntry[];
  version: number;
}

export interface TrainingKpiSummary {
  activeSessionsCount: number;
  readyToClaimCount: number;
  maxSlots: number;
  slotLimitIsCustom: boolean;
  utilizationPercent: number;
  squadIntensityPercent: number;
  intensityLabel: "Leve" | "Ideal" | "Intenso";
  completedSeasonCount: number;
  unlockedStarsSeasonCount: number;
  totalStatPointsGained: number;
  availablePlayersCount: number;
}

export interface TrainingActor {
  clubId: string | null;
  displayName: string;
  role: UserFederationRole;
}

export type TrainingDomainErrorCode =
  | "TRAINING_DISABLED"
  | "FORBIDDEN_CLUB"
  | "SLOT_LIMIT_REACHED"
  | "STATION_OCCUPIED"
  | "PLAYER_ALREADY_TRAINING"
  | "PLAYER_NOT_FOUND"
  | "DRILL_NOT_FOUND"
  | "CATEGORY_NOT_ALLOWED"
  | "STATS_AT_CAP"
  | "SKILL_ALREADY_UNLOCKED"
  | "SESSION_NOT_FOUND"
  | "INVALID_SESSION_STATUS"
  | "CANNOT_ACCELERATE"
  | "NO_AUTO_ASSIGN_CANDIDATE";

export type TrainingActionResult =
  | {
      ok: true;
      state: ClubTrainingState;
      message: string;
      highlightedSessionId?: string;
    }
  | {
      ok: false;
      code: TrainingDomainErrorCode;
      message: string;
    };
