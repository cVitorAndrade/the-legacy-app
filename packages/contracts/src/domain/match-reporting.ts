/**
 * Contratos e funções puras compartilhadas para transparência automática de regras
 * de Súmula & Prints e filtragem/ordenação do Catálogo Público de Federações.
 * Regras: MAT-RPT-01, MAT-PRZ-01, A02-02, A02-10, Adendo A02/A18, ADR 0008.
 */
import {
  MAX_AUTO_APPROVAL_HOURS,
  MAX_EARLY_WARNING_HOURS,
  MAX_EXPIRE_EXTEND_HOURS,
  MAX_MAX_ATTRIBUTE_CAP,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_POST_ROUND_GRACE_HOURS,
  MAX_RED_CARD_SUSPENSION_MATCHES,
  MAX_TRAINING_CLUB_SLOTS,
  MAX_WO_SEASON_LIMIT,
  MAX_WO_WINNER_GOALS,
  MAX_YELLOW_CARDS_THRESHOLD,
  MAX_YELLOW_CARD_RESET_ROUNDS,
  MIN_AUTO_APPROVAL_HOURS,
  MIN_EARLY_WARNING_HOURS,
  MIN_EXPIRE_EXTEND_HOURS,
  MIN_MAX_ATTRIBUTE_CAP,
  MIN_POST_ROUND_GRACE_HOURS,
  MIN_RED_CARD_SUSPENSION_MATCHES,
  MIN_TRAINING_CLUB_SLOTS,
  MIN_WO_SEASON_LIMIT,
  MIN_WO_WINNER_GOALS,
  MIN_YELLOW_CARDS_THRESHOLD,
  MIN_YELLOW_CARD_RESET_ROUNDS,
} from "../constants";
import {
  AUCTION_OPENER_ROLES,
  CARD_COUNT_SCOPES,
  CONFLICT_RESOLVER_ROLES,
  DEADLINE_EXPIRE_ACTIONS,
  PLAYER_RATINGS_MODES,
  RESULT_APPROVAL_MODES,
  RESULT_DETAIL_LEVELS,
  RESULT_REGISTER_MODES,
  TRAINING_DURATION_MULTIPLIERS,
  TRANSFER_WINDOW_REGIMES,
  YELLOW_CARD_RESET_MODES,
  type AuctionOpenerRole,
  type CardCountScope,
  type ConflictResolverRole,
  type DeadlineExpireAction,
  type PlayerRatingsMode,
  type ResultApprovalMode,
  type ResultDetailLevel,
  type ResultRegisterMode,
  type TrainingDurationMultiplier,
  type TransferWindowRegime,
  type YellowCardResetMode,
} from "../enums";

export const FEDERATION_CATALOG_STATUS_FILTERS = [
  "all",
  "open",
  "request",
  "full",
  "closed",
] as const;
export type FederationCatalogStatusFilter =
  (typeof FEDERATION_CATALOG_STATUS_FILTERS)[number];

export const FEDERATION_CATALOG_SORT_OPTIONS = [
  "featured",
  "most_slots",
  "most_participants",
  "oldest",
  "name_asc",
] as const;
export type FederationCatalogSortOption =
  (typeof FEDERATION_CATALOG_SORT_OPTIONS)[number];

export const DEFAULT_PUBLIC_FEDERATIONS_PAGE_SIZE = 6;
export const MAX_PUBLIC_FEDERATIONS_PAGE_SIZE = 24;

export interface MatchReportingPublicSummary {
  resultDetailLevel: ResultDetailLevel;
  requireScoreScreenshot: boolean;
  playerRatingsMode: PlayerRatingsMode;
  technicalStatsEnabled: boolean;
  registerMode: ResultRegisterMode;
  approvalMode: ResultApprovalMode;
  autoApprovalHours: number;
  autoConfirmMatchingScore: boolean;
  expireAction: DeadlineExpireAction;
  postRoundGraceHours: number;
}

