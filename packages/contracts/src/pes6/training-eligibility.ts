/**
 * Catálogo Declarativo Global de elegibilidade de treino `GK ↔ Jogadores de Linha`
 * e matriz de distância para treino de posições (TRN-POS-01, TRN-POS-02, TRN-EVO-01, ADR 0008).
 *
 * Regra de produto: este catálogo é global do motor do jogo (nunca configurável por federação).
 * Não existem restrições artificiais cruzadas entre posições de linha.
 */
import type {
  Pes6Attribute8Key,
  Pes6Attribute99Key,
  Pes6SpecialSkill,
} from "./attributes";
import {
  getPes6PositionCategory,
  type Pes6OutfieldPosition,
  type Pes6Position,
  type Pes6PositionCategory,
} from "./positions";

export type TrainingEligibilityScope = "gk_only" | "outfield_only" | "both";

export interface TrainingCatalogRule {
  readonly eligibility: TrainingEligibilityScope;
  readonly allowAutoAllocateForGK: boolean;
}

export interface Attribute8TrainingCatalogRule extends TrainingCatalogRule {
  readonly baseCycles: number;
  readonly maxCap: 8;
}

export const TRAINING_STATION_IDS = [
  "goalkeepers",
  "defense",
  "physical",
  "passing",
  "dribbling",
  "finishing",
] as const;

export type TrainingStationId = (typeof TRAINING_STATION_IDS)[number];

/**
 * Regra: TRN-POS-01 — Partição exata dos 26 atributos 1–99 (`1 + 7 + 12 + 6 = 26`).
 * - 1 `gk_only` (`allowAutoAllocateForGK: true`): goalkeepingSkills
 * - 7 `both` núcleo GK (`allowAutoAllocateForGK: true`): defense, response, agility, jump, balance, mentality, teamwork
 * - 12 `both` manuais p/ GK (`allowAutoAllocateForGK: false`): bola parada, passe, chute, físico
 * - 6 `outfield_only` (`allowAutoAllocateForGK: false`): attack, dribbleAccuracy, dribbleSpeed, shotTechnique, header, aggressiveness
 */
export const PES6_ATTRIBUTE_99_TRAINING_CATALOG: Readonly<
  Record<Pes6Attribute99Key, TrainingCatalogRule>
> = {
  // Exclusivo de GK (1)
  goalkeepingSkills: { eligibility: "gk_only", allowAutoAllocateForGK: true },

  // Núcleo de GK na Estação Goleiros — elegível para ambos e auto-alocável para GK (7)
  defense: { eligibility: "both", allowAutoAllocateForGK: true },
  response: { eligibility: "both", allowAutoAllocateForGK: true },
  agility: { eligibility: "both", allowAutoAllocateForGK: true },
  jump: { eligibility: "both", allowAutoAllocateForGK: true },
  balance: { eligibility: "both", allowAutoAllocateForGK: true },
  mentality: { eligibility: "both", allowAutoAllocateForGK: true },
  teamwork: { eligibility: "both", allowAutoAllocateForGK: true },

  // Liberados manualmente para GK fora da Estação Goleiros — nunca auto-alocados para GK (12)
  freeKickAccuracy: { eligibility: "both", allowAutoAllocateForGK: false },
  curling: { eligibility: "both", allowAutoAllocateForGK: false },
  shotPower: { eligibility: "both", allowAutoAllocateForGK: false },
  shotAccuracy: { eligibility: "both", allowAutoAllocateForGK: false },
  shortPassAccuracy: { eligibility: "both", allowAutoAllocateForGK: false },
  shortPassSpeed: { eligibility: "both", allowAutoAllocateForGK: false },
  longPassAccuracy: { eligibility: "both", allowAutoAllocateForGK: false },
  longPassSpeed: { eligibility: "both", allowAutoAllocateForGK: false },
  technique: { eligibility: "both", allowAutoAllocateForGK: false },
  topSpeed: { eligibility: "both", allowAutoAllocateForGK: false },
  acceleration: { eligibility: "both", allowAutoAllocateForGK: false },
  stamina: { eligibility: "both", allowAutoAllocateForGK: false },

  // Bloqueados para GK (6)
  attack: { eligibility: "outfield_only", allowAutoAllocateForGK: false },
  dribbleAccuracy: {
    eligibility: "outfield_only",
    allowAutoAllocateForGK: false,
  },
  dribbleSpeed: { eligibility: "outfield_only", allowAutoAllocateForGK: false },
  shotTechnique: {
    eligibility: "outfield_only",
    allowAutoAllocateForGK: false,
  },
  header: { eligibility: "outfield_only", allowAutoAllocateForGK: false },
  aggressiveness: {
    eligibility: "outfield_only",
    allowAutoAllocateForGK: false,
  },
} as const satisfies Record<Pes6Attribute99Key, TrainingCatalogRule>;

