import type {
  ClubPlayerTransferListing,
  FederationMemberRoleCode,
  LoanSalaryPayer,
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6DefenseMentality,
  Pes6FavouredSide,
  Pes6GamePlanId,
  Pes6GrowthCurveId,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
  Pes6TacticalRoleLabel,
  Pes6TeamSettingLevel,
  TransferWindowRegime,
} from "@repo/contracts";

export type {
  LoanSalaryPayer,
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6DefenseMentality,
  Pes6FavouredSide,
  Pes6GamePlanId,
  Pes6GrowthCurveId,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
  Pes6TeamSettingLevel,
  TransferWindowRegime,
};

/** Regra: A16-14 / fonte-unica-de-regras — tipos compartilhados fora de _components privados. */
export type TacticalRoleCode = Pes6TacticalRoleLabel;
export type PlayerPreferredFoot = "right" | "left";
export type SquadTransferListing = ClubPlayerTransferListing;
export type SquadViewerRole = FederationMemberRoleCode;
export type SquadLoanSalaryPayer = LoanSalaryPayer;
export type SquadMarketValueBasis = "ovr_table" | "acquired_cost" | "none";

export interface SquadTacticalSlot364BApi {
  slotIndex: number;
  roleCode: number;
  pesX: number | null;
  pesY: number | null;
  attackArrows: number;
  defenseMentality: Pes6DefenseMentality;
}

export interface SquadTeamSettings364BApi {
  backLine: Pes6TeamSettingLevel;
  pressure: Pes6TeamSettingLevel;
  offsideTrap: Pes6TeamSettingLevel;
  counterAttack: Pes6TeamSettingLevel;
}

export interface SquadTacticalPlan364BApi {
  planId: Pes6GamePlanId;
  formationId: string;
  slots: SquadTacticalSlot364BApi[];
  teamSettings: SquadTeamSettings364BApi;
}

export interface SquadSetPieces364BApi {
  longFreeKick: string;
  shortFreeKick: string;
  leftCorner: string;
  rightCorner: string;
  penalty: string;
  captain: string;
}

export interface SquadClubAuditEntryApi {
  id: string;
  action: string;
  actorName: string;
  summary: string;
  timestampIso: string;
}

export interface SquadGamePlanApi {
  id: string;
  clubId: string;
  seasonId: string;
  activePlanId: Pes6GamePlanId;
  starterPlayerIds: string[];
  setPieces: SquadSetPieces364BApi;
  quickStrategies: [number, number, number, number];
  cbOverlapStarterIndex: number;
  strategyAuto: boolean;
  plans: Record<Pes6GamePlanId, SquadTacticalPlan364BApi>;
  version: number;
  updatedAtIso: string;
  auditEntry?: SquadClubAuditEntryApi | null;
}

export interface SquadPlayerApi {
  clubPlayerId: string;
  id: string;
  optPlayerId: number | null;
  optSlotIndex: number | null;
  shirtNumber: number;
  name: string;
  shirtName: string | null;
  originalClubName: string | null;
  nationality: string;
  nationalityCode: number | null;
  age: number;
  heightCm: number | null;
  weightKg: number | null;
  preferredFoot: Pes6PreferredFoot;
  favouredSide: Pes6FavouredSide;
  injuryTolerance: Pes6InjuryTolerance;
  registeredPosition: Pes6Position;
  playablePositions: Pes6Position[];
  basePlayablePositions: Pes6Position[];
  attributes99: Pes6Attributes99;
  baseAttributes99: Pes6Attributes99;
  attributes8: Pes6Attributes8;
  baseAttributes8: Pes6Attributes8;
  specialSkills: Pes6SpecialSkill[];
  baseSpecialSkills: Pes6SpecialSkill[];
  growthType: number | null;
  growthCurveId: Pes6GrowthCurveId;
  growthCurveLabel: string;
  growthCurveShortLabel: string;
  retiringAtSeasonEnd: boolean;
  overall: number;
  baseOverall: number;
  marketValue: number | null;
  acquiredPrice: number;
  salary: number;
  effectivePayrollSalary: number;
  isSalaryPaidByOriginClub: boolean;
  isPreAllocated: boolean;
  isOnLoan: boolean;
  loanFromClubId: string | null;
  loanFromClubName: string | null;
  transferListing: SquadTransferListing;
  closingOverall: number | null;
  closingAge: number | null;
  isRetired: boolean;
}