const VALID_RESULT_DETAIL_LEVELS = new Set<string>(RESULT_DETAIL_LEVELS);
const VALID_PLAYER_RATINGS_MODES = new Set<string>(PLAYER_RATINGS_MODES);
const VALID_RESULT_REGISTER_MODES = new Set<string>(RESULT_REGISTER_MODES);
const VALID_RESULT_APPROVAL_MODES = new Set<string>(RESULT_APPROVAL_MODES);
const VALID_DEADLINE_EXPIRE_ACTIONS = new Set<string>(DEADLINE_EXPIRE_ACTIONS);

function readBoolean(
  source: Record<string, unknown>,
  key: string,
  fallback: boolean,
): boolean {
  const value = source[key];
  return typeof value === "boolean" ? value : fallback;
}

function readBoundedInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  ) {
    return value === 0 ? 0 : value;
  }
  return fallback;
}

/**
 * Normaliza texto de busca removendo acentos (NFD), convertendo para minúsculas e aparando espaços.
 * Fonte única entre API (`GET /federations`) e Web (`A02-10`, `fonte-unica-de-regras`).
 */
export function normalizeCatalogSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Regra: MAT-RPT-01, MAT-PRZ-01 (Adendo A02/A18) — extrai resumo público padronizado
 * das regras de Súmula, Prints & Prazos diretamente de `Season.operationsConfig`.
 */
export function extractMatchReportingPublicSummary(
  operationsConfig: Record<string, unknown> | null | undefined,
): MatchReportingPublicSummary {
  const cfg = operationsConfig ?? {};

  const rawDetailLevel = cfg["resultDetailLevel"];
  const resultDetailLevel: ResultDetailLevel =
    typeof rawDetailLevel === "string" &&
    VALID_RESULT_DETAIL_LEVELS.has(rawDetailLevel)
      ? (rawDetailLevel as ResultDetailLevel)
      : "full_with_cards";

  const rawRegisterMode = cfg["registerMode"];
  const registerMode: ResultRegisterMode =
    typeof rawRegisterMode === "string" &&
    VALID_RESULT_REGISTER_MODES.has(rawRegisterMode)
      ? (rawRegisterMode as ResultRegisterMode)
      : "any";

  // Regra: MAT-RPT-01, MAT-WO-01 — quando somente admin registra, prints de técnico não são obrigatórios
  const rawRequireScoreScreenshot =
    typeof cfg["requireScoreScreenshot"] === "boolean"
      ? cfg["requireScoreScreenshot"]
      : true;
  const requireScoreScreenshot =
    registerMode === "admin" ? false : rawRequireScoreScreenshot;

  const rawRatingsMode = cfg["playerRatingsMode"];
  const parsedRatingsMode: PlayerRatingsMode =
    typeof rawRatingsMode === "string" &&
    VALID_PLAYER_RATINGS_MODES.has(rawRatingsMode)
      ? (rawRatingsMode as PlayerRatingsMode)
      : "off";
  // Notas individuais existem somente em full_with_cards (MAT-RPT-01)
  const playerRatingsMode: PlayerRatingsMode =
    resultDetailLevel === "full_with_cards" ? parsedRatingsMode : "off";

  const technicalStatsEnabled =
    typeof cfg["technicalStatsEnabled"] === "boolean"
      ? cfg["technicalStatsEnabled"]
      : false;

  const rawApprovalMode = cfg["approvalMode"];
  const approvalMode: ResultApprovalMode =
    typeof rawApprovalMode === "string" &&
    VALID_RESULT_APPROVAL_MODES.has(rawApprovalMode)
      ? (rawApprovalMode as ResultApprovalMode)
      : "auto_timed";

  const autoApprovalHours = readBoundedInt(
    cfg["autoApprovalHours"],
    MIN_AUTO_APPROVAL_HOURS,
    MAX_AUTO_APPROVAL_HOURS,
    24,
  );

  const rawAutoConfirm =
    typeof cfg["autoConfirmMatchingScore"] === "boolean"
      ? cfg["autoConfirmMatchingScore"]
      : true;
  // MAT-PRZ-01: autoConfirmMatchingScore travado false sob manual ou registerMode=admin
  const autoConfirmMatchingScore =
    approvalMode === "auto_timed" && registerMode !== "admin"
      ? rawAutoConfirm
      : false;

  const rawExpireAction = cfg["expireAction"];
  const parsedExpireAction: DeadlineExpireAction =
    typeof rawExpireAction === "string" &&
    VALID_DEADLINE_EXPIRE_ACTIONS.has(rawExpireAction)
      ? (rawExpireAction as DeadlineExpireAction)
      : "notify_admin";
  // Regra: MAT-WO-01 — registerMode=admin bloqueia auto_wo e mark_not_played
  const expireAction: DeadlineExpireAction =
    registerMode === "admin" &&
    (parsedExpireAction === "auto_wo" ||
      parsedExpireAction === "mark_not_played")
      ? "notify_admin"
      : parsedExpireAction;

  const postRoundGraceHours = readBoundedInt(
    cfg["postRoundGraceHours"],
    MIN_POST_ROUND_GRACE_HOURS,
    MAX_POST_ROUND_GRACE_HOURS,
    6,
  );

  return {
    resultDetailLevel,
    requireScoreScreenshot,
    playerRatingsMode,
    technicalStatsEnabled,
    registerMode,
    approvalMode,
    autoApprovalHours,
    autoConfirmMatchingScore,
    expireAction,
    postRoundGraceHours,
  };
}

