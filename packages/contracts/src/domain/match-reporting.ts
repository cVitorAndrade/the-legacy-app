/**
 * Contratos e funções puras compartilhadas para transparência automática de regras
 * de Súmula & Prints e filtragem/ordenação do Catálogo Público de Federações.
 * Regras: MAT-RPT-01, MAT-PRZ-01, A02-02, A02-10, Adendo A02/A18, ADR 0008.
 */
import {
  MAX_AUTO_APPROVAL_HOURS,
  MAX_POST_ROUND_GRACE_HOURS,
  MIN_AUTO_APPROVAL_HOURS,
  MIN_POST_ROUND_GRACE_HOURS,
} from "../constants";
import {
  DEADLINE_EXPIRE_ACTIONS,
  PLAYER_RATINGS_MODES,
  RESULT_APPROVAL_MODES,
  RESULT_DETAIL_LEVELS,
  RESULT_REGISTER_MODES,
  type DeadlineExpireAction,
  type PlayerRatingsMode,
  type ResultApprovalMode,
  type ResultDetailLevel,
  type ResultRegisterMode,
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
    return value;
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
