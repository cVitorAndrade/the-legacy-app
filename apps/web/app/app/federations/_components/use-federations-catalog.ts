"use client";

import { useCallback, useMemo, useState } from "react";
import {
  DEFAULT_FEDERATION_FILTERS,
  DEFAULT_FEDERATION_PAGE_SIZE,
  countActiveFederationFilters,
  extractFederationFilterOptions,
  filterAndSortFederations,
  paginateItems,
  type FederationFilterState,
} from "./federation-catalog-utils";
import type { Federation } from "./federation-types";

export function useFederationsCatalog(federations: readonly Federation[]) {
  const [filters, setFilters] = useState<FederationFilterState>(
    DEFAULT_FEDERATION_FILTERS,
  );
  const [page, setPageState] = useState(1);
  const [pageSize, setPageSizeState] = useState(DEFAULT_FEDERATION_PAGE_SIZE);
  const [selectedFederationId, setSelectedFederationId] = useState<
    string | null
  >(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const filterOptions = useMemo(
    () => extractFederationFilterOptions(federations),
    [federations],
  );

  const filteredFederations = useMemo(
    () => filterAndSortFederations(federations, filters),
    [federations, filters],
  );

  const activeFilterCount = useMemo(
    () => countActiveFederationFilters(filters),
    [filters],
  );

  const pagination = useMemo(
    () => paginateItems(filteredFederations, page, pageSize),
    [filteredFederations, page, pageSize],
  );

  const selectedFederation = useMemo(() => {
    if (selectedFederationId === null) {
      return null;
    }
    return (
      federations.find((item) => item.id === selectedFederationId) ?? null
    );
  }, [federations, selectedFederationId]);

  const updateFilter = useCallback(
    <K extends keyof FederationFilterState>(
      key: K,
      value: FederationFilterState[K],
    ) => {
      setFilters((current) => ({ ...current, [key]: value }));
      setPageState(1);
    },
    [],
  );

  const applyFilterPreset = useCallback(
    (preset: Partial<FederationFilterState>) => {
      setFilters({
        ...DEFAULT_FEDERATION_FILTERS,
        ...preset,
      });
      setPageState(1);
    },
    [],
  );

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FEDERATION_FILTERS);
    setPageState(1);
  }, []);

  const setPage = useCallback((nextPage: number) => {
    setPageState(nextPage);
  }, []);

  const setPageSize = useCallback((nextPageSize: number) => {
    setPageSizeState(nextPageSize);
    setPageState(1);
  }, []);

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
    filteredFederations,
    activeFilterCount,
    pagination,
    selectedFederation,
    isModalOpen: isModalOpen && selectedFederation !== null,
    setIsModalOpen,
    updateFilter,
    applyFilterPreset,
    resetFilters,
    setPage,
    setPageSize,
    openFederationDetails,
    openFederationById,
  };
}
