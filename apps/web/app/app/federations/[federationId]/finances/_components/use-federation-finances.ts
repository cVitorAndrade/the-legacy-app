"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  DEFAULT_FEDERATION_TIMEZONE,
  FINANCE_DEFAULT_LEDGER_PAGE_LIMIT,
  FINANCE_MAX_LEDGER_SEARCH_LENGTH,
  LEDGER_CATEGORY_GROUPS,
  MAX_OVR,
  MIN_OVR,
} from "@repo/contracts";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import {
  billPayrollRoundClient,
  exportClubFinanceLedgerCsvClient,
  extractFinanceApiError,
  getClubFinanceLedgerClient,
  getFederationFinancesOverviewClient,
  mapApiLedgerToBalanceSummary,
  mapApiLedgerToClubFinanceState,
  mapApiOverviewClubsToLeagueRows,
  mapApiPayrollToClubPayrollSummary,
  postAdminAdjustmentClient,
  reconcileClubAccountClient,
  reverseLedgerEntryClient,
  type BillPayrollRoundApiResponse,
  type ClubFinanceLedgerApiResponse,
  type FederationFinancesOverviewApiResponse,
  type FinanceDivisionApi,
  type FinanceSeasonOptionApi,
  type LeagueClubFinanceRowApi,
  type ReconcileClubAccountApiResponse,
} from "../../../../../../lib/finances.api";
import { useAuthStore } from "../../../../../../store/auth.store";
import type {
  AllowedAdminAdjustmentCategory,
  CupProjectionStage,
  FinanceRole,
} from "../../../../../../types/finances";
import {
  computeCashflowTimeline,
  computeCategoryBreakdown,
  computeFinanceHealthAlerts,
  computeSeasonProjection,
  isFinanceViewTab,
  simulateTransferImpact,
  type CategoryBreakdownItem,
  type ClubFinanceState,
  type ClubPayrollSummary,
  type DepartureActionType,
  type FederationFinancePolicy,
  type FinanceHealthAlert,
  type FinanceViewTab,
  type FinancialLedgerEntry,
  type LeagueClubFinanceRow,
  type LedgerBalanceSummary,
  type LedgerCategoryGroup,
  type LedgerDirection,
  type ProjectionScenarioId,
  type RoundCashflowPoint,
  type SeasonProjectionResult,
  type TransferAcquisitionType,
  type TransferSimulationResult,
} from "./finance-engine";

export type LedgerDirectionFilter = "all" | LedgerDirection;
export type LedgerGroupFilter = "all" | LedgerCategoryGroup;
export type PayrollBillingScope = "single_club" | "division" | "all_active";

export interface FinanceFeedbackBanner {
  id: number;
  tone: "primary" | "secondary" | "tertiary" | "quaternary";
  message: string;
}

export interface FinanceAsyncActionOutcome {
  ok: boolean;
  code?: string | null;
  message: string;
  idempotentHit?: boolean;
}

export interface ActiveInspectedClubInfo {
  id: string;
  name: string;
  abbreviation: string;
  logoUrl: string;
  divisionId: string;
  divisionName: string;
  divisionLevel: number;
  isEconomyFrozen: boolean;
  managerName: string | null;
  managerUsername: string | null;
}

const LEDGER_PAGE_SIZE = FINANCE_DEFAULT_LEDGER_PAGE_LIMIT;
const LEDGER_SEARCH_DEBOUNCE_MS = 300;
const VALID_LEDGER_GROUPS = new Set<string>(LEDGER_CATEGORY_GROUPS);

function parseUrlDirectionFilter(raw: string | null): LedgerDirectionFilter {
  if (raw === "credit" || raw === "debit") return raw;
  return "all";
}

function parseUrlGroupFilter(raw: string | null): LedgerGroupFilter {
  if (raw && VALID_LEDGER_GROUPS.has(raw)) {
    return raw as LedgerCategoryGroup;
  }
  return "all";
}

function parseUrlRoundFilter(raw: string | null): string {
  if (raw && /^\d+$/.test(raw)) return raw;
  return "all";
}

export interface UseFederationFinancesState {
  isLoadingOverview: boolean;
  isLoadingLedger: boolean;
  isLoadingMoreEntries: boolean;
  isExportingCsv: boolean;
  isMutating: boolean;
  overviewError: string | null;
  overviewErrorCode: string | null;
  ledgerError: string | null;
  ledgerErrorCode: string | null;
  ledgerFilterError: string | null;
  ledgerFilterErrorCode: string | null;
  overview: FederationFinancesOverviewApiResponse | null;
  federationTimezone: string;
  seasons: FinanceSeasonOptionApi[];
  selectedSeasonId: string | null;
  selectedSeasonStatus: string | null;
  isSeasonFinished: boolean;
  setSelectedSeasonId: (seasonId: string | null) => void;
  activeDivision: FinanceDivisionApi | null;
  inspectableClubs: LeagueClubFinanceRowApi[];
  selectedClubId: string | null;
  setSelectedClubId: (clubId: string) => void;
  clearSelectedClub: () => void;
  activeClub: ActiveInspectedClubInfo | null;
  isViewingOwnClub: boolean;
  isViewingOtherClub: boolean;
  isRosterMasked: boolean;
  participatedInSeason: boolean;
  policy: FederationFinancePolicy | null;
  isDraftLocked: boolean;
  canWriteTreasury: boolean;
  canInspectAllClubs: boolean;
  isEconomyFrozen: boolean;
  viewerRole: FinanceRole;
  viewerClubId: string | null;
  financeState: ClubFinanceState | null;
  recentEntries: FinancialLedgerEntry[];
  balances: LedgerBalanceSummary | null;
  payroll: ClubPayrollSummary | null;
  cashflowTimeline: RoundCashflowPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  healthAlerts: FinanceHealthAlert[];
  leagueFinanceRows: LeagueClubFinanceRow[];
  lastReconciliation: ReconcileClubAccountApiResponse | null;
  activeTab: FinanceViewTab;
  setActiveTab: (tab: FinanceViewTab) => void;
  // Filtros e paginação do Ledger (server-side)
  ledgerSearch: string;
  setLedgerSearch: (value: string) => void;
  ledgerDirectionFilter: LedgerDirectionFilter;
  setLedgerDirectionFilter: (value: LedgerDirectionFilter) => void;
  ledgerGroupFilter: LedgerGroupFilter;
  setLedgerGroupFilter: (value: LedgerGroupFilter) => void;
  ledgerRoundFilter: string;
  setLedgerRoundFilter: (value: string) => void;
  hasActiveLedgerFilters: boolean;
  resetLedgerFilters: () => void;
  availableLedgerRounds: number[];
  filteredLedgerEntries: FinancialLedgerEntry[];
  totalFilteredCount: number;
  hasMoreEntries: boolean;
  handleLoadMoreEntries: () => Promise<void>;
  // Sheet de detalhes do lançamento
  inspectedEntry: FinancialLedgerEntry | null;
  openEntryInspector: (entryId: string) => void;
  closeEntryInspector: () => void;
  // Projeção de temporada
  projectionScenario: ProjectionScenarioId;
  setProjectionScenario: (scenario: ProjectionScenarioId) => void;
  projectedFinalPosition: number;
  setProjectedFinalPosition: (pos: number) => void;
  divisionClubsCount: number;
  projectedCupStagesByCupId: Record<string, CupProjectionStage>;
  setProjectedCupStageForCup: (
    cupId: string,
    stage: CupProjectionStage,
  ) => void;
  seasonProjection: SeasonProjectionResult | null;
  // Simulador de transferências "E se?"
  simIncludeIncomingPlayer: boolean;
  setSimIncludeIncomingPlayer: (include: boolean) => void;
  simPurchasePrice: number;
  setSimPurchasePrice: (amount: number) => void;
  simTargetOverall: number;
  setSimTargetOverall: (ovr: number) => void;
  simAcquisitionType: TransferAcquisitionType;
  setSimAcquisitionType: (type: TransferAcquisitionType) => void;
  simDepartingIds: string[];
  simDepartureActionById: Record<string, DepartureActionType>;
  simCustomSalePriceById: Record<string, number>;
  toggleSimDepartingPlayer: (playerId: string) => void;
  setSimDepartureAction: (playerId: string, action: DepartureActionType) => void;
  setSimCustomSalePrice: (playerId: string, price: number) => void;
  resetTransferSimulator: () => void;
  transferSimulation: TransferSimulationResult | null;
  // Modais de Tesouraria (owner/admin)
  isAdjustmentDialogOpen: boolean;
  setAdjustmentDialogOpen: (open: boolean) => void;
  isPayrollDialogOpen: boolean;
  setPayrollDialogOpen: (open: boolean) => void;
  // Mutações assíncronas reais na API
  handlePostAdminAdjustment: (params: {
    direction: LedgerDirection;
    category: AllowedAdminAdjustmentCategory;
    amount: number;
    description: string;
    causeRef?: string;
    counterpartyLabel?: string;
    idempotencyKey: string;
  }) => Promise<FinanceAsyncActionOutcome>;
  handleReverseEntry: (
    targetEntryId: string,
    reason: string,
    idempotencyKey?: string,
  ) => Promise<FinanceAsyncActionOutcome>;
  handleBillPayrollRound: (params: {
    roundNumber: number;
    scope: PayrollBillingScope;
    divisionCompetitionId?: string;
    idempotencyKey?: string;
  }) => Promise<
    FinanceAsyncActionOutcome & { data?: BillPayrollRoundApiResponse }
  >;
  handleReconcileAccount: (repair?: boolean) => Promise<void>;
  handleReload: () => void;
  handleExportCsv: () => Promise<void>;
  // Feedback acessível
  feedback: FinanceFeedbackBanner | null;
  dismissFeedback: () => void;
}

