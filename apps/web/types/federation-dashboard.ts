import type { SeasonOperationsPublicSummary } from "@repo/contracts";
import type {
  ClubAssignmentPolicy,
  ClubBindingAuditEntry,
  ClubDrawParticipant,
  ClubPreferenceRequest,
  OnboardingClub,
  OnboardingDivision,
  WaitlistEntry,
} from "../app/app/federations/_shared/club-assignment";
import type { OnboardingCup } from "./competitions";
import type {
  FederationCompetitionPreview,
  FederationEffectiveStatus,
} from "./federation-catalog";

export type { SeasonOperationsPublicSummary };

export interface CurrentOnboardingUser {
  id: string;
  name: string;
  username: string;
}

/**
 * Regra: A12-15 / A17-11 — contrato de contexto da federação promovido de `onboarding-mock-data.ts`
 * para `apps/web/types/federation-dashboard.ts` (sem acoplar a fixtures de mock).
 */
export interface FederationOnboardingScenario {
  federationId: string;
  federationName: string;
  slug: string;
  logo?: string;
  coverImage?: string;
  formatLabel?: string;
  seasonLabel: string;
  patchLabel: string;
  organizerName: string;
  admissionStatus: FederationEffectiveStatus;
  isMidSeason: boolean;
  isPreDrawnRoster: boolean;
  isLiveDraftPending: boolean;
  hasActiveDraftSession?: boolean;
  currencySymbol: string;
  timezone?: string;
  policy: ClubAssignmentPolicy;
  divisions: OnboardingDivision[];
  cups?: OnboardingCup[];
  clubs: OnboardingClub[];
  drawSeed: string;
  drawParticipants: ClubDrawParticipant[];
  preferenceRequests: ClubPreferenceRequest[];
  waitlist: WaitlistEntry[];
  auditLog: ClubBindingAuditEntry[];
  currentUser: CurrentOnboardingUser;
  initialMemberClubId: string | null;
  initialBindingOrigin?:
    | "self_pick"
    | "admin_assign"
    | "club_draw"
    | "club_invite"
    | null;
  initialUserRole?: "owner" | "admin" | "commissioner" | "member";
  initialEnteredWithoutClub: boolean;
}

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
