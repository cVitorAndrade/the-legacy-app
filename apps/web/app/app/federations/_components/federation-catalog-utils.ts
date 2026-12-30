import {
  DEFAULT_PUBLIC_FEDERATIONS_PAGE_SIZE,
  FEDERATION_CATALOG_SORT_OPTIONS,
  FEDERATION_CATALOG_STATUS_FILTERS,
  MAX_PUBLIC_FEDERATIONS_PAGE_SIZE,
  normalizeCatalogSearchText,
  type FederationCatalogSortOption,
  type MatchReportingPublicSummary,
} from "@repo/contracts";
import {
  getEffectiveFederationStatus,
  getFederationOccupancy,
  type Federation,
  type FederationEffectiveStatus,
} from "./federation-types";

export type FederationSortOption = FederationCatalogSortOption;

export interface FederationFilterState {
  search: string;
  status: FederationEffectiveStatus | "all";
  format: string;
  patch: string;
  onlyWithSlots: boolean;
  onlyVerified: boolean;
  sortBy: FederationSortOption;
}

export interface FederationFilterOptions {
  formats: string[];
  patches: string[];
}

export interface PaginatedResult<T> {
  items: T[];
  currentPage: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startItem: number;
  endItem: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export type PaginationToken = number | "ellipsis-left" | "ellipsis-right";

export const FEDERATION_PAGE_SIZE_OPTIONS = [6, 8, 12, 24] as const;
export const DEFAULT_FEDERATION_PAGE_SIZE = DEFAULT_PUBLIC_FEDERATIONS_PAGE_SIZE;

export const DEFAULT_FEDERATION_FILTERS: FederationFilterState = {
  search: "",
  status: "all",
  format: "all",
  patch: "all",
  onlyWithSlots: false,
  onlyVerified: false,
  sortBy: "featured",
};

export const FEDERATION_SORT_LABELS: Record<FederationSortOption, string> = {
  featured: "Destaque",
  most_slots: "Mais vagas livres",
  most_participants: "Mais participantes",
  oldest: "Mais antigas",
  name_asc: "Nome (A–Z)",
};

const VALID_STATUS_SET = new Set<string>(FEDERATION_CATALOG_STATUS_FILTERS);
const VALID_SORT_SET = new Set<string>(FEDERATION_CATALOG_SORT_OPTIONS);
const VALID_PAGE_SIZE_SET = new Set<number>(FEDERATION_PAGE_SIZE_OPTIONS);

export function normalizeSearchText(value: string): string {
  return normalizeCatalogSearchText(value);
}

function readSingleParam(
  raw: string | string[] | undefined | null,
): string | null {
  if (Array.isArray(raw)) {
    return raw[0] ?? null;
  }
  return typeof raw === "string" ? raw : null;
}

export interface ParsedCatalogUrlState {
  filters: FederationFilterState;
  page: number;
  pageSize: number;
}

// Regra: A02-10, A02-15, estados-de-interface — fonte única de parsing dos searchParams da URL do Catálogo
export function parseCatalogSearchParams(
  rawParams: Record<string, string | string[] | undefined>,
): ParsedCatalogUrlState {
  const search = (readSingleParam(rawParams.search) ?? "").slice(0, 80);

  const rawStatus = (readSingleParam(rawParams.status) ?? "").trim();
  const status: FederationFilterState["status"] = VALID_STATUS_SET.has(
    rawStatus,
  )
    ? (rawStatus as FederationFilterState["status"])
    : "all";

  const rawFormat = (readSingleParam(rawParams.format) ?? "").trim();
  const format = rawFormat.length > 0 ? rawFormat : "all";

  const rawPatch = (readSingleParam(rawParams.patch) ?? "").trim();
  const patch = rawPatch.length > 0 ? rawPatch : "all";

  const onlyWithSlots = readSingleParam(rawParams.onlyWithSlots) === "true";
  const onlyVerified = readSingleParam(rawParams.onlyVerified) === "true";

  const rawSort = (readSingleParam(rawParams.sortBy) ?? "").trim();
  const sortBy: FederationSortOption = VALID_SORT_SET.has(rawSort)
    ? (rawSort as FederationSortOption)
    : "featured";

  const parsedPage = Number.parseInt(readSingleParam(rawParams.page) ?? "", 10);
  const page =
    Number.isFinite(parsedPage) && parsedPage >= 1
      ? Math.min(1000, parsedPage)
      : 1;

  const parsedLimit = Number.parseInt(
    readSingleParam(rawParams.limit) ?? "",
    10,
  );
  const pageSize =
    Number.isFinite(parsedLimit) &&
    parsedLimit >= 1 &&
    parsedLimit <= MAX_PUBLIC_FEDERATIONS_PAGE_SIZE &&
    VALID_PAGE_SIZE_SET.has(parsedLimit)
      ? parsedLimit
      : DEFAULT_FEDERATION_PAGE_SIZE;

  return {
    filters: {
      search,
      status,
      format,
      patch,
      onlyWithSlots,
      onlyVerified,
      sortBy,
    },
    page,
    pageSize,
  };
}

export function buildCatalogUrlSearchParams(
  state: ParsedCatalogUrlState,
): URLSearchParams {
  const params = new URLSearchParams();
  const trimmedSearch = state.filters.search.trim();
  if (trimmedSearch.length > 0) {
    params.set("search", trimmedSearch);
  }
  if (state.filters.status !== "all") {
    params.set("status", state.filters.status);
  }
  if (state.filters.format !== "all") {
    params.set("format", state.filters.format);
  }
  if (state.filters.patch !== "all") {
    params.set("patch", state.filters.patch);
  }
  if (state.filters.onlyWithSlots) {
    params.set("onlyWithSlots", "true");
  }
  if (state.filters.onlyVerified) {
    params.set("onlyVerified", "true");
  }
  if (state.filters.sortBy !== "featured") {
    params.set("sortBy", state.filters.sortBy);
  }
  if (state.page > 1) {
    params.set("page", String(state.page));
  }
  if (state.pageSize !== DEFAULT_FEDERATION_PAGE_SIZE) {
    params.set("limit", String(state.pageSize));
  }
  return params;
}

export interface MatchReportingBadgeItem {
  id: "detail_level" | "screenshots" | "ratings";
  label: string;
  tone: "primary" | "secondary" | "quaternary" | "neutral";
}

// Regra: MAT-RPT-01 (Adendo A02/A18) — badges compactos automáticos derivados de Season.operationsConfig
export function getMatchReportingCardBadges(
  summary: MatchReportingPublicSummary | null | undefined,
): MatchReportingBadgeItem[] {
  if (!summary) return [];

  const badges: MatchReportingBadgeItem[] = [];

  if (summary.resultDetailLevel === "full_with_cards") {
    badges.push({
      id: "detail_level",
      label: "Súmula Completa",
      tone: "primary",
    });
  } else if (summary.resultDetailLevel === "score_and_scorers") {
    badges.push({
      id: "detail_level",
      label: "Placar + Gols",
      tone: "secondary",
    });
  } else {
    badges.push({
      id: "detail_level",
      label: "Só Placar",
      tone: "neutral",
    });
  }

  if (summary.requireScoreScreenshot) {
    badges.push({
      id: "screenshots",
      label: "Prints Obrigatórios",
      tone: "quaternary",
    });
  }

  if (
    summary.resultDetailLevel === "full_with_cards" &&
    summary.playerRatingsMode !== "off"
  ) {
    badges.push({
      id: "ratings",
      label: "Notas PES 6",
      tone: "secondary",
    });
  }

  return badges;
}

export interface MatchReportingModalSummary {
  detailLevelLabel: string;
  detailLevelDescription: string;
  ratingsLabel: string;
  technicalStatsLabel: string;
  screenshotPolicyLabel: string;
  screensUsed: string[];
  registerModeLabel: string;
  approvalModeLabel: string;
  expireActionLabel: string;
}

// Regra: MAT-RPT-01, MAT-PRZ-01 (Adendo A02/A18) — detalhamento pré-ingresso no Modal do Explorar
export function getMatchReportingModalSummary(
  summary: MatchReportingPublicSummary,
): MatchReportingModalSummary {
  const detailLevelLabel =
    summary.resultDetailLevel === "full_with_cards"
      ? "Súmula Completa (Recomendado)"
      : summary.resultDetailLevel === "score_and_scorers"
        ? "Placar + Marcadores"
        : "Só Placar";

  const detailLevelDescription =
    summary.resultDetailLevel === "full_with_cards"
      ? "Registra placar, gols, assistências, cartões amarelos/vermelhos e craque da partida (MOTM)."
      : summary.resultDetailLevel === "score_and_scorers"
        ? "Registra placar e autores dos gols (incl. gols contra), sem cartões, assistências ou notas."
        : "Registra apenas o placar final da partida (e pênaltis em mata-mata).";

  const ratingsLabel =
    summary.resultDetailLevel !== "full_with_cards" ||
    summary.playerRatingsMode === "off"
      ? "Desligado"
      : summary.playerRatingsMode === "required"
        ? "Obrigatório (Notas 1.0–10.0 & Participação)"
        : "Opcional (Notas 1.0–10.0 & Participação)";

  const technicalStatsLabel = summary.technicalStatsEnabled
    ? "Ativo (opcional — posse, finalizações, chutes no gol, faltas e escanteios)"
    : "Desativado";

  const screenshotPolicyLabel = summary.requireScoreScreenshot
    ? "Prints obrigatórios nas súmulas e solicitações de W.O. (extração assistida por IA PES 6)."
    : "Prints opcionais (disponíveis como apoio de IA ou prova em caso de conflito/arbitragem).";

  const screensUsed: string[] = [];
  if (summary.resultDetailLevel === "score_only") {
    screensUsed.push("Tela de Resultado / Placar (PES 6)");
  } else if (summary.resultDetailLevel === "score_and_scorers") {
    screensUsed.push("Detalhes da Partida (Placar e Marcadores)");
  } else {
    screensUsed.push("Detalhes da Partida (Placar, Gols e Cartões)");
    screensUsed.push("Estatísticas Individuais (Assistências)");
    if (summary.playerRatingsMode !== "off") {
      screensUsed.push("Avaliação Individual Mandante/Visitante (L1/R1)");
    }
  }
  if (summary.technicalStatsEnabled) {
    screensUsed.push("Estatísticas da Partida (Layer 2 opcional)");
  }

  const registerModeLabel =
    summary.registerMode === "admin"
      ? "Somente Organização (Owner/Admin)"
      : summary.registerMode === "winner"
        ? "Técnico vencedor (ou mandante no empate)"
        : "Qualquer um dos dois técnicos";

  const approvalModeLabel =
    summary.approvalMode === "manual"
      ? "Revisão manual pela administração"
      : summary.autoConfirmMatchingScore
        ? `Automática em ${summary.autoApprovalHours}h (homologação imediata se ambos concordarem)`
        : `Automática em ${summary.autoApprovalHours}h sem contestação`;

  const expireBase =
    summary.expireAction === "auto_wo"
      ? "W.O. automático após carência"
      : summary.expireAction === "extend_once"
        ? "Prorrogação única automática"
        : summary.expireAction === "mark_not_played"
          ? "Marcar como não disputado"
          : "Notificar administração";

  const expireActionLabel =
    summary.postRoundGraceHours === 0
      ? `${expireBase} (sem carência pós-rodada)`
      : `${expireBase} (carência de ${summary.postRoundGraceHours}h pós-rodada)`;

  return {
    detailLevelLabel,
    detailLevelDescription,
    ratingsLabel,
    technicalStatsLabel,
    screenshotPolicyLabel,
    screensUsed,
    registerModeLabel,
    approvalModeLabel,
    expireActionLabel,
  };
}

export function extractFederationFilterOptions(
  federations: readonly Federation[],
): FederationFilterOptions {
  const formatSet = new Set<string>();
  const patchSet = new Set<string>();

  for (const federation of federations) {
    const trimmedFormat = federation.format?.trim();
    if (trimmedFormat) {
      formatSet.add(trimmedFormat);
    }

    const trimmedPatch = federation.patch?.trim();
    if (trimmedPatch) {
      patchSet.add(trimmedPatch);
    }
  }

  const localeCompare = (a: string, b: string) =>
    a.localeCompare(b, "pt-BR", { sensitivity: "base" });

  return {
    formats: Array.from(formatSet).sort(localeCompare),
    patches: Array.from(patchSet).sort(localeCompare),
  };
}

function matchesSearchQuery(
  federation: Federation,
  normalizedQuery: string,
): boolean {
  if (!normalizedQuery) {
    return true;
  }

  const searchableSegments: string[] = [
    federation.name,
    federation.description,
    federation.format ?? "",
    federation.patch ?? "",
    federation.details?.organizer ?? "",
    federation.details?.seasonLabel ?? "",
    federation.details?.economyModel ?? "",
  ];

  if (federation.details?.competitions) {
    for (const competition of federation.details.competitions) {
      searchableSegments.push(competition.name);
    }
  }

  return searchableSegments.some((segment) =>
    normalizeSearchText(segment).includes(normalizedQuery),
  );
}

function parseEstablishedYear(established: string): number {
  const parsed = Number.parseInt(established.trim(), 10);
  return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
}

function getAvailableSlotsScore(federation: Federation): number {
  const effectiveStatus = getEffectiveFederationStatus(federation);
  if (effectiveStatus === "closed") {
    return -1;
  }
  return getFederationOccupancy(federation.participants).remaining;
}

function compareByName(a: Federation, b: Federation): number {
  return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
}

export function filterAndSortFederations(
  federations: readonly Federation[],
  filters: FederationFilterState,
): Federation[] {
  const normalizedQuery = normalizeSearchText(filters.search);

  const filtered = federations.filter((federation) => {
    const effectiveStatus = getEffectiveFederationStatus(federation);

    if (filters.status !== "all" && effectiveStatus !== filters.status) {
      return false;
    }

    if (
      filters.format !== "all" &&
      (federation.format?.trim() ?? "") !== filters.format
    ) {
      return false;
    }

    if (
      filters.patch !== "all" &&
      (federation.patch?.trim() ?? "") !== filters.patch
    ) {
      return false;
    }

    if (filters.onlyWithSlots) {
      const occupancy = getFederationOccupancy(federation.participants);
      if (effectiveStatus === "closed" || occupancy.remaining <= 0) {
        return false;
      }
    }

    if (filters.onlyVerified && !federation.verified) {
      return false;
    }

    return matchesSearchQuery(federation, normalizedQuery);
  });

  const { sortBy } = filters;

  if (sortBy === "featured") {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case "most_slots": {
        const diff = getAvailableSlotsScore(b) - getAvailableSlotsScore(a);
        return diff !== 0 ? diff : compareByName(a, b);
      }
      case "most_participants": {
        const diff =
          getFederationOccupancy(b.participants).current -
          getFederationOccupancy(a.participants).current;
        return diff !== 0 ? diff : compareByName(a, b);
      }
      case "oldest": {
        const diff =
          parseEstablishedYear(a.established) -
          parseEstablishedYear(b.established);
        return diff !== 0 ? diff : compareByName(a, b);
      }
      case "name_asc":
        return compareByName(a, b);
    }
  });
}