export interface SeasonOperationsPublicSummary {
  matchReporting: MatchReportingPublicSummary;
  conflictResolver: ConflictResolverRole;
  woDefaultWinnerGoals: number;
  woFineEnabled: boolean;
  woFineAmount: number;
  yellowCardSuspensionEnabled: boolean;
  yellowCardsThreshold: number;
  redCardSuspensionEnabled: boolean;
  redCardSuspensionMatches: number;
  cardCountScope: CardCountScope;
  trainingEnabled: boolean;
  trainingAllowStats: boolean;
  trainingAllowSpecialSkills: boolean;
  trainingAllowPositions: boolean;
  trainingDurationMultiplier: TrainingDurationMultiplier;
  trainingClubSlotLimit: number;
  maxAttributeCap: number;
  windowRegime: TransferWindowRegime;
  directProposalsEnabled: boolean;
  allowPlayerSwaps: boolean;
  loansEnabled: boolean;
  auctionOpenerRole: AuctionOpenerRole;
  auctionHiddenReserveEnabled: boolean;
  reserveBalanceOnBid: boolean;
  economyEnabled: boolean;
}

const VALID_CONFLICT_RESOLVER_ROLES = new Set<string>(CONFLICT_RESOLVER_ROLES);
const VALID_CARD_COUNT_SCOPES = new Set<string>(CARD_COUNT_SCOPES);
const VALID_TRAINING_MULTIPLIERS = new Set<string>(
  TRAINING_DURATION_MULTIPLIERS,
);
const VALID_WINDOW_REGIMES = new Set<string>(TRANSFER_WINDOW_REGIMES);
const VALID_AUCTION_OPENER_ROLES = new Set<string>(AUCTION_OPENER_ROLES);

/**
 * Regra: MAT-RPT-01, MAT-PRZ-01, MAT-WO-01, MAT-DIS-01, MAT-AUT-01, TRN-EVO-01,
 * MKT-TRF-01, MKT-TRF-02, MKT-LOA-01, FIN-LED-03, FIN-ESC-01 (A17-01, A18-01, A19-01) —
 * extrai resumo público e tipado das regras reais da temporada para consumo pelas rotas da federação.
 */
