/**
 * Catálogo Declarativo Global de Envelhecimento, Evolução/Declínio Natural e Aposentadoria.
 * Regras: TRN-AGE-01, ADR 0008.
 */
import type { Pes6Attribute99Key } from "./attributes";
import {
  decodePes6GrowthType,
  type Pes6AgingCurveId,
} from "./growth-type";
import type { Pes6Position } from "./positions";

export type AgingAttributeGroup = "physical" | "technical";

export type AgingLifecyclePhase =
  | "growth"
  | "peak"
  | "mild_decline"
  | "steep_decline";

export interface AgingPhaseDeltas {
  readonly physicalDelta: number;
  readonly technicalDelta: number;
}

export interface AgingCurveProfile {
  readonly curveId: Pes6AgingCurveId;
  /** Idade máxima (inclusiva, base linha) de crescimento natural */
  readonly growthMaxAge: number;
  /** Idade máxima (inclusiva, base linha) de auge/estabilidade */
  readonly peakMaxAge: number;
  /** Idade máxima (inclusiva, base linha) de declínio leve */
  readonly mildDeclineMaxAge: number;
  /** Idade mínima (inclusiva, base linha) em que começa risco probabilístico de aposentadoria */
  readonly retirementRiskStartAge: number;
  /** Idade (base linha) de aposentadoria obrigatória (100% — 10_000 bps) */
  readonly retirementMandatoryAge: number;
  readonly phaseDeltas: Readonly<Record<AgingLifecyclePhase, AgingPhaseDeltas>>;
  /**
   * Probabilidades em basis points (`0..10_000`) por deslocamento de idade a partir de `retirementRiskStartAge`.
   * Ex.: offset 0 = `retirementRiskStartAge`, último elemento = `10_000` (`retirementMandatoryAge`).
   */
  readonly retirementProbabilityBpsByOffset: readonly number[];
}

export interface AgingPolicyConfig {
  readonly version: number;
  readonly defaultCurve: Pes6AgingCurveId;
  readonly gkAgeOffsetYears: number;
  readonly naturalAttributeFloor: number;
  readonly naturalAttributeCap: number;
  readonly physicalAttributes: readonly Pes6Attribute99Key[];
  readonly technicalAttributes: readonly Pes6Attribute99Key[];
  readonly curves: Readonly<Record<Pes6AgingCurveId, AgingCurveProfile>>;
}

// Regra: TRN-AGE-01 — Grupo Físico (7 atributos 1–99)
export const AGING_PHYSICAL_ATTRIBUTES: readonly Pes6Attribute99Key[] = [
  "topSpeed",
  "acceleration",
  "stamina",
  "agility",
  "jump",
  "response",
  "balance",
] as const;

// Regra: TRN-AGE-01 — Grupo Técnico/Mental (demais 19 atributos 1–99, incluindo goalkeepingSkills p/ GK)
export const AGING_TECHNICAL_ATTRIBUTES: readonly Pes6Attribute99Key[] = [
  "attack",
  "defense",
  "dribbleAccuracy",
  "dribbleSpeed",
  "shortPassAccuracy",
  "shortPassSpeed",
  "longPassAccuracy",
  "longPassSpeed",
  "shotAccuracy",
  "shotPower",
  "shotTechnique",
  "freeKickAccuracy",
  "curling",
  "header",
  "teamwork",
  "technique",
  "aggressiveness",
  "mentality",
  "goalkeepingSkills",
] as const;

