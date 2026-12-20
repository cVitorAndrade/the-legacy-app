export type PositionCategory = "GK" | "DEF" | "MID" | "FWD";

export const DRAFT_ENGINE_VERSION = "1.0.0";
export const DRAFT_CONFIG_VERSION = 1;

export const MIN_DRAFT_CLUBS = 2;
export const MIN_SQUAD_PLAYERS = 11;
export const MAX_SQUAD_PLAYERS = 32;
export const RECOMMENDED_DRAFT_SURPLUS = 20;
export const DEFAULT_DRAFT_SEED = "LEGACY-2026-01";
export const MAX_DRAFT_SEED_LENGTH = 40;
export const MAX_DRAFT_HISTORY = 5;
export const MIN_PICK_TIMER_SECONDS = 30;
export const MAX_PICK_TIMER_SECONDS = 600;
export const MIN_OVR_SPREAD_TENTHS = 5; // 0.5 OVR
export const MAX_OVR_SPREAD_TENTHS = 50; // 5.0 OVR
export const MIN_POST_DEPLOY_REROLLS = 0;
export const MAX_POST_DEPLOY_REROLLS = 10;
export const DRAFT_MAX_SHORTLIST_LENGTH = 60;

const DRAFT_POSITION_CATEGORY_MAP: Record<string, PositionCategory> = {
  GK: "GK",
  SW: "DEF",
  CB: "DEF",
  SB: "DEF",
  WB: "DEF",
  RB: "DEF",
  LB: "DEF",
  RWB: "DEF",
  LWB: "DEF",
  SWB: "DEF",
  DM: "MID",
  CM: "MID",
  SM: "MID",
  AM: "MID",
  DMF: "MID",
  CMF: "MID",
  AMF: "MID",
  RMF: "MID",
  LMF: "MID",
  WF: "FWD",
  LWF: "FWD",
  RWF: "FWD",
  SS: "FWD",
  CF: "FWD",
};

/**
 * Resolve a categoria tática de uma posição do PES 6 de forma pura (sem fallback silencioso).
 * Retorna `null` quando a posição é desconhecida ou vazia.
 */
export function resolveDraftPositionCategory(
  position: string,
): PositionCategory | null {
  const normalized = position.trim().toUpperCase();
  if (!normalized) return null;
  return DRAFT_POSITION_CATEGORY_MAP[normalized] ?? null;
}

export interface DraftPositionCounts {
  goalkeepers: number;
  defenders: number;
  midfielders: number;
  forwards: number;
}

export interface DraftOverallRule {
  id: string;
  range: {
    min: number;
    max: number;
  };
  quantity: number;
}

export interface DraftPreAllocation {
  id: string;
  playerId: string;
  name: string;
  positions: string[];
  allocatedClubId: string;
  allocatedAt: string;
  overall: number;
}

export interface DraftClub {
  id: string;
  name: string;
  abbreviation: string;
  logoUrl: string;
}

export interface DraftPlayer {
  id: string;
  name: string;
  position: string;
  overall: number;
  nationality: string;
  originalClub: string;
}

export type DraftMode =
  | "balanced_auto"
  | "snake"
  | "position_snake"
  | "opening_auction";

export type DraftExecutionTiming = "pre_deploy" | "post_deploy";

export type DraftClubOrderMode = "random_seed" | "manual" | "by_division";

export type DraftDivisionPriority = "lower_first" | "top_first";

export type DraftSurplusPolicy = "auction_pool" | "free_agents" | "excluded";

export type DraftTimeoutPolicy =
  | "auto_pick_best_fit"
  | "auto_pick_random_fit"
  | "skip_turn";

export type DraftSectionId =
  | "step5-mode-execution"
  | "step5-order-balance"
  | "step5-turn-rules"
  | "step5-simulator";

export type DraftQuickFixAction =
  | "enable_ovr_balance"
  | "relax_ovr_spread"
  | "switch_surplus_to_free_agents"
  | "switch_timeout_to_auto_best"
  | "switch_execution_to_post_deploy"
  | "run_initial_draw"
  | "lock_current_draw";

export interface DraftDivisionContext {
  id: string;
  name: string;
  acronym: string;
  divisionLevel: number;
  clubsCount: number;
  color: string;
}

export interface DraftSetupContext {
  optFileName: string | null;
  positionCounts: DraftPositionCounts;
  selectedClubs: DraftClub[];
  selectedPlayers: DraftPlayer[];
  overallRules: DraftOverallRule[];
  preAllocatedPlayers: DraftPreAllocation[];
  divisions: DraftDivisionContext[];
  marketWindowRegime: "always_open" | "fixed_windows" | "closed";
  currencySymbol: string;
}

export interface DraftConfig {
  configVersion: number;
  draftMode: DraftMode;
  executionTiming: DraftExecutionTiming;
  allowPostDeployReroll: boolean;
  maxPostDeployRerolls: number;
  balanceOvrEnabled: boolean;
  /** Tolerância de desvio de OVR em décimos (ex.: 15 = 1.5 OVR) */
  maxOvrSpreadTenths: number;
  clubOrderMode: DraftClubOrderMode;
  divisionPriority: DraftDivisionPriority;
  manualClubOrder: string[];
  surplusPolicy: DraftSurplusPolicy;
  seed: string;
  /** Regras de turno (modos interativos) */
  pickTimerSeconds: number;
  timeoutPolicy: DraftTimeoutPolicy;
  pauseTimerOutsideHours: boolean;
  allowPickTrading: boolean;
  openingBidByOvrReference: boolean;
}

