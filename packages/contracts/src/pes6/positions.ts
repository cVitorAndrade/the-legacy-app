/**
 * Catálogo oficial das 12 posições e aliases do PES 6 (sem sigla inexistente SWB).
 * Regras: T01-09, SQD-PLY-01, ADR 0008.
 */

export const PES6_POSITIONS = [
  "GK",
  "SW",
  "CB",
  "SB",
  "DM",
  "WB",
  "CM",
  "SM",
  "AM",
  "WF",
  "SS",
  "CF",
] as const;

export type Pes6Position = (typeof PES6_POSITIONS)[number];

export const PES6_OUTFIELD_POSITIONS = [
  "SW",
  "CB",
  "SB",
  "DM",
  "WB",
  "CM",
  "SM",
  "AM",
  "WF",
  "SS",
  "CF",
] as const;

export type Pes6OutfieldPosition = (typeof PES6_OUTFIELD_POSITIONS)[number];

export const PES6_POSITION_CATEGORIES = ["GK", "DEF", "MID", "FWD"] as const;
export type Pes6PositionCategory = (typeof PES6_POSITION_CATEGORIES)[number];

/**
 * Mapeamento oficial do campo `regPos` (byte 53, bits 4..7) do PES 6.
 * O índice 1 é reservado ("?") no formato binário oficial.
 */
export const PES6_REG_POS_CODE_TO_POSITION: Readonly<
  Record<number, Pes6Position>
> = {
  0: "GK",
  2: "SW",
  3: "CB",
  4: "SB",
  5: "DM",
  6: "WB",
  7: "CM",
  8: "SM",
  9: "AM",
  10: "WF",
  11: "SS",
  12: "CF",
};

/**
 * Mapa completo de aliases PES 6 / UI / pt-BR para as 12 posições oficiais.
 * Não inclui sigla inexistente `SWB`.
 */
export const PES6_POSITION_ALIAS_MAP: Readonly<Record<string, Pes6Position>> = {
  GK: "GK",
  GOL: "GK",
  SW: "SW",
  CWP: "SW",
  ASW: "SW",
  CB: "CB",
  CBT: "CB",
  ZAG: "CB",
  SB: "SB",
  LB: "SB",
  RB: "SB",
  LAT: "SB",
  DM: "DM",
  DMF: "DM",
  VOL: "DM",
  WB: "WB",
  LWB: "WB",
  RWB: "WB",
  CM: "CM",
  CMF: "CM",
  MC: "CM",
  SM: "SM",
  SMF: "SM",
  LM: "SM",
  RM: "SM",
  LMF: "SM",
  RMF: "SM",
  AM: "AM",
  AMF: "AM",
  MEI: "AM",
  WF: "WF",
  WG: "WF",
  LW: "WF",
  RW: "WF",
  LWF: "WF",
  RWF: "WF",
  PE: "WF",
  PD: "WF",
  SS: "SS",
  SA: "SS",
  CF: "CF",
  CA: "CF",
  ST: "CF",
};

export const PES6_POSITION_CATEGORY_MAP: Readonly<
  Record<Pes6Position, Pes6PositionCategory>
> = {
  GK: "GK",
  SW: "DEF",
  CB: "DEF",
  SB: "DEF",
  WB: "DEF",
  DM: "MID",
  CM: "MID",
  SM: "MID",
  AM: "MID",
  WF: "FWD",
  SS: "FWD",
  CF: "FWD",
};

export function normalizePes6Position(raw: string): Pes6Position | null {
  const normalized = raw.trim().toUpperCase();
  if (!normalized) {
    return null;
  }
  return PES6_POSITION_ALIAS_MAP[normalized] ?? null;
}

export function getPes6PositionCategory(
  position: Pes6Position,
): Pes6PositionCategory {
  return PES6_POSITION_CATEGORY_MAP[position];
}

/**
 * Resolve o setor tático (`GK | DEF | MID | FWD`) a partir de uma posição ou alias PES 6,
 * sem fallback silencioso para `"FWD"` ou `"CF"`.
 */
export function resolvePes6PositionCategory(
  raw: string,
): Pes6PositionCategory | null {
  const canonical = normalizePes6Position(raw);
  if (!canonical) {
    return null;
  }
  return PES6_POSITION_CATEGORY_MAP[canonical];
}
