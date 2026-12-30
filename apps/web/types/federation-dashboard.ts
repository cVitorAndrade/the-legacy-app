import type { FederationCompetitionPreview } from "./federation-catalog";

export interface FederationOccupancySummary {
  totalClubs: number;
  occupiedClubs: number;
  vacantClubs: number;
  occupancyPercent: number;
}

export interface FederationCatalogMetadata {
  description: string | null;
  established: string | null;
  verified: boolean;
  connectionType: string | null;
  economyModel: string | null;
  scheduleCadence: string | null;
  competitions: FederationCompetitionPreview[];
  rules: string[];
}

export interface DashboardDivisionStage {
  id: string;
  order: number;
  name: string;
  type: string;
}

export interface DashboardDivisionSummary {
  id: string;
  name: string;
  acronym: string;
  divisionLevel: number;
  color: string;
  clubsCount: number;
  format?: string;
  matchFormat?: "single" | "round_trip" | null;
  totalRounds?: number | null;
  promotionSlots?: number;
  relegationSlots?: number;
  knockoutQualifiers?: number | null;
  stages?: DashboardDivisionStage[];
}

export interface DashboardCupSummary {
  id: string;
  name: string;
  acronym: string;
  category: string;
  format: string;
  clubsCount: number;
}

export interface DashboardClubFinanceState {
  clubId: string;
  accountingBalance: number;
  availableBalance: number;
  escrowReserved: number;
  estimatedRoundPayroll: number;
  salariesEnabled: boolean;
  isEconomyFrozen: boolean;
  currencySymbol: string;
}