export type DraftedPlayerSource = "pre_allocated" | "drawn";

export interface DraftedPlayerEntry {
  player: DraftPlayer;
  category: PositionCategory;
  source: DraftedPlayerSource;
  matchedRuleId: string | null;
}

export interface ClubOverallRuleCompliance {
  ruleId: string;
  min: number;
  max: number;
  required: number;
  actual: number;
  satisfied: boolean;
}

export interface ClubDraftResult {
  club: DraftClub;
  orderIndex: number;
  divisionLabel: string | null;
  players: DraftedPlayerEntry[];
  preAllocatedCount: number;
  drawnCount: number;
  averageOvr: number;
  startingElevenAvgOvr: number;
  minOvr: number;
  maxOvr: number;
  positionCounts: Record<PositionCategory, number>;
  positionShortages: Record<PositionCategory, number>;
  overallRuleCompliance: ClubOverallRuleCompliance[];
  allRulesSatisfied: boolean;
}

export type DraftRuleAuditStatus = "pass" | "warning" | "fail";

export type DraftRuleAuditCode =
  | "PRE_ALLOCATIONS"
  | "SQUAD_SIZE"
  | "POSITION_QUOTAS"
  | "OVERALL_RULES"
  | "OVR_BALANCE"
  | "POOL_INTEGRITY";

export interface DraftRuleAuditItem {
  code: DraftRuleAuditCode;
  status: DraftRuleAuditStatus;
  messageKey: string;
  params: Record<string, string | number>;
  label: string;
  detail: string;
}

export interface DraftSimulationMetrics {
  overallAverageOvr: number;
  highestClubAvgOvr: number;
  lowestClubAvgOvr: number;
  ovrSpread: number;
  totalAssignedPlayers: number;
  totalPreAllocatedUsed: number;
  totalDrawnPlayers: number;
  surplusCount: number;
  duplicatePlayersCount: number;
  swapsPerformed: number;
  clubsMeetingAllRules: number;
  totalClubs: number;
}

export interface DraftSimulationResult {
  engineVersion: string;
  configVersion: number;
  isDryRun: true;
  snapshotFingerprint: string;
  seed: string;
  orderedClubIds: string[];
  clubResults: ClubDraftResult[];
  surplusPlayers: DraftPlayer[];
  metrics: DraftSimulationMetrics;
  ruleAudits: DraftRuleAuditItem[];
  isFullyCompliant: boolean;
  hasHardRuleFailures: boolean;
}

export interface DraftHistoryEntry {
  seed: string;
  ovrSpread: number;
  overallAverageOvr: number;
  isFullyCompliant: boolean;
  hasHardRuleFailures: boolean;
}

export const DRAFT_MODE_LABELS: Record<DraftMode, string> = {
  balanced_auto: "Sorteio Balanceado",
  snake: "Draft Snake",
  position_snake: "Snake Posicional",
  opening_auction: "Leilão de Abertura",
};

export const DRAFT_EXECUTION_LABELS: Record<DraftExecutionTiming, string> = {
  pre_deploy: "Pré-sorteado no Wizard",
  post_deploy: "Pós-deploy / Ao vivo",
};

export const DRAFT_CLUB_ORDER_LABELS: Record<DraftClubOrderMode, string> = {
  random_seed: "Aleatória por Seed",
  manual: "Manual (Arrastável)",
  by_division: "Por Divisão",
};

export const DRAFT_DIVISION_PRIORITY_LABELS: Record<
  DraftDivisionPriority,
  string
> = {
  lower_first: "Divisões inferiores primeiro",
  top_first: "Série A primeiro",
};

export const DRAFT_SURPLUS_LABELS: Record<DraftSurplusPolicy, string> = {
  auction_pool: "Pool de Leilão",
  free_agents: "Agentes Livres",
  excluded: "Fora da Temporada",
};

export const DRAFT_TIMEOUT_LABELS: Record<DraftTimeoutPolicy, string> = {
  auto_pick_best_fit: "Auto-pick (Melhor OVR)",
  auto_pick_random_fit: "Auto-pick Aleatório",
  skip_turn: "Pular Turno",
};

export function formatOvrSpread(tenths: number): string {
  return (tenths / 10).toFixed(1).replace(".", ",");
}

export function formatOvrAverage(value: number): string {
  return value.toFixed(2).replace(".", ",");
}

export function createInitialDraftConfig(
  selectedClubIds: readonly string[],
): DraftConfig {
  return {
    configVersion: DRAFT_CONFIG_VERSION,
    draftMode: "balanced_auto",
    executionTiming: "pre_deploy",
    allowPostDeployReroll: true,
    maxPostDeployRerolls: 2,
    balanceOvrEnabled: true,
    maxOvrSpreadTenths: 15, // 1.5 OVR
    clubOrderMode: "random_seed",
    divisionPriority: "lower_first",
    manualClubOrder: [...selectedClubIds],
    surplusPolicy: "auction_pool",
    seed: DEFAULT_DRAFT_SEED,
    pickTimerSeconds: 120,
    timeoutPolicy: "auto_pick_best_fit",
    pauseTimerOutsideHours: true,
    allowPickTrading: false,
    openingBidByOvrReference: true,
  };
}
