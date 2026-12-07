"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import z from "zod";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import type { OnboardingClub } from "../../../../federations/_shared/club-assignment";
import {
  loadStoredOnboardingPatch,
  resolveFederationScenarioClient,
} from "../../../../federations/_shared/federation-invites-store";
import type { FederationOnboardingScenario } from "../../../../federations/[federationId]/onboarding/_components/onboarding-mock-data";
import {
  CLUB_FINANCES_UPDATED_EVENT,
  loadLiveClubFinanceSnapshot,
} from "../../../../federations/[federationId]/finances/_components/finance-store";
import {
  buildDefaultMarketPolicy,
  buildInitialMarketLots,
  computeMarketKpiSummary,
  countActiveAdvancedFilters,
  createDefaultMarketFilters,
  filterAndSortAuctionLots,
  isMarketViewTab,
  validateAndApplyBid,
  type BidActionResult,
  type MarketAuctionLot,
  type MarketFilterState,
  type MarketKpiSummary,
  type MarketPolicy,
  type MarketPositionFilter,
  type MarketSortKey,
  type MarketViewTab,
} from "./market-engine";

const MARKET_STORAGE_PREFIX = "the-legacy:league-market:v1:";
const DEFAULT_FALLBACK_BUDGET = 85_000_000;

export type MarketConnectionState =
  | "connected"
  | "syncing"
  | "reconnecting"
  | "disconnected";

export interface MarketFeedbackBanner {
  id: number;
  tone: "primary" | "secondary" | "tertiary" | "quaternary";
  message: string;
}

const persistedWatchlistSchema = z.object({
  federationId: z.string().min(1),
  watchlistIds: z.array(z.string().min(1)),
});

function buildWatchlistStorageKey(federationId: string): string {
  return `${MARKET_STORAGE_PREFIX}watchlist:${encodeURIComponent(federationId)}`;
}

function loadPersistedWatchlist(federationId: string): string[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(
      buildWatchlistStorageKey(federationId),
    );
    if (!raw) return null;
    const parsed = persistedWatchlistSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || parsed.data.federationId !== federationId) {
      return null;
    }
    return parsed.data.watchlistIds;
  } catch {
    return null;
  }
}

function savePersistedWatchlist(
  federationId: string,
  watchlistIds: readonly string[],
): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      buildWatchlistStorageKey(federationId),
      JSON.stringify({
        federationId,
        watchlistIds: [...watchlistIds],
      }),
    );
  } catch {
    // Ignora falha de quota em storage privado
  }
}

export interface UseFederationMarketResult {
  isHydrated: boolean;
  federationId: string;
  federationName: string;
  seasonLabel: string;
  patchLabel: string;
  logoUrl: string | undefined;
  activeClub: OnboardingClub | null;
  effectiveUserClubId: string;
  isMemberOfFederation: boolean;
  connectionState: MarketConnectionState;
  serverOffsetMs: number;
  serverNowMs: number;
  policy: MarketPolicy;
  activeTab: MarketViewTab;
  setActiveTab: (tab: MarketViewTab) => void;
  sortKey: MarketSortKey;
  setSortKey: (sortKey: MarketSortKey) => void;
  filters: MarketFilterState;
  activeAdvancedFilterCount: number;
  hasAnyActiveFilter: boolean;
  updateSearchQuery: (query: string) => void;
  updateSectorFilter: (sector: MarketPositionFilter) => void;
  toggleOnlyAffordable: () => void;
  applyAdvancedFilters: (patch: Partial<MarketFilterState>) => void;
  resetAllFilters: () => void;
  allLots: MarketAuctionLot[];
  filteredLots: MarketAuctionLot[];
  sectorCounts: Record<MarketPositionFilter, number>;
  kpiSummary: MarketKpiSummary;
  watchlistIds: ReadonlySet<string>;
  toggleWatchlist: (lotId: string) => void;
  selectedLot: MarketAuctionLot | null;
  openLotDrawer: (lotId: string) => void;
  closeLotDrawer: () => void;
  pendingBidLotId: string | null;
  submitBid: (lotId: string, amount: number) => Promise<BidActionResult>;
  feedback: MarketFeedbackBanner | null;
  dismissFeedback: () => void;
  handleLotExpired: () => void;
  handleWindowExpired: () => void;
}

