/**
 * Catálogo oficial do bloco tático de 364 bytes do PES 6 (41 tactical roles 0..40,
 * limites de setor/coordenadas, estratégias rápidas e 21 presets de formação 31B).
 * Regras: SQD-TAC-01, A16-14, ADR 0008.
 */
import type { Pes6Position } from "./positions";

export const PES6_GAME_PLAN_IDS = ["plan_a", "plan_b", "plan_c"] as const;
export type Pes6GamePlanId = (typeof PES6_GAME_PLAN_IDS)[number];

/** Mapeamento canônico: plan_a=0 (Normal), plan_b=1 (Strategy Plan A), plan_c=2 (Strategy Plan B). */
export const PES6_GAME_PLAN_BINARY_INDEX: Readonly<
  Record<Pes6GamePlanId, 0 | 1 | 2>
> = {
  plan_a: 0,
  plan_b: 1,
  plan_c: 2,
};

export const PES6_TEAM_SETTING_LEVELS = ["A", "B", "C"] as const;
export type Pes6TeamSettingLevel = (typeof PES6_TEAM_SETTING_LEVELS)[number];

export const PES6_DEFENSE_MENTALITIES = ["high", "normal", "low"] as const;
export type Pes6DefenseMentality = (typeof PES6_DEFENSE_MENTALITIES)[number];

export interface ParsedOptFormationSlot {
  slotIndex: number;
  roleCode: number;
  pesX: number | null;
  pesY: number | null;
  attackArrows: number;
  defenseMentality: Pes6DefenseMentality;
}

export interface ParsedOptFormationPlan {
  planId: Pes6GamePlanId;
  slots: ParsedOptFormationSlot[];
  teamSettings: {
    backLine: Pes6TeamSettingLevel;
    pressure: Pes6TeamSettingLevel;
    offsideTrap: Pes6TeamSettingLevel;
    counterAttack: Pes6TeamSettingLevel;
  };
}

export interface ParsedOptFormation {
  optClubIndex: number;
  quickStrategies: [number, number, number, number];
  cbOverlapStarterIndex: number;
  strategyAuto: boolean;
  setPieces: {
    longFreeKick: number;
    shortFreeKick: number;
    leftCorner: number;
    rightCorner: number;
    penalty: number;
    captain: number;
  };
  plans: {
    plan_a: ParsedOptFormationPlan;
    plan_b: ParsedOptFormationPlan;
    plan_c: ParsedOptFormationPlan;
  };
}

export const PES6_TACTICAL_ROLE_CODES_UI = [
  "GK",
  "SW",
  "CB",
  "LB",
  "RB",
  "DMF",
  "LWB",
  "RWB",
  "CMF",
  "LMF",
  "RMF",
  "AMF",
  "LWF",
  "RWF",
  "SS",
  "CF",
] as const;
export type Pes6TacticalRoleLabel =
  (typeof PES6_TACTICAL_ROLE_CODES_UI)[number];

export type Pes6TacticalSector = "GK" | "DEF" | "MID" | "ATT";
export type Pes6TacticalFlank = "any" | "left" | "right";

export interface Pes6RoleCodeDescriptor {
  code: number;
  pes6Name: string;
  uiRole: Pes6TacticalRoleLabel;
  basePosition: Pes6Position;
  sector: Pes6TacticalSector;
  flank: Pes6TacticalFlank;
}

/**
 * Tabela oficial dos 41 códigos de role tático (`0..40`) do bloco de 364 bytes do PES 6.
 * Fonte: docs/ai/opt-chaves-e-tabelas.md §5.1.
 */
export const PES6_ROLE_CODE_TABLE: Readonly<
  Record<number, Pes6RoleCodeDescriptor>
