import {
  PES6_ATTRIBUTE_8_MAX,
  PES6_ATTRIBUTE_8_MIN,
  PES6_ATTRIBUTE_99_MAX,
  PES6_ATTRIBUTE_99_MIN,
  Pes6Attribute99Key,
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6Position,
  Pes6SpecialSkill,
} from '@repo/contracts';
import { InvalidPlayerAttributeError } from '../errors/invalid-player-attribute.error';

export type PositionWeightMap = Readonly<
  Partial<Record<Pes6Attribute99Key, number>>
>;

/**
 * Pesos ponderados por posição registrada sobre os 26 atributos 1–99 do PES 6.
 * A soma dos pesos de cada posição é exatamente 1.00.
 */
export const PES6_OVR_WEIGHTS_BY_POSITION: Readonly<
  Record<Pes6Position, PositionWeightMap>
> = {
  GK: {
    goalkeepingSkills: 0.34,
    response: 0.22,
    defense: 0.14,
    jump: 0.1,
    balance: 0.08,
    agility: 0.06,
    mentality: 0.06,
  },
  SW: {
    defense: 0.24,
    response: 0.14,
    balance: 0.13,
    shortPassAccuracy: 0.1,
    longPassAccuracy: 0.1,
    mentality: 0.08,
    header: 0.07,
    topSpeed: 0.07,
    teamwork: 0.07,
  },
  CB: {
    defense: 0.28,
    balance: 0.16,
    header: 0.14,
    jump: 0.1,
    response: 0.1,
    mentality: 0.07,
    topSpeed: 0.06,
    aggressiveness: 0.05,
    teamwork: 0.04,
  },
  SB: {
    defense: 0.17,
    stamina: 0.13,
    topSpeed: 0.12,
    acceleration: 0.1,
    response: 0.09,
    longPassAccuracy: 0.09,
    shortPassAccuracy: 0.08,
    balance: 0.07,
    agility: 0.06,
    teamwork: 0.05,
    dribbleAccuracy: 0.04,
  },
  DM: {
    defense: 0.19,
    stamina: 0.13,
    shortPassAccuracy: 0.13,
    balance: 0.11,
    response: 0.1,
    teamwork: 0.09,
    longPassAccuracy: 0.08,
    mentality: 0.07,
    technique: 0.05,
    shortPassSpeed: 0.05,
  },
  WB: {
    stamina: 0.15,
    topSpeed: 0.12,
    acceleration: 0.11,
    defense: 0.11,
    longPassAccuracy: 0.1,
    dribbleAccuracy: 0.09,
    shortPassAccuracy: 0.08,
    attack: 0.07,
    agility: 0.06,
    teamwork: 0.06,
    balance: 0.05,
  },
  CM: {
    shortPassAccuracy: 0.16,
    stamina: 0.12,
    technique: 0.11,
    teamwork: 0.11,
    longPassAccuracy: 0.1,
    dribbleAccuracy: 0.09,
    shortPassSpeed: 0.08,
    response: 0.08,
    defense: 0.08,
    attack: 0.07,
  },
  SM: {
    dribbleAccuracy: 0.13,
    topSpeed: 0.12,
    acceleration: 0.12,
    stamina: 0.11,
    shortPassAccuracy: 0.11,
    longPassAccuracy: 0.11,
    technique: 0.09,
    agility: 0.08,
    attack: 0.07,
    dribbleSpeed: 0.06,
  },
  AM: {
    technique: 0.15,
    shortPassAccuracy: 0.15,
    dribbleAccuracy: 0.14,
    attack: 0.12,
    shotAccuracy: 0.09,
    longPassAccuracy: 0.09,
    agility: 0.08,
    response: 0.07,
    teamwork: 0.06,
    shotTechnique: 0.05,
  },
  WF: {
    dribbleAccuracy: 0.15,
    acceleration: 0.14,
    topSpeed: 0.13,
    dribbleSpeed: 0.12,
    agility: 0.1,
    attack: 0.1,
    technique: 0.09,
    shotAccuracy: 0.09,
    longPassAccuracy: 0.08,
  },
  SS: {
    attack: 0.15,
    dribbleAccuracy: 0.14,
    technique: 0.13,
    shotAccuracy: 0.12,
    acceleration: 0.1,
    agility: 0.09,
    response: 0.08,
    shotTechnique: 0.07,
    shortPassAccuracy: 0.07,
    topSpeed: 0.05,
  },
  CF: {
    attack: 0.18,
    shotAccuracy: 0.17,
    response: 0.12,
    shotTechnique: 0.1,
    shotPower: 0.09,
    balance: 0.09,
    header: 0.08,
    topSpeed: 0.06,
    acceleration: 0.06,
    technique: 0.05,
  },
};