export function useFederationMarket(params: {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialTab?: string | null;
}): UseFederationMarketResult {
  const { federationId, initialScenario, initialTab = null } = params;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const {
    isHydrated: isFederationHydrated,
    memberships,
    activeMembership,
  } = useActiveFederation();

  const [isHydrated, setIsHydrated] = useState(false);
  const [scenario, setScenario] =
    useState<FederationOnboardingScenario | null>(initialScenario);
  const [activeClub, setActiveClub] = useState<OnboardingClub | null>(null);
  const [accountingBalance, setAccountingBalance] = useState<number>(
    DEFAULT_FALLBACK_BUDGET,
  );
  const [serverOffsetMs] = useState<number>(0);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [connectionState, setConnectionState] =
    useState<MarketConnectionState>("connected");

  const [activeTab, setActiveTabState] = useState<MarketViewTab>(() =>
    isMarketViewTab(initialTab) ? initialTab : "open",
  );
  const [sortKey, setSortKey] = useState<MarketSortKey>("ending_soon");
  const [filters, setFilters] = useState<MarketFilterState>(() =>
    createDefaultMarketFilters(),
  );

  const [policy, setPolicy] = useState<MarketPolicy>(() =>
    buildDefaultMarketPolicy(
      federationId,
      initialScenario?.currencySymbol ?? "€",
      "open",
      Date.now(),
    ),
  );
  const [allLots, setAllLots] = useState<MarketAuctionLot[]>([]);
  const [watchlistIdList, setWatchlistIdList] = useState<string[]>([]);
  const [selectedLotId, setSelectedLotId] = useState<string | null>(null);
  const [pendingBidLotId, setPendingBidLotId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<MarketFeedbackBanner | null>(null);

  const bootstrappedFederationIdRef = useRef<string | null>(null);
  const feedbackSeqRef = useRef(0);
  const bidRequestCounterRef = useRef(0);
  const isMountedRef = useRef(true);
  const isSubmittingRef = useRef(false);
  const pendingTimerRef = useRef<number | null>(null);

  const allLotsRef = useRef<MarketAuctionLot[]>(allLots);
  const watchlistRef = useRef<string[]>(watchlistIdList);
  const accountingBalanceRef = useRef<number>(accountingBalance);
  const policyRef = useRef<MarketPolicy>(policy);
  const connectionStateRef = useRef<MarketConnectionState>(connectionState);

  useEffect(() => {
    allLotsRef.current = allLots;
  }, [allLots]);

  useEffect(() => {
    watchlistRef.current = watchlistIdList;
  }, [watchlistIdList]);

  useEffect(() => {
    accountingBalanceRef.current = accountingBalance;
  }, [accountingBalance]);

  useEffect(() => {
    policyRef.current = policy;
  }, [policy]);

  useEffect(() => {
    connectionStateRef.current = connectionState;
  }, [connectionState]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
      }
    };
  }, []);

  const pushFeedback = useCallback(
    (tone: MarketFeedbackBanner["tone"], message: string) => {
      feedbackSeqRef.current += 1;
      setFeedback({ id: feedbackSeqRef.current, tone, message });
    },
    [],
  );

  const dismissFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  const isMemberOfFederation = useMemo(
    () => memberships.some((item) => item.federationId === federationId),
    [memberships, federationId],
  );

  const matchingMembership = useMemo(
    () =>
      memberships.find((item) => item.federationId === federationId) ??
      (activeMembership?.federationId === federationId
        ? activeMembership
        : null),
    [memberships, activeMembership, federationId],
  );

  // 1. Sincroniza cenário, clube ativo e saldo vivo (sem resetar os lotes já em andamento!)
  useEffect(() => {
    if (!isFederationHydrated) return;

    const resolved = resolveFederationScenarioClient(
      federationId,
      initialScenario,
    );
    const activeScenario = resolved.scenario;
    setScenario(activeScenario);

    const storedOnboarding = loadStoredOnboardingPatch(federationId);
    const effectiveClubs =
      storedOnboarding && storedOnboarding.clubs.length > 0
        ? storedOnboarding.clubs
        : (activeScenario?.clubs ?? []);

    const boundClubId =
      matchingMembership?.club?.id ??
      storedOnboarding?.currentMemberClubId ??
      activeScenario?.initialMemberClubId ??
      effectiveClubs[0]?.id ??
      null;

    const resolvedClub =
      effectiveClubs.find((club) => club.id === boundClubId) ??
      effectiveClubs[0] ??
      null;

    setActiveClub(resolvedClub);

    const refreshBalance = () => {
      if (resolvedClub) {
        const liveFinance = loadLiveClubFinanceSnapshot(
          federationId,
          resolvedClub.id,
        );
        if (liveFinance) {
          setAccountingBalance(liveFinance.accountingBalance);
          return;
        }
        if (resolvedClub.budget > 0) {
          setAccountingBalance(resolvedClub.budget);
          return;
        }
      }
      setAccountingBalance(DEFAULT_FALLBACK_BUDGET);
    };

    refreshBalance();

    // Bootstrap dos lotes e política ocorre apenas uma vez por federationId
    if (bootstrappedFederationIdRef.current !== federationId) {
      bootstrappedFederationIdRef.current = federationId;
      const bootNowMs = Date.now();
      const currencySymbol =
        matchingMembership?.club?.currencySymbol ??
        activeScenario?.currencySymbol ??
        "€";
      const marketWindowStatus = matchingMembership?.marketStatus ?? "open";

      setPolicy(
        buildDefaultMarketPolicy(
          federationId,
          currencySymbol,
          marketWindowStatus,
          bootNowMs,
        ),
      );

      const seeded = buildInitialMarketLots({
        federationId,
        userClubId: resolvedClub?.id ?? "club-demo-user",
        userClubName: resolvedClub?.name ?? "Meu Clube FC",
        userManagerName: activeScenario?.currentUser.name ?? "Você",
        nowMs: bootNowMs,
      });

      setAllLots(seeded.lots);
      const persistedWatchlist = loadPersistedWatchlist(federationId);
      setWatchlistIdList(persistedWatchlist ?? seeded.initialWatchlistIds);
      setNowTick(bootNowMs);
      setIsHydrated(true);
    }

    const handleFinancesEvent = () => {
      refreshBalance();
    };
    window.addEventListener(CLUB_FINANCES_UPDATED_EVENT, handleFinancesEvent);
    return () => {
      window.removeEventListener(
        CLUB_FINANCES_UPDATED_EVENT,
        handleFinancesEvent,
      );
    };
  }, [isFederationHydrated, federationId, initialScenario, matchingMembership]);

  // 2. Sincroniza aba inclusive ao voltar no histórico para `/market` sem `?tab=`
  useEffect(() => {
    const queryTab = searchParams.get("tab");
    setActiveTabState(isMarketViewTab(queryTab) ? queryTab : "open");
  }, [searchParams]);

  const setActiveTab = useCallback(
    (nextTab: MarketViewTab) => {
      setActiveTabState(nextTab);
      const nextParams = new URLSearchParams(searchParams.toString());
      if (nextTab === "open") {
        nextParams.delete("tab");
      } else {
        nextParams.set("tab", nextTab);
      }
      const queryStr = nextParams.toString();
      router.replace(queryStr ? `${pathname}?${queryStr}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  const watchlistIds = useMemo(
    () => new Set(watchlistIdList),
    [watchlistIdList],
  );

  const effectiveUserClubId = activeClub?.id ?? "club-demo-user";
  const serverNowMs = nowTick + serverOffsetMs;

  const kpiSummary = useMemo(
    () =>
      computeMarketKpiSummary({
        lots: allLots,
        userClubId: effectiveUserClubId,
        watchlistIds,
        accountingBalance,
        reserveBalanceOnBid: policy.reserveBalanceOnBid,
        nowMs: serverNowMs,
      }),
    [
      allLots,
      effectiveUserClubId,
      watchlistIds,
      accountingBalance,
      policy.reserveBalanceOnBid,
      serverNowMs,
    ],
  );

  const filteredLots = useMemo(
    () =>
      filterAndSortAuctionLots({
        lots: allLots,
        tab: activeTab,
        filters,
        sortKey,
        userClubId: effectiveUserClubId,
        watchlistIds,
        availableBudget: kpiSummary.availableBudget,
        policy,
        nowMs: serverNowMs,
      }),
    [
      allLots,
      activeTab,
      filters,
      sortKey,
      effectiveUserClubId,
      watchlistIds,
      kpiSummary.availableBudget,
      policy,
      serverNowMs,
    ],
  );

  const sectorCounts = useMemo(() => {
    const tabBaseLots = filterAndSortAuctionLots({
      lots: allLots,
      tab: activeTab,
      filters: { ...filters, sector: "ALL" },
      sortKey,
      userClubId: effectiveUserClubId,
      watchlistIds,
      availableBudget: kpiSummary.availableBudget,
      policy,
      nowMs: serverNowMs,
    });

    const counts: Record<MarketPositionFilter, number> = {
      ALL: tabBaseLots.length,
      GK: 0,
      DEF: 0,
      MID: 0,
      FWD: 0,
    };

    for (const lot of tabBaseLots) {
      counts[lot.positionCategory] += 1;
    }

    return counts;
  }, [
    allLots,
    activeTab,
    filters,
    sortKey,
    effectiveUserClubId,
    watchlistIds,
    kpiSummary.availableBudget,
    policy,
    serverNowMs,
  ]);

  const activeAdvancedFilterCount = useMemo(
    () => countActiveAdvancedFilters(filters),
    [filters],
  );

  const hasAnyActiveFilter = useMemo(
    () =>
      filters.query.trim().length > 0 ||
      filters.sector !== "ALL" ||
      filters.onlyAffordable ||
      activeAdvancedFilterCount > 0,
    [
      filters.query,
      filters.sector,
      filters.onlyAffordable,
      activeAdvancedFilterCount,
    ],
  );

  const updateSearchQuery = useCallback((query: string) => {
    setFilters((prev) => ({ ...prev, query }));
  }, []);

  const updateSectorFilter = useCallback((sector: MarketPositionFilter) => {
    setFilters((prev) => ({ ...prev, sector }));
  }, []);

  const toggleOnlyAffordable = useCallback(() => {
    setFilters((prev) => ({ ...prev, onlyAffordable: !prev.onlyAffordable }));
  }, []);

  const applyAdvancedFilters = useCallback(
    (patch: Partial<MarketFilterState>) => {
      setFilters((prev) => ({ ...prev, ...patch }));
    },
    [],
  );

  const resetAllFilters = useCallback(() => {
    setFilters(createDefaultMarketFilters());
  }, []);

  const toggleWatchlist = useCallback(
    (lotId: string) => {
      const target = allLotsRef.current.find((item) => item.id === lotId);
      const current = watchlistRef.current;
      const exists = current.includes(lotId);
      const next = exists
        ? current.filter((id) => id !== lotId)
        : [lotId, ...current];

      watchlistRef.current = next;
      setWatchlistIdList(next);
      savePersistedWatchlist(federationId, next);

      if (target) {
        pushFeedback(
          exists ? "secondary" : "quaternary",
          exists
            ? `${target.playerName} removido da Lista de Observação.`
            : `${target.playerName} adicionado à Lista de Observação.`,
        );
      }
    },
    [federationId, pushFeedback],
  );

  const openLotDrawer = useCallback((lotId: string) => {
    setSelectedLotId(lotId);
  }, []);

  const closeLotDrawer = useCallback(() => {
    setSelectedLotId(null);
  }, []);

  const selectedLot = useMemo(
    () => allLots.find((lot) => lot.id === selectedLotId) ?? null,
    [allLots, selectedLotId],
  );

  const handleLotExpired = useCallback(() => {
    setNowTick(Date.now());
  }, []);

  const handleWindowExpired = useCallback(() => {
    setPolicy((prev) =>
      prev.windowStatus === "closed"
        ? prev
        : { ...prev, windowStatus: "closed" },
    );
    setNowTick(Date.now());
    pushFeedback(
      "tertiary",
      "A janela de transferências foi encerrada pelo relógio oficial.",
    );
  }, [pushFeedback]);

  /**
   * Submissão NÃO-OTIMISTA de lance: bloqueia envios concorrentes, exibe estado
   * pendente e aplica somente após confirmação do motor com chave de idempotência.
   */
  const submitBid = useCallback(
    async (lotId: string, amount: number): Promise<BidActionResult> => {
      if (isSubmittingRef.current) {
        return {
          ok: false,
          code: "WINDOW_CLOSED",
          message: "Já existe um lance sendo validado. Aguarde a confirmação.",
        };
      }

      if (
        connectionStateRef.current === "disconnected" ||
        connectionStateRef.current === "reconnecting"
      ) {
        return {
          ok: false,
          code: "WINDOW_CLOSED",
          message:
            "Sem conexão estável com o servidor de leilões. Aguarde a reconexão.",
        };
      }

      isSubmittingRef.current = true;
      bidRequestCounterRef.current += 1;
      const idempotencyKey = `bid:${federationId}:${lotId}:${Date.now()}:${bidRequestCounterRef.current}`;

      setPendingBidLotId(lotId);
      setConnectionState("syncing");

      await new Promise<void>((resolve) => {
        pendingTimerRef.current = window.setTimeout(() => {
          pendingTimerRef.current = null;
          resolve();
        }, 260);
      });

      if (!isMountedRef.current) {
        isSubmittingRef.current = false;
        return {
          ok: false,
          code: "WINDOW_CLOSED",
          message: "Operação cancelada.",
        };
      }

      const serverNow = Date.now() + serverOffsetMs;
      const latestLots = allLotsRef.current;
      const latestWatchlist = new Set(watchlistRef.current);
      const latestBalance = accountingBalanceRef.current;
      const latestPolicy = policyRef.current;

      const currentKpis = computeMarketKpiSummary({
        lots: latestLots,
        userClubId: effectiveUserClubId,
        watchlistIds: latestWatchlist,
        accountingBalance: latestBalance,
        reserveBalanceOnBid: latestPolicy.reserveBalanceOnBid,
        nowMs: serverNow,
      });

      const result = validateAndApplyBid({
        lots: latestLots,
        lotId,
        federationId,
        bidderClubId: effectiveUserClubId,
        bidderClubName: activeClub?.name ?? "Meu Clube FC",
        bidderManagerName: scenario?.currentUser.name ?? "Você",
        amount,
        idempotencyKey,
        availableBudget: currentKpis.availableBudget,
        policy: latestPolicy,
        nowMs: serverNow,
      });

      isSubmittingRef.current = false;
      setPendingBidLotId(null);
      setConnectionState("connected");
      setNowTick(Date.now());

      if (result.ok) {
        allLotsRef.current = result.lots;
        setAllLots(result.lots);
        pushFeedback("primary", result.message);
      } else {
        pushFeedback("tertiary", result.message);
      }

      return result;
    },
    [
      federationId,
      serverOffsetMs,
      effectiveUserClubId,
      activeClub?.name,
      scenario?.currentUser.name,
      pushFeedback,
    ],
  );

  return {
    isHydrated,
    federationId,
    federationName: scenario?.federationName ?? "Master Liga Oficial",
    seasonLabel: scenario?.seasonLabel ?? "Temporada 01",
    patchLabel: scenario?.patchLabel ?? "PES 6 Original",
    logoUrl: activeClub?.logoUrl ?? scenario?.logo,
    activeClub,
    effectiveUserClubId,
    isMemberOfFederation,
    connectionState,
    serverOffsetMs,
    serverNowMs,
    policy,
    activeTab,
    setActiveTab,
    sortKey,
    setSortKey,
    filters,
    activeAdvancedFilterCount,
    hasAnyActiveFilter,
    updateSearchQuery,
    updateSectorFilter,
    toggleOnlyAffordable,
    applyAdvancedFilters,
    resetAllFilters,
    allLots,
    filteredLots,
    sectorCounts,
    kpiSummary,
    watchlistIds,
    toggleWatchlist,
    selectedLot,
    openLotDrawer,
    closeLotDrawer,
    pendingBidLotId,
    submitBid,
    feedback,
    dismissFeedback,
    handleLotExpired,
    handleWindowExpired,
  };
}