> = {
  0: {
    code: 0,
    pes6Name: "GK",
    uiRole: "GK",
    basePosition: "GK",
    sector: "GK",
    flank: "any",
  },
  1: {
    code: 1,
    pes6Name: "CBT",
    uiRole: "CB",
    basePosition: "CB",
    sector: "DEF",
    flank: "any",
  },
  2: {
    code: 2,
    pes6Name: "CBT",
    uiRole: "CB",
    basePosition: "CB",
    sector: "DEF",
    flank: "any",
  },
  3: {
    code: 3,
    pes6Name: "CBT",
    uiRole: "CB",
    basePosition: "CB",
    sector: "DEF",
    flank: "any",
  },
  4: {
    code: 4,
    pes6Name: "CWP",
    uiRole: "SW",
    basePosition: "SW",
    sector: "DEF",
    flank: "any",
  },
  5: {
    code: 5,
    pes6Name: "ASW",
    uiRole: "SW",
    basePosition: "SW",
    sector: "DEF",
    flank: "any",
  },
  6: {
    code: 6,
    pes6Name: "CBT",
    uiRole: "CB",
    basePosition: "CB",
    sector: "DEF",
    flank: "any",
  },
  7: {
    code: 7,
    pes6Name: "CBT",
    uiRole: "CB",
    basePosition: "CB",
    sector: "DEF",
    flank: "any",
  },
  8: {
    code: 8,
    pes6Name: "LB",
    uiRole: "LB",
    basePosition: "SB",
    sector: "DEF",
    flank: "left",
  },
  9: {
    code: 9,
    pes6Name: "RB",
    uiRole: "RB",
    basePosition: "SB",
    sector: "DEF",
    flank: "right",
  },
  10: {
    code: 10,
    pes6Name: "DM",
    uiRole: "DMF",
    basePosition: "DM",
    sector: "MID",
    flank: "any",
  },
  11: {
    code: 11,
    pes6Name: "DM",
    uiRole: "DMF",
    basePosition: "DM",
    sector: "MID",
    flank: "any",
  },
  12: {
    code: 12,
    pes6Name: "DM",
    uiRole: "DMF",
    basePosition: "DM",
    sector: "MID",
    flank: "any",
  },
  13: {
    code: 13,
    pes6Name: "DM",
    uiRole: "DMF",
    basePosition: "DM",
    sector: "MID",
    flank: "any",
  },
  14: {
    code: 14,
    pes6Name: "DM",
    uiRole: "DMF",
    basePosition: "DM",
    sector: "MID",
    flank: "any",
  },
  15: {
    code: 15,
    pes6Name: "LWB",
    uiRole: "LWB",
    basePosition: "WB",
    sector: "MID",
    flank: "left",
  },
  16: {
    code: 16,
    pes6Name: "RWB",
    uiRole: "RWB",
    basePosition: "WB",
    sector: "MID",
    flank: "right",
  },
  17: {
    code: 17,
    pes6Name: "CM",
    uiRole: "CMF",
    basePosition: "CM",
    sector: "MID",
    flank: "any",
  },
  18: {
    code: 18,
    pes6Name: "CM",
    uiRole: "CMF",
    basePosition: "CM",
    sector: "MID",
    flank: "any",
  },
  19: {
    code: 19,
    pes6Name: "CM",
    uiRole: "CMF",
    basePosition: "CM",
    sector: "MID",
    flank: "any",
  },
  20: {
    code: 20,
    pes6Name: "CM",
    uiRole: "CMF",
    basePosition: "CM",
    sector: "MID",
    flank: "any",
  },
  21: {
    code: 21,
    pes6Name: "CM",
    uiRole: "CMF",
    basePosition: "CM",
    sector: "MID",
    flank: "any",
  },
  22: {
    code: 22,
    pes6Name: "LM",
    uiRole: "LMF",
    basePosition: "SM",
    sector: "MID",
    flank: "left",
  },
  23: {
    code: 23,
    pes6Name: "RM",
    uiRole: "RMF",
    basePosition: "SM",
    sector: "MID",
    flank: "right",
  },
  24: {
    code: 24,
    pes6Name: "AM",
    uiRole: "AMF",
    basePosition: "AM",
    sector: "MID",
    flank: "any",
  },
  25: {
    code: 25,
    pes6Name: "AM",
    uiRole: "AMF",
    basePosition: "AM",
    sector: "MID",
    flank: "any",
  },
  26: {
    code: 26,
    pes6Name: "AM",
    uiRole: "AMF",
    basePosition: "AM",
    sector: "MID",
    flank: "any",
  },
  27: {
    code: 27,
    pes6Name: "AM",
    uiRole: "AMF",
    basePosition: "AM",
    sector: "MID",
    flank: "any",
  },
  28: {
    code: 28,
    pes6Name: "AM",
    uiRole: "AMF",
    basePosition: "AM",
    sector: "MID",
    flank: "any",
  },
  29: {
    code: 29,
    pes6Name: "LW",
    uiRole: "LWF",
    basePosition: "WF",
    sector: "ATT",
    flank: "left",
  },
  30: {
    code: 30,
    pes6Name: "RW",
    uiRole: "RWF",
    basePosition: "WF",
    sector: "ATT",
    flank: "right",
  },
  31: {
    code: 31,
    pes6Name: "SS",
    uiRole: "SS",
    basePosition: "SS",
    sector: "ATT",
    flank: "any",
  },
  32: {
    code: 32,
    pes6Name: "SS",
    uiRole: "SS",
    basePosition: "SS",
    sector: "ATT",
    flank: "any",
  },
  33: {
    code: 33,
    pes6Name: "SS",
    uiRole: "SS",
    basePosition: "SS",
    sector: "ATT",
    flank: "any",
  },
  34: {
    code: 34,
    pes6Name: "SS",
    uiRole: "SS",
    basePosition: "SS",
    sector: "ATT",
    flank: "any",
  },
  35: {
    code: 35,
    pes6Name: "SS",
    uiRole: "SS",
    basePosition: "SS",
    sector: "ATT",
    flank: "any",
  },
  36: {
    code: 36,
    pes6Name: "CF",
    uiRole: "CF",
    basePosition: "CF",
    sector: "ATT",
    flank: "any",
  },
  37: {
    code: 37,
    pes6Name: "CF",
    uiRole: "CF",
    basePosition: "CF",
    sector: "ATT",
    flank: "any",
  },
  38: {
    code: 38,
    pes6Name: "CF",
    uiRole: "CF",
    basePosition: "CF",
    sector: "ATT",
    flank: "any",
  },
  39: {
    code: 39,
    pes6Name: "CF",
    uiRole: "CF",
    basePosition: "CF",
    sector: "ATT",
    flank: "any",
  },
  40: {
    code: 40,
    pes6Name: "CF",
    uiRole: "CF",
    basePosition: "CF",
    sector: "ATT",
    flank: "any",
  },
};

