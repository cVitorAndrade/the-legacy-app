import {
  formatCompactCurrency,
  formatExactCurrency,
  type AuctionOpenerRole,
  type CardCountScope,
  type ConflictResolverRole,
  type CupCategory,
  type CupFormat,
  type DeadlineExpireAction,
  type LeagueFormat,
  type LeagueMatchFormat,
  type PlayerRatingsMode,
  type ResultApprovalMode,
  type ResultDetailLevel,
  type ResultRegisterMode,
  type TrainingDurationMultiplier,
  type TrainingProgressMode,
  type TransferWindowRegime,
} from "@repo/contracts";

/**
 * Regra: A18-17 / A19-08 / PLT-TIM-01 / FIN-MOE-01 —
 * Formatadores e labels de domínio compartilhados promovidos para `apps/web/lib/formatters.ts`,
 * eliminando imports cruzados entre `_components/` de rotas distintas.
 */

const IGNORED_INITIAL_WORDS = new Set([
  "a",
  "as",
  "da",
  "das",
  "de",
  "do",
  "dos",
  "e",
  "em",
  "na",
  "nas",
  "no",
  "nos",
  "o",
  "os",
  "para",
]);

const LOCAL_DEV_HTTP_URL_PATTERN =
  /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?(?:\/|$)/i;

function isLocalDevApiEnvironment(): boolean {
  const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!configuredApiUrl) {
    return true;
  }
  return LOCAL_DEV_HTTP_URL_PATTERN.test(configuredApiUrl);
}

// Regra: seguranca-de-aplicacao, A02-19 — bloqueia javascript:, //, aspas/espaços e libera http://localhost apenas em ambiente local
export function getSafeImageUrl(url?: string): string | null {
  if (!url) {
    return null;
  }

  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }

  if (/['"()\s\\]/.test(trimmed)) {
    return null;
  }

  if (trimmed.startsWith("https://")) {
    return trimmed;
  }

  if (isLocalDevApiEnvironment() && LOCAL_DEV_HTTP_URL_PATTERN.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  return null;
}

export function getFederationInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return "FD";
  }

  const acronymMatch = trimmed.match(/\(([A-Za-z0-9]{2,4})\)/);
  if (acronymMatch?.[1]) {
    return acronymMatch[1].toUpperCase();
  }

  const words = trimmed
    .replace(/\([^)]*\)/g, " ")
    .split(/[\s-]+/)
    .map((word) => word.replace(/[^A-Za-zÀ-ÿ0-9]/g, ""))
    .filter(Boolean);

  const significantWords = words.filter(
    (word) => !IGNORED_INITIAL_WORDS.has(word.toLowerCase()),
  );
  const sourceWords = significantWords.length > 0 ? significantWords : words;

  if (sourceWords.length === 0) {
    return "FD";
  }

  if (sourceWords.length === 1) {
    return sourceWords[0]!.slice(0, 3).toUpperCase();
  }

  return sourceWords
    .slice(0, 3)
    .map((word) => word[0] ?? "")
    .join("")
    .toUpperCase();
}

/**
 * Regra: FIN-MOE-01 / ADR 0008 — delega para `@repo/contracts` (`BigInt`, zero float).
 */
export function formatCurrencyAmount(
  amount: number | bigint,
  symbol = "€",
): string {
  return formatExactCurrency(amount, symbol);
}

/**
 * Regra: FIN-MOE-01 / ADR 0008 — delega para `@repo/contracts` (`BigInt`, sem `1000K`/`1000M`).
 */
export function formatCompactCurrencyAmount(
  amount: number | bigint,
  symbol = "€",
): string {
  return formatCompactCurrency(amount, symbol);
}

/**
 * Regra: PLT-TIM-01 (A02-19, A18-17) — formata timestamp UTC no fuso da federação
 * (ou fuso local se omitido/inválido), com suporte opcional ao ano (`dd/MM/yyyy HH:mm`).
 */