const RELEVANT_SKILLS_BY_POSITION: Readonly<
  Record<Pes6Position, ReadonlySet<Pes6SpecialSkill>>
> = {
  GK: new Set(['goleiro_pegador_penalti', 'goleiro_1x1', 'cobertura']),
  SW: new Set([
    'marcacao',
    'cobertura',
    'linha_de_impedimento',
    'carrinho',
    'passador',
  ]),
  CB: new Set([
    'marcacao',
    'cobertura',
    'linha_de_impedimento',
    'carrinho',
    'arremesso_longo',
  ]),
  SB: new Set([
    'lado_campo',
    'marcacao',
    'carrinho',
    'cobertura',
    'drible',
    'arremesso_longo',
  ]),
  DM: new Set([
    'marcacao',
    'cobertura',
    'carrinho',
    'centro',
    'criador_jogadas',
    'passador',
    'passe_de_primeira',
  ]),
  WB: new Set([
    'lado_campo',
    'drible',
    'drible_tatico',
    'marcacao',
    'passador',
    'passe_de_primeira',
  ]),
  CM: new Set([
    'centro',
    'criador_jogadas',
    'passador',
    'passe_de_primeira',
    'chute_media_distancia',
    'chute_de_tres_dedos',
  ]),
  SM: new Set([
    'lado_campo',
    'drible',
    'drible_tatico',
    'passador',
    'passe_de_primeira',
    'chute_de_tres_dedos',
  ]),
  AM: new Set([
    'criador_jogadas',
    'passador',
    'drible',
    'drible_tatico',
    'passe_de_primeira',
    'chute_media_distancia',
    'chute_de_tres_dedos',
    'posicionamento',
  ]),
  WF: new Set([
    'lado_campo',
    'drible',
    'drible_tatico',
    'chute_de_tres_dedos',
    'posicionamento_linha',
    'artilheiro',
    'passe_de_primeira',
  ]),
  SS: new Set([
    'drible',
    'drible_tatico',
    'posicionamento',
    'reacao',
    'artilheiro',
    'matador_1x1',
    'passe_de_primeira',
    'chute_media_distancia',
  ]),
  CF: new Set([
    'posicionamento',
    'reacao',
    'artilheiro',
    'matador_1x1',
    'pivo',
    'posicionamento_linha',
    'chute_media_distancia',
    'penaltis',
  ]),
};

const ATTRIBUTE_8_NEUTRAL = 5;
const ATTRIBUTE_8_HALF_SPAN = 3;
const ATTRIBUTE_8_MODIFIER_MIN = -2;
const ATTRIBUTE_8_MODIFIER_MAX = 2;
const SPECIAL_SKILL_BONUS_THRESHOLD = 3;

// Regra: SQD-OVR-01 (A03-14) — guarda Number.isFinite impede propagação silenciosa de NaN/Infinity
function assertFiniteAttribute(
  value: number,
  field: string,
  code: 'INVALID_PLAYER_ATTRIBUTE_99' | 'INVALID_PLAYER_ATTRIBUTE_8',
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new InvalidPlayerAttributeError(
      `Valor numérico inválido (NaN/Infinity) para o atributo "${field}".`,
      code,
      { attribute: field, value },
    );
  }
  return value;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Calcula o ajuste suave (`[-2, +2]`) derivado dos 4 atributos na escala `1–8`
 * (`consistency`, `condition`, `weakFootAccuracy`, `weakFootFrequency`),
 * centrado no valor neutro `5`.
 * Regra: SQD-OVR-01.
 */