export const PES6_ROLE_CODE_MIN = 0;
export const PES6_ROLE_CODE_MAX = 40;
/** Role legado PES 5 (ASW) suportado apenas para leitura de .opt antigos — nunca gerado em edições (A16-11). */
export const PES6_LEGACY_ASW_ROLE_CODE = 5;
export const PES6_LIBERO_CWP_ROLE_CODE = 4;
/** Código da estratégia rápida Zagueiro Surpresa (CB Overlap) nos 4 botões rápidos PES 6 (A16-05, A16-11). */
export const PES6_CB_OVERLAP_STRATEGY_CODE = 6;

/** Limites rígidos de contagem de jogadores de linha por setor no PES 6 (SQD-TAC-01). */
export const PES6_SECTOR_COUNT_BOUNDS = {
  DEF: { min: 2, max: 5 },
  MID: { min: 2, max: 6 },
  ATT: { min: 1, max: 5 },
} as const;

/** Limites de coordenadas X/Y no PES 6 (campo horizontal atacando →). */
export const PES6_COORD_X_BOUNDS: Readonly<
  Record<
    Exclude<Pes6TacticalSector, "GK">,
    { min: number; max: number; defaultValue: number }
  >
> = {
  DEF: { min: 2, max: 15, defaultValue: 8 },
  MID: { min: 16, max: 34, defaultValue: 25 },
  ATT: { min: 35, max: 47, defaultValue: 41 },
};

export const PES6_COORD_Y_MIN = 6;
export const PES6_COORD_Y_MAX = 99;
export const PES6_COORD_Y_LEFT_MAX = 50;
export const PES6_COORD_Y_RIGHT_MIN = 54;
export const PES6_COORD_Y_CENTER_DEFAULT = 52;

export const PES6_ATTACK_ARROW_GK_MASK = 0x11;
export const PES6_ATTACK_ARROW_MAX_BITS = 2;

export const PES6_QUICK_STRATEGY_MIN = 0;
export const PES6_QUICK_STRATEGY_MAX = 11;
export const PES6_QUICK_STRATEGY_SLOTS_COUNT = 4;

export const PES6_QUICK_STRATEGY_LABELS: Readonly<Record<number, string>> = {
  0: "Nenhuma",
  1: "Ataque pelo Centro",
  2: "Ataque pela Direita",
  3: "Ataque pela Esquerda",
  4: "Ataque pelo Lado Oposto",
  5: "Troca de Pontas",
  6: "Zagueiro Surpresa (CB Overlap)",
  7: "Pressão",
  8: "Contra-Ataque",
  9: "Linha de Impedimento",
  10: "Plano Tático A",
  11: "Plano Tático B",
};