export function extractSeasonOperationsPublicSummary(
  operationsConfig: Record<string, unknown> | null | undefined,
  financesConfig?: Record<string, unknown> | null | undefined,
  options?: { economyModel?: string | null },
): SeasonOperationsPublicSummary {
  const ops = operationsConfig ?? {};
  const fin = financesConfig ?? {};

  const matchReporting = extractMatchReportingPublicSummary(ops);

  // Regra: MAT-AUT-01 — fail-closed: somente admin arbitra conflitos quando não configurado
  const rawConflictResolver = ops["conflictResolver"];
  const conflictResolver: ConflictResolverRole =
    typeof rawConflictResolver === "string" &&
    VALID_CONFLICT_RESOLVER_ROLES.has(rawConflictResolver)
      ? (rawConflictResolver as ConflictResolverRole)
      : "admin";

  const woDefaultWinnerGoals = readBoundedInt(
    ops["woDefaultWinnerGoals"],
    MIN_WO_WINNER_GOALS,
    MAX_WO_WINNER_GOALS,
    3,
  );

  // Regra: A15-17 — prioriza booleano explícito `economyEnabled` antes do fallback legado por texto
  const economyModelLabel = options?.economyModel?.trim() ?? "";
  const economyEnabled =
    typeof fin["economyEnabled"] === "boolean"
      ? fin["economyEnabled"]
      : !economyModelLabel.toLowerCase().includes("sem economia");

  // Regra: FIN-LED-03, MAT-WO-01 — multa de W.O. exige economia ativa e valor inteiro >= 1
  const rawWoFineEnabled = readBoolean(ops, "woFineEnabled", false);
  const parsedWoFineAmount = readBoundedInt(
    ops["woFineAmount"],
    1,
    MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
    0,
  );
  const woFineEnabled =
    economyEnabled && rawWoFineEnabled && parsedWoFineAmount > 0;
  const woFineAmount = woFineEnabled ? parsedWoFineAmount : 0;

  const cardsCollected = matchReporting.resultDetailLevel === "full_with_cards";
  const yellowCardSuspensionEnabled =
    cardsCollected && readBoolean(ops, "yellowCardSuspensionEnabled", true);
  const yellowCardsThreshold = readBoundedInt(
    ops["yellowCardsThreshold"],
    MIN_YELLOW_CARDS_THRESHOLD,
    MAX_YELLOW_CARDS_THRESHOLD,
    3,
  );
  const redCardSuspensionEnabled =
    cardsCollected && readBoolean(ops, "redCardSuspensionEnabled", true);
  const redCardSuspensionMatches = readBoundedInt(
    ops["redCardSuspensionMatches"],
    MIN_RED_CARD_SUSPENSION_MATCHES,
    MAX_RED_CARD_SUSPENSION_MATCHES,
    1,
  );

  const rawCardCountScope = ops["cardCountScope"];
  const cardCountScope: CardCountScope =
    typeof rawCardCountScope === "string" &&
    VALID_CARD_COUNT_SCOPES.has(rawCardCountScope)
      ? (rawCardCountScope as CardCountScope)
      : "per_competition";

  const trainingEnabled = readBoolean(ops, "trainingEnabled", true);
  const trainingAllowStats =
    trainingEnabled && readBoolean(ops, "trainingAllowStats", true);
  const trainingAllowSpecialSkills =
    trainingEnabled && readBoolean(ops, "trainingAllowSpecialSkills", true);
  const trainingAllowPositions =
    trainingEnabled && readBoolean(ops, "trainingAllowPositions", true);

  const rawMultiplier = ops["trainingDurationMultiplier"];
  const trainingDurationMultiplier: TrainingDurationMultiplier =
    typeof rawMultiplier === "string" &&
    VALID_TRAINING_MULTIPLIERS.has(rawMultiplier)
      ? (rawMultiplier as TrainingDurationMultiplier)
      : "1";

  const trainingClubSlotLimit = readBoundedInt(
    ops["trainingClubSlotLimit"],
    MIN_TRAINING_CLUB_SLOTS,
    MAX_TRAINING_CLUB_SLOTS,
    MAX_TRAINING_CLUB_SLOTS,
  );

  const maxAttributeCap = readBoundedInt(
    ops["maxAttributeCap"],
    MIN_MAX_ATTRIBUTE_CAP,
    MAX_MAX_ATTRIBUTE_CAP,
    MAX_MAX_ATTRIBUTE_CAP,
  );

  // Regra: fonte-unica-de-regras — alinhado ao Wizard e /squad (`fixed_windows`)
  const rawWindowRegime = ops["windowRegime"];
  const windowRegime: TransferWindowRegime =
    typeof rawWindowRegime === "string" &&
    VALID_WINDOW_REGIMES.has(rawWindowRegime)
      ? (rawWindowRegime as TransferWindowRegime)
      : "fixed_windows";

  // Regra: MKT-TRF-01, MKT-LOA-01 — trocas e empréstimos dependem estritamente de directProposalsEnabled
  const directProposalsEnabled = readBoolean(
    ops,
    "directProposalsEnabled",
    true,
  );
  const allowPlayerSwaps =
    directProposalsEnabled && readBoolean(ops, "allowPlayerSwaps", true);
  const loansEnabled =
    directProposalsEnabled && readBoolean(ops, "loansEnabled", true);

  const rawAuctionOpener = ops["auctionOpenerRole"];
  const auctionOpenerRole: AuctionOpenerRole =
    typeof rawAuctionOpener === "string" &&
    VALID_AUCTION_OPENER_ROLES.has(rawAuctionOpener)
      ? (rawAuctionOpener as AuctionOpenerRole)
      : "members_with_approval";

  const auctionHiddenReserveEnabled = readBoolean(
    ops,
    "auctionHiddenReserveEnabled",
    false,
  );

  // Regra: FIN-ESC-01 — retenção de escrow exige economia ativa
  const reserveBalanceOnBid =
    economyEnabled && readBoolean(fin, "reserveBalanceOnBid", true);

  return {
    matchReporting,
    conflictResolver,
    woDefaultWinnerGoals,
    woFineEnabled,
    woFineAmount,
    yellowCardSuspensionEnabled,
    yellowCardsThreshold,
    redCardSuspensionEnabled,
    redCardSuspensionMatches,
    cardCountScope,
    trainingEnabled,
    trainingAllowStats,
    trainingAllowSpecialSkills,
    trainingAllowPositions,
    trainingDurationMultiplier,
    trainingClubSlotLimit,
    maxAttributeCap,
    windowRegime,
    directProposalsEnabled,
    allowPlayerSwaps,
    loansEnabled,
    auctionOpenerRole,
    auctionHiddenReserveEnabled,
    reserveBalanceOnBid,
    economyEnabled,
  };
}

