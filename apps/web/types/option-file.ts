import type {
  DecodedPes6GrowthType,
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6FavouredSide,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
} from "@repo/contracts";

export type OptPlatform = "pc_raw" | "ps2_psu" | "ps2_xps" | "ps2_max";

export interface OptParseWarningDto {
  code: string;
  message: string;
  offset?: number;
  block?: number;
}

export interface OptSnapshotSummary {
  id: string;
  name: string;
  fileName: string;
  platform: OptPlatform;
  sha256: string;
  projectionVersion?: number;
  isOfficialTemplate: boolean;
  isDefaultTemplate: boolean;
  clubsCount: number;
  playersCount: number;
  warnings: OptParseWarningDto[];
  createdAt: string;
}

/** Contrato exato devolvido pela API para clubes do catálogo OPT (sem logoUrl vazio artificial — A03-18). */
export interface OptCatalogClubWireDto {
  id: string;
  optClubIndex: number;
  name: string;
  abbreviation: string;
  primaryColorHex: string;
  secondaryColorHex: string;
}

export interface OptCatalogClubDto extends OptCatalogClubWireDto {
  logoUrl?: string;
}

/** Contrato exato devolvido pela API para atletas do catálogo OPT (A03-05, A03-18). */
export interface OptCatalogPlayerWireDto {
  id: string;
  optPlayerId: number;
  name: string;
  shirtName?: string | null;
  nationality: string;
  nationalityCode?: number;
  originalClubName: string | null;
  originalClubIndex: number | null;
  overall: number;
  position: Pes6Position | string;
  playablePositions: string[];
  age: number;
  heightCm?: number;
  weightKg?: number;
  preferredFoot?: Pes6PreferredFoot;
  favouredSide?: Pes6FavouredSide;
  injuryTolerance?: Pes6InjuryTolerance;
  growthType?: number | null;
  growthCurve?: DecodedPes6GrowthType;
  attributes99?: Pes6Attributes99;
  attributes8: Pes6Attributes8;
  specialSkills?: Pes6SpecialSkill[];
}

export interface OptCatalogPlayerDto extends OptCatalogPlayerWireDto {
  /** Rótulo exibível formatado no frontend (`originalClubName ?? "Sem Clube"`). */
  originalClub: string;
}

export interface OptionFileCatalogWireResponse {
  snapshot: OptSnapshotSummary | null;
  clubs: OptCatalogClubWireDto[];
  players: OptCatalogPlayerWireDto[];
  cacheHit?: boolean;
}

export interface OptionFileCatalogResponse {
  snapshot: OptSnapshotSummary | null;
  clubs: OptCatalogClubDto[];
  players: OptCatalogPlayerDto[];
  cacheHit?: boolean;
}

export type DefaultOptCatalogServerResult =
  | {
      ok: true;
      data: OptionFileCatalogResponse;
    }
  | {
      ok: false;
      errorCode: string;
      statusCode?: number;
      message: string;
    };