/**
 * 21 presets oficiais do PES 6 (`FormPanel.formData`).
 * Cada array contém 31 bytes: 20 bytes de X/Y (slots 1..10) + 11 bytes de roleCode (slots 0..10).
 * Fonte: docs/ai/opt-chaves-e-tabelas.md §5.3.
 */
export const PES6_FORMATION_PRESETS: Readonly<
  Record<string, readonly number[]>
> = {
  "4-5-1 A": [
    9, 63, 9, 41, 11, 85, 11, 19, 18, 52, 26, 75, 26, 29, 34, 64, 34, 40, 43,
    52, 0, 7, 1, 9, 8, 12, 23, 22, 28, 24, 38,
  ],
  "4-5-1 B": [
    9, 63, 9, 41, 11, 85, 11, 19, 18, 61, 18, 43, 26, 75, 26, 29, 34, 52, 43,
    52, 0, 7, 1, 9, 8, 14, 10, 23, 22, 26, 38,
  ],
  "4-4-2 A": [
    9, 63, 9, 41, 11, 85, 11, 19, 18, 52, 26, 75, 26, 29, 34, 52, 43, 66, 43,
    38, 0, 7, 1, 9, 8, 12, 23, 22, 26, 40, 36,
  ],
  "4-4-2 B": [
    9, 63, 9, 41, 11, 85, 11, 19, 18, 61, 18, 43, 30, 70, 30, 34, 43, 66, 43,
    38, 0, 7, 1, 9, 8, 14, 10, 28, 24, 40, 36,
  ],
  "4-4-2 C": [
    9, 63, 9, 41, 11, 85, 11, 19, 26, 77, 26, 61, 26, 43, 26, 27, 43, 66, 43,
    38, 0, 7, 1, 9, 8, 20, 21, 17, 18, 40, 36,
  ],
  "4-3-3 A": [
    9, 63, 9, 41, 11, 85, 11, 19, 18, 52, 30, 64, 30, 40, 43, 72, 43, 32, 43,
    52, 0, 7, 1, 9, 8, 12, 28, 24, 30, 29, 38,
  ],
  "4-3-3 B": [
    9, 63, 9, 41, 11, 85, 11, 19, 18, 61, 18, 43, 30, 52, 43, 72, 43, 32, 43,
    52, 0, 7, 1, 9, 8, 14, 10, 26, 30, 29, 38,
  ],
  "4-3-3 C": [
    9, 63, 9, 41, 11, 85, 11, 19, 26, 77, 26, 52, 26, 27, 43, 72, 43, 32, 43,
    52, 0, 7, 1, 9, 8, 21, 19, 17, 30, 29, 38,
  ],
  "3-6-1 A": [
    9, 72, 9, 52, 9, 32, 18, 52, 26, 52, 26, 77, 26, 27, 34, 64, 34, 40, 43, 52,
    0, 7, 3, 1, 12, 19, 23, 22, 28, 24, 38,
  ],
  "3-6-1 B": [
    9, 72, 9, 52, 9, 32, 18, 61, 18, 43, 26, 77, 26, 27, 34, 64, 34, 40, 43, 52,
    0, 7, 3, 1, 14, 10, 23, 22, 28, 24, 38,
  ],
  "3-5-2 A": [
    9, 72, 9, 52, 9, 32, 18, 52, 26, 77, 26, 27, 34, 64, 34, 40, 43, 66, 43, 38,
    0, 7, 3, 1, 12, 23, 22, 28, 24, 40, 36,
  ],
  "3-5-2 B": [
    9, 72, 9, 52, 9, 32, 18, 61, 18, 43, 26, 77, 26, 27, 34, 52, 43, 66, 43, 38,
    0, 7, 3, 1, 14, 10, 23, 22, 26, 40, 36,
  ],
  "3-4-3 A": [
    9, 72, 9, 52, 9, 32, 18, 52, 26, 77, 26, 27, 34, 52, 43, 72, 43, 32, 43, 52,
    0, 7, 3, 1, 12, 23, 22, 26, 30, 29, 38,
  ],
  "3-4-3 B": [
    9, 72, 9, 52, 9, 32, 18, 61, 18, 43, 30, 70, 30, 34, 43, 72, 43, 32, 43, 52,
    0, 7, 3, 1, 14, 10, 28, 24, 30, 29, 38,
  ],
  "3-4-3 C": [
    9, 72, 9, 52, 9, 32, 26, 77, 26, 61, 26, 43, 26, 27, 43, 72, 43, 32, 43, 52,
    0, 7, 3, 1, 20, 21, 17, 18, 30, 29, 38,
  ],
  "5-4-1 A": [
    9, 72, 9, 52, 9, 32, 12, 87, 12, 17, 18, 52, 26, 75, 26, 29, 34, 52, 43, 52,
    0, 7, 3, 1, 9, 8, 12, 23, 22, 26, 38,
  ],
  "5-4-1 B": [
    9, 72, 9, 52, 9, 32, 12, 87, 12, 17, 18, 61, 18, 43, 30, 70, 30, 34, 43, 52,
    0, 7, 3, 1, 9, 8, 14, 10, 28, 24, 38,
  ],
  "5-4-1 C": [
    9, 72, 9, 52, 9, 32, 12, 87, 12, 17, 26, 77, 26, 61, 26, 43, 26, 27, 43, 52,
    0, 7, 3, 1, 9, 8, 20, 21, 17, 18, 38,
  ],
  "5-3-2 A": [
    9, 72, 9, 52, 9, 32, 12, 87, 12, 17, 18, 52, 34, 64, 34, 40, 43, 66, 43, 38,
    0, 7, 3, 1, 9, 8, 12, 28, 24, 40, 36,
  ],
  "5-3-2 B": [
    9, 72, 9, 52, 9, 32, 12, 87, 12, 17, 18, 61, 18, 43, 34, 52, 43, 66, 43, 38,
    0, 7, 3, 1, 9, 8, 14, 10, 26, 40, 36,
  ],
  "5-3-2 C": [
    9, 72, 9, 52, 9, 32, 12, 87, 12, 17, 26, 77, 26, 52, 26, 27, 43, 66, 43, 38,
    0, 7, 3, 1, 9, 8, 21, 19, 17, 40, 36,
  ],
};

