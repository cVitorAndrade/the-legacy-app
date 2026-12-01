import {
  getEffectiveFederationStatus,
  getFederationOccupancy,
  type Federation,
  type FederationEffectiveStatus,
} from "./federation-types";

export type FederationSortOption =
  | "featured"
  | "most_slots"
  | "most_participants"
  | "oldest"
  | "name_asc";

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
export const DEFAULT_FEDERATION_PAGE_SIZE = 6;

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

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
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
