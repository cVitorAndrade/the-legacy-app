export const PES6_POSITIONS = [
  'GK',
  'SW',
  'CB',
  'SB',
  'DM',
  'WB',
  'CM',
  'SM',
  'AM',
  'WF',
  'SS',
  'CF',
] as const;

export type Pes6Position = (typeof PES6_POSITIONS)[number];

/**
 * Mapeamento oficial do campo `regPos` (byte 53, bits 4..7) do PES 6.
 * O índice 1 é reservado ("?") no formato binário oficial.
 */
export const PES6_REG_POS_CODE_TO_POSITION: Readonly<
  Record<number, Pes6Position>
> = {
  0: 'GK',
  2: 'SW',
  3: 'CB',
  4: 'SB',
  5: 'DM',
  6: 'WB',
  7: 'CM',
  8: 'SM',
  9: 'AM',
  10: 'WF',
  11: 'SS',
  12: 'CF',
};

const POSITION_ALIAS_MAP: Readonly<Record<string, Pes6Position>> = {
  GK: 'GK',
  GOL: 'GK',
  SW: 'SW',
  CWP: 'SW',
  ASW: 'SW',
  CB: 'CB',
  CBT: 'CB',
  ZAG: 'CB',
  SB: 'SB',
  LB: 'SB',
  RB: 'SB',
  LAT: 'SB',
  DM: 'DM',
  DMF: 'DM',
  VOL: 'DM',
  WB: 'WB',
  LWB: 'WB',
  RWB: 'WB',
  CM: 'CM',
  CMF: 'CM',
  MC: 'CM',
  SM: 'SM',
  SMF: 'SM',
  LM: 'SM',
  RM: 'SM',
  LMF: 'SM',
  RMF: 'SM',
  AM: 'AM',
  AMF: 'AM',
  MEI: 'AM',
  WF: 'WF',
  WG: 'WF',
  LW: 'WF',
  RW: 'WF',
  LWF: 'WF',
  RWF: 'WF',
  PE: 'WF',
  PD: 'WF',
  SS: 'SS',
  SA: 'SS',
  CF: 'CF',
  CA: 'CF',
  ST: 'CF',
};

export function normalizePes6Position(raw: string): Pes6Position | null {
  const normalized = raw.trim().toUpperCase();
  return POSITION_ALIAS_MAP[normalized] ?? null;
}

export type Pes6PositionCategory = 'GK' | 'DEF' | 'MID' | 'FWD';

const PES6_POSITION_CATEGORY_MAP: Readonly<
  Record<Pes6Position, Pes6PositionCategory>
> = {
  GK: 'GK',
  SW: 'DEF',
  CB: 'DEF',
  SB: 'DEF',
  WB: 'DEF',
  DM: 'MID',
  CM: 'MID',
  SM: 'MID',
  AM: 'MID',
  WF: 'FWD',
  SS: 'FWD',
  CF: 'FWD',
};

export function getPes6PositionCategory(
  position: Pes6Position,
): Pes6PositionCategory {
  return PES6_POSITION_CATEGORY_MAP[position];
}

export const PES6_ATTRIBUTE_99_KEYS = [
  'attack',
  'defense',
  'balance',
  'stamina',
  'topSpeed',
  'acceleration',
  'response',
  'agility',
  'dribbleAccuracy',
  'dribbleSpeed',
  'shortPassAccuracy',
  'shortPassSpeed',
  'longPassAccuracy',
  'longPassSpeed',
  'shotAccuracy',
  'shotPower',
  'shotTechnique',
  'freeKickAccuracy',
  'curling',
  'header',
  'jump',
  'teamwork',
  'technique',
  'aggressiveness',
  'mentality',
  'goalkeepingSkills',
] as const;

export type Pes6Attribute99Key = (typeof PES6_ATTRIBUTE_99_KEYS)[number];
export type Pes6Attributes99 = Record<Pes6Attribute99Key, number>;

export const PES6_ATTRIBUTE_8_KEYS = [
  'condition',
  'consistency',
  'weakFootFrequency',
  'weakFootAccuracy',
] as const;

export type Pes6Attribute8Key = (typeof PES6_ATTRIBUTE_8_KEYS)[number];
export type Pes6Attributes8 = Record<Pes6Attribute8Key, number>;

export const PES6_SPECIAL_SKILLS = [
  'penaltis',
  'centro',
  'drible',
  'drible_tatico',
  'posicionamento',
  'reacao',
  'criador_jogadas',
  'passador',
  'artilheiro',
  'matador_1x1',
  'pivo',
  'posicionamento_linha',
  'chute_media_distancia',
  'lado_campo',
  'passe_de_primeira',
  'chute_de_tres_dedos',
  'marcacao',
  'carrinho',
  'cobertura',
  'linha_de_impedimento',
  'goleiro_pegador_penalti',
  'goleiro_1x1',
  'arremesso_longo',
] as const;

export type Pes6SpecialSkill = (typeof PES6_SPECIAL_SKILLS)[number];

export const PES6_INJURY_TOLERANCES = ['A', 'B', 'C'] as const;
export type Pes6InjuryTolerance = (typeof PES6_INJURY_TOLERANCES)[number];

export const PES6_PREFERRED_FEET = ['R', 'L'] as const;
export type Pes6PreferredFoot = (typeof PES6_PREFERRED_FEET)[number];

export const PES6_FAVOURED_SIDES = ['S', 'O', 'B'] as const;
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