export const DEFAULT_PES6_FORMATION_ID = "4-4-2 A";

export function countSetBits8(bitmask: number): number {
  let n = bitmask & 0xff;
  let count = 0;
  while (n > 0) {
    count += n & 1;
    n >>>= 1;
  }
  return count;
}

export function decodeDefenseMentality(code: number): Pes6DefenseMentality {
  if (code === 0) return "high";
  if (code === 2) return "low";
  return "normal";
}

export function encodeDefenseMentality(value: Pes6DefenseMentality): 0 | 1 | 2 {
  if (value === "high") return 0;
  if (value === "low") return 2;
  return 1;
}

export function decodeTeamSettingLevel(code: number): Pes6TeamSettingLevel {
  if (code === 0) return "A";
  if (code === 2) return "C";
  return "B";
}

export function encodeTeamSettingLevel(value: Pes6TeamSettingLevel): 0 | 1 | 2 {
  if (value === "A") return 0;
  if (value === "C") return 2;
  return 1;
}

export function clampPes6CoordsForRole(
  roleCode: number,
  pesX: number,
  pesY: number,
): { pesX: number; pesY: number } {
  const desc = PES6_ROLE_CODE_TABLE[roleCode];
  if (!desc || desc.sector === "GK") {
    return { pesX: 2, pesY: PES6_COORD_Y_CENTER_DEFAULT };
  }

  const xBounds = PES6_COORD_X_BOUNDS[desc.sector];
  const safeX = Number.isFinite(pesX) ? Math.round(pesX) : xBounds.defaultValue;
  const safeY = Number.isFinite(pesY)
    ? Math.round(pesY)
    : PES6_COORD_Y_CENTER_DEFAULT;
  const clampedX = Math.max(xBounds.min, Math.min(xBounds.max, safeX));
  let clampedY = Math.max(PES6_COORD_Y_MIN, Math.min(PES6_COORD_Y_MAX, safeY));
  if (desc.flank === "left") {
    clampedY = Math.min(PES6_COORD_Y_LEFT_MAX, clampedY);
  } else if (desc.flank === "right") {
    clampedY = Math.max(PES6_COORD_Y_RIGHT_MIN, clampedY);
  }

  return { pesX: clampedX, pesY: clampedY };
}

export function isCenterBackRoleCode(roleCode: number): boolean {
  return roleCode >= 1 && roleCode <= 7;
}
