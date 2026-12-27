/**
 * Tabela canônica de decodificação do byte 86 (`growthType`) do PES 6.
 * Verificada contra COFPES-OF-Editor-6 (`PlayerAttributeGrowthType`) com fallback seguro `standard`.
 * Regras: A03-05, TRN-AGE-01, ADR 0008.
 */

export const PES6_GROWTH_CURVE_IDS = [
  "early",
  "early_lasting",
  "standard",
  "standard_lasting",
  "late",
  "late_lasting",
] as const;

export type Pes6GrowthCurveId = (typeof PES6_GROWTH_CURVE_IDS)[number];

export const PES6_AGING_CURVE_IDS = ["early", "standard", "late"] as const;
export type Pes6AgingCurveId = (typeof PES6_AGING_CURVE_IDS)[number];

export interface Pes6GrowthCurveMetadata {
  id: Pes6GrowthCurveId;
  agingCurve: Pes6AgingCurveId;
  isLasting: boolean;
  defaultByteCode: number;
  labelPtBr: string;
  shortLabelPtBr: string;
}

export const PES6_GROWTH_CURVE_METADATA: Readonly<
  Record<Pes6GrowthCurveId, Pes6GrowthCurveMetadata>
> = {
  early: {
    id: "early",
    agingCurve: "early",
    isLasting: false,
    defaultByteCode: 9,
    labelPtBr: "Precoce",
    shortLabelPtBr: "Precoce",
  },
  early_lasting: {
    id: "early_lasting",
    agingCurve: "early",
    isLasting: true,
    defaultByteCode: 51,
    labelPtBr: "Precoce / Duradoura",
    shortLabelPtBr: "Precoce+",
  },
  standard: {
    id: "standard",
    agingCurve: "standard",
    isLasting: false,
    defaultByteCode: 55,
    labelPtBr: "Padrão",
    shortLabelPtBr: "Padrão",
  },
  standard_lasting: {
    id: "standard_lasting",
    agingCurve: "standard",
    isLasting: true,
    defaultByteCode: 11,
    labelPtBr: "Padrão / Duradoura",
    shortLabelPtBr: "Padrão+",
  },
  late: {
    id: "late",
    agingCurve: "late",
    isLasting: false,
    defaultByteCode: 8,
    labelPtBr: "Tardia",
    shortLabelPtBr: "Tardia",
  },
  late_lasting: {
    id: "late_lasting",
    agingCurve: "late",
    isLasting: true,
    defaultByteCode: 10,
    labelPtBr: "Tardia / Duradoura",
    shortLabelPtBr: "Tardia+",
  },
};

export const PES6_GROWTH_TYPE_CODES_BY_CURVE: Readonly<
  Record<Pes6GrowthCurveId, readonly number[]>
> = {
  early: [
    9, 49, 105, 118, 123, 124, 126, 128, 130, 141, 146, 149, 154, 164, 166, 168,
    170, 174, 175, 176, 178, 188, 190, 210, 212, 244, 248,
  ],
  early_lasting: [
    25, 51, 67, 70, 82, 88, 89, 107, 121, 127, 136, 142, 148, 161, 172, 173,
    189, 193, 202, 204, 242, 247,
  ],
  standard: [
    0, 1, 3, 4, 6, 12, 16, 18, 19, 20, 26, 28, 29, 30, 31, 40, 42, 52, 53, 54,
    55, 56, 57, 58, 59, 60, 61, 62, 63, 65, 68, 69, 72, 73, 74, 75, 76, 77, 78,
    79, 80, 83, 84, 85, 87, 94, 95, 97, 100, 101, 104, 106, 112, 114, 115, 116,
    119, 120, 122, 125, 132, 139, 144, 145, 147, 150, 152, 153, 155, 159, 162,
    165, 169, 177, 179, 180, 181, 183, 187, 192, 194, 198, 200, 201, 203, 208,
    221, 234, 243, 245,
  ],
  standard_lasting: [
    5, 7, 11, 13, 14, 15, 23, 32, 34, 36, 38, 47, 48, 81, 91, 92, 96, 99, 108,
    110, 113, 129, 131, 135, 138, 143, 151, 160, 182, 186, 191, 195, 196, 211,
    216, 223, 237,
  ],
  late: [
    2, 8, 17, 21, 22, 33, 35, 37, 39, 43, 44, 46, 64, 66, 71, 86, 93, 98, 102,
    103, 109, 111, 117, 133, 137, 140, 156, 157, 163, 171, 184, 185, 199, 206,
    207, 209, 215, 217, 218, 225, 232, 233, 252,
  ],
  late_lasting: [10, 24, 41, 90, 134, 167, 197, 205, 228],
};

const GROWTH_BYTE_LOOKUP = new Map<number, Pes6GrowthCurveId>();
for (const curveId of PES6_GROWTH_CURVE_IDS) {
  for (const code of PES6_GROWTH_TYPE_CODES_BY_CURVE[curveId]) {
    GROWTH_BYTE_LOOKUP.set(code, curveId);
  }
}

export interface DecodedPes6GrowthType {
  rawCode: number | null;
  curveId: Pes6GrowthCurveId;
  agingCurve: Pes6AgingCurveId;
  isLasting: boolean;
  isKnownCode: boolean;
  labelPtBr: string;
  shortLabelPtBr: string;
}

/**
 * Decodifica o byte 86 (`growthType`) do PES 6 em metadados legíveis e curva de envelhecimento.
 * Códigos desconhecidos de patches comunitários (ou `null`/`undefined`) caem de forma segura em `standard`.
 */
export function decodePes6GrowthType(
  rawCode: number | null | undefined,
): DecodedPes6GrowthType {
  const isValidByte =
    typeof rawCode === "number" &&
    Number.isInteger(rawCode) &&
    rawCode >= 0 &&
    rawCode <= 255;

  const matchedCurveId = isValidByte
    ? (GROWTH_BYTE_LOOKUP.get(rawCode) ?? null)
    : null;
  const effectiveCurveId: Pes6GrowthCurveId = matchedCurveId ?? "standard";
  const metadata = PES6_GROWTH_CURVE_METADATA[effectiveCurveId];

  return {
    rawCode: isValidByte ? rawCode : null,
    curveId: effectiveCurveId,
    agingCurve: metadata.agingCurve,
    isLasting: metadata.isLasting,
    isKnownCode: matchedCurveId !== null,
    labelPtBr: metadata.labelPtBr,
    shortLabelPtBr: metadata.shortLabelPtBr,
  };
}
