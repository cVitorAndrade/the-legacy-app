"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import {
  billPayrollRoundClient,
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
  type FinanceSeasonOptionApi,
  type LeagueClubFinanceRowApi,
  type ReconcileClubAccountApiResponse,
} from "../../../../../../lib/finances.api";
import { useAuthStore } from "../../../../../../store/auth.store";
import type { FinanceRole } from "../../../../../../types/finances";
import {
  computeCashflowTimeline,
  computeCategoryBreakdown,
  computeFinanceHealthAlerts,
  computeSeasonProjection,
  exportLedgerToCsv,
  getLedgerCategoryMeta,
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

const LEDGER_PAGE_SIZE = 200;

export interface UseFederationFinancesState {
  isLoadingOverview: boolean;
  isLoadingLedger: boolean;
  isLoadingMoreEntries: boolean;
  isMutating: boolean;
  overviewError: string | null;
  overviewErrorCode: string | null;
  ledgerError: string | null;
  ledgerErrorCode: string | null;
  overview: FederationFinancesOverviewApiResponse | null;
  seasons: FinanceSeasonOptionApi[];
  selectedSeasonId: string | null;
  setSelectedSeasonId: (seasonId: string | null) => void;
  inspectableClubs: LeagueClubFinanceRowApi[];
  selectedClubId: string | null;
  setSelectedClubId: (clubId: string) => void;
  clearSelectedClub: () => void;
  activeClub: ActiveInspectedClubInfo | null;
  isViewingOwnClub: boolean;
  isViewingOtherClub: boolean;
  policy: FederationFinancePolicy | null;
  isDraftLocked: boolean;
  canWriteTreasury: boolean;
  canInspectAllClubs: boolean;
  isEconomyFrozen: boolean;
  viewerRole: FinanceRole;
  viewerClubId: string | null;
  financeState: ClubFinanceState | null;
  balances: LedgerBalanceSummary | null;
  payroll: ClubPayrollSummary | null;
  cashflowTimeline: RoundCashflowPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  healthAlerts: FinanceHealthAlert[];
  leagueFinanceRows: LeagueClubFinanceRow[];
  lastReconciliation: ReconcileClubAccountApiResponse | null;
  activeTab: FinanceViewTab;
  setActiveTab: (tab: FinanceViewTab) => void;
  // Filtros e paginação do Ledger
  ledgerSearch: string;
  setLedgerSearch: (value: string) => void;
  ledgerDirectionFilter: LedgerDirectionFilter;
  setLedgerDirectionFilter: (value: LedgerDirectionFilter) => void;
  ledgerGroupFilter: LedgerGroupFilter;
  setLedgerGroupFilter: (value: LedgerGroupFilter) => void;
  ledgerRoundFilter: string;
  setLedgerRoundFilter: (value: string) => void;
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
  projectedCupStage: "none" | "semifinalist" | "runner_up" | "champion";
  setProjectedCupStage: (
    stage: "none" | "semifinalist" | "runner_up" | "champion",
  ) => void;
  seasonProjection: SeasonProjectionResult | null;
  // Simulador de transferências "E se?"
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
    category:
      | "admin_adjustment"
      | "fine"
      | "match_bonus"
      | "season_prize"
      | "cup_prize";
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
    scope: "single_club" | "all_active";
    idempotencyKey?: string;
  }) => Promise<
    FinanceAsyncActionOutcome & { data?: BillPayrollRoundApiResponse }
  >;
  handleReconcileAccount: (repair?: boolean) => Promise<void>;
  handleReload: () => void;
  handleExportCsv: () => void;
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

  const liveQueryTab = searchParams.get("tab");
  const liveQueryClubId = searchParams.get("club");
  const liveQuerySeasonId = searchParams.get("season");

  const isMountedRef = useRef(true);
  const overviewSeqRef = useRef(0);
  const ledgerSeqRef = useRef(0);
  const isMutatingRef = useRef(false);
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
  const [isLoadingLedger, setIsLoadingLedger] = useState(false);
  const [isLoadingMoreEntries, setIsLoadingMoreEntries] = useState(false);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [ledgerErrorCode, setLedgerErrorCode] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Sincronização otimista com URL que preserva Back/Forward do navegador
  const [pendingSeason, setPendingSeason] = useState<{
    federationId: string;
    value: string | null;
    previousQuery: string | null;
  } | null>(null);
  const [pendingClub, setPendingClub] = useState<{
    federationId: string;
    value: string | null;
    previousQuery: string | null;
  } | null>(null);
  const [lastReconciliation, setLastReconciliation] =
    useState<ReconcileClubAccountApiResponse | null>(null);

  const selectedSeasonId: string | null = useMemo(() => {
    if (
      pendingSeason &&
      pendingSeason.federationId === federationId &&
      liveQuerySeasonId === pendingSeason.previousQuery
    ) {
      return pendingSeason.value;
    }
    return liveQuerySeasonId ?? null;
  }, [pendingSeason, federationId, liveQuerySeasonId]);

  const updateUrlParams = useCallback(
    (updates: Record<string, string | null>) => {
      const cleanPath = pathname.split(/[?#]/)[0] ?? pathname;
      const query = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") {
          query.delete(key);
        } else {
          query.set(key, value);
        }
      }
      const qs = query.toString();
      router.replace(qs ? `${cleanPath}?${qs}` : cleanPath, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // Carrega overview somente após AuthProvider hidratar sessão (evita refresh duplicado sob IDN-SES-01)
  useEffect(() => {
    if (!isAuthHydrated) return;

    if (!accessToken) {
      setOverview(null);
      setOverviewError("Faça login para acessar a Gestão Financeira desta federação.");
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
      liveQueryClubId === pendingClub.previousQuery
    ) {
      return pendingClub.value ?? defaultInspectClubId;
    }
    if (liveQueryClubId && liveQueryClubId.trim().length > 0) {
      return liveQueryClubId.trim();
    }
    return defaultInspectClubId;
  }, [pendingClub, federationId, liveQueryClubId, defaultInspectClubId]);

  const setSelectedSeasonId = useCallback(
    (nextSeasonId: string | null) => {
      setPendingSeason({
        federationId,
        value: nextSeasonId,
        previousQuery: liveQuerySeasonId,
      });
      setLastReconciliation(null);
      updateUrlParams({ season: nextSeasonId });
    },
    [federationId, liveQuerySeasonId, updateUrlParams],
  );

  const setSelectedClubId = useCallback(
    (nextClubId: string) => {
      setPendingClub({
        federationId,
        value: nextClubId,
        previousQuery: liveQueryClubId,
      });
      setLastReconciliation(null);
      setClubLedger((prev) => (prev?.club.id === nextClubId ? prev : null));
      updateUrlParams({ club: nextClubId });
    },
    [federationId, liveQueryClubId, updateUrlParams],
  );

  const clearSelectedClub = useCallback(() => {
    setPendingClub({
      federationId,
      value: null,
      previousQuery: liveQueryClubId,
    });
    setLastReconciliation(null);
    setClubLedger(null);
    setLedgerError(null);
    setLedgerErrorCode(null);
    updateUrlParams({ club: null });
  }, [federationId, liveQueryClubId, updateUrlParams]);

  // Carrega extrato real, conta reconciliada e folha salarial do clube selecionado (dependendo apenas de primitivas estáveis)
  useEffect(() => {
    if (!isAuthHydrated || !accessToken || !overviewReadyFedId) {
      return;
    }
    if (!selectedClubId) {
      setClubLedger(null);
      setLedgerError(null);
      setLedgerErrorCode(null);
      setIsLoadingLedger(false);
      return;
    }

    const seq = ++ledgerSeqRef.current;
    setIsLoadingLedger(true);
    setLedgerError(null);
    setLedgerErrorCode(null);
    setClubLedger((prev) => (prev?.club.id === selectedClubId ? prev : null));

    getClubFinanceLedgerClient(federationId, selectedClubId, {
      seasonId: selectedSeasonId,
      limit: LEDGER_PAGE_SIZE,
    })
      .then((data) => {
        if (!isMountedRef.current || ledgerSeqRef.current !== seq) return;
        setClubLedger(data);
        setIsLoadingLedger(false);
      })
      .catch((error: unknown) => {
        if (!isMountedRef.current || ledgerSeqRef.current !== seq) return;
        const parsed = extractFinanceApiError(
          error,
          "Não foi possível carregar o livro-razão deste clube.",
        );
        setLedgerError(parsed.message);
        setLedgerErrorCode(parsed.code);
        setClubLedger(null);
        setIsLoadingLedger(false);
      });
  }, [
    isAuthHydrated,
    accessToken,
    overviewReadyFedId,
    federationId,
    selectedClubId,
    selectedSeasonId,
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
          seasonId: selectedSeasonId,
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
    selectedSeasonId,
  ]);

  const handleReload = useCallback(() => {
    setReloadNonce((prev) => prev + 1);
  }, []);

  // Abas com sincronização de URL (?tab=...)
  const [pendingTab, setPendingTab] = useState<{
    federationId: string;
    tab: FinanceViewTab;
    previousQueryTab: string | null;
  } | null>(null);

  const activeTab: FinanceViewTab = useMemo(() => {
    if (
      pendingTab &&
      pendingTab.federationId === federationId &&
      liveQueryTab === pendingTab.previousQueryTab
    ) {
      return pendingTab.tab;
    }
    if (liveQueryTab && isFinanceViewTab(liveQueryTab)) {
      return liveQueryTab;
    }
    if (pendingTab && pendingTab.federationId === federationId) {
      return pendingTab.tab;
    }
    return "overview";
  }, [liveQueryTab, pendingTab, federationId]);

  const setActiveTab = useCallback(
    (nextTab: FinanceViewTab) => {
      setPendingTab({
        federationId,
        tab: nextTab,
        previousQueryTab: liveQueryTab,
      });
      updateUrlParams({ tab: nextTab });
    },
    [federationId, liveQueryTab, updateUrlParams],
  );

  // Projeções de domínio para os gráficos e sub-visões
  const policy = clubLedger?.policy ?? overview?.policy ?? null;
  const viewerRole: FinanceRole = overview?.viewer.role ?? "member";
  const viewerClubId = overview?.viewer.clubId ?? null;
  const canWriteTreasury = Boolean(overview?.viewer.canWriteTreasury);
  const canInspectAllClubs = Boolean(overview?.viewer.canInspectAllClubs);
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

  const isEconomyFrozen = Boolean(activeClub?.isEconomyFrozen);
  const isViewingOwnClub =
    viewerClubId !== null && activeClub !== null && viewerClubId === activeClub.id;
  const isViewingOtherClub =
    activeClub !== null && viewerClubId !== activeClub.id;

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

  const cashflowTimeline = useMemo(
    () =>
      financeState
        ? computeCashflowTimeline(
            financeState.entries,
            balances?.escrowReserved ?? 0,
          )
        : [],
    [financeState, balances?.escrowReserved],
  );

  const categoryBreakdown = useMemo(
    () => (financeState ? computeCategoryBreakdown(financeState.entries) : []),
    [financeState],
  );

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

  // Filtros do Extrato / Ledger
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerDirectionFilter, setLedgerDirectionFilter] =
    useState<LedgerDirectionFilter>("all");
  const [ledgerGroupFilter, setLedgerGroupFilter] =
    useState<LedgerGroupFilter>("all");
  const [ledgerRoundFilter, setLedgerRoundFilter] = useState("all");
  const [inspectedEntryId, setInspectedEntryId] = useState<string | null>(null);

  const resetLedgerFilters = useCallback(() => {
    setLedgerSearch("");
    setLedgerDirectionFilter("all");
    setLedgerGroupFilter("all");
    setLedgerRoundFilter("all");
  }, []);

  const availableLedgerRounds = useMemo(() => {
    if (!financeState) return [];
    const set = new Set<number>();
    for (const entry of financeState.entries) {
      if (entry.roundNumber !== null) set.add(entry.roundNumber);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [financeState]);

  const filteredLedgerEntries = useMemo(() => {
    if (!financeState) return [];
    const query = ledgerSearch.trim().toLowerCase();

    return [...financeState.entries]
      .reverse()
      .filter((entry) => {
        if (
          ledgerDirectionFilter !== "all" &&
          entry.direction !== ledgerDirectionFilter
        ) {
          return false;
        }
        if (
          ledgerGroupFilter !== "all" &&
          getLedgerCategoryMeta(entry.category).group !== ledgerGroupFilter
        ) {
          return false;
        }
        if (ledgerRoundFilter !== "all") {
          const targetRound = Number.parseInt(ledgerRoundFilter, 10);
          if (entry.roundNumber !== targetRound) return false;
        }
        if (!query) return true;
        return (
          entry.description.toLowerCase().includes(query) ||
          entry.counterpartyLabel.toLowerCase().includes(query) ||
          entry.causeRef.toLowerCase().includes(query) ||
          entry.id.toLowerCase().includes(query) ||
          entry.idempotencyKey.toLowerCase().includes(query) ||
          getLedgerCategoryMeta(entry.category)
            .label.toLowerCase()
            .includes(query) ||
          `#${entry.sequence}` === query
        );
      });
  }, [
    financeState,
    ledgerSearch,
    ledgerDirectionFilter,
    ledgerGroupFilter,
    ledgerRoundFilter,
  ]);

  const inspectedEntry = useMemo(
    () =>
      inspectedEntryId && financeState
        ? (financeState.entries.find((e) => e.id === inspectedEntryId) ?? null)
        : null,
    [inspectedEntryId, financeState],
  );

  // Estado da Projeção de Temporada
  const [projectionScenario, setProjectionScenario] =
    useState<ProjectionScenarioId>("current_pace");
  const [positionOverride, setPositionOverride] = useState<{
    clubId: string;
    position: number;
  } | null>(null);
  const [projectedCupStage, setProjectedCupStage] = useState<
    "none" | "semifinalist" | "runner_up" | "champion"
  >("semifinalist");

  const projectedFinalPosition =
    positionOverride && positionOverride.clubId === activeClub?.id
      ? positionOverride.position
      : 3;

  const setProjectedFinalPosition = useCallback(
    (pos: number) => {
      if (!activeClub) return;
      setPositionOverride({
        clubId: activeClub.id,
        position: Math.max(1, Math.min(20, Math.trunc(pos))),
      });
    },
    [activeClub],
  );

  const seasonProjection = useMemo(() => {
    if (!balances || !payroll || !policy || !financeState) return null;
    return computeSeasonProjection({
      balances,
      payroll,
      policy,
      currentRoundNumber: financeState.currentRoundNumber,
      scenarioId: projectionScenario,
      projectedFinalPosition,
      projectedCupStage,
      clubWinRatePct: null,
    });
  }, [
    balances,
    payroll,
    policy,
    financeState,
    projectionScenario,
    projectedFinalPosition,
    projectedCupStage,
  ]);

  // Simulador "E se?" de Mercado
  const [simPurchasePrice, setSimPurchasePrice] = useState(18_000_000);
  const [simTargetOverall, setSimTargetOverall] = useState(88);
  const [simAcquisitionType, setSimAcquisitionType] =
    useState<TransferAcquisitionType>("buy");
  const [simDepartingIds, setSimDepartingIds] = useState<string[]>([]);
  const [simDepartureActionById, setSimDepartureActionById] = useState<
    Record<string, DepartureActionType>
  >({});
  const [simCustomSalePriceById, setSimCustomSalePriceById] = useState<
    Record<string, number>
  >({});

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

  const resetTransferSimulator = useCallback(() => {
    setSimPurchasePrice(0);
    setSimTargetOverall(85);
    setSimAcquisitionType("buy");
    setSimDepartingIds([]);
    setSimDepartureActionById({});
    setSimCustomSalePriceById({});
  }, []);

  const transferSimulation = useMemo(() => {
    if (!balances || !payroll || !policy || !financeState) return null;
    return simulateTransferImpact({
      input: {
        purchasePrice: simPurchasePrice,
        targetOverall: simTargetOverall,
        acquisitionType: simAcquisitionType,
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
    simPurchasePrice,
    simTargetOverall,
    simAcquisitionType,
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
      category:
        | "admin_adjustment"
        | "fine"
        | "match_bonus"
        | "season_prize"
        | "cup_prize";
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
      scope: "single_club" | "all_active";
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

      isMutatingRef.current = true;
      setIsMutating(true);
      try {
        const response = await billPayrollRoundClient(federationId, {
          roundNumber: input.roundNumber,
          ...(input.scope === "single_club" && activeClub
            ? { clubId: activeClub.id }
            : {}),
          ...(input.idempotencyKey
            ? { idempotencyKey: input.idempotencyKey }
            : {}),
        });
        if (!isMountedRef.current) {
          return { ok: true, message: "", data: response };
        }
        const message = response.idempotentHit
          ? `Folha da Rodada ${response.roundNumber} já processada (retentativa idempotente).`
          : `Folha da Rodada ${response.roundNumber} cobrada para ${response.billedClubsCount} clube(s) (${response.totalEntriesPosted} lançamento(s) gravados).`;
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
            "quaternary",
            `Projeção financeira de ${activeClub.name} reparada a partir da soma autoritativa do ledger.`,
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

  const handleExportCsv = useCallback(() => {
    if (!financeState || !balances || !policy) return;
    const csv = exportLedgerToCsv({
      entries: filteredLedgerEntries,
      runningBalanceById: balances.runningBalanceById,
      currencySymbol: policy.currencySymbol,
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const slug = financeState.clubName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    link.href = url;
    link.download = `ledger-${slug || "clube"}-r${financeState.currentRoundNumber}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    pushFeedback(
      "secondary",
      `Extrato CSV exportado (${filteredLedgerEntries.length} lançamentos).`,
    );
  }, [financeState, balances, policy, filteredLedgerEntries, pushFeedback]);

  return {
    isLoadingOverview: !isAuthHydrated || isLoadingOverview,
    isLoadingLedger,
    isLoadingMoreEntries,
    isMutating,
    overviewError,
    overviewErrorCode,
    ledgerError,
    ledgerErrorCode,
    overview,
    seasons: overview?.seasons ?? [],
    selectedSeasonId,
    setSelectedSeasonId,
    inspectableClubs,
    selectedClubId,
    setSelectedClubId,
    clearSelectedClub,
    activeClub,
    isViewingOwnClub,
    isViewingOtherClub,
    policy,
    isDraftLocked,
    canWriteTreasury,
    canInspectAllClubs,
    isEconomyFrozen,
    viewerRole,
    viewerClubId,
    financeState,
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
    resetLedgerFilters,
    availableLedgerRounds,
    filteredLedgerEntries,
    totalFilteredCount: clubLedger?.totalFilteredCount ?? 0,
    hasMoreEntries: clubLedger?.nextCursorSequence !== null && clubLedger !== null,
    handleLoadMoreEntries,
    inspectedEntry,
    openEntryInspector: setInspectedEntryId,
    closeEntryInspector: () => setInspectedEntryId(null),
    projectionScenario,
    setProjectionScenario,
    projectedFinalPosition,
    setProjectedFinalPosition,
    projectedCupStage,
    setProjectedCupStage,
    seasonProjection,
    simPurchasePrice,
    setSimPurchasePrice,
    simTargetOverall,
    setSimTargetOverall,
    simAcquisitionType,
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