/**
 * Regra: TRN-EVO-01 / TRN-POS-01 — Todos os 4 atributos da escala 1–8 são treináveis (+1 por ciclo, teto 8),
 * habilitados via `trainingAllowStats`, com `eligibility: 'both'` e `allowAutoAllocateForGK: false`.
 * `injuryTolerance` (`A | B | C`) é estritamente imutável.
 */
export const PES6_ATTRIBUTE_8_TRAINING_CATALOG: Readonly<
  Record<Pes6Attribute8Key, Attribute8TrainingCatalogRule>
> = {
  condition: {
    eligibility: "both",
    allowAutoAllocateForGK: false,
    baseCycles: 6,
    maxCap: 8,
  },
  consistency: {
    eligibility: "both",
    allowAutoAllocateForGK: false,
    baseCycles: 6,
    maxCap: 8,
  },
  weakFootAccuracy: {
    eligibility: "both",
    allowAutoAllocateForGK: false,
    baseCycles: 5,
    maxCap: 8,
  },
  weakFootFrequency: {
    eligibility: "both",
    allowAutoAllocateForGK: false,
    baseCycles: 4,
    maxCap: 8,
  },
} as const satisfies Record<Pes6Attribute8Key, Attribute8TrainingCatalogRule>;

/**
 * Regra: TRN-POS-01 — Partição exata das 23 estrelas especiais (`2 + 2 + 19 = 23`).
 * - 2 `gk_only` (`allowAutoAllocateForGK: true`): goleiro_pegador_penalti, goleiro_1x1
 * - 2 `both` (`allowAutoAllocateForGK: false`): penaltis, passador
 * - 19 `outfield_only` (`allowAutoAllocateForGK: false`): demais estrelas de linha
 */
export const PES6_SPECIAL_SKILL_TRAINING_CATALOG: Readonly<
  Record<Pes6SpecialSkill, TrainingCatalogRule>
> = {
  // Exclusivas de GK (2)
  goleiro_pegador_penalti: {
    eligibility: "gk_only",
    allowAutoAllocateForGK: true,
  },
  goleiro_1x1: { eligibility: "gk_only", allowAutoAllocateForGK: true },

  // Liberadas manualmente para GK (2)
  penaltis: { eligibility: "both", allowAutoAllocateForGK: false },
  passador: { eligibility: "both", allowAutoAllocateForGK: false },

  // Exclusivas de linha (19)
  drible: { eligibility: "outfield_only", allowAutoAllocateForGK: false },
  drible_tatico: {
    eligibility: "outfield_only",
    allowAutoAllocateForGK: false,
  },
  posicionamento: {
    eligibility: "outfield_only",
    allowAutoAllocateForGK: false,
  },
  reacao: { eligibility: "outfield_only", allowAutoAllocateForGK: false },
  criador_jogadas: {
    eligibility: "outfield_only",
    allowAutoAllocateForGK: false,
  },
  artilheiro: { eligibility: "outfield_only", allowAutoAllocateForGK: false },
  matador_1x1: { eligibility: "outfield_only", allowAutoAllocateForGK: false },
  pivo: { eligibility: "outfield_only", allowAutoAllocateForGK: false },
  posicionamento_linha: {
    eligibility: "outfield_only",
    allowAutoAllocateForGK: false,
  },
  chute_media_distancia: {
    eligibility: "outfield_only",
    allowAutoAllocateForGK: false,
  },
  lado_campo: { eligibility: "outfield_only", allowAutoAllocateForGK: false },
  centro: { eligibility: "outfield_only", allowAutoAllocateForGK: false },
  passe_de_primeira: {
    eligibility: "outfield_only",
    allowAutoAllocateForGK: false,
  },
  chute_de_tres_dedos: {
    eligibility: "outfield_only",
    allowAutoAllocateForGK: false,
  },
  marcacao: { eligibility: "outfield_only", allowAutoAllocateForGK: false },
  carrinho: { eligibility: "outfield_only", allowAutoAllocateForGK: false },
  cobertura: { eligibility: "outfield_only", allowAutoAllocateForGK: false },
  linha_de_impedimento: {
    eligibility: "outfield_only",
    allowAutoAllocateForGK: false,
  },
  arremesso_longo: {
    eligibility: "outfield_only",
    allowAutoAllocateForGK: false,
  },
} as const satisfies Record<Pes6SpecialSkill, TrainingCatalogRule>;

/**
 * Regra: TRN-POS-02 — Mapeamento fixo das 11 posições de linha nas estações do CT.
 */
