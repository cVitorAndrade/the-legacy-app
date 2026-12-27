/**
 * Catálogo oficial de atributos (26 x 1–99, 4 x 1–8), 23 estrelas especiais e metadados físicos do PES 6.
 * Regra: SQD-PLY-01, OPT-VAL-01, ADR 0008.
 */

export const PES6_ATTRIBUTE_99_KEYS = [
  "attack",
  "defense",
  "balance",
  "stamina",
  "topSpeed",
  "acceleration",
  "response",
  "agility",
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
  "jump",
  "teamwork",
  "technique",
  "aggressiveness",
  "mentality",
  "goalkeepingSkills",
] as const;

export type Pes6Attribute99Key = (typeof PES6_ATTRIBUTE_99_KEYS)[number];
export type Pes6Attributes99 = Record<Pes6Attribute99Key, number>;

export const PES6_ATTRIBUTE_8_KEYS = [
  "condition",
  "consistency",
  "weakFootFrequency",
  "weakFootAccuracy",
] as const;

export type Pes6Attribute8Key = (typeof PES6_ATTRIBUTE_8_KEYS)[number];
export type Pes6Attributes8 = Record<Pes6Attribute8Key, number>;

export const PES6_SPECIAL_SKILLS = [
  "penaltis",
  "centro",
  "drible",
  "drible_tatico",
  "posicionamento",
  "reacao",
  "criador_jogadas",
  "passador",
  "artilheiro",
  "matador_1x1",
  "pivo",
  "posicionamento_linha",
  "chute_media_distancia",
  "lado_campo",
  "passe_de_primeira",
  "chute_de_tres_dedos",
  "marcacao",
  "carrinho",
  "cobertura",
  "linha_de_impedimento",
  "goleiro_pegador_penalti",
  "goleiro_1x1",
  "arremesso_longo",
] as const;

export type Pes6SpecialSkill = (typeof PES6_SPECIAL_SKILLS)[number];

export const PES6_INJURY_TOLERANCES = ["A", "B", "C"] as const;
export type Pes6InjuryTolerance = (typeof PES6_INJURY_TOLERANCES)[number];

export const PES6_PREFERRED_FEET = ["R", "L"] as const;
export type Pes6PreferredFoot = (typeof PES6_PREFERRED_FEET)[number];

export const PES6_FAVOURED_SIDES = ["S", "O", "B"] as const;
export type Pes6FavouredSide = (typeof PES6_FAVOURED_SIDES)[number];

export const PES6_ATTRIBUTE_99_MIN = 1;
export const PES6_ATTRIBUTE_99_MAX = 99;
export const PES6_ATTRIBUTE_8_MIN = 1;
export const PES6_ATTRIBUTE_8_MAX = 8;

export const PES6_AGE_MIN = 15;
export const PES6_AGE_MAX = 46;
export const PES6_HEIGHT_CM_MIN = 148;
export const PES6_HEIGHT_CM_MAX = 211;
export const PES6_WEIGHT_KG_MIN = 1;
export const PES6_WEIGHT_KG_MAX = 127;
export const PES6_NATIONALITY_CODE_MIN = 0;
export const PES6_NATIONALITY_CODE_MAX = 105;

export const PES6_BASE_PLAYER_ID_MIN = 1;
export const PES6_BASE_PLAYER_ID_MAX = 4999;
export const PES6_EDITED_PLAYER_ID_MIN = 32768;
export const PES6_EDITED_PLAYER_ID_MAX = 32951;

export function isValidOptPlayerId(value: number): boolean {
  if (!Number.isInteger(value)) {
    return false;
  }

  return (
    (value >= PES6_BASE_PLAYER_ID_MIN && value <= PES6_BASE_PLAYER_ID_MAX) ||
    (value >= PES6_EDITED_PLAYER_ID_MIN && value <= PES6_EDITED_PLAYER_ID_MAX)
  );
}
