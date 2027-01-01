import type {
  Pes6Attribute8Key,
  Pes6Attribute99Key,
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6FavouredSide,
  Pes6GrowthCurveId,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PositionCategory,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
} from "@repo/contracts";
import type { PositionCategory } from "./players";

export type {
  Pes6Attribute8Key,
  Pes6Attribute99Key,
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6FavouredSide,
  Pes6GrowthCurveId,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PositionCategory,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
};

/**
 * Regra: A19-08 / SQD-PLY-01 — tipos PES 6 promovidos para módulo compartilhado (`apps/web/types/pes6.ts`)
 * para eliminar imports cruzados `market/_components -> training/_components`.
 */
export type Pes6AttributeKey =
  | "topSpeed"
  | "acceleration"
  | "agility"
  | "balance"
  | "jump"
  | "stamina"
  | "condition"
  | "attack"
  | "shotAccuracy"
  | "shotPower"
  | "shotTechnique"
  | "header"
  | "freeKickAccuracy"
  | "curling"
  | "shortPassAccuracy"
  | "shortPassSpeed"
  | "longPassAccuracy"
  | "longPassSpeed"
  | "teamwork"
  | "dribbleAccuracy"
  | "dribbleSpeed"
  | "technique"
  | "weakFootFrequency"
  | "weakFootAccuracy"
  | "defense"
  | "response"
  | "aggressiveness"
  | "mentality"
  | "goalkeepingSkills";

export type Pes6AttributeGroupKey =
  | "pace"
  | "shooting"
  | "passing"
  | "technique"
  | "defense"
  | "goalkeeping";

export type Pes6Attributes = Record<Pes6AttributeKey, number>;

export type Pes6SpecialSkillId = Pes6SpecialSkill;

export type TrainingStationId =
  | "finishing"
  | "speed_stamina"
  | "passing_playmaking"
  | "dribbling_wing"
  | "defensive_block"
  | "goalkeeping";

export interface Pes6AttributeDescriptor {
  key: Pes6AttributeKey;
  label: string;
  shortLabel: string;
  group: Pes6AttributeGroupKey;
}

export interface Pes6SpecialSkillDescriptor {
  id: Pes6SpecialSkillId;
  label: string;
  description: string;
  stationId: TrainingStationId;
  baseCycles: number;
  idealCategories: readonly PositionCategory[];
}
