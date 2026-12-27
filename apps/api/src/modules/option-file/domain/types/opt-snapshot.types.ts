import {
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6FavouredSide,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
} from 'src/shared/domain/pes6/pes6-player.constants';
import {
  ParsedOptFormation,
  ParsedOptFormationPlan,
  ParsedOptFormationSlot,
} from 'src/shared/domain/pes6/pes6-tactics.constants';

export type {
  ParsedOptFormation,
  ParsedOptFormationPlan,
  ParsedOptFormationSlot,
};

export const OPT_PLATFORMS = [
  'pc_raw',
  'ps2_psu',
  'ps2_xps',
  'ps2_max',
] as const;

export type OptPlatform = (typeof OPT_PLATFORMS)[number];

export interface OptContainerMeta {
  gameId?: string;
  headerDataBase64?: string;
  gameName?: string;
  saveName?: string;
  notes?: string;
  fileCount?: number;
}

export interface ParsedOptClub {
  optClubIndex: number;
  name: string;
  abbreviation: string;
  primaryColorHex: string;
  secondaryColorHex: string;
  stadiumIndex: number;
  emblemId: number;
}

/**
 * Saída pura do parser binário PES 6 (sem OVR calculado, pois PES 6 não armazena
 * Overall no .opt — ver docs/ai/opt-formato.md).
 */
export interface ParsedRawOptPlayer {
  optPlayerId: number;
  name: string;
  shirtName: string | null;
  originalClubIndex: number | null;
  originalClubName: string | null;
  nationalityCode: number;
  nationality: string;
  age: number;
  heightCm: number;
  weightKg: number;
  preferredFoot: Pes6PreferredFoot;
  favouredSide: Pes6FavouredSide;
  injuryTolerance: Pes6InjuryTolerance;
  registeredPosition: Pes6Position;
  playablePositions: Pes6Position[];
  attributes99: Pes6Attributes99;
  attributes8: Pes6Attributes8;
  specialSkills: Pes6SpecialSkill[];
  growthType?: number | null;
}

/**
 * Projeção de catálogo persistida em OptionFileSnapshot com o OVR derivado
 * pela camada de domínio/aplicação fora do parser binário.
 */
export interface ParsedOptPlayer extends ParsedRawOptPlayer {
  overall: number;
}

export interface ParsedOptSquadSlot {
  slotIndex: number;
  optPlayerId: number;
  /** `1..99`, ou `null` quando o byte de camisa do `.opt` estiver vazio (`0xFF`). */
  shirtNumber: number | null;
}

export interface ParsedOptSquad {
  optClubIndex: number;
  slots: ParsedOptSquadSlot[];
}

export interface OptParseWarning {
  code: string;
  message: string;
  offset?: number;
  block?: number;
}

export interface ParsedOptFileResult {
  platform: OptPlatform;
  sha256: string;
  containerMeta: OptContainerMeta | null;
  clubs: ParsedOptClub[];
  players: ParsedRawOptPlayer[];
  squads: ParsedOptSquad[];
  formations?: ParsedOptFormation[];
  warnings: OptParseWarning[];
}

/**
 * Projeção leve de catálogo de OptionFileSnapshot (sem squadsJson, formationsJson nem containerMeta)
 * para economizar RAM e I/O nos endpoints HTTP `/option-file/catalog` e `/option-file/snapshots/:id`.
 */
export interface OptionFileCatalogProjection {
  id: string;
  sha256: string;
  name: string;
  fileName: string;
  platform: OptPlatform;
  projectionVersion: number;
  isOfficialTemplate: boolean;
  isDefaultTemplate: boolean;
  clubsCount: number;
  playersCount: number;
  clubs: ParsedOptClub[];
  players: ParsedOptPlayer[];
  warnings: OptParseWarning[];
  uploadedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}