export interface SquadClubSelectorItemApi {
  id: string;
  name: string;
  abbreviation: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string | null;
  divisionId: string | null;
  divisionName: string;
  divisionLevel: number;
  managerName: string | null;
  managerUsername: string | null;
  isMine: boolean;
}

export interface GetClubSquadApiResponse {
  federation: {
    id: string;
    name: string;
    slug: string;
    currencySymbol: string;
    timezone: string;
  };
  season: {
    id: string;
    number: number;
    name: string;
    status: string;
    isReadOnly: boolean;
    isLiveDraftPending: boolean;
    salariesEnabled: boolean;
    loanSalaryPayer: SquadLoanSalaryPayer;
    ovrReferenceValueEnabled: boolean;
    loansEnabled: boolean;
    windowRegime: TransferWindowRegime;
    hasOpenEmergencyWindow: boolean;
    canListForSale: boolean;
    canListForLoan: boolean;
    trainingEnabled: boolean;
    trainingAllowPositions: boolean;
  };
  seasons: Array<{
    id: string;
    number: number;
    name: string;
    status: string;
  }>;
  viewer: {
    role: SquadViewerRole;
    clubId: string | null;
    canEdit: boolean;
  };
  club: {
    id: string;
    optClubIndex: number | null;
    name: string;
    abbreviation: string;
    primaryColor: string;
    secondaryColor: string;
    logoUrl: string | null;
    divisionId: string | null;
    divisionName: string;
    divisionLevel: number;
    isEconomyFrozen: boolean;
    managerUserId: string | null;
    managerName: string | null;
    managerUsername: string | null;
  };
  clubs: SquadClubSelectorItemApi[];
  isRosterMasked: boolean;
  roster: SquadPlayerApi[];
  gamePlan: SquadGamePlanApi | null;
  summary: {
    rosterCount: number;
    maxRosterSize: number;
    totalPayrollPerRound: number;
    totalMarketValue: number | null;
    marketValueBasis: SquadMarketValueBasis;
    averageOverall: number;
    averageAge: number;
    startersAverageOverall: number;
    listedForSaleCount: number;
    listedForLoanCount: number;
    onLoanCount: number;
  };
  recentAuditLogs: SquadClubAuditEntryApi[];
}

export interface UpdateClubTacticsPayload {
  expectedVersion: number;
  activePlanId: Pes6GamePlanId;
  starterPlayerIds: string[];
  setPieces: SquadSetPieces364BApi;
  quickStrategies: [number, number, number, number];
  cbOverlapStarterIndex: number;
  strategyAuto: boolean;
  plans: Record<Pes6GamePlanId, SquadTacticalPlan364BApi>;
}

export interface SwitchActiveGamePlanPayload {
  activePlanId: Pes6GamePlanId;
  expectedVersion: number;
}

export interface PromotePrimaryGamePlanPayload {
  sourcePlanId: "plan_b" | "plan_c";
  expectedVersion: number;
}

export interface UpdatePlayerShirtNumberResponse {
  playerId: string;
  previousShirtNumber: number;
  shirtNumber: number;
  swappedWithPlayerId: string | null;
  swappedWithPlayerName: string | null;
  auditEntry?: SquadClubAuditEntryApi | null;
}

export interface UpdatePlayerTransferListingResponse {
  playerId: string;
  previousTransferListing: SquadTransferListing;
  transferListing: SquadTransferListing;
  auditEntry?: SquadClubAuditEntryApi | null;
}
