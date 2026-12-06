"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import type { OnboardingClub } from "../../../_shared/club-assignment";
import {
  loadStoredOnboardingPatch,
  resolveFederationScenarioClient,
} from "../../../_shared/federation-invites-store";
import type { UserFederationRole } from "../../../_shared/user-memberships";
import type { FinancesConfig } from "../../../new/finances/_components/finances-types";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import {
  buildClubSquadRoster,
  type ClubSquadState,
  type SquadPlayer,
} from "../../squad/_components/squad-engine";
import { loadPersistedClubSquadState } from "../../squad/_components/squad-store";
import type { ClubTrainingState } from "../../training/_components/training-engine";
import { loadPersistedClubTrainingState } from "../../training/_components/training-store";
import {
  buildFederationFinancePolicy,
  buildInitialClubFinanceState,
  buildLeagueFinanceStandings,
  buildRoundSettlementPreview,
  computeCashflowTimeline,
  computeCategoryBreakdown,
  computeClubPayrollSummary,
  computeFinanceHealthAlerts,
  computeLedgerBalances,
  computeSeasonProjection,
  exportLedgerToCsv,
  isFinanceViewTab,
  LEDGER_CATEGORY_META,
  postAdminAdjustment,
  reverseLedgerEntry,
  settleNextFinancialRound,
  simulateTransferImpact,
  type CategoryBreakdownItem,
  type ClubFinanceState,
  type ClubPayrollSummary,
  type DepartureActionType,
  type FederationFinancePolicy,
  type FinanceActionResult,
  type FinanceActor,
  type FinanceHealthAlert,
  type FinanceViewTab,
  type FinancialLedgerEntry,
  type LeagueClubFinanceRow,
  type LedgerCategoryGroup,
  type LedgerDirection,
  type LedgerEntryCategory,
  type ProjectionScenarioId,
  type RoundCashflowPoint,
  type RoundMatchOutcome,
  type RoundSettlementPreview,
  type SeasonProjectionResult,
  type TransferAcquisitionType,
  type TransferSimulationResult,
} from "./finance-engine";
import {
  loadPersistedClubFinanceState,
  loadWizardFinancesConfigOverride,
  savePersistedClubFinanceState,
} from "./finance-store";

export type LedgerDirectionFilter = "all" | LedgerDirection;
export type LedgerGroupFilter = "all" | LedgerCategoryGroup;

export interface FinanceFeedbackBanner {
  id: number;
  tone: "primary" | "secondary" | "tertiary" | "quaternary";
  message: string;
}

export interface UseFederationFinancesState {
  isHydrated: boolean;
  scenario: FederationOnboardingScenario | null;
  activeClub: OnboardingClub | null;
  liveClubs: OnboardingClub[];
  policy: FederationFinancePolicy | null;
  isMemberOfFederation: boolean;
  isDraftLocked: boolean;
  isStaffOrAdmin: boolean;
  isEconomyFrozen: boolean;
  userRole: UserFederationRole;
  financeState: ClubFinanceState | null;
  balances: ReturnType<typeof computeLedgerBalances> | null;
  payroll: ClubPayrollSummary | null;
  cashflowTimeline: RoundCashflowPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  healthAlerts: FinanceHealthAlert[];
  leagueFinanceRows: LeagueClubFinanceRow[];
  activeTab: FinanceViewTab;
  setActiveTab: (tab: FinanceViewTab) => void;
  // Filtros do Ledger
  ledgerSearch: string;
  setLedgerSearch: (value: string) => void;
  ledgerDirectionFilter: LedgerDirectionFilter;
  setLedgerDirectionFilter: (value: LedgerDirectionFilter) => void;
  ledgerGroupFilter: LedgerGroupFilter;
  setLedgerGroupFilter: (value: LedgerGroupFilter) => void;
  ledgerRoundFilter: string;
  setLedgerRoundFilter: (value: string) => void;
  availableLedgerRounds: number[];
  filteredLedgerEntries: FinancialLedgerEntry[];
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
  // Modais de Tesouraria Staff
  isAdjustmentDialogOpen: boolean;
  setAdjustmentDialogOpen: (open: boolean) => void;
  isSettlementDialogOpen: boolean;
  setSettlementDialogOpen: (open: boolean) => void;
  getRoundSettlementPreview: (params: {
    outcome: RoundMatchOutcome;
    goalsFor: number;
    goalsAgainst: number;
    opponentName: string;
  }) => RoundSettlementPreview | null;
  // Ações de mutação idempotentes
  handlePostAdminAdjustment: (params: {
    direction: LedgerDirection;
    category: LedgerEntryCategory;
    amount: number;
    description: string;
    causeRef: string;
    counterpartyLabel?: string;
    idempotencyKey?: string;
  }) => FinanceActionResult;
  handleReverseEntry: (
    targetEntryId: string,
    reason: string,
  ) => FinanceActionResult;
  handleSettleNextRound: (params: {
    outcome: RoundMatchOutcome;
    goalsFor: number;
    goalsAgainst: number;
    opponentName: string;
  }) => FinanceActionResult;
  handleExportCsv: () => void;
  // Feedback acessível
  feedback: FinanceFeedbackBanner | null;
  dismissFeedback: () => void;
}