export function calculateAttributes8Modifier(
  registeredPosition: Pes6Position,
  attributes8: Pes6Attributes8,
): number {
  const consistency = clamp(
    assertFiniteAttribute(
      attributes8.consistency,
      'consistency',
      'INVALID_PLAYER_ATTRIBUTE_8',
    ),
    PES6_ATTRIBUTE_8_MIN,
    PES6_ATTRIBUTE_8_MAX,
  );
  const condition = clamp(
    assertFiniteAttribute(
      attributes8.condition,
      'condition',
      'INVALID_PLAYER_ATTRIBUTE_8',
    ),
    PES6_ATTRIBUTE_8_MIN,
    PES6_ATTRIBUTE_8_MAX,
  );
  const weakFootAccuracy = clamp(
    assertFiniteAttribute(
      attributes8.weakFootAccuracy,
      'weakFootAccuracy',
      'INVALID_PLAYER_ATTRIBUTE_8',
    ),
    PES6_ATTRIBUTE_8_MIN,
    PES6_ATTRIBUTE_8_MAX,
  );
  const weakFootFrequency = clamp(
    assertFiniteAttribute(
      attributes8.weakFootFrequency,
      'weakFootFrequency',
      'INVALID_PLAYER_ATTRIBUTE_8',
    ),
    PES6_ATTRIBUTE_8_MIN,
    PES6_ATTRIBUTE_8_MAX,
  );

  const normalizedConsistency =
    (consistency - ATTRIBUTE_8_NEUTRAL) / ATTRIBUTE_8_HALF_SPAN;
  const normalizedCondition =
    (condition - ATTRIBUTE_8_NEUTRAL) / ATTRIBUTE_8_HALF_SPAN;
  const normalizedWeakFootAcc =
    (weakFootAccuracy - ATTRIBUTE_8_NEUTRAL) / ATTRIBUTE_8_HALF_SPAN;
  const normalizedWeakFootFreq =
    (weakFootFrequency - ATTRIBUTE_8_NEUTRAL) / ATTRIBUTE_8_HALF_SPAN;

  const weighted =
    registeredPosition === 'GK'
      ? normalizedConsistency * 0.65 + normalizedCondition * 0.35
      : normalizedConsistency * 0.45 +
        normalizedCondition * 0.25 +
        normalizedWeakFootAcc * 0.2 +
        normalizedWeakFootFreq * 0.1;

  return clamp(
    Math.round(weighted * 2),
    ATTRIBUTE_8_MODIFIER_MIN,
    ATTRIBUTE_8_MODIFIER_MAX,
  );
}

/**
 * Calcula o Overall (OVR) nativo da plataforma THE LEGACY de forma pura e determinística
 * a partir dos 26 atributos 1–99, 4 atributos 1–8 e estrelas relevantes à posição registrada.
 */
export function calculatePes6Overall(params: {
  registeredPosition: Pes6Position;
  attributes99: Pes6Attributes99;
  attributes8: Pes6Attributes8;
  specialSkills?: readonly Pes6SpecialSkill[];
}): number {
  const {
    registeredPosition,
    attributes99,
    attributes8,
    specialSkills = [],
  } = params;
  const weights = PES6_OVR_WEIGHTS_BY_POSITION[registeredPosition];

  // Regra: SQD-OVR-01 — cálculo nativo ponderado por posição na faixa completa 1..99
  let weightedBase = 0;
  for (const [key, weight] of Object.entries(weights) as Array<
    [Pes6Attribute99Key, number]
  >) {
    const statValue = clamp(
      assertFiniteAttribute(
        attributes99[key],
        key,
        'INVALID_PLAYER_ATTRIBUTE_99',
      ),
      PES6_ATTRIBUTE_99_MIN,
      PES6_ATTRIBUTE_99_MAX,
    );
    weightedBase += statValue * weight;
  }

  const attributes8Delta = calculateAttributes8Modifier(
    registeredPosition,
    attributes8,
  );

  const relevantSkills = RELEVANT_SKILLS_BY_POSITION[registeredPosition];
  const uniqueRelevantCount = new Set(
    specialSkills.filter((skill) => relevantSkills.has(skill)),
  ).size;
  const specialSkillsBonus =
    uniqueRelevantCount >= SPECIAL_SKILL_BONUS_THRESHOLD ? 1 : 0;

  return clamp(
    Math.round(weightedBase) + attributes8Delta + specialSkillsBonus,
    PES6_ATTRIBUTE_99_MIN,
    PES6_ATTRIBUTE_99_MAX,
  );
}
