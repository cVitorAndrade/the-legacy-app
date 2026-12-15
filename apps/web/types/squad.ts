export type Pes6Position =
  | "GK"
  | "SW"
  | "CB"
  | "SB"
  | "DM"
  | "WB"
  | "CM"
  | "SM"
  | "AM"
  | "WF"
  | "SS"
  | "CF";

export type Pes6PreferredFoot = "R" | "L";
export type Pes6FavouredSide = "S" | "O" | "B";
export type Pes6InjuryTolerance = "A" | "B" | "C";
export type Pes6DefenseMentality = "high" | "normal" | "low";
export type Pes6TeamSettingLevel = "A" | "B" | "C";
export type Pes6GamePlanId = "plan_a" | "plan_b" | "plan_c";
export type SquadTransferListing = "none" | "for_sale" | "for_loan";
export type SquadViewerRole = "owner" | "admin" | "commissioner" | "member";

export interface Pes6Attributes99 {
  attack: number;
  defense: number;
  balance: number;
  stamina: number;
  topSpeed: number;
  acceleration: number;
  response: number;
  agility: number;
  dribbleAccuracy: number;
  dribbleSpeed: number;
  shortPassAccuracy: number;
  shortPassSpeed: number;
  longPassAccuracy: number;
  longPassSpeed: number;
  shotAccuracy: number;
  shotPower: number;
  shotTechnique: number;
  freeKickAccuracy: number;
  curling: number;
  header: number;
  jump: number;
  technique: number;
  aggressiveness: number;
  mentality: number;
  goalkeepingSkills: number;
  teamwork: number;
}

export interface Pes6Attributes8 {
  condition: number;
  consistency: number;
  weakFootFrequency: number;
  weakFootAccuracy: number;
}

export type Pes6SpecialSkill =
  | "drible"
  | "drible_tatico"
  | "posicionamento"
  | "reacao"
  | "criador_jogadas"
  | "passador"
  | "artilheiro"
  | "matador_1x1"
  | "pivo"
  | "posicionamento_linha"
  | "chute_media_distancia"
  | "lado_campo"
  | "centro"
  | "penaltis"
  | "passe_de_primeira"
  | "chute_de_tres_dedos"
  | "marcacao"
  | "carrinho"
  | "cobertura"
  | "linha_de_impedimento"
  | "goleiro_pegador_penalti"
  | "goleiro_1x1"
  | "arremesso_longo";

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
  attributes99: Pes6Attributes99;
  baseAttributes99: Pes6Attributes99;
  attributes8: Pes6Attributes8;
  baseAttributes8: Pes6Attributes8;
  specialSkills: Pes6SpecialSkill[];
  baseSpecialSkills: Pes6SpecialSkill[];
  overall: number;
  baseOverall: number;
  marketValue: number;
  acquiredPrice: number;
  salary: number;
  isPreAllocated: boolean;
  isOnLoan: boolean;
  loanFromClubId: string | null;
  loanFromClubName: string | null;
  transferListing: SquadTransferListing;
  releaseClause: number | null;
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

export interface SquadClubAuditEntryApi {
  id: string;
  action: string;
  actorName: string;
  summary: string;
  timestampIso: string;
}

export interface GetClubSquadApiResponse {
  federation: {
    id: string;
    name: string;
    slug: string;
    currencySymbol: string;
  };
  season: {
    id: string;
    number: number;
    name: string;
    status: string;
    isReadOnly: boolean;
    isLiveDraftPending: boolean;
    salariesEnabled: boolean;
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
    totalMarketValue: number;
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
  expectedVersion?: number;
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
  expectedVersion?: number;
}

export interface UpdatePlayerShirtNumberResponse {
  playerId: string;
  previousShirtNumber: number;
  shirtNumber: number;
  swappedWithPlayerId: string | null;
  swappedWithPlayerName: string | null;
}

export interface UpdatePlayerTransferListingResponse {
  playerId: string;
  previousTransferListing: SquadTransferListing;
  transferListing: SquadTransferListing;
}