const VALID_YELLOW_CARD_RESET_MODES = new Set<string>(YELLOW_CARD_RESET_MODES);

/**
 * Regra: MAT-RPT-01, MAT-PRZ-01, MAT-WO-01, MAT-DIS-01, MAT-AUT-01 (A18-01, A07, A09)
 * Contrato completo e normalizado da política efetiva de partidas, prazos, W.O. e disciplina
 * derivada de `Season.operationsConfig` + `Season.financesConfig`.
 */
export interface FullMatchPolicy {
  readonly resultDetailLevel: ResultDetailLevel;
  readonly requireScoreScreenshot: boolean;
  readonly playerRatingsMode: PlayerRatingsMode;
  readonly technicalStatsEnabled: boolean;
  readonly registerMode: ResultRegisterMode;
  readonly approvalMode: ResultApprovalMode;
  readonly autoApprovalHours: number;
  readonly autoConfirmMatchingScore: boolean;
  readonly conflictResolver: ConflictResolverRole;
  readonly postRoundGraceHours: number;
  readonly expireAction: DeadlineExpireAction;
  readonly expireExtendHours: number;
  readonly earlyWarningEnabled: boolean;
  readonly earlyWarningHours: number;
  readonly woDefaultWinnerGoals: number;
  readonly woFineEnabled: boolean;
  readonly woFineAmount: number;
  readonly woSeasonLimitEnabled: boolean;
  readonly woSeasonLimitCount: number;
  readonly cardCountScope: CardCountScope;
  readonly yellowCardSuspensionEnabled: boolean;
  readonly yellowCardsThreshold: number;
  readonly yellowCardResetMode: YellowCardResetMode;
  readonly yellowCardResetRounds: number;
  readonly redCardSuspensionEnabled: boolean;
  readonly redCardSuspensionMatches: number;
  readonly economyEnabled: boolean;
}