export const POSITION_TRAINING_STATION_MAP: Readonly<
  Record<Pes6OutfieldPosition, Exclude<TrainingStationId, "goalkeepers">>
> = {
  CF: "finishing",
  SS: "finishing",
  WF: "dribbling",
  SM: "dribbling",
  CM: "passing",
  AM: "passing",
  DM: "passing",
  SB: "physical",
  WB: "physical",
  CB: "defense",
  SW: "defense",
};

export const POSITION_TRAINING_BASE_CYCLES_SAME_SECTOR = 3;
export const POSITION_TRAINING_BASE_CYCLES_ADJACENT_SECTOR = 5;
export const POSITION_TRAINING_BASE_CYCLES_OPPOSITE_SECTOR = 8;

function isPositionEligibleForScope(
  registeredPosition: Pes6Position,
  scope: TrainingEligibilityScope,
): boolean {
  const isGoalkeeper = registeredPosition === "GK";
  if (scope === "gk_only") {
    return isGoalkeeper;
  }
  if (scope === "outfield_only") {
    return !isGoalkeeper;
  }
  return true;
}

export function canPositionTrainAttribute99(
  registeredPosition: Pes6Position,
  attribute: Pes6Attribute99Key,
): boolean {
  return isPositionEligibleForScope(
    registeredPosition,
    PES6_ATTRIBUTE_99_TRAINING_CATALOG[attribute].eligibility,
  );
}

export function canPositionTrainAttribute8(
  registeredPosition: Pes6Position,
  attribute: Pes6Attribute8Key,
): boolean {
  return isPositionEligibleForScope(
    registeredPosition,
    PES6_ATTRIBUTE_8_TRAINING_CATALOG[attribute].eligibility,
  );
}

export function canPositionTrainSpecialSkill(
  registeredPosition: Pes6Position,
  skill: Pes6SpecialSkill,
): boolean {
  return isPositionEligibleForScope(
    registeredPosition,
    PES6_SPECIAL_SKILL_TRAINING_CATALOG[skill].eligibility,
  );
}

/**
 * Regra: TRN-POS-01 — Camada 1 (100% rígida): `GK` nunca treina posições de linha
 * e jogadores de linha nunca treinam `GK`.
 */
export function canPositionTrainTargetPosition(
  registeredPosition: Pes6Position,
  targetPosition: Pes6Position,
): boolean {
  if (registeredPosition === "GK" || targetPosition === "GK") {
    return false;
  }
  return true;
}

export function canAutoAllocateRuleForPosition(
  registeredPosition: Pes6Position,
  rule: TrainingCatalogRule,
): boolean {
  if (!isPositionEligibleForScope(registeredPosition, rule.eligibility)) {
    return false;
  }
  if (registeredPosition === "GK") {
    return rule.allowAutoAllocateForGK;
  }
  return true;
}

const SECTOR_ORDER: Readonly<
  Record<Exclude<Pes6PositionCategory, "GK">, number>
> = {
  DEF: 0,
  MID: 1,
  FWD: 2,
};

/**
 * Regra: TRN-POS-02 — Calcula ciclos base (3 | 5 | 8) a partir da posição mais próxima
 * já presente em `currentPlayablePositions`. Retorna `null` se incompatível (envolve GK)
 * ou se a posição alvo já estiver aprendida.
 */
export function getPositionTrainingBaseCycles(
  registeredPosition: Pes6Position,
  currentPlayablePositions: readonly Pes6Position[],
  targetPosition: Pes6Position,
): number | null {
  if (!canPositionTrainTargetPosition(registeredPosition, targetPosition)) {
    return null;
  }

  const effectivePositions = new Set<Pes6Position>([
    registeredPosition,
    ...currentPlayablePositions,
  ]);
  if (effectivePositions.has(targetPosition)) {
    return null;
  }

  const targetCategory = getPes6PositionCategory(targetPosition);
  if (targetCategory === "GK") {
    return null;
  }
  const targetSectorIndex = SECTOR_ORDER[targetCategory];

  let minSectorDistance = Number.POSITIVE_INFINITY;
  for (const pos of effectivePositions) {
    const category = getPes6PositionCategory(pos);
    if (category === "GK") {
      continue;
    }
    const distance = Math.abs(SECTOR_ORDER[category] - targetSectorIndex);
    if (distance < minSectorDistance) {
      minSectorDistance = distance;
    }
  }

  if (minSectorDistance === 0) {
    return POSITION_TRAINING_BASE_CYCLES_SAME_SECTOR;
  }
  if (minSectorDistance === 1) {
    return POSITION_TRAINING_BASE_CYCLES_ADJACENT_SECTOR;
  }
  return POSITION_TRAINING_BASE_CYCLES_OPPOSITE_SECTOR;
}