export function formatAuditTimestamp(
  iso: string,
  timeZone?: string,
  options?: { includeYear?: boolean },
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";

  const includeYear = options?.includeYear === true;
  const formatOptions: Intl.DateTimeFormatOptions = {
    day: "2-digit",
    month: "2-digit",
    ...(includeYear ? { year: "numeric" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  };

  let formatter: Intl.DateTimeFormat;
  if (timeZone?.trim()) {
    try {
      formatter = new Intl.DateTimeFormat("pt-BR", {
        ...formatOptions,
        timeZone: timeZone.trim(),
      });
    } catch {
      formatter = new Intl.DateTimeFormat("pt-BR", formatOptions);
    }
  } else {
    formatter = new Intl.DateTimeFormat("pt-BR", formatOptions);
  }

  const parts = formatter.formatToParts(date);
  const day = parts.find((part) => part.type === "day")?.value ?? "00";
  const month = parts.find((part) => part.type === "month")?.value ?? "00";
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";

  return includeYear && year
    ? `${day}/${month}/${year} ${hour}:${minute}`
    : `${day}/${month} ${hour}:${minute}`;
}

export const RESULT_REGISTER_MODE_LABELS: Record<ResultRegisterMode, string> = {
  any: "Qualquer um dos dois",
  winner: "Só o vencedor",
  admin: "Só o admin",
};

export const RESULT_DETAIL_LABELS: Record<ResultDetailLevel, string> = {
  score_only: "Só placar",
  score_and_scorers: "Placar + Marcadores",
  full_with_cards: "Completo, com cartões",
};

export const PLAYER_RATINGS_MODE_LABELS: Record<PlayerRatingsMode, string> = {
  off: "Desligado",
  optional: "Opcional",
  required: "Obrigatório",
};

export const RESULT_APPROVAL_MODE_LABELS: Record<ResultApprovalMode, string> = {
  manual: "Sempre manual",
  auto_timed: "Automática por prazo",
};

export const CONFLICT_RESOLVER_LABELS: Record<ConflictResolverRole, string> = {
  admin: "Dono e administradores",
  admin_or_commissioner: "Admins e comissários",
};

export const EXPIRE_ACTION_LABELS: Record<DeadlineExpireAction, string> = {
  notify_admin: "Avisar o admin",
  auto_wo: "W.O. duplo automático",
  extend_once: "Prorrogar uma vez",
  mark_not_played: "Não realizada",
};

export const CARD_COUNT_SCOPE_LABELS: Record<CardCountScope, string> = {
  per_competition: "Por competição",
  federation_wide: "Única na federação",
};

export const TRAINING_PROGRESS_LABELS: Record<TrainingProgressMode, string> = {
  closed_round: "Rodada fechada da divisão",
};

export const TRAINING_MULTIPLIER_LABELS: Record<
  TrainingDurationMultiplier,
  string
> = {
  "0.5": "×0,5",
  "1": "×1",
  "2": "×2",
};

export const WINDOW_REGIME_LABELS: Record<TransferWindowRegime, string> = {
  always_open: "Sempre aberto",
  fixed_windows: "Janelas fixas",
  closed: "Fechado",
};

export const AUCTION_OPENER_LABELS: Record<AuctionOpenerRole, string> = {
  admin_only: "Só admin",
  members_with_approval: "Membros (com aprovação)",
  members_without_approval: "Membros (sem aprovação)",
};

export const LEAGUE_FORMAT_LABELS: Record<LeagueFormat, string> = {
  points: "Pontos Corridos",
  points_knockout: "Fase Classificatória + Mata-Mata Final",
};

export const LEAGUE_MATCH_FORMAT_LABELS: Record<LeagueMatchFormat, string> = {
  single: "Turno Único",
  round_trip: "Turno e Returno",
};

export const CUP_CATEGORY_LABELS: Record<CupCategory, string> = {
  main: "Copa Principal",
  secondary: "Copa Secundária",
  supercup: "Supercopa",
  special: "Copa Especial",
};

export const CUP_FORMAT_LABELS: Record<CupFormat, string> = {
  knockout: "Mata-Mata Direto",
  groups_knockout: "Grupos + Mata-Mata",
  league_knockout: "Liga + Mata-Mata",
};