export function useFederationFinances(params: {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialTab?: string | null;
}): UseFederationFinancesState {
  const { federationId, initialScenario, initialTab = null } = params;

  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    isHydrated: isMembershipsHydrated,
    memberships,
    activeMembership,
  } = useActiveFederation();

  const liveQueryTab = searchParams.get("tab") ?? initialTab;
  const feedbackSeqRef = useRef(0);
  const actionSeqRef = useRef(0);

  const membershipForFederation = useMemo(
    () =>
      memberships.find((item) => item.federationId === federationId) ??
      (activeMembership?.federationId === federationId
        ? activeMembership
        : null),
    [memberships, activeMembership, federationId],
  );

  const expectedHydrationKey = `${federationId}:${membershipForFederation?.club?.id ?? "none"}`;

  const [resolved, setResolved] = useState<{
    federationId: string;
    hydratedKey: string | null;
    scenario: FederationOnboardingScenario | null;
    liveClubs: OnboardingClub[];
    wizardConfigOverride: Partial<FinancesConfig> | null;
    persistedFinanceByClub: Record<string, ClubFinanceState>;
    squadStateByClub: Record<string, ClubSquadState>;
    trainingStateByClub: Record<string, ClubTrainingState>;
  }>(() => ({
    federationId,
    hydratedKey: null,
    scenario: initialScenario,
    liveClubs: initialScenario?.clubs ?? [],
    wizardConfigOverride: null,
    persistedFinanceByClub: {},
    squadStateByClub: {},
    trainingStateByClub: {},
  }));

  useEffect(() => {
    if (!isMembershipsHydrated) return;

    const { scenario } = resolveFederationScenarioClient(
      federationId,
      initialScenario,
    );
    if (!scenario) {
      setResolved({
        federationId,
        hydratedKey: expectedHydrationKey,
        scenario: null,
        liveClubs: [],
        wizardConfigOverride: null,
        persistedFinanceByClub: {},
        squadStateByClub: {},
        trainingStateByClub: {},
      });
      return;
    }

    const patch = loadStoredOnboardingPatch(scenario.federationId);
    const liveClubs =
      patch && patch.clubs.length > 0 ? patch.clubs : scenario.clubs;

    const wizardConfigOverride = loadWizardFinancesConfigOverride(
      scenario.federationId,
    );

    const candidateClubId =
      membershipForFederation?.club?.id ??
      patch?.currentMemberClubId ??
      scenario.initialMemberClubId ??
      null;

    const persistedFinanceByClub: Record<string, ClubFinanceState> = {};
    const squadStateByClub: Record<string, ClubSquadState> = {};
    const trainingStateByClub: Record<string, ClubTrainingState> = {};

    if (candidateClubId) {
      const savedFinance = loadPersistedClubFinanceState(
        scenario.federationId,
        candidateClubId,
      );
      if (savedFinance) {
        persistedFinanceByClub[candidateClubId] = savedFinance;
      }

      const savedSquad = loadPersistedClubSquadState(
        scenario.federationId,
        candidateClubId,
      );
      if (savedSquad) {
        squadStateByClub[candidateClubId] = savedSquad;
      }

      const savedTraining = loadPersistedClubTrainingState(
        scenario.federationId,
        candidateClubId,
      );
      if (savedTraining) {
        trainingStateByClub[candidateClubId] = savedTraining;
      }
    }

    setResolved({
      federationId,
      hydratedKey: expectedHydrationKey,
      scenario,
      liveClubs,
      wizardConfigOverride,
      persistedFinanceByClub,
      squadStateByClub,
      trainingStateByClub,
    });
  }, [
    isMembershipsHydrated,
    expectedHydrationKey,
    federationId,
    initialScenario,
    memberships,
    membershipForFederation?.club?.id,
  ]);

  const activeIsHydrated =
    isMembershipsHydrated &&
    resolved.federationId === federationId &&
    resolved.hydratedKey === expectedHydrationKey;

  const activeScenario =
    resolved.federationId === federationId
      ? resolved.scenario
      : initialScenario;

  const liveClubs = useMemo(
    () =>
      resolved.federationId === federationId
        ? resolved.liveClubs
        : (initialScenario?.clubs ?? []),
    [resolved.federationId, resolved.liveClubs, federationId, initialScenario],
  );

  const userClubId = membershipForFederation?.club?.id ?? null;
  const isMemberOfFederation = Boolean(membershipForFederation);
  const userRole: UserFederationRole = membershipForFederation?.role ?? "member";
  const isStaffOrAdmin = isMemberOfFederation && userRole !== "member";

  const activeClub = useMemo(() => {
    if (userClubId) {
      return (
        liveClubs.find((club) => club.id === userClubId) ??
        membershipForFederation?.club ??
        null
      );
    }
    return null;
  }, [liveClubs, userClubId, membershipForFederation?.club]);

  const isDraftLocked = Boolean(activeScenario?.isLiveDraftPending);
  const isEconomyFrozen = Boolean(activeClub?.isEconomyFrozen);

  const policy = useMemo<FederationFinancePolicy | null>(() => {
    if (!activeScenario) return null;
    return buildFederationFinancePolicy({
      scenario: activeScenario,
      club: activeClub,
      wizardConfigOverride:
        resolved.federationId === federationId
          ? resolved.wizardConfigOverride
          : null,
    });
  }, [
    activeScenario,
    activeClub,
    resolved.federationId,
    resolved.wizardConfigOverride,
    federationId,
  ]);

  const squadPlayers = useMemo<SquadPlayer[]>(() => {
    if (!activeIsHydrated || !activeClub || !activeScenario) return [];
    const isSameFed = resolved.federationId === federationId;
    const savedSquad = isSameFed
      ? resolved.squadStateByClub[activeClub.id]
      : undefined;
    if (savedSquad && savedSquad.players.length > 0) {
      return savedSquad.players;
    }
    const trainingOverlay = isSameFed
      ? (resolved.trainingStateByClub[activeClub.id] ?? null)
      : null;
    return buildClubSquadRoster({
      club: activeClub,
      federationId: activeScenario.federationId,
      trainingState: trainingOverlay,
    });
  }, [
    activeIsHydrated,
    activeClub,
    activeScenario,
    resolved.federationId,
    resolved.squadStateByClub,
    resolved.trainingStateByClub,
    federationId,
  ]);

  const financeState = useMemo<ClubFinanceState | null>(() => {
    if (!activeIsHydrated || !activeClub || !activeScenario || !policy) {
      return null;
    }
    const isSameFed = resolved.federationId === federationId;
    const persisted = isSameFed
      ? resolved.persistedFinanceByClub[activeClub.id]
      : undefined;
    if (persisted) {
      return persisted;
    }
    return buildInitialClubFinanceState({
      federationId: activeScenario.federationId,
      club: activeClub,
      policy,
      squadPlayers,
      allClubs: liveClubs,
    });
  }, [
    activeIsHydrated,
    activeClub,
    activeScenario,
    policy,
    squadPlayers,
    liveClubs,
    resolved.federationId,
    resolved.persistedFinanceByClub,
    federationId,
  ]);

  const balances = useMemo(
    () =>
      financeState && policy
        ? computeLedgerBalances(financeState.entries, policy)
        : null,
    [financeState, policy],
  );

  const payroll = useMemo(
    () =>
      activeClub && policy && financeState && balances
        ? computeClubPayrollSummary({
            players: squadPlayers,
            policy,
            currentRoundNumber: financeState.currentRoundNumber,
            availableBalance: balances.availableBalance,
          })
        : null,
    [activeClub, policy, financeState, balances, squadPlayers],
  );

  const cashflowTimeline = useMemo(
    () => (financeState ? computeCashflowTimeline(financeState.entries) : []),
    [financeState],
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
    () =>
      policy
        ? buildLeagueFinanceStandings({
            clubs: liveClubs,
            activeClubId: activeClub?.id ?? null,
            activeClubAccountingBalance: balances?.accountingBalance ?? null,
            activeClubRoundPayroll: payroll?.totalRoundSalary ?? null,
            activeClubTransferMargin: balances?.maxBidPower ?? null,
            policy,
            viewerRole: userRole,
          })
        : [],
    [liveClubs, activeClub?.id, balances, payroll, policy, userRole],
  );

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
      const cleanPath = pathname.split(/[?#]/)[0] ?? pathname;
      const query = new URLSearchParams(searchParams.toString());
      query.set("tab", nextTab);
      router.replace(`${cleanPath}?${query.toString()}`, { scroll: false });
    },
    [federationId, liveQueryTab, pathname, router, searchParams],
  );

  // Filtros do Extrato / Ledger
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerDirectionFilter, setLedgerDirectionFilter] =
    useState<LedgerDirectionFilter>("all");
  const [ledgerGroupFilter, setLedgerGroupFilter] =
    useState<LedgerGroupFilter>("all");
  const [ledgerRoundFilter, setLedgerRoundFilter] = useState("all");
  const [inspectedEntryId, setInspectedEntryId] = useState<string | null>(null);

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
          LEDGER_CATEGORY_META[entry.category].group !== ledgerGroupFilter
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
          LEDGER_CATEGORY_META[entry.category].label
            .toLowerCase()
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

  const defaultFinalPosition = activeClub?.standing?.position ?? 3;
  const projectedFinalPosition =
    positionOverride && positionOverride.clubId === activeClub?.id
      ? positionOverride.position
      : defaultFinalPosition;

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

  const clubWinRatePct = useMemo(() => {
    const st = activeClub?.standing;
    if (!st || st.played <= 0) return null;
    return Math.round((st.wins / st.played) * 100);
  }, [activeClub?.standing]);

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
      clubWinRatePct,
    });
  }, [
    balances,
    payroll,
    policy,
    financeState,
    projectionScenario,
    projectedFinalPosition,
    projectedCupStage,
    clubWinRatePct,
  ]);

  // Estado do Simulador "E se?" de Mercado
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
  const [isSettlementDialogOpen, setSettlementDialogOpen] = useState(false);
  const [feedback, setFeedback] = useState<FinanceFeedbackBanner | null>(null);

  const pushFeedback = useCallback(
    (tone: FinanceFeedbackBanner["tone"], message: string) => {
      feedbackSeqRef.current += 1;
      setFeedback({ id: feedbackSeqRef.current, tone, message });
    },
    [],
  );

  const dismissFeedback = useCallback(() => setFeedback(null), []);

  const actor = useMemo<FinanceActor>(
    () => ({
      federationId: activeScenario?.federationId ?? federationId,
      clubId: userClubId,
      displayName: activeScenario?.currentUser.name ?? "Você (Organizador)",
      role: userRole,
    }),
    [
      activeScenario?.federationId,
      activeScenario?.currentUser.name,
      federationId,
      userClubId,
      userRole,
    ],
  );

  const persistNextState = useCallback(
    (nextState: ClubFinanceState) => {
      const storageFedId = activeScenario?.federationId ?? federationId;
      savePersistedClubFinanceState(storageFedId, nextState.clubId, nextState);
      setResolved((prev) => ({
        ...prev,
        federationId,
        persistedFinanceByClub:
          prev.federationId === federationId
            ? { ...prev.persistedFinanceByClub, [nextState.clubId]: nextState }
            : { [nextState.clubId]: nextState },
      }));
    },
    [activeScenario?.federationId, federationId],
  );

  const getRoundSettlementPreview = useCallback(
    (input: {
      outcome: RoundMatchOutcome;
      goalsFor: number;
      goalsAgainst: number;
      opponentName: string;
    }): RoundSettlementPreview | null => {
      if (!financeState || !policy || !payroll) return null;
      return buildRoundSettlementPreview({
        state: financeState,
        policy,
        payroll,
        ...input,
      });
    },
    [financeState, policy, payroll],
  );

  const handlePostAdminAdjustment = useCallback(
    (input: {
      direction: LedgerDirection;
      category: LedgerEntryCategory;
      amount: number;
      description: string;
      causeRef: string;
      counterpartyLabel?: string;
      idempotencyKey?: string;
    }): FinanceActionResult => {
      if (!financeState || !policy) {
        const err: FinanceActionResult = {
          ok: false,
          code: "ECONOMY_DISABLED",
          message: "Nenhum ledger ativo carregado para este clube.",
        };
        pushFeedback("tertiary", err.message);
        return err;
      }

      actionSeqRef.current += 1;
      const nowIso = new Date().toISOString();
      const idempotencyKey =
        input.idempotencyKey?.trim() ||
        `adj:${financeState.federationId}:${financeState.clubId}:v${financeState.version}:${actionSeqRef.current}:${nowIso}`;
      const result = postAdminAdjustment({
        state: financeState,
        actor,
        policy,
        isEconomyFrozen,
        direction: input.direction,
        category: input.category,
        amount: input.amount,
        description: input.description,
        causeRef: input.causeRef,
        counterpartyLabel: input.counterpartyLabel,
        idempotencyKey,
        nowIso,
      });

      if (result.ok) {
        persistNextState(result.state);
        pushFeedback("primary", result.message);
      } else {
        pushFeedback("tertiary", result.message);
      }
      return result;
    },
    [
      financeState,
      policy,
      actor,
      isEconomyFrozen,
      persistNextState,
      pushFeedback,
    ],
  );

  const handleReverseEntry = useCallback(
    (targetEntryId: string, reason: string): FinanceActionResult => {
      if (!financeState || !policy) {
        const err: FinanceActionResult = {
          ok: false,
          code: "ECONOMY_DISABLED",
          message: "Nenhum ledger ativo carregado para este clube.",
        };
        pushFeedback("tertiary", err.message);
        return err;
      }

      const nowIso = new Date().toISOString();
      // Chave determinística por lançamento alvo garante idempotência contra duplo clique
      const idempotencyKey = `rev:${financeState.federationId}:${financeState.clubId}:${targetEntryId}`;
      const result = reverseLedgerEntry({
        state: financeState,
        actor,
        policy,
        isEconomyFrozen,
        targetEntryId,
        reason,
        idempotencyKey,
        nowIso,
      });

      if (result.ok) {
        persistNextState(result.state);
        pushFeedback("quaternary", result.message);
      } else {
        pushFeedback("tertiary", result.message);
      }
      return result;
    },
    [
      financeState,
      policy,
      actor,
      isEconomyFrozen,
      persistNextState,
      pushFeedback,
    ],
  );

  const handleSettleNextRound = useCallback(
    (input: {
      outcome: RoundMatchOutcome;
      goalsFor: number;
      goalsAgainst: number;
      opponentName: string;
    }): FinanceActionResult => {
      if (!financeState || !policy || !payroll) {
        const err: FinanceActionResult = {
          ok: false,
          code: "ECONOMY_DISABLED",
          message: "Nenhum ledger ativo carregado para liquidar rodada.",
        };
        pushFeedback("tertiary", err.message);
        return err;
      }

      const nowIso = new Date().toISOString();
      const result = settleNextFinancialRound({
        state: financeState,
        actor,
        policy,
        payroll,
        isEconomyFrozen,
        outcome: input.outcome,
        goalsFor: input.goalsFor,
        goalsAgainst: input.goalsAgainst,
        opponentName: input.opponentName,
        nowIso,
      });

      if (result.ok) {
        persistNextState(result.state);
        pushFeedback("secondary", result.message);
      } else {
        pushFeedback("tertiary", result.message);
      }
      return result;
    },
    [
      financeState,
      policy,
      payroll,
      actor,
      isEconomyFrozen,
      persistNextState,
      pushFeedback,
    ],
  );

  const handleExportCsv = useCallback(() => {
    if (!financeState || !balances || !policy) return;
    const csv = exportLedgerToCsv({
      entries: [...filteredLedgerEntries].reverse(),
      runningBalanceById: balances.runningBalanceById,
      currencySymbol: policy.currencySymbol,
    });
    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const slug = (activeClub?.abbreviation ?? "clube").toLowerCase();
    link.download = `ledger-${slug}-rodada-${financeState.currentRoundNumber}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushFeedback(
      "secondary",
      `Extrato exportado em CSV (${filteredLedgerEntries.length} lançamentos).`,
    );
  }, [
    financeState,
    balances,
    policy,
    filteredLedgerEntries,
    activeClub?.abbreviation,
    pushFeedback,
  ]);

  return {
    isHydrated: activeIsHydrated,
    scenario: activeScenario,
    activeClub,
    liveClubs,
    policy,
    isMemberOfFederation,
    isDraftLocked,
    isStaffOrAdmin,
    isEconomyFrozen,
    userRole,
    financeState,
    balances,
    payroll,
    cashflowTimeline,
    categoryBreakdown,
    healthAlerts,
    leagueFinanceRows,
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
    availableLedgerRounds,
    filteredLedgerEntries,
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
    isSettlementDialogOpen,
    setSettlementDialogOpen,
    getRoundSettlementPreview,
    handlePostAdminAdjustment,
    handleReverseEntry,
    handleSettleNextRound,
    handleExportCsv,
    feedback,
    dismissFeedback,
  };
}