export function extractFullMatchPolicy(
  operationsConfig: Record<string, unknown> | null | undefined,
  financesConfig?: Record<string, unknown> | null | undefined,
  options?: { economyModel?: string | null },
): FullMatchPolicy {
  const ops = operationsConfig ?? {};
  const summary = extractSeasonOperationsPublicSummary(
    ops,
    financesConfig,
    options,
  );
  const { matchReporting } = summary;

  const expireExtendHours = readBoundedInt(
    ops["expireExtendHours"],
    MIN_EXPIRE_EXTEND_HOURS,
    MAX_EXPIRE_EXTEND_HOURS,
    24,
  );

  const earlyWarningEnabled = readBoolean(ops, "earlyWarningEnabled", true);
  const earlyWarningHours = readBoundedInt(
    ops["earlyWarningHours"],
    MIN_EARLY_WARNING_HOURS,
    MAX_EARLY_WARNING_HOURS,
    12,
  );

  const woSeasonLimitEnabled = readBoolean(ops, "woSeasonLimitEnabled", false);
  const woSeasonLimitCount = readBoundedInt(
    ops["woSeasonLimitCount"],
    MIN_WO_SEASON_LIMIT,
    MAX_WO_SEASON_LIMIT,
    3,
  );

  const rawResetMode = ops["yellowCardResetMode"];
  const parsedResetMode: YellowCardResetMode =
    typeof rawResetMode === "string" &&
    VALID_YELLOW_CARD_RESET_MODES.has(rawResetMode)
      ? (rawResetMode as YellowCardResetMode)
      : "never";
  // Regra: MAT-DIS-01 (A09-07) — `each_knockout_phase` é exclusivo de `per_competition`
  const yellowCardResetMode: YellowCardResetMode =
    summary.cardCountScope === "federation_wide" &&
    parsedResetMode === "each_knockout_phase"
      ? "never"
      : parsedResetMode;

  const yellowCardResetRounds = readBoundedInt(
    ops["yellowCardResetRounds"],
    MIN_YELLOW_CARD_RESET_ROUNDS,
    MAX_YELLOW_CARD_RESET_ROUNDS,
    10,
  );

  return {
    resultDetailLevel: matchReporting.resultDetailLevel,
    requireScoreScreenshot: matchReporting.requireScoreScreenshot,
    playerRatingsMode: matchReporting.playerRatingsMode,
    technicalStatsEnabled: matchReporting.technicalStatsEnabled,
    registerMode: matchReporting.registerMode,
    approvalMode: matchReporting.approvalMode,
    autoApprovalHours: matchReporting.autoApprovalHours,
    autoConfirmMatchingScore: matchReporting.autoConfirmMatchingScore,
    conflictResolver: summary.conflictResolver,
    postRoundGraceHours: matchReporting.postRoundGraceHours,
    expireAction: matchReporting.expireAction,
    expireExtendHours,
    earlyWarningEnabled,
    earlyWarningHours,
    woDefaultWinnerGoals: summary.woDefaultWinnerGoals,
    woFineEnabled: summary.woFineEnabled,
    woFineAmount: summary.woFineAmount,
    woSeasonLimitEnabled,
    woSeasonLimitCount,
    cardCountScope: summary.cardCountScope,
    yellowCardSuspensionEnabled: summary.yellowCardSuspensionEnabled,
    yellowCardsThreshold: summary.yellowCardsThreshold,
    yellowCardResetMode,
    yellowCardResetRounds,
    redCardSuspensionEnabled: summary.redCardSuspensionEnabled,
    redCardSuspensionMatches: summary.redCardSuspensionMatches,
    economyEnabled: summary.economyEnabled,
  };
}