export function countActiveFederationFilters(
  filters: FederationFilterState,
): number {
  let count = 0;

  if (filters.search.trim().length > 0) {
    count += 1;
  }
  if (filters.status !== "all") {
    count += 1;
  }
  if (filters.format !== "all") {
    count += 1;
  }
  if (filters.patch !== "all") {
    count += 1;
  }
  if (filters.onlyWithSlots) {
    count += 1;
  }
  if (filters.onlyVerified) {
    count += 1;
  }

  return count;
}

export function paginateItems<T>(
  items: readonly T[],
  requestedPage: number,
  requestedPageSize: number,
): PaginatedResult<T> {
  const safePageSize =
    Number.isFinite(requestedPageSize) && requestedPageSize >= 1
      ? Math.floor(requestedPageSize)
      : DEFAULT_FEDERATION_PAGE_SIZE;

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const normalizedPage = Number.isFinite(requestedPage)
    ? Math.floor(requestedPage)
    : 1;
  const currentPage = Math.min(Math.max(1, normalizedPage), totalPages);

  if (totalItems === 0) {
    return {
      items: [],
      currentPage: 1,
      pageSize: safePageSize,
      totalItems: 0,
      totalPages: 1,
      startItem: 0,
      endItem: 0,
      hasPreviousPage: false,
      hasNextPage: false,
    };
  }

  const startIndex = (currentPage - 1) * safePageSize;
  const sliced = items.slice(startIndex, startIndex + safePageSize);

  return {
    items: sliced,
    currentPage,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    startItem: startIndex + 1,
    endItem: startIndex + sliced.length,
    hasPreviousPage: currentPage > 1,
    hasNextPage: currentPage < totalPages,
  };
}

export function getPaginationRange(
  currentPage: number,
  totalPages: number,
): PaginationToken[] {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  const safeCurrent = Math.min(Math.max(1, Math.floor(currentPage)), safeTotal);

  if (safeTotal <= 7) {
    return Array.from({ length: safeTotal }, (_, index) => index + 1);
  }

  if (safeCurrent <= 4) {
    return [1, 2, 3, 4, 5, "ellipsis-right", safeTotal];
  }

  if (safeCurrent >= safeTotal - 3) {
    return [
      1,
      "ellipsis-left",
      safeTotal - 4,
      safeTotal - 3,
      safeTotal - 2,
      safeTotal - 1,
      safeTotal,
    ];
  }

  return [
    1,
    "ellipsis-left",
    safeCurrent - 1,
    safeCurrent,
    safeCurrent + 1,
    "ellipsis-right",
    safeTotal,
  ];
}

export function getNextCarouselIndex(
  currentIndex: number,
  total: number,
  delta: number,
): number {
  if (total <= 0) {
    return 0;
  }

  const normalizedCurrent = ((Math.floor(currentIndex) % total) + total) % total;
  return (((normalizedCurrent + Math.trunc(delta)) % total) + total) % total;
}