export const DEFAULT_AGING_POLICY_CONFIG: AgingPolicyConfig = {
  version: 1,
  defaultCurve: "standard",
  gkAgeOffsetYears: 3,
  naturalAttributeFloor: 40,
  naturalAttributeCap: 99,
  physicalAttributes: AGING_PHYSICAL_ATTRIBUTES,
  technicalAttributes: AGING_TECHNICAL_ATTRIBUTES,
  curves: {
    early: {
      curveId: "early",
      growthMaxAge: 21,
      peakMaxAge: 27,
      mildDeclineMaxAge: 30,
      retirementRiskStartAge: 33,
      retirementMandatoryAge: 37,
      phaseDeltas: {
        growth: { physicalDelta: 2, technicalDelta: 1 },
        peak: { physicalDelta: 0, technicalDelta: 0 },
        mild_decline: { physicalDelta: -1, technicalDelta: 0 },
        steep_decline: { physicalDelta: -2, technicalDelta: -1 },
      },
      // 33: 15%, 34: 30%, 35: 55%, 36: 80%, 37+: 100%
      retirementProbabilityBpsByOffset: [1_500, 3_000, 5_500, 8_000, 10_000],
    },
    standard: {
      curveId: "standard",
      growthMaxAge: 23,
      peakMaxAge: 29,
      mildDeclineMaxAge: 32,
      retirementRiskStartAge: 35,
      retirementMandatoryAge: 39,
      phaseDeltas: {
        growth: { physicalDelta: 1, technicalDelta: 1 },
        peak: { physicalDelta: 0, technicalDelta: 0 },
        mild_decline: { physicalDelta: -1, technicalDelta: 0 },
        steep_decline: { physicalDelta: -2, technicalDelta: -1 },
      },
      // 35: 15%, 36: 30%, 37: 55%, 38: 80%, 39+: 100%
      retirementProbabilityBpsByOffset: [1_500, 3_000, 5_500, 8_000, 10_000],
    },
    late: {
      curveId: "late",
      growthMaxAge: 25,
      peakMaxAge: 31,
      mildDeclineMaxAge: 34,
      retirementRiskStartAge: 37,
      retirementMandatoryAge: 41,
      phaseDeltas: {
        growth: { physicalDelta: 1, technicalDelta: 1 },
        peak: { physicalDelta: 0, technicalDelta: 0 },
        mild_decline: { physicalDelta: -1, technicalDelta: 0 },
        steep_decline: { physicalDelta: -2, technicalDelta: -1 },
      },
      // 37: 15%, 38: 30%, 39: 55%, 40: 80%, 41+: 100%
      retirementProbabilityBpsByOffset: [1_500, 3_000, 5_500, 8_000, 10_000],
    },
  },
};

export function resolveAgingCurveFromGrowthType(
  growthType: number | null | undefined,
  policy: AgingPolicyConfig = DEFAULT_AGING_POLICY_CONFIG,
): Pes6AgingCurveId {
  if (growthType === null || growthType === undefined) {
    return policy.defaultCurve;
  }
  const decoded = decodePes6GrowthType(growthType);
  return decoded.isKnownCode ? decoded.agingCurve : policy.defaultCurve;
}

/**
 * Regra: TRN-AGE-01 — Resolve a fase de evolução natural aplicando offset `GK +3` anos.
 */
export function resolveAgingPhaseForPlayer(params: {
  age: number;
  registeredPosition: Pes6Position;
  growthType: number | null | undefined;
  policy?: AgingPolicyConfig;
}): {
  curveId: Pes6AgingCurveId;
  effectiveAge: number;
  phase: AgingLifecyclePhase;
  deltas: AgingPhaseDeltas;
  retirementProbabilityBps: number;
} {
  if (typeof params.age !== "number" || !Number.isFinite(params.age)) {
    throw new RangeError(
      `Idade inválida para cálculo de envelhecimento (${String(params.age)}).`,
    );
  }
  const policy = params.policy ?? DEFAULT_AGING_POLICY_CONFIG;
  const curveId = resolveAgingCurveFromGrowthType(params.growthType, policy);
  const profile = policy.curves[curveId];
  const ageOffset =
    params.registeredPosition === "GK" ? policy.gkAgeOffsetYears : 0;
  // Subtrair o offset do GK desloca todas as janelas etárias do goleiro em +3 anos
  const effectiveAge = params.age - ageOffset;

  let phase: AgingLifecyclePhase;
  if (effectiveAge <= profile.growthMaxAge) {
    phase = "growth";
  } else if (effectiveAge <= profile.peakMaxAge) {
    phase = "peak";
  } else if (effectiveAge <= profile.mildDeclineMaxAge) {
    phase = "mild_decline";
  } else {
    phase = "steep_decline";
  }

  let retirementProbabilityBps = 0;
  if (effectiveAge >= profile.retirementMandatoryAge) {
    retirementProbabilityBps = 10_000;
  } else if (effectiveAge >= profile.retirementRiskStartAge) {
    const offset = effectiveAge - profile.retirementRiskStartAge;
    retirementProbabilityBps =
      profile.retirementProbabilityBpsByOffset[offset] ?? 10_000;
  }

  return {
    curveId,
    effectiveAge,
    phase,
    deltas: profile.phaseDeltas[phase],
    retirementProbabilityBps,
  };
}
