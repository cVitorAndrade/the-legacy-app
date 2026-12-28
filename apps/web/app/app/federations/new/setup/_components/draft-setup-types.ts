import {
  MAX_OVR,
  MAX_SQUAD_SIZE,
  MIN_CLUBS,
  MIN_OVR,
  MIN_SQUAD_SIZE,
} from "@repo/contracts";
import type { PositionCategory } from "../../../../../../types/players";
import type { Club } from "./club-selection-table/column";

export type PositionCounts = {
  goalkeepers: number;
  defenders: number;
  midfielders: number;
  forwards: number;
};

export type OptFileStatus =
  | "idle"
  | "ready"
  | "uploading"
  | "completed"
  | "error";

export type OverallDistributionRule = {
  id: string;
  range: {
    min: number;
    max: number;
  };
  quantity: number;
};

export type PreAllocatedPlayer = {
  id: string;
  playerId: string;
  name: string;
  positions: string[];
  allocatedClubId: string;
  allocatedAt: string;
  overall: number;
};

export type FederationClub = Club & {
  id: string;
};

export type PositionFilterCategory = "ALL" | PositionCategory;

export type DraftSetupState = {
  hasHydrated: boolean;
  optSnapshotId: string | null;
  optStatus: OptFileStatus;
  optFileName: string | null;
  positionCounts: PositionCounts;
  selectedClubIds: string[];
  selectedPlayerIds: string[];
  overallRules: OverallDistributionRule[];
  preAllocatedPlayers: PreAllocatedPlayer[];
  playerPositionCategoryFilter: PositionFilterCategory;
  playerOverallFilter: [number | undefined, number | undefined] | null;
};

export const MIN_PLAYERS_PER_CLUB = MIN_SQUAD_SIZE;
export const MAX_PLAYERS_PER_CLUB = MAX_SQUAD_SIZE;
export const MIN_CLUBS_REQUIRED = MIN_CLUBS;
export const MIN_DRAFT_OVR = MIN_OVR;
export const MAX_DRAFT_OVR = MAX_OVR;
export const RECOMMENDED_AUCTION_SURPLUS = 20;

export const SQUAD_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  description: string;
  counts: PositionCounts;
}> = [
  {
    id: "compact",
    label: "Enxuto (16)",
    description: "2 GK • 5 DEF • 6 MID • 3 FWD (16 vagas livres p/ mercado)",
    counts: { goalkeepers: 2, defenders: 5, midfielders: 6, forwards: 3 },
  },
  {
    id: "standard",
    label: "Padrão (20)",
    description: "2 GK • 6 DEF • 8 MID • 4 FWD (12 vagas livres p/ mercado)",
    counts: { goalkeepers: 2, defenders: 6, midfielders: 8, forwards: 4 },
  },
  {
    id: "deep",
    label: "Amplo (24)",
    description: "3 GK • 7 DEF • 9 MID • 5 FWD (8 vagas livres p/ mercado)",
    counts: { goalkeepers: 3, defenders: 7, midfielders: 9, forwards: 5 },
  },
  {
    id: "full",
    label: "Completo (32)",
    description: "3 GK • 10 DEF • 12 MID • 7 FWD (lotação máxima do PES 6)",
    counts: { goalkeepers: 3, defenders: 10, midfielders: 12, forwards: 7 },
  },
];

export const INITIAL_POSITION_COUNTS: PositionCounts = {
  goalkeepers: 2,
  defenders: 6,
  midfielders: 8,
  forwards: 4,
};

/**
 * Regras iniciais de distribuição por Overall alinhadas à escala completa `1..99`,
 * aos presets do modal e a `getRating()` (`SQD-OVR-01`, `DRF-OVR-01`, `T01-09`):
 * somam `16/20` cotas mínimas por clube, deixando `4` vagas livres (qualquer OVR).
 */
export const INITIAL_OVERALL_RULES: OverallDistributionRule[] = [
  {
    id: "ovr-elite",
    range: { min: 90, max: MAX_OVR },
    quantity: 2,
  },
  {
    id: "ovr-great",
    range: { min: 80, max: 89 },
    quantity: 6,
  },
  {
    id: "ovr-good",
    range: { min: 75, max: 79 },
    quantity: 4,
  },
  {
    id: "ovr-common",
    range: { min: MIN_OVR, max: 74 },
    quantity: 4,
  },
];