export function useFederationFinances(params: {
  federationId: string;
}): UseFederationFinancesState {
  const { federationId } = params;

  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isAuthHydrated = useAuthStore((s) => s.isHydrated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const { refreshMemberships } = useActiveFederation();

  const searchParamsKey = searchParams.toString();
  const liveQueryTab = searchParams.get("tab");
  const liveQueryClubId = searchParams.get("club");
  const liveQuerySeasonId = searchParams.get("season");
  const liveQuerySearch = (searchParams.get("q") ?? "").slice(
    0,
    FINANCE_MAX_LEDGER_SEARCH_LENGTH,
  );
  const liveQueryDirection = parseUrlDirectionFilter(searchParams.get("dir"));
  const liveQueryGroup = parseUrlGroupFilter(searchParams.get("group"));
  const liveQueryRound = parseUrlRoundFilter(searchParams.get("round"));

  const isMountedRef = useRef(true);
  const overviewSeqRef = useRef(0);
  const ledgerSeqRef = useRef(0);
  const recentSeqRef = useRef(0);
  const loadedLedgerContextRef = useRef<string | null>(null);
  const recentEntriesContextRef = useRef<string | null>(null);
  const isMutatingRef = useRef(false);
  const isExportingCsvRef = useRef(false);
  const feedbackSeqRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [overview, setOverview] =
    useState<FederationFinancesOverviewApiResponse | null>(null);
  const [isLoadingOverview, setIsLoadingOverview] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [overviewErrorCode, setOverviewErrorCode] = useState<string | null>(
    null,
  );

  const [clubLedger, setClubLedger] =
    useState<ClubFinanceLedgerApiResponse | null>(null);
  const [recentEntries, setRecentEntries] = useState<FinancialLedgerEntry[]>(
    [],
  );
  const [isLoadingLedger, setIsLoadingLedger] = useState(false);
  const [isLoadingMoreEntries, setIsLoadingMoreEntries] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [ledgerErrorCode, setLedgerErrorCode] = useState<string | null>(null);
  const [ledgerFilterError, setLedgerFilterError] = useState<string | null>(
    null,
  );
  const [ledgerFilterErrorCode, setLedgerFilterErrorCode] = useState<
    string | null
  >(null);
  const [isMutating, setIsMutating] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Filtros server-side do Extrato / Ledger (hidratados e sincronizados com URL — estados-de-interface.md)
  const [ledgerSearch, setLedgerSearchState] = useState(liveQuerySearch);
  const [debouncedLedgerSearch, setDebouncedLedgerSearch] = useState(
    liveQuerySearch.trim(),
  );
  const [ledgerDirectionFilter, setLedgerDirectionFilterState] =
    useState<LedgerDirectionFilter>(liveQueryDirection);
  const [ledgerGroupFilter, setLedgerGroupFilterState] =
    useState<LedgerGroupFilter>(liveQueryGroup);
  const [ledgerRoundFilter, setLedgerRoundFilterState] =
    useState<string>(liveQueryRound);
  const [inspectedEntryId, setInspectedEntryId] = useState<string | null>(null);

  const latestQueryRef = useRef<string>(searchParamsKey);
  const lastPushedSearchKeyRef = useRef<string | null>(null);

  const updateUrlParams = useCallback(
    (updates: Record<string, string | null>) => {
      const cleanPath = pathname.split(/[?#]/)[0] ?? pathname;
      const query = new URLSearchParams(latestQueryRef.current);
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") {
          query.delete(key);
        } else {
          query.set(key, value);
        }
      }
      const qs = query.toString();
      if (qs === latestQueryRef.current) return;
      latestQueryRef.current = qs;
      lastPushedSearchKeyRef.current = qs;
      router.replace(qs ? `${cleanPath}?${qs}` : cleanPath, { scroll: false });
    },
    [pathname, router],
  );

  // Debounce da busca textual e sincronização opcional com ?q= na URL
  useEffect(() => {
    const trimmed = ledgerSearch.trim();
    if (trimmed === "") {
      setDebouncedLedgerSearch("");
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedLedgerSearch(trimmed);
    }, LEDGER_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [ledgerSearch]);

  const setLedgerSearch = useCallback(
    (value: string) => {
      const bounded = value.slice(0, FINANCE_MAX_LEDGER_SEARCH_LENGTH);
      setLedgerSearchState(bounded);
      setLedgerFilterError(null);
      setLedgerFilterErrorCode(null);
      if (
        bounded.trim() === "" &&
        (new URLSearchParams(latestQueryRef.current).get("q") ?? "") !== ""
      ) {
        updateUrlParams({ q: null });
      }
    },
    [updateUrlParams],
  );

  useEffect(() => {
    const currentUrlQ = (
      new URLSearchParams(latestQueryRef.current).get("q") ?? ""
    ).trim();
    if (debouncedLedgerSearch !== currentUrlQ) {
      updateUrlParams({ q: debouncedLedgerSearch || null });
    }
  }, [debouncedLedgerSearch, updateUrlParams]);

  const setLedgerDirectionFilter = useCallback(
    (value: LedgerDirectionFilter) => {
      setLedgerDirectionFilterState(value);
      setLedgerFilterError(null);
      setLedgerFilterErrorCode(null);
      updateUrlParams({ dir: value === "all" ? null : value });
    },
    [updateUrlParams],
  );

  const setLedgerGroupFilter = useCallback(
    (value: LedgerGroupFilter) => {
      setLedgerGroupFilterState(value);
      setLedgerFilterError(null);
      setLedgerFilterErrorCode(null);
      updateUrlParams({ group: value === "all" ? null : value });
    },
    [updateUrlParams],
  );

  const setLedgerRoundFilter = useCallback(
    (value: string) => {
      setLedgerRoundFilterState(value);
      setLedgerFilterError(null);
      setLedgerFilterErrorCode(null);
      updateUrlParams({ round: value === "all" ? null : value });
    },
    [updateUrlParams],
  );

  // Estado da Projeção de Temporada
  const [projectionScenario, setProjectionScenario] =
    useState<ProjectionScenarioId>("current_pace");
  const [positionOverride, setPositionOverride] = useState<{
    clubId: string;
    position: number;
  } | null>(null);
  const [projectedCupStagesByCupId, setProjectedCupStagesByCupId] = useState<
    Record<string, CupProjectionStage>
  >({});

  // Simulador "E se?" de Mercado (A15-05: preço inicial em 0 quando tabela OVR desligada / livre)
  const [simIncludeIncomingPlayer, setSimIncludeIncomingPlayer] =
    useState(true);
  const [simPurchasePrice, setSimPurchasePrice] = useState(0);
  const [simTargetOverall, setSimTargetOverall] = useState(85);
  const [simAcquisitionType, setSimAcquisitionType] =
    useState<TransferAcquisitionType>("buy");
  const [simDepartingIds, setSimDepartingIds] = useState<string[]>([]);
  const [simDepartureActionById, setSimDepartureActionById] = useState<
    Record<string, DepartureActionType>
  >({});
  const [simCustomSalePriceById, setSimCustomSalePriceById] = useState<
    Record<string, number>
  >({});

  const resetLedgerFiltersLocal = useCallback(() => {
    setLedgerSearchState("");
    setDebouncedLedgerSearch("");
    setLedgerDirectionFilterState("all");
    setLedgerGroupFilterState("all");
    setLedgerRoundFilterState("all");
    setLedgerFilterError(null);
    setLedgerFilterErrorCode(null);
  }, []);

  const resetLedgerFilters = useCallback(() => {
    resetLedgerFiltersLocal();
    updateUrlParams({ q: null, dir: null, group: null, round: null });
  }, [resetLedgerFiltersLocal, updateUrlParams]);

  const resetTransferSimulator = useCallback(() => {
    setSimIncludeIncomingPlayer(true);
    setSimPurchasePrice(0);
    setSimTargetOverall(85);
    setSimAcquisitionType("buy");
    setSimDepartingIds([]);
    setSimDepartureActionById({});
    setSimCustomSalePriceById({});
  }, []);

  const resetContextScopedState = useCallback(() => {
    resetLedgerFiltersLocal();
    setInspectedEntryId(null);
    resetTransferSimulator();
    setPositionOverride(null);
    setProjectedCupStagesByCupId({});
    setRecentEntries([]);
    recentEntriesContextRef.current = null;
  }, [resetLedgerFiltersLocal, resetTransferSimulator]);

  // Sincronização otimista com URL acoplada ao snapshot `searchParamsKey` (evita prender Back/Forward ou <Link>)
  const [pendingSeason, setPendingSeason] = useState<{
    federationId: string;
    value: string | null;
    atSearchKey: string;
  } | null>(null);
  const [pendingClub, setPendingClub] = useState<{
    federationId: string;
    value: string | null;
    atSearchKey: string;
  } | null>(null);
  const [pendingTab, setPendingTab] = useState<{
    federationId: string;
    tab: FinanceViewTab;
    atSearchKey: string;
  } | null>(null);
  const [lastReconciliation, setLastReconciliation] =
    useState<ReconcileClubAccountApiResponse | null>(null);

  // Limpa estados otimistas e sincroniza filtros em navegação externa (Back/Forward ou <Link>)
  const prevSearchParamsKeyRef = useRef(searchParamsKey);
  useEffect(() => {
    if (prevSearchParamsKeyRef.current === searchParamsKey) return;
    prevSearchParamsKeyRef.current = searchParamsKey;

    const isSelfTriggeredNavigation =
      lastPushedSearchKeyRef.current !== null &&
      searchParamsKey === lastPushedSearchKeyRef.current;

    if (isSelfTriggeredNavigation) {
      lastPushedSearchKeyRef.current = null;
      setPendingSeason(null);
      setPendingClub(null);
      setPendingTab(null);
      return;
    }

    latestQueryRef.current = searchParamsKey;
    lastPushedSearchKeyRef.current = null;
    setPendingSeason(null);
    setPendingClub(null);
    setPendingTab(null);
    setLedgerSearchState(liveQuerySearch);
    setDebouncedLedgerSearch(liveQuerySearch.trim());
    setLedgerDirectionFilterState(liveQueryDirection);
    setLedgerGroupFilterState(liveQueryGroup);
    setLedgerRoundFilterState(liveQueryRound);
  }, [
    searchParamsKey,
    liveQuerySearch,
    liveQueryDirection,
    liveQueryGroup,
    liveQueryRound,
  ]);

  const selectedSeasonId: string | null = useMemo(() => {
    if (
      pendingSeason &&
      pendingSeason.federationId === federationId &&
      pendingSeason.atSearchKey === searchParamsKey
    ) {
      return pendingSeason.value;
    }
    return liveQuerySeasonId ?? null;
  }, [pendingSeason, federationId, searchParamsKey, liveQuerySeasonId]);

  // Carrega overview somente após AuthProvider hidratar sessão (evita refresh duplicado sob IDN-SES-01)
  useEffect(() => {
    if (!isAuthHydrated) return;

    if (!accessToken) {
      setOverview(null);
      setOverviewError(
        "Faça login para acessar a Gestão Financeira desta federação.",
      );
      setOverviewErrorCode("UNAUTHENTICATED");
      setIsLoadingOverview(false);
      return;
    }

    const seq = ++overviewSeqRef.current;
    setIsLoadingOverview(true);
    setOverviewError(null);
    setOverviewErrorCode(null);

    getFederationFinancesOverviewClient(federationId, selectedSeasonId)
      .then((data) => {
        if (!isMountedRef.current || overviewSeqRef.current !== seq) return;
        setOverview(data);
        setIsLoadingOverview(false);
      })
      .catch((error: unknown) => {
        if (!isMountedRef.current || overviewSeqRef.current !== seq) return;
        const parsed = extractFinanceApiError(
          error,
          "Não foi possível carregar o módulo financeiro desta federação.",
        );
        setOverviewError(parsed.message);
        setOverviewErrorCode(parsed.code);
        setOverview(null);
        setIsLoadingOverview(false);
      });
  }, [isAuthHydrated, accessToken, federationId, selectedSeasonId, reloadNonce]);

  const inspectableClubs = useMemo(
    () => (overview?.clubs ?? []).filter((club) => club.canInspect),
    [overview?.clubs],
  );

  const overviewReadyFedId = overview?.federation.id ?? null;
  const defaultInspectClubId = overview?.viewer.defaultInspectClubId ?? null;

  const selectedClubId = useMemo<string | null>(() => {
    if (
      pendingClub &&
      pendingClub.federationId === federationId &&
      pendingClub.atSearchKey === searchParamsKey
    ) {
      return pendingClub.value ?? defaultInspectClubId;
    }
    if (liveQueryClubId && liveQueryClubId.trim().length > 0) {
      return liveQueryClubId.trim();
    }
    return defaultInspectClubId;
  }, [pendingClub, federationId, searchParamsKey, liveQueryClubId, defaultInspectClubId]);

  const setSelectedSeasonId = useCallback(
    (nextSeasonId: string | null) => {
      setPendingSeason({
        federationId,
        value: nextSeasonId,
        atSearchKey: searchParamsKey,
      });
      setLastReconciliation(null);
      resetContextScopedState();
      updateUrlParams({
        season: nextSeasonId,
        q: null,
        dir: null,
        group: null,
        round: null,
      });
    },
    [federationId, searchParamsKey, resetContextScopedState, updateUrlParams],
  );

  const setSelectedClubId = useCallback(
    (nextClubId: string) => {
      setPendingClub({
        federationId,
        value: nextClubId,
        atSearchKey: searchParamsKey,
      });
      setLastReconciliation(null);
      // Regra: A15-11 — resetar filtros do extrato, recibo aberto e simulador ao trocar clube
      resetContextScopedState();
      setClubLedger((prev) => (prev?.club.id === nextClubId ? prev : null));
      updateUrlParams({
        club: nextClubId,
        q: null,
        dir: null,
        group: null,
        round: null,
      });
    },
    [federationId, searchParamsKey, resetContextScopedState, updateUrlParams],
  );

  const clearSelectedClub = useCallback(() => {
    setPendingClub({
      federationId,
      value: null,
      atSearchKey: searchParamsKey,
    });
    setLastReconciliation(null);
    resetContextScopedState();
    setClubLedger(null);
    loadedLedgerContextRef.current = null;
    setLedgerError(null);
    setLedgerErrorCode(null);
    updateUrlParams({
      club: null,
      q: null,
      dir: null,
      group: null,
      round: null,
    });
  }, [federationId, searchParamsKey, resetContextScopedState, updateUrlParams]);

  const parsedRoundFilter = useMemo<number | undefined>(() => {
    if (ledgerRoundFilter === "all") return undefined;
    const parsed = Number.parseInt(ledgerRoundFilter, 10);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : undefined;
  }, [ledgerRoundFilter]);

  const currentServerLedgerFilters = useMemo(
    () => ({
      seasonId: selectedSeasonId,
      direction:
        ledgerDirectionFilter !== "all" ? ledgerDirectionFilter : undefined,
      group: ledgerGroupFilter !== "all" ? ledgerGroupFilter : undefined,
      roundNumber: parsedRoundFilter,
      search: debouncedLedgerSearch || undefined,
    }),
    [
      selectedSeasonId,
      ledgerDirectionFilter,
      ledgerGroupFilter,
      parsedRoundFilter,
      debouncedLedgerSearch,
    ],
  );

  const hasActiveLedgerFilters =
    ledgerSearch.trim() !== "" ||
    ledgerDirectionFilter !== "all" ||
    ledgerGroupFilter !== "all" ||
    ledgerRoundFilter !== "all";

  const hasActiveServerLedgerFilters =
    debouncedLedgerSearch !== "" ||
    ledgerDirectionFilter !== "all" ||
    ledgerGroupFilter !== "all" ||
    parsedRoundFilter !== undefined;

  // Regra: A15-07 / A15-15 — busca livro-razão com filtros server-side (paraleliza quando ?club= já está na URL)
  const canFetchClubLedger =
    isAuthHydrated &&
    Boolean(accessToken) &&
    Boolean(selectedClubId) &&
    (Boolean(overviewReadyFedId) || Boolean(liveQueryClubId?.trim()));

  const ledgerContextKey = selectedClubId
    ? `${federationId}:${selectedSeasonId ?? "all"}:${selectedClubId}`
    : null;

  useEffect(() => {
    if (!isAuthHydrated || !accessToken) {
      return;
    }
    if (!selectedClubId || !ledgerContextKey) {
      setClubLedger(null);
      setRecentEntries([]);
      loadedLedgerContextRef.current = null;
      recentEntriesContextRef.current = null;
      setLedgerError(null);
      setLedgerErrorCode(null);
      setLedgerFilterError(null);
      setLedgerFilterErrorCode(null);
      setIsLoadingLedger(false);
      return;
    }
    if (!canFetchClubLedger) {
      return;
    }

    const seq = ++ledgerSeqRef.current;
    const isSameLoadedContext =
      loadedLedgerContextRef.current === ledgerContextKey;
    setIsLoadingLedger(true);
    setLedgerError(null);
    setLedgerErrorCode(null);
    setLedgerFilterError(null);
    setLedgerFilterErrorCode(null);
    if (!isSameLoadedContext) {
      setClubLedger((prev) => (prev?.club.id === selectedClubId ? prev : null));
    }

    getClubFinanceLedgerClient(federationId, selectedClubId, {
      ...currentServerLedgerFilters,
      limit: LEDGER_PAGE_SIZE,
    })
      .then((data) => {
        if (!isMountedRef.current || ledgerSeqRef.current !== seq) return;
        loadedLedgerContextRef.current = ledgerContextKey;
        setClubLedger(data);
        if (!hasActiveServerLedgerFilters) {
          const mapped = mapApiLedgerToClubFinanceState(data);
          setRecentEntries([...mapped.entries].reverse().slice(0, 6));
          recentEntriesContextRef.current = `${ledgerContextKey}:${reloadNonce}`;
        }
        setIsLoadingLedger(false);
      })
      .catch((error: unknown) => {
        if (!isMountedRef.current || ledgerSeqRef.current !== seq) return;
        const parsed = extractFinanceApiError(
          error,
          "Não foi possível carregar o livro-razão deste clube.",
        );
        if (hasActiveServerLedgerFilters && isSameLoadedContext) {
          setLedgerFilterError(parsed.message);
          setLedgerFilterErrorCode(parsed.code);
        } else {
          loadedLedgerContextRef.current = null;
          setLedgerError(parsed.message);
          setLedgerErrorCode(parsed.code);
          setClubLedger(null);
        }
        setIsLoadingLedger(false);
      });
  }, [
    isAuthHydrated,
    accessToken,
    canFetchClubLedger,
    federationId,
    selectedClubId,
    ledgerContextKey,
    currentServerLedgerFilters,
    hasActiveServerLedgerFilters,
    reloadNonce,
  ]);

  const handleLoadMoreEntries = useCallback(async () => {
    if (
      !clubLedger ||
      clubLedger.nextCursorSequence === null ||
      !selectedClubId ||
      isLoadingMoreEntries
    ) {
      return;
    }

    const seq = ledgerSeqRef.current;
    setIsLoadingMoreEntries(true);
    try {
      const nextPage = await getClubFinanceLedgerClient(
        federationId,
        selectedClubId,
        {
          ...currentServerLedgerFilters,
          limit: LEDGER_PAGE_SIZE,
          cursorSequence: clubLedger.nextCursorSequence,
        },
      );
      if (!isMountedRef.current || ledgerSeqRef.current !== seq) return;

      setClubLedger((prev) => {
        if (!prev || prev.club.id !== nextPage.club.id) return prev;
        const seen = new Set(prev.entries.map((entry) => entry.id));
        const merged = [
          ...prev.entries,
          ...nextPage.entries.filter((entry) => !seen.has(entry.id)),
        ];
        return {
          ...prev,
          entries: merged,
          nextCursorSequence: nextPage.nextCursorSequence,
          totalFilteredCount: nextPage.totalFilteredCount,
        };
      });
    } catch (error: unknown) {
      if (!isMountedRef.current) return;
      const parsed = extractFinanceApiError(
        error,
        "Não foi possível carregar lançamentos anteriores.",
      );
      feedbackSeqRef.current += 1;
      setFeedback({
        id: feedbackSeqRef.current,
        tone: "tertiary",
        message: parsed.message,
      });
    } finally {
      if (isMountedRef.current) {
        setIsLoadingMoreEntries(false);
      }
    }
  }, [
    clubLedger,
    selectedClubId,
    isLoadingMoreEntries,
    federationId,
    currentServerLedgerFilters,
  ]);

  const handleReload = useCallback(() => {
    setReloadNonce((prev) => prev + 1);
  }, []);

  const activeTab: FinanceViewTab = useMemo(() => {
    if (
      pendingTab &&
      pendingTab.federationId === federationId &&
      pendingTab.atSearchKey === searchParamsKey
    ) {
      return pendingTab.tab;
    }
    if (liveQueryTab && isFinanceViewTab(liveQueryTab)) {
      return liveQueryTab;
    }
    return "overview";
  }, [liveQueryTab, pendingTab, federationId, searchParamsKey]);

  const setActiveTab = useCallback(
    (nextTab: FinanceViewTab) => {
      setPendingTab({
        federationId,
        tab: nextTab,
        atSearchKey: searchParamsKey,
      });
      updateUrlParams({ tab: nextTab });
    },
    [federationId, searchParamsKey, updateUrlParams],
  );

  // Garante `recentEntries` não-filtrados na aba Visão Geral mesmo em deep-link com filtros ativos ou pós-mutação
  useEffect(() => {
    if (
      !canFetchClubLedger ||
      !selectedClubId ||
      !ledgerContextKey ||
      activeTab !== "overview" ||
      !hasActiveServerLedgerFilters
    ) {
      return;
    }
    const desiredStamp = `${ledgerContextKey}:${reloadNonce}`;
    if (recentEntriesContextRef.current === desiredStamp) {
      return;
    }
    const seq = ++recentSeqRef.current;
    getClubFinanceLedgerClient(federationId, selectedClubId, {
      seasonId: selectedSeasonId,
      limit: 6,
    })
      .then((data) => {
        if (!isMountedRef.current || recentSeqRef.current !== seq) return;
        const mapped = mapApiLedgerToClubFinanceState(data);
        setRecentEntries([...mapped.entries].reverse().slice(0, 6));
        recentEntriesContextRef.current = desiredStamp;
      })
      .catch(() => {
        // Fallback silencioso: erro principal já é tratado no fetch do ledger
      });
  }, [
    canFetchClubLedger,
    federationId,
    selectedClubId,
    selectedSeasonId,
    ledgerContextKey,
    activeTab,
    hasActiveServerLedgerFilters,
    reloadNonce,
  ]);

  // Projeções de domínio para os gráficos e sub-visões
  const policy = clubLedger?.policy ?? overview?.policy ?? null;
  const federationTimezone =
    overview?.federation.timezone?.trim() || DEFAULT_FEDERATION_TIMEZONE;
  const viewerRole: FinanceRole = overview?.viewer.role ?? "member";
  const viewerClubId = overview?.viewer.clubId ?? null;
  const canWriteTreasury = Boolean(overview?.viewer.canWriteTreasury);
  const canInspectAllClubs = Boolean(overview?.viewer.canInspectAllClubs);
  const selectedSeasonStatus =
    overview?.selectedSeason?.status ?? overview?.activeSeason?.status ?? null;
  const isSeasonFinished = selectedSeasonStatus === "finished";
  const isDraftLocked = Boolean(overview?.selectedSeason?.isLiveDraftPending);

  const activeClub = useMemo<ActiveInspectedClubInfo | null>(() => {
    if (clubLedger && clubLedger.club.id === selectedClubId) {
      return clubLedger.club;
    }
    if (!selectedClubId || !overview) return null;
    const row = overview.clubs.find((item) => item.clubId === selectedClubId);
    if (!row) return null;
    return {
      id: row.clubId,
      name: row.clubName,
      abbreviation: row.abbreviation,
      logoUrl: row.logoUrl,
      divisionId: row.divisionId,
      divisionName: row.divisionName,
      divisionLevel: row.divisionLevel,
      isEconomyFrozen: row.isEconomyFrozen,
      managerName: row.managerName,
      managerUsername: row.managerUsername,
    };
  }, [clubLedger, selectedClubId, overview]);

  const activeDivision = useMemo<FinanceDivisionApi | null>(() => {
    if (!overview?.divisions.length) return null;
    if (activeClub?.divisionId) {
      const matched = overview.divisions.find(
        (div) => div.id === activeClub.divisionId,
      );
      if (matched) return matched;
    }
    return overview.divisions[0] ?? null;
  }, [overview?.divisions, activeClub?.divisionId]);

  const isEconomyFrozen = Boolean(activeClub?.isEconomyFrozen);
  const isViewingOwnClub =
    viewerClubId !== null &&
    activeClub !== null &&
    viewerClubId === activeClub.id;
  const isViewingOtherClub =
    activeClub !== null && viewerClubId !== activeClub.id;
  const isRosterMasked = Boolean(clubLedger?.isRosterMasked);
  const participatedInSeason = clubLedger?.participatedInSeason ?? true;

  const financeState = useMemo<ClubFinanceState | null>(
    () => (clubLedger ? mapApiLedgerToClubFinanceState(clubLedger) : null),
    [clubLedger],
  );

  const balances = useMemo<LedgerBalanceSummary | null>(
    () => (clubLedger ? mapApiLedgerToBalanceSummary(clubLedger) : null),
    [clubLedger],
  );

  const payroll = useMemo<ClubPayrollSummary | null>(
    () =>
      clubLedger ? mapApiPayrollToClubPayrollSummary(clubLedger.payroll) : null,
    [clubLedger],
  );

  // Regra: A15-13 / A15-14 — usa analytics completos do servidor (sem truncamento na 1ª página)
  const cashflowTimeline = useMemo<RoundCashflowPoint[]>(() => {
    if (clubLedger?.cashflowTimeline) {
      return clubLedger.cashflowTimeline;
    }
    return financeState
      ? computeCashflowTimeline(
          financeState.entries,
          balances?.escrowReserved ?? 0,
        )
      : [];
  }, [clubLedger?.cashflowTimeline, financeState, balances?.escrowReserved]);

  const categoryBreakdown = useMemo<CategoryBreakdownItem[]>(() => {
    if (clubLedger?.categoryBreakdown) {
      return clubLedger.categoryBreakdown;
    }
    return financeState ? computeCategoryBreakdown(financeState.entries) : [];
  }, [clubLedger?.categoryBreakdown, financeState]);

  const healthAlerts = useMemo(
    () =>
      balances && payroll && policy && financeState
        ? computeFinanceHealthAlerts({
            balances,
            payroll,
            policy,
            currentRoundNumber: financeState.currentRoundNumber,
            isEconomyFrozen,
          })
        : [],
    [balances, payroll, policy, financeState, isEconomyFrozen],
  );

  const leagueFinanceRows = useMemo(
    () => (overview ? mapApiOverviewClubsToLeagueRows(overview.clubs) : []),
    [overview],
  );

  const availableLedgerRounds = useMemo(() => {
    const set = new Set<number>();
    if (financeState) {
      for (const entry of financeState.entries) {
        if (entry.roundNumber !== null) set.add(entry.roundNumber);
      }
      if (financeState.currentRoundNumber > 0) {
        set.add(0);
        for (let r = 1; r <= financeState.currentRoundNumber; r += 1) {
          set.add(r);
        }
      }
    }
    if (activeDivision && activeDivision.lastBilledRoundNumber > 0) {
      set.add(0);
      for (let r = 1; r <= activeDivision.lastBilledRoundNumber; r += 1) {
        set.add(r);
      }
    }
    if (parsedRoundFilter !== undefined) {
      set.add(parsedRoundFilter);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [financeState, activeDivision, parsedRoundFilter]);

  // Lançamentos já filtrados pelo servidor (ordem decrescente de sequência para o extrato)
  const filteredLedgerEntries = useMemo(() => {
    if (!financeState) return [];
    return [...financeState.entries].reverse();
  }, [financeState]);

  const inspectedEntry = useMemo(() => {
    if (!inspectedEntryId) return null;
    if (financeState) {
      const fromFiltered = financeState.entries.find(
        (e) => e.id === inspectedEntryId,
      );
      if (fromFiltered) return fromFiltered;
    }
    return recentEntries.find((e) => e.id === inspectedEntryId) ?? null;
  }, [inspectedEntryId, financeState, recentEntries]);

  // Regra: A15-10 — posições projetadas estritamente em 1..division.clubsCount
  const divisionClubsCount = Math.max(2, activeDivision?.clubsCount ?? 12);
  const defaultProjectedPosition = Math.min(3, divisionClubsCount);

  const projectedFinalPosition = useMemo(() => {
    const candidate =
      positionOverride && positionOverride.clubId === activeClub?.id
        ? positionOverride.position
        : defaultProjectedPosition;
    return Math.max(1, Math.min(divisionClubsCount, candidate));
  }, [
    positionOverride,
    activeClub?.id,
    defaultProjectedPosition,
    divisionClubsCount,
  ]);

  const setProjectedFinalPosition = useCallback(
    (pos: number) => {
      if (!activeClub) return;
      setPositionOverride({
        clubId: activeClub.id,
        position: Math.max(1, Math.min(divisionClubsCount, Math.trunc(pos))),
      });
    },
    [activeClub, divisionClubsCount],
  );

  const setProjectedCupStageForCup = useCallback(
    (cupId: string, stage: CupProjectionStage) => {
      setProjectedCupStagesByCupId((prev) => ({
        ...prev,
        [cupId]: stage,
      }));
    },
    [],
  );

  // Normaliza modalidade de empréstimo quando loansEnabled = false (MKT-LOA-01 / A15-10)
  const effectiveSimAcquisitionType: TransferAcquisitionType =
    policy?.loansEnabled === false && simAcquisitionType === "loan_in"
      ? "buy"
      : simAcquisitionType;

  const seasonProjection = useMemo(() => {
    if (!balances || !payroll || !policy || !financeState) return null;
    return computeSeasonProjection({
      balances,
      payroll,
      policy,
      currentRoundNumber: financeState.currentRoundNumber,
      scenarioId: projectionScenario,
      projectedFinalPosition,
      activeDivisionId: activeDivision?.id ?? activeClub?.divisionId ?? null,
      projectedCupStagesByCupId,
      clubWinRatePct: null,
    });
  }, [
    balances,
    payroll,
    policy,
    financeState,
    projectionScenario,
    projectedFinalPosition,
    activeDivision?.id,
    activeClub?.divisionId,
    projectedCupStagesByCupId,
  ]);

  const toggleSimDepartingPlayer = useCallback((playerId: string) => {
    setSimDepartingIds((prev) =>
      prev.includes(playerId)
        ? prev.filter((id) => id !== playerId)
        : [...prev, playerId],
    );
  }, []);

  const setSimDepartureAction = useCallback(
    (playerId: string, action: DepartureActionType) => {
      setSimDepartureActionById((prev) => ({ ...prev, [playerId]: action }));
    },
    [],
  );

  const setSimCustomSalePrice = useCallback(
    (playerId: string, price: number) => {
      setSimCustomSalePriceById((prev) => ({
        ...prev,
        [playerId]: Math.max(0, Math.trunc(price)),
      }));
    },
    [],
  );

  const handleSetSimTargetOverall = useCallback((ovr: number) => {
    const safeOvr = Number.isFinite(ovr)
      ? Math.max(MIN_OVR, Math.min(MAX_OVR, Math.trunc(ovr)))
      : 85;
    setSimTargetOverall(safeOvr);
  }, []);

  const transferSimulation = useMemo(() => {
    if (!balances || !payroll || !policy || !financeState) return null;
    return simulateTransferImpact({
      input: {
        includeIncomingPlayer: simIncludeIncomingPlayer,
        purchasePrice: simPurchasePrice,
        targetOverall: simTargetOverall,
        acquisitionType: effectiveSimAcquisitionType,
        departingPlayerIds: simDepartingIds,
        departureActionByPlayerId: simDepartureActionById,
        customSalePriceByPlayerId: simCustomSalePriceById,
      },
      balances,
      payroll,
      policy,
      currentRoundNumber: financeState.currentRoundNumber,
    });
  }, [
    balances,
    payroll,
    policy,
    financeState,
    simIncludeIncomingPlayer,
    simPurchasePrice,
    simTargetOverall,
    effectiveSimAcquisitionType,
    simDepartingIds,
    simDepartureActionById,
    simCustomSalePriceById,
  ]);

  // Modais e feedback
  const [isAdjustmentDialogOpen, setAdjustmentDialogOpen] = useState(false);
  const [isPayrollDialogOpen, setPayrollDialogOpen] = useState(false);
  const [feedback, setFeedback] = useState<FinanceFeedbackBanner | null>(null);

  const pushFeedback = useCallback(
    (tone: FinanceFeedbackBanner["tone"], message: string) => {
      feedbackSeqRef.current += 1;
      setFeedback({ id: feedbackSeqRef.current, tone, message });
    },
    [],
  );

  const dismissFeedback = useCallback(() => setFeedback(null), []);

  const syncAfterMutation = useCallback(() => {
    setReloadNonce((prev) => prev + 1);
    void refreshMemberships();
  }, [refreshMemberships]);

  const handlePostAdminAdjustment = useCallback(
    async (input: {
      direction: LedgerDirection;
      category: AllowedAdminAdjustmentCategory;
      amount: number;
      description: string;
      causeRef?: string;
      counterpartyLabel?: string;
      idempotencyKey: string;
    }): Promise<FinanceAsyncActionOutcome> => {
      if (!activeClub || isMutatingRef.current) {
        return {
          ok: false,
          message: "Aguarde a operação em andamento terminar.",
        };
      }

      isMutatingRef.current = true;
      setIsMutating(true);
      try {
        const response = await postAdminAdjustmentClient(
          federationId,
          activeClub.id,
          input,
        );
        if (!isMountedRef.current) {
          return { ok: true, message: "" };
        }
        const message = response.idempotentHit
          ? `Lançamento #${response.entry.sequence} já estava registrado (idempotência preservada).`
          : `Lançamento #${response.entry.sequence} gravado no livro-razão de ${activeClub.name}.`;
        pushFeedback(response.idempotentHit ? "secondary" : "primary", message);
        syncAfterMutation();
        return {
          ok: true,
          message,
          idempotentHit: response.idempotentHit,
        };
      } catch (error: unknown) {
        const parsed = extractFinanceApiError(
          error,
          "Não foi possível gravar o lançamento manual no livro-razão.",
        );
        if (isMountedRef.current) {
          pushFeedback("tertiary", parsed.message);
        }
        return { ok: false, code: parsed.code, message: parsed.message };
      } finally {
        isMutatingRef.current = false;
        if (isMountedRef.current) {
          setIsMutating(false);
        }
      }
    },
    [activeClub, federationId, pushFeedback, syncAfterMutation],
  );

  const handleReverseEntry = useCallback(
    async (
      targetEntryId: string,
      reason: string,
      idempotencyKey?: string,
    ): Promise<FinanceAsyncActionOutcome> => {
      if (!activeClub || isMutatingRef.current) {
        return {
          ok: false,
          message: "Aguarde a operação em andamento terminar.",
        };
      }

      isMutatingRef.current = true;
      setIsMutating(true);
      try {
        const response = await reverseLedgerEntryClient(
          federationId,
          activeClub.id,
          targetEntryId,
          { reason, ...(idempotencyKey ? { idempotencyKey } : {}) },
        );
        if (!isMountedRef.current) {
          return { ok: true, message: "" };
        }
        const message = response.idempotentHit
          ? `Estorno #${response.entry.sequence} já estava registrado.`
          : `Estorno imutável #${response.entry.sequence} registrado com sucesso.`;
        pushFeedback("quaternary", message);
        syncAfterMutation();
        return {
          ok: true,
          message,
          idempotentHit: response.idempotentHit,
        };
      } catch (error: unknown) {
        const parsed = extractFinanceApiError(
          error,
          "Não foi possível emitir o estorno deste lançamento.",
        );
        if (isMountedRef.current) {
          pushFeedback("tertiary", parsed.message);
        }
        return { ok: false, code: parsed.code, message: parsed.message };
      } finally {
        isMutatingRef.current = false;
        if (isMountedRef.current) {
          setIsMutating(false);
        }
      }
    },
    [activeClub, federationId, pushFeedback, syncAfterMutation],
  );

  const handleBillPayrollRound = useCallback(
    async (input: {
      roundNumber: number;
      scope: PayrollBillingScope;
      divisionCompetitionId?: string;
      idempotencyKey?: string;
    }): Promise<
      FinanceAsyncActionOutcome & { data?: BillPayrollRoundApiResponse }
    > => {
      if (isMutatingRef.current) {
        return {
          ok: false,
          message: "Aguarde a operação em andamento terminar.",
        };
      }
      if (input.scope === "single_club" && !activeClub) {
        return {
          ok: false,
          message: "Selecione um clube antes de cobrar a folha individual.",
        };
      }
      if (input.scope === "division" && !input.divisionCompetitionId) {
        return {
          ok: false,
          message: "Selecione uma divisão antes de cobrar a folha por divisão.",
        };
      }

      isMutatingRef.current = true;
      setIsMutating(true);
      try {
        const response = await billPayrollRoundClient(federationId, {
          roundNumber: input.roundNumber,
          ...(input.scope === "single_club" && activeClub
            ? { clubId: activeClub.id }
            : {}),
          ...(input.scope === "division" && input.divisionCompetitionId
            ? { divisionCompetitionId: input.divisionCompetitionId }
            : {}),
          ...(input.idempotencyKey
            ? { idempotencyKey: input.idempotencyKey }
            : {}),
        });
        if (!isMountedRef.current) {
          return { ok: true, message: "", data: response };
        }
        const skippedDivSuffix =
          response.skippedOutOfRangeDivisionsCount > 0
            ? ` (${response.skippedOutOfRangeDivisionsCount} divisão(ões) mais curta(s) ignorada(s)).`
            : ".";
        const message = response.idempotentHit
          ? `Folha da Rodada ${response.roundNumber} já processada (retentativa idempotente).`
          : `Folha da Rodada ${response.roundNumber} cobrada para ${response.billedClubsCount} clube(s) (${response.totalEntriesPosted} lançamento(s) gravados)${skippedDivSuffix}`;
        pushFeedback("primary", message);
        syncAfterMutation();
        return {
          ok: true,
          message,
          idempotentHit: response.idempotentHit,
          data: response,
        };
      } catch (error: unknown) {
        const parsed = extractFinanceApiError(
          error,
          "Não foi possível processar a cobrança oficial da folha salarial.",
        );
        if (isMountedRef.current) {
          pushFeedback("tertiary", parsed.message);
        }
        return { ok: false, code: parsed.code, message: parsed.message };
      } finally {
        isMutatingRef.current = false;
        if (isMountedRef.current) {
          setIsMutating(false);
        }
      }
    },
    [activeClub, federationId, pushFeedback, syncAfterMutation],
  );

  const handleReconcileAccount = useCallback(
    async (repair = false) => {
      if (!activeClub || isMutatingRef.current) return;

      isMutatingRef.current = true;
      setIsMutating(true);
      try {
        const result = await reconcileClubAccountClient(
          federationId,
          activeClub.id,
          { repair },
        );
        if (!isMountedRef.current) return;
        setLastReconciliation(result);
        if (result.repaired) {
          pushFeedback(
            "primary",
            `Projeção financeira de ${activeClub.name} reparada e sincronizada com a soma autoritativa do ledger.`,
          );
          syncAfterMutation();
        } else if (result.diff.isConsistent) {
          pushFeedback(
            "primary",
            `Reconciliação verificada: conta de ${activeClub.name} 100% íntegra com o livro-razão (seq #${result.diff.expectedLastSequence}).`,
          );
        } else {
          pushFeedback(
            "tertiary",
            `Divergência detectada na projeção de ${activeClub.name}. Acione "Reparar Projeção" para ressincronizar pelo ledger.`,
          );
        }
      } catch (error: unknown) {
        const parsed = extractFinanceApiError(
          error,
          "Não foi possível executar a reconciliação da conta financeira.",
        );
        if (isMountedRef.current) {
          pushFeedback("tertiary", parsed.message);
        }
      } finally {
        isMutatingRef.current = false;
        if (isMountedRef.current) {
          setIsMutating(false);
        }
      }
    },
    [activeClub, federationId, pushFeedback, syncAfterMutation],
  );

  // Regra: A15-07 / A15-17 — exporta CSV UTF-8 com BOM completo no servidor respeitando todos os filtros ativos
  const handleExportCsv = useCallback(async () => {
    if (!selectedClubId || isExportingCsvRef.current) return;

    isExportingCsvRef.current = true;
    setIsExportingCsv(true);
    try {
      const exported = await exportClubFinanceLedgerCsvClient(
        federationId,
        selectedClubId,
        currentServerLedgerFilters,
      );
      if (!isMountedRef.current) return;

      const blob = new Blob([exported.csvContent], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = exported.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      pushFeedback(
        exported.truncated ? "quaternary" : "secondary",
        exported.truncated
          ? "Extrato CSV UTF-8 exportado (limitado aos primeiros 10.000 lançamentos do filtro aplicado)."
          : "Extrato CSV UTF-8 exportado diretamente do servidor com todos os filtros aplicados.",
      );
    } catch (error: unknown) {
      if (!isMountedRef.current) return;
      const parsed = extractFinanceApiError(
        error,
        "Não foi possível exportar o extrato CSV no servidor.",
      );
      pushFeedback("tertiary", parsed.message);
    } finally {
      isExportingCsvRef.current = false;
      if (isMountedRef.current) {
        setIsExportingCsv(false);
      }
    }
  }, [federationId, selectedClubId, currentServerLedgerFilters, pushFeedback]);

  return {
    isLoadingOverview: !isAuthHydrated || isLoadingOverview,
    isLoadingLedger,
    isLoadingMoreEntries,
    isExportingCsv,
    isMutating,
    overviewError,
    overviewErrorCode,
    ledgerError,
    ledgerErrorCode,
    ledgerFilterError,
    ledgerFilterErrorCode,
    overview,
    federationTimezone,
    seasons: overview?.seasons ?? [],
    selectedSeasonId,
    selectedSeasonStatus,
    isSeasonFinished,
    setSelectedSeasonId,
    activeDivision,
    inspectableClubs,
    selectedClubId,
    setSelectedClubId,
    clearSelectedClub,
    activeClub,
    isViewingOwnClub,
    isViewingOtherClub,
    isRosterMasked,
    participatedInSeason,
    policy,
    isDraftLocked,
    canWriteTreasury,
    canInspectAllClubs,
    isEconomyFrozen,
    viewerRole,
    viewerClubId,
    financeState,
    recentEntries,
    balances,
    payroll,
    cashflowTimeline,
    categoryBreakdown,
    healthAlerts,
    leagueFinanceRows,
    lastReconciliation,
    activeTab,
    setActiveTab,
    ledgerSearch,
    setLedgerSearch,
    ledgerDirectionFilter,
    setLedgerDirectionFilter,
    ledgerGroupFilter,
    setLedgerGroupFilter,
    ledgerRoundFilter,
    setLedgerRoundFilter,
    hasActiveLedgerFilters,
    resetLedgerFilters,
    availableLedgerRounds,
    filteredLedgerEntries,
    totalFilteredCount: clubLedger?.totalFilteredCount ?? 0,
    hasMoreEntries:
      clubLedger?.nextCursorSequence !== null && clubLedger !== null,
    handleLoadMoreEntries,
    inspectedEntry,
    openEntryInspector: setInspectedEntryId,
    closeEntryInspector: () => setInspectedEntryId(null),
    projectionScenario,
    setProjectionScenario,
    projectedFinalPosition,
    setProjectedFinalPosition,
    divisionClubsCount,
    projectedCupStagesByCupId,
    setProjectedCupStageForCup,
    seasonProjection,
    simIncludeIncomingPlayer,
    setSimIncludeIncomingPlayer,
    simPurchasePrice,
    setSimPurchasePrice,
    simTargetOverall,
    setSimTargetOverall: handleSetSimTargetOverall,
    simAcquisitionType: effectiveSimAcquisitionType,
    setSimAcquisitionType,
    simDepartingIds,
    simDepartureActionById,
    simCustomSalePriceById,
    toggleSimDepartingPlayer,
    setSimDepartureAction,
    setSimCustomSalePrice,
    resetTransferSimulator,
    transferSimulation,
    isAdjustmentDialogOpen,
    setAdjustmentDialogOpen,
    isPayrollDialogOpen,
    setPayrollDialogOpen,
    handlePostAdminAdjustment,
    handleReverseEntry,
    handleBillPayrollRound,
    handleReconcileAccount,
    handleReload,
    handleExportCsv,
    feedback,
    dismissFeedback,
  };
}
