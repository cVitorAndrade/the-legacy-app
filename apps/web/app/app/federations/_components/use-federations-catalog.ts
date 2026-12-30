"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import type { PublicFederationsCatalogApiResponse } from "../../../../types/federation-catalog";
import {
  DEFAULT_FEDERATION_FILTERS,
  buildCatalogUrlSearchParams,
  countActiveFederationFilters,
  extractFederationFilterOptions,
  type FederationFilterOptions,
  type FederationFilterState,
  type PaginatedResult,
} from "./federation-catalog-utils";
import type { Federation } from "./federation-types";

export interface UseFederationsCatalogOptions {
  initialCatalog: PublicFederationsCatalogApiResponse | null;
  initialFilters: FederationFilterState;
  initialPage: number;
  initialPageSize: number;
}

const SEARCH_DEBOUNCE_MS = 280;

// Regra: A02-10, A02-15, estados-de-interface — filtros/ordenação/paginação server-side sincronizados na URL
export function useFederationsCatalog({
  initialCatalog,
  initialFilters,
  initialPage,
  initialPageSize,
}: UseFederationsCatalogOptions) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const [searchDraft, setSearchDraft] = useState(initialFilters.search);
  const [selectedFederationId, setSelectedFederationId] = useState<
    string | null
  >(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPushedSearchRef = useRef(initialFilters.search.trim());

  // Só sincroniza a partir da URL quando houve mudança externa (ex.: voltar/avançar do navegador ou reset),
  // evitando apagar o espaço final ou atropelar digitação em andamento durante uma resposta RSC anterior.
  useEffect(() => {
    const normalizedIncoming = initialFilters.search.trim();
    if (normalizedIncoming !== lastPushedSearchRef.current) {
      lastPushedSearchRef.current = normalizedIncoming;
      setSearchDraft(initialFilters.search);
    }
  }, [initialFilters.search]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const federations = useMemo(
    () => initialCatalog?.federations ?? [],
    [initialCatalog],
  );

  const filters = useMemo<FederationFilterState>(
    () => ({
      ...initialFilters,
      search: searchDraft,
    }),
    [initialFilters, searchDraft],
  );

  const filterOptions = useMemo<FederationFilterOptions>(() => {
    if (
      initialCatalog?.filterOptions &&
      (initialCatalog.filterOptions.formats.length > 0 ||
        initialCatalog.filterOptions.patches.length > 0)
    ) {
      return initialCatalog.filterOptions;
    }
    return extractFederationFilterOptions(federations);
  }, [initialCatalog, federations]);

  const activeFilterCount = useMemo(
    () => countActiveFederationFilters(filters),
    [filters],
  );

  const pagination = useMemo<PaginatedResult<Federation>>(() => {
    const meta = initialCatalog?.pagination;
    if (meta) {
      return {
        items: federations,
        currentPage: meta.page,
        pageSize: meta.limit,
        totalItems: meta.totalItems,
        totalPages: meta.totalPages,
        startItem: meta.startItem,
        endItem: meta.endItem,
        hasPreviousPage: meta.hasPreviousPage,
        hasNextPage: meta.hasNextPage,
      };
    }

    return {
      items: federations,
      currentPage: initialPage,
      pageSize: initialPageSize,
      totalItems: federations.length,
      totalPages: 1,
      startItem: federations.length === 0 ? 0 : 1,
      endItem: federations.length,
      hasPreviousPage: false,
      hasNextPage: false,
    };
  }, [initialCatalog, federations, initialPage, initialPageSize]);

  const totalCatalogCount =
    initialCatalog?.totalCatalogCount ?? pagination.totalItems;

  const selectedFederation = useMemo(() => {
    if (selectedFederationId === null) {
      return null;
    }
    return (
      federations.find((item) => item.id === selectedFederationId) ?? null
    );
  }, [federations, selectedFederationId]);

  const pushUrlState = useCallback(
    (next: {
      filters: FederationFilterState;
      page: number;
      pageSize: number;
    }) => {
      lastPushedSearchRef.current = next.filters.search.trim();
      const qs = buildCatalogUrlSearchParams(next).toString();
      const target = qs ? `${pathname}?${qs}` : pathname;
      startTransition(() => {
        router.replace(target, { scroll: false });
      });
    },
    [pathname, router],
  );

  const updateFilter = useCallback(
    <K extends keyof FederationFilterState>(
      key: K,
      value: FederationFilterState[K],
    ) => {
      if (key === "search") {
        const nextSearch = String(value);
        setSearchDraft(nextSearch);
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }
        debounceTimerRef.current = setTimeout(() => {
          pushUrlState({
            filters: { ...initialFilters, search: nextSearch },
            page: 1,
            pageSize: initialPageSize,
          });
        }, SEARCH_DEBOUNCE_MS);
        return;
      }

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      pushUrlState({
        filters: { ...filters, [key]: value },
        page: 1,
        pageSize: initialPageSize,
      });
    },
    [filters, initialFilters, initialPageSize, pushUrlState],
  );

  const applyFilterPreset = useCallback(
    (preset: Partial<FederationFilterState>) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      const nextFilters: FederationFilterState = {
        ...DEFAULT_FEDERATION_FILTERS,
        ...preset,
      };
      setSearchDraft(nextFilters.search);
      pushUrlState({
        filters: nextFilters,
        page: 1,
        pageSize: initialPageSize,
      });
    },
    [initialPageSize, pushUrlState],
  );

  const resetFilters = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setSearchDraft("");
    pushUrlState({
      filters: DEFAULT_FEDERATION_FILTERS,
      page: 1,
      pageSize: initialPageSize,
    });
  }, [initialPageSize, pushUrlState]);

  const setPage = useCallback(
    (nextPage: number) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      pushUrlState({
        filters,
        page: nextPage,
        pageSize: initialPageSize,
      });
    },
    [filters, initialPageSize, pushUrlState],
  );

  const setPageSize = useCallback(
    (nextPageSize: number) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      pushUrlState({
        filters,
        page: 1,
        pageSize: nextPageSize,
      });
    },
    [filters, pushUrlState],
  );

  const retryCatalog = useCallback(() => {
    startTransition(() => {
      router.refresh();
    });
  }, [router]);

  const openFederationDetails = useCallback((federation: Federation) => {
    setSelectedFederationId(federation.id);
    setIsModalOpen(true);
  }, []);

  const openFederationById = useCallback(
    (federationId: string) => {
      const exists = federations.some((item) => item.id === federationId);
      if (!exists) {
        return;
      }
      setSelectedFederationId(federationId);
      setIsModalOpen(true);
    },
    [federations],
  );

  return {
    filters,
    filterOptions,
    totalCatalogCount,
    filteredCount: pagination.totalItems,
    activeFilterCount,
    pagination,
    isPending,
    selectedFederation,
    isModalOpen: isModalOpen && selectedFederation !== null,
    setIsModalOpen,
    updateFilter,
    applyFilterPreset,
    resetFilters,
    setPage,
    setPageSize,
    retryCatalog,
    openFederationDetails,
    openFederationById,
  };
}
