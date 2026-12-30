import {
  MAX_OVR,
  MAX_SQUAD_SIZE,
  MIN_CLUBS,
  MIN_OVR,
  MIN_SQUAD_SIZE,
  formatOverallDecimal,
  resolvePes6PositionCategory,
  type OvrReferenceValueTier,
  type Pes6PositionCategory,
  type SurplusPolicy,
} from "@repo/contracts";

export type PositionCategory = Pes6PositionCategory;

export const DRAFT_ENGINE_VERSION = "1.0.0";
export const DRAFT_CONFIG_VERSION = 1;

export const MIN_DRAFT_CLUBS = MIN_CLUBS;
export const MIN_SQUAD_PLAYERS = MIN_SQUAD_SIZE;
export const MAX_SQUAD_PLAYERS = MAX_SQUAD_SIZE;
export const MIN_DRAFT_OVR = MIN_OVR;
export const MAX_DRAFT_OVR = MAX_OVR;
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

// Regra: DRF-CFG-01, FIN-VAL-01, DRF-FIN-01 (A14-01)
export type OpeningBidMode = "fixed" | "ovr_reference_pct";
export const DEFAULT_OPENING_BID_MODE: OpeningBidMode = "fixed";
export const DEFAULT_FIXED_OPENING_BID = 1_000_000;
export const DEFAULT_OPENING_BID_OVR_PERCENT = 50;
export const MIN_OPENING_BID_OVR_PERCENT = 10;
export const MAX_OPENING_BID_OVR_PERCENT = 100;
export const DEFAULT_MIN_BID_INCREMENT = 500_000;
export const DEFAULT_AUCTION_LOT_TIMER_SECONDS = 45;
export const DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC = 10;
export const DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC = 15;

export interface OpeningAuctionPricingPolicy {
  openingBidMode: OpeningBidMode;
  /** Piso fixo de lance inicial (estritamente inteiro >= 1 no Leilão de Abertura — FIN-LED-03). */
  fixedOpeningBid: number;
  /** Fator percentual inteiro (10..100, default 50) aplicado sobre ovrReferenceValueTiers. */
  openingBidOvrPercent?: number;
  ovrReferenceValueEnabled: boolean;
  ovrReferenceValueTiers?: readonly OvrReferenceValueTier[];
}

/**
 * Resolve a categoria tática de uma posição do PES 6 de forma pura (sem fallback silencioso).
 * Delega à fonte única `@repo/contracts` (sem sigla inexistente `SWB`).
 */
export function resolveDraftPositionCategory(
  position: string,
): PositionCategory | null {
  return resolvePes6PositionCategory(position);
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
  /** Vínculo explícito à divisão (CMP-DIV-01, T01-04, T01-05). */
  divisionId?: string;
}

export interface DraftPlayer {
  id: string;
  name: string;
  position: string;
  overall: number;
  nationality: string;
  originalClub: string;
  /** Byte 86 (`growthType`) decodificável via `decodePes6GrowthType` (`A03-05`, `A14-17`). */
  growthType?: number | null;
}

export type DraftMode =
  | "balanced_auto"
  | "snake"
  | "position_snake"
  | "opening_auction";

export type DraftExecutionTiming = "pre_deploy" | "post_deploy";

export type DraftClubOrderMode = "random_seed" | "manual" | "by_division";

export type DraftDivisionPriority = "lower_first" | "top_first";

// Regra: DRF-CFG-01, MKT-TRF-02 (A11-03, A14-18)
export type DraftSurplusPolicy = SurplusPolicy;

// Regra: DRF-TMO-01 (A11-03, A14-16 — removido skip_turn)
export type DraftTimeoutPolicy =
  | "auto_pick_best_fit"
  | "auto_pick_random_fit";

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
  /** Lista explícita e ordenada de clubes pertencentes a esta divisão (CMP-DIV-01, T01-04/05). */
  clubIds?: readonly string[];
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
  openingBidByOvrReference: boolean;
  /** Parâmetros do Leilão de Abertura (DRF-CFG-01, FIN-VAL-01, A14-01) */
  openingBidMode?: OpeningBidMode;
  fixedOpeningBid?: number;
  openingBidOvrPercent?: number;
  minBidIncrement?: number;
  auctionLotTimerSeconds?: number;
  auctionAntiSnipingWindowSec?: number;
  auctionAntiSnipingExtensionSec?: number;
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
  free_agents: "Agentes Livres",
  admin_pool: "Pool do Admin",
};

export const DRAFT_TIMEOUT_LABELS: Record<DraftTimeoutPolicy, string> = {
  auto_pick_best_fit: "Auto-pick (Melhor OVR)",
  auto_pick_random_fit: "Auto-pick Aleatório",
};

export function formatOvrSpread(tenths: number): string {
  return (tenths / 10).toFixed(1).replace(".", ",");
}

// Regra: SQD-OVR-01, T01-07 — médias de OVR padronizadas em 1 casa decimal
export function formatOvrAverage(value: number): string {
  return formatOverallDecimal(value);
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
    surplusPolicy: "free_agents",
    seed: DEFAULT_DRAFT_SEED,
    pickTimerSeconds: 120,
    timeoutPolicy: "auto_pick_best_fit",
    openingBidByOvrReference: false,
    openingBidMode: DEFAULT_OPENING_BID_MODE,
    fixedOpeningBid: DEFAULT_FIXED_OPENING_BID,
    openingBidOvrPercent: DEFAULT_OPENING_BID_OVR_PERCENT,
    minBidIncrement: DEFAULT_MIN_BID_INCREMENT,
    auctionLotTimerSeconds: DEFAULT_AUCTION_LOT_TIMER_SECONDS,
    auctionAntiSnipingWindowSec: DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
    auctionAntiSnipingExtensionSec: DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
  };
}
