"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import type { PositionCategory } from "../../../../../../types/players";
import {
  loadStoredOnboardingPatch,
  resolveFederationScenarioClient,
} from "../../../_shared/federation-invites-store";
import type { UserFederationRole } from "../../../_shared/user-memberships";
import { notifyUserMembershipsChanged } from "../../../_shared/user-memberships-store";
import {
  resolveDraftPositionCategory,
  type DraftMode,
  type DraftPlayer,
} from "../../../new/draft/_components/draft-types";
import { ALL_OPT_PLAYERS } from "../../../new/setup/_components/player-selection-table/player-selection-table";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import {
  buildDraftRoomInitialState,
  changeLobbyDraftMode,
  computeClubDraftSummaries,
  computeDraftRoomKpis,
  finalizeDraftRoom,
  moveShortlistPlayer,
  nominateAuctionPlayer,
  pauseDraftRoom,
  placeOpeningAuctionBid,
  rerollBalancedDraftRoom,
  resolveDraftRoomActiveTab,
  resolveTurnTimeout,
  resumeDraftRoom,
  settleOpeningAuctionLot,
  simulateOpponentAction,
  startDraftRoom,
  submitDraftPick,
  toggleShortlistPlayer,
  validateDraftPick,
  validateOpeningAuctionBid,
  type ClubDraftRoomSummary,
  type DraftPickValidationResult,
  type DraftRoomActor,
  type DraftRoomKpiSummary,
  type DraftRoomState,
  type DraftRoomViewTab,
  type PendingDraftRoomTabSelection,
} from "./draft-room-engine";
import {
  clearPersistedDraftRoomState,
  loadPersistedDraftRoomState,
  loadWizardDraftConfigOverride,
  savePersistedDraftRoomState,
} from "./draft-room-store";

export type DraftPoolSectorFilter = "ALL" | PositionCategory;

export type DraftPoolSortKey = "overall_desc" | "overall_asc" | "name_asc";

export type DraftConnectionState = "connected" | "syncing";

export interface DraftRoomFeedback {
  id: number;
  tone: "primary" | "secondary" | "tertiary" | "quaternary";
  message: string;
}

export interface PendingDraftAction {
  kind:
    | "start"
    | "pick"
    | "nominate"
    | "bid"
    | "settle"
    | "timeout"
    | "reroll"
    | "finalize";
  playerId?: string;
  label: string;
}

export interface EnrichedPoolPlayer {
  player: DraftPlayer;
  category: PositionCategory;
  isShortlisted: boolean;
  dryRun: DraftPickValidationResult | null;
}

export interface UseFederationDraftRoomResult {
  isHydrated: boolean;
  scenario: FederationOnboardingScenario | null;
  roomState: DraftRoomState | null;
  activeTab: DraftRoomViewTab;
  setActiveTab: (tab: DraftRoomViewTab) => void;
  userRole: UserFederationRole;
  isStaffOrAdmin: boolean;
  isMemberOfFederation: boolean;
  userClubId: string | null;
  userClubSummary: ClubDraftRoomSummary | null;
  clubSummaries: ClubDraftRoomSummary[];
  kpis: DraftRoomKpiSummary | null;
  isUsersTurn: boolean;
  connectionState: DraftConnectionState;
  serverOffsetMs: number;
  pendingAction: PendingDraftAction | null;
  feedback: DraftRoomFeedback | null;
  dismissFeedback: () => void;
  autoAdvanceRivals: boolean;
  setAutoAdvanceRivals: (enabled: boolean) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  sectorFilter: DraftPoolSectorFilter;
  setSectorFilter: (sector: DraftPoolSectorFilter) => void;
  onlyEligible: boolean;
  setOnlyEligible: (only: boolean) => void;
  sortKey: DraftPoolSortKey;
  setSortKey: (sort: DraftPoolSortKey) => void;
  filteredPool: EnrichedPoolPlayer[];
  shortlistPlayers: EnrichedPoolPlayer[];
  sectorAvailableCounts: Record<DraftPoolSectorFilter, number>;
  eligiblePoolCount: number;
  candidatePlayer: DraftPlayer | null;
  candidateValidation: DraftPickValidationResult | null;
  candidateSubmitError: string | null;
  openPickConfirm: (player: DraftPlayer) => void;
  closePickConfirm: () => void;
  handleChangeLobbyMode: (mode: DraftMode) => void;
  handleStartDraft: () => void;
  handlePauseDraft: () => void;
  handleResumeDraft: () => void;
  handleConfirmPick: () => void;
  handlePlaceAuctionBid: (amount: number) => void;
  handleSettleAuctionLot: () => void;
  handleForceTimeoutAutoPick: () => void;
  handleSimulateSingleRivalTurn: () => void;
  handleRerollBalanced: (customSeed?: string) => void;
  handleFinalizeDraft: () => void;
  handleResetToLivePreview: () => void;
  handleToggleShortlist: (playerId: string) => void;
  handleMoveShortlist: (playerId: string, direction: "up" | "down") => void;
  validateUserBidDryRun: (amount: number) => DraftPickValidationResult | null;
}

const SERVER_CONFIRM_DELAY_MS = 280;
const RIVAL_AUTO_TURN_DELAY_MS = 950;

export function useFederationDraftRoom(params: {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialTab?: string | null;
}): UseFederationDraftRoomResult {
  const { federationId, initialScenario, initialTab = null } = params;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { memberships, refreshMemberships } = useActiveFederation();

  const [isHydrated, setIsHydrated] = useState(false);
  const [scenario, setScenario] = useState<FederationOnboardingScenario | null>(
    initialScenario,
  );
  const [roomState, setRoomState] = useState<DraftRoomState | null>(null);
  const roomStateRef = useRef<DraftRoomState | null>(null);
  const [userClubId, setUserClubId] = useState<string | null>(
    initialScenario?.initialMemberClubId ?? null,
  );
  const [userRole, setUserRole] = useState<UserFederationRole>(
    initialScenario?.initialUserRole ?? "member",
  );
  const liveQueryTab = isHydrated
    ? searchParams.get("tab")
    : (searchParams.get("tab") ?? initialTab);
  const [pendingTab, setPendingTab] =
    useState<PendingDraftRoomTabSelection | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [sectorFilter, setSectorFilter] =
    useState<DraftPoolSectorFilter>("ALL");
  const [onlyEligible, setOnlyEligible] = useState(false);
  const [sortKey, setSortKey] = useState<DraftPoolSortKey>("overall_desc");

  const [pendingAction, setPendingAction] = useState<PendingDraftAction | null>(
    null,
  );
  const pendingActionRef = useRef<PendingDraftAction | null>(null);
  const [candidatePlayerId, setCandidatePlayerId] = useState<string | null>(
    null,
  );
  const [candidateSubmitError, setCandidateSubmitError] = useState<
    string | null
  >(null);
  const [autoAdvanceRivals, setAutoAdvanceRivals] = useState(true);
  const [feedback, setFeedback] = useState<DraftRoomFeedback | null>(null);
  const feedbackSeqRef = useRef(0);
  const confirmTimerRef = useRef<number | null>(null);
  const rivalTimerRef = useRef<number | null>(null);
  const initialScenarioRef = useRef<FederationOnboardingScenario | null>(
    initialScenario,
  );
  const lastTimeoutAttemptKeyRef = useRef<string | null>(null);
  const serverOffsetMs = 0;

  useEffect(() => {
    initialScenarioRef.current = initialScenario;
  }, [initialScenario]);

  useEffect(() => {
    roomStateRef.current = roomState;
  }, [roomState]);

  const pushFeedback = useCallback(
    (tone: DraftRoomFeedback["tone"], message: string) => {
      feedbackSeqRef.current += 1;
      setFeedback({ id: feedbackSeqRef.current, tone, message });
    },
    [],
  );

  const dismissFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
      if (rivalTimerRef.current !== null) {
        window.clearTimeout(rivalTimerRef.current);
      }
    };
  }, []);

  // Hidratação multi-tenant segura do cenário + estado persistido da Sala de Draft
  // Depende apenas de `federationId` para não re-hidratar quando `?tab=` muda e o
  // Server Component entrega uma nova referência de `initialScenario`.
  useEffect(() => {
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = null;
    }
    if (rivalTimerRef.current !== null) {
      window.clearTimeout(rivalTimerRef.current);
      rivalTimerRef.current = null;
    }
    pendingActionRef.current = null;
    lastTimeoutAttemptKeyRef.current = null;
    setPendingAction(null);
    setCandidatePlayerId(null);
    setCandidateSubmitError(null);
    setFeedback(null);

    const matchingInitial =
      initialScenarioRef.current?.federationId === federationId
        ? initialScenarioRef.current
        : null;
    const { scenario: resolved } = resolveFederationScenarioClient(
      federationId,
      matchingInitial,
    );
    setScenario(resolved);

    if (!resolved) {
      roomStateRef.current = null;
      setRoomState(null);
      setIsHydrated(true);
      return;
    }

    const patch = loadStoredOnboardingPatch(federationId);
    const effectiveClubId = patch
      ? patch.currentMemberClubId
      : resolved.initialMemberClubId;
    const effectiveRole: UserFederationRole =
      patch?.grantedStaffRole ?? resolved.initialUserRole ?? "member";

    setUserClubId(effectiveClubId);
    setUserRole(effectiveRole);

    const persisted = loadPersistedDraftRoomState(federationId);
    if (persisted) {
      const syncedClubs = persisted.clubs.map((club) => ({
        ...club,
        isUserClub: effectiveClubId !== null && club.id === effectiveClubId,
      }));
      const syncedState: DraftRoomState = {
        ...persisted,
        clubs: syncedClubs,
      };
      roomStateRef.current = syncedState;
      setRoomState(syncedState);
      setIsHydrated(true);
      return;
    }

    const wizardOverride = loadWizardDraftConfigOverride(federationId);
    const initial = buildDraftRoomInitialState({
      scenario: resolved,
      pool: ALL_OPT_PLAYERS,
      userClubId: effectiveClubId,
      nowMs: Date.now() + serverOffsetMs,
      draftConfigOverride: wizardOverride ?? undefined,
    });

    roomStateRef.current = initial;
    setRoomState(initial);
    setIsHydrated(true);
  }, [federationId]);

  const activeTab = useMemo(
    () =>
      resolveDraftRoomActiveTab({
        federationId,
        liveQueryTab,
        pendingTab,
        roomStatus: roomState?.status ?? null,
      }),
    [federationId, liveQueryTab, pendingTab, roomState?.status],
  );

  useEffect(() => {
    if (
      pendingTab &&
      (pendingTab.federationId !== federationId ||
        liveQueryTab !== pendingTab.previousQueryTab ||
        liveQueryTab === pendingTab.tab)
    ) {
      setPendingTab(null);
    }
  }, [federationId, liveQueryTab, pendingTab]);

  const setActiveTab = useCallback(
    (tab: DraftRoomViewTab) => {
      if (
        tab === activeTab &&
        (liveQueryTab === tab || pendingTab?.tab === tab)
      ) {
        return;
      }
      setPendingTab({
        federationId,
        tab,
        previousQueryTab: liveQueryTab,
      });
      const cleanPath = pathname.split(/[?#]/)[0] ?? pathname;
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.set("tab", tab);
      router.replace(`${cleanPath}?${nextParams.toString()}`, {
        scroll: false,
      });
    },
    [
      activeTab,
      federationId,
      liveQueryTab,
      pathname,
      pendingTab?.tab,
      router,
      searchParams,
    ],
  );

  const isStaffOrAdmin =
    userRole === "owner" || userRole === "admin" || userRole === "commissioner";

  const isMemberOfFederation = useMemo(
    () => memberships.some((item) => item.federationId === federationId),
    [memberships, federationId],
  );

  const actor = useMemo<DraftRoomActor>(() => {
    return {
      name: scenario?.currentUser.name ?? "Você (Técnico)",
      role: userRole,
    };
  }, [scenario?.currentUser.name, userRole]);

  const clubSummaries = useMemo(
    () => (roomState ? computeClubDraftSummaries(roomState) : []),
    [roomState],
  );

  const kpis = useMemo(
    () => (roomState ? computeDraftRoomKpis(roomState, clubSummaries) : null),
    [roomState, clubSummaries],
  );

  const userClubSummary = useMemo(
    () =>
      userClubId
        ? (clubSummaries.find((item) => item.club.id === userClubId) ?? null)
        : null,
    [clubSummaries, userClubId],
  );

  const isUsersTurn = useMemo(() => {
    if (!roomState || roomState.status !== "live" || !userClubId) return false;
    if (roomState.config.draftMode === "balanced_auto") return false;
    if (
      roomState.config.draftMode === "opening_auction" &&
      roomState.activeAuction
    ) {
      return false;
    }
    const activeSlot = roomState.schedule[roomState.currentSlotIndex];
    return Boolean(
      activeSlot &&
        activeSlot.status === "active" &&
        activeSlot.clubId === userClubId,
    );
  }, [roomState, userClubId]);

  // Commit puro fora de updaters do React: persiste e notifica outros providers
  const commitState = useCallback(
    (nextState: DraftRoomState, prevStatus?: DraftRoomState["status"]) => {
      roomStateRef.current = nextState;
      setRoomState(nextState);
      savePersistedDraftRoomState(nextState);
      if (prevStatus !== "completed" && nextState.status === "completed") {
        notifyUserMembershipsChanged();
        refreshMemberships();
      }
    },
    [refreshMemberships],
  );

  /**
   * Padrão sem UI otimista e livre de side effects dentro de updater funcional:
   * exibe estado pendente, executa sobre `roomStateRef.current` ao confirmar e
   * então chama `commitState` e `pushFeedback` fora do updater.
   */
  const runConfirmedServerAction = useCallback(
    (
      action: PendingDraftAction,
      executor: (
        current: DraftRoomState,
        nowMs: number,
      ) => {
        ok: boolean;
        state: DraftRoomState;
        message: string;
      },
      onSettled?: (ok: boolean, message: string) => void,
    ) => {
      if (
        pendingActionRef.current !== null ||
        confirmTimerRef.current !== null ||
        !roomStateRef.current
      ) {
        return;
      }
      pendingActionRef.current = action;
      setPendingAction(action);

      confirmTimerRef.current = window.setTimeout(() => {
        confirmTimerRef.current = null;
        const latest = roomStateRef.current;
        if (!latest) {
          pendingActionRef.current = null;
          setPendingAction(null);
          return;
        }

        const result = executor(latest, Date.now() + serverOffsetMs);
        pendingActionRef.current = null;
        setPendingAction(null);

        if (result.ok) {
          commitState(result.state, latest.status);
          pushFeedback(
            result.state.status === "completed" ? "primary" : "secondary",
            result.message,
          );
          onSettled?.(true, result.message);
        } else {
          pushFeedback("tertiary", result.message);
          onSettled?.(false, result.message);
        }
      }, SERVER_CONFIRM_DELAY_MS);
    },
    [commitState, pushFeedback],
  );

  // Reavalia expiração caso o relógio tenha zerado enquanto uma ação estava pendente
  useEffect(() => {
    if (pendingAction !== null || !roomState || roomState.status !== "live") {
      return;
    }
    if (roomState.config.draftMode === "balanced_auto") return;

    const activeDeadline =
      roomState.config.draftMode === "opening_auction" &&
      roomState.activeAuction
        ? roomState.activeAuction.endsAtMs
        : roomState.turnEndsAtMs;

    if (
      activeDeadline !== null &&
      Date.now() + serverOffsetMs >= activeDeadline
    ) {
      const attemptKey = `${roomState.version}:${activeDeadline}`;
      if (lastTimeoutAttemptKeyRef.current === attemptKey) {
        return;
      }
      lastTimeoutAttemptKeyRef.current = attemptKey;

      runConfirmedServerAction(
        {
          kind: "timeout",
          label: "Processando encerramento oficial do relógio...",
        },
        (latest, nowMs) =>
          resolveTurnTimeout(
            latest,
            { name: "Relógio Oficial", role: "system" },
            nowMs,
          ),
      );
    }
  }, [pendingAction, roomState, runConfirmedServerAction]);

  // Avanço automático suave dos turnos de clubes rivais (sem side effects em updater)
  useEffect(() => {
    if (rivalTimerRef.current !== null) {
      window.clearTimeout(rivalTimerRef.current);
      rivalTimerRef.current = null;
    }

    if (
      !autoAdvanceRivals ||
      !roomState ||
      roomState.status !== "live" ||
      pendingAction !== null ||
      roomState.config.draftMode === "balanced_auto"
    ) {
      return;
    }

    if (
      roomState.config.draftMode === "opening_auction" &&
      roomState.activeAuction !== null
    ) {
      return;
    }

    const activeSlot = roomState.schedule[roomState.currentSlotIndex];
    if (!activeSlot || activeSlot.status !== "active") return;

    const activeClub = roomState.clubs.find((c) => c.id === activeSlot.clubId);
    if (!activeClub || activeClub.isUserClub) return;

    rivalTimerRef.current = window.setTimeout(() => {
      rivalTimerRef.current = null;
      const latest = roomStateRef.current;
      if (!latest || latest.status !== "live") return;

      const result = simulateOpponentAction(
        latest,
        Date.now() + serverOffsetMs,
      );
      if (!result.ok) return;

      commitState(result.state, latest.status);
      if (result.state.status === "completed") {
        pushFeedback("primary", result.message);
      }
    }, RIVAL_AUTO_TURN_DELAY_MS);

    return () => {
      if (rivalTimerRef.current !== null) {
        window.clearTimeout(rivalTimerRef.current);
        rivalTimerRef.current = null;
      }
    };
  }, [autoAdvanceRivals, commitState, pendingAction, pushFeedback, roomState]);

  const poolSnapshotNowMs = roomState?.turnStartedAtMs ?? 0;
  const shouldEvaluatePoolDryRun =
    activeTab === "live" &&
    Boolean(userClubId) &&
    roomState !== null &&
    roomState.status !== "completed" &&
    !(
      roomState.config.draftMode === "balanced_auto" &&
      roomState.status === "live"
    );

  // Desacopla validação O(N) da pool do estado da shortlist para não revalidar ao favoritar
  // e pula pré-validação fora da aba Mesa ao Vivo, em balanced_auto ao vivo ou pós-draft.
  const baseAvailablePool = useMemo<
    Array<{
      player: DraftPlayer;
      category: PositionCategory;
      dryRun: DraftPickValidationResult | null;
    }>
  >(() => {
    if (!roomState || activeTab !== "live") return [];
    const draftedIds = new Set(roomState.picks.map((pick) => pick.playerId));
    const list: Array<{
      player: DraftPlayer;
      category: PositionCategory;
      dryRun: DraftPickValidationResult | null;
    }> = [];

    for (const player of roomState.pool) {
      if (draftedIds.has(player.id)) continue;
      const category = resolveDraftPositionCategory(player.position);
      if (!category) continue;

      const dryRun =
        shouldEvaluatePoolDryRun && userClubId
          ? validateDraftPick(roomState, {
              clubId: userClubId,
              playerId: player.id,
              nowMs: poolSnapshotNowMs,
              ignoreTurnCheck: true,
              ignoreRoomStatus: true,
            })
          : null;

      list.push({ player, category, dryRun });
    }
    return list;
    // Depende apenas dos campos estruturais de regras (exclui shortlistsByClubId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeTab,
    shouldEvaluatePoolDryRun,
    roomState?.picks,
    roomState?.pool,
    roomState?.schedule,
    roomState?.currentSlotIndex,
    roomState?.clubs,
    roomState?.config,
    roomState?.activeAuction,
    roomState?.status,
    userClubId,
    poolSnapshotNowMs,
  ]);

  const userShortlistIds = useMemo(
    () =>
      userClubId && roomState
        ? (roomState.shortlistsByClubId[userClubId] ?? [])
        : [],
    [roomState, userClubId],
  );

  const availablePoolEnriched = useMemo<EnrichedPoolPlayer[]>(() => {
    const shortlistSet = new Set(userShortlistIds);
    return baseAvailablePool.map((item) => ({
      ...item,
      isShortlisted: shortlistSet.has(item.player.id),
    }));
  }, [baseAvailablePool, userShortlistIds]);

  const sectorAvailableCounts = useMemo<
    Record<DraftPoolSectorFilter, number>
  >(() => {
    const counts: Record<DraftPoolSectorFilter, number> = {
      ALL: availablePoolEnriched.length,
      GK: 0,
      DEF: 0,
      MID: 0,
      FWD: 0,
    };
    for (const entry of availablePoolEnriched) {
      counts[entry.category] += 1;
    }
    return counts;
  }, [availablePoolEnriched]);

  const eligiblePoolCount = useMemo(() => {
    if (!userClubId || roomState?.status === "completed") return 0;
    let count = 0;
    for (const entry of availablePoolEnriched) {
      if (!entry.dryRun || entry.dryRun.valid) {
        count += 1;
      }
    }
    return count;
  }, [availablePoolEnriched, roomState?.status, userClubId]);

  const filteredPool = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const list = availablePoolEnriched.filter((entry) => {
      if (sectorFilter !== "ALL" && entry.category !== sectorFilter) {
        return false;
      }
      if (onlyEligible && entry.dryRun && !entry.dryRun.valid) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        entry.player.name.toLowerCase().includes(normalizedQuery) ||
        entry.player.position.toLowerCase().includes(normalizedQuery) ||
        entry.player.nationality.toLowerCase().includes(normalizedQuery) ||
        entry.player.originalClub.toLowerCase().includes(normalizedQuery)
      );
    });

    return [...list].sort((a, b) => {
      if (sortKey === "overall_desc") {
        if (b.player.overall !== a.player.overall) {
          return b.player.overall - a.player.overall;
        }
        return a.player.name.localeCompare(b.player.name, "pt-BR");
      }
      if (sortKey === "overall_asc") {
        if (a.player.overall !== b.player.overall) {
          return a.player.overall - b.player.overall;
        }
        return a.player.name.localeCompare(b.player.name, "pt-BR");
      }
      return a.player.name.localeCompare(b.player.name, "pt-BR");
    });
  }, [availablePoolEnriched, onlyEligible, searchQuery, sectorFilter, sortKey]);

  const shortlistPlayers = useMemo<EnrichedPoolPlayer[]>(() => {
    const map = new Map(
      availablePoolEnriched.map((entry) => [entry.player.id, entry]),
    );
    const items: EnrichedPoolPlayer[] = [];
    for (const id of userShortlistIds) {
      const found = map.get(id);
      if (found) items.push(found);
    }
    return items;
  }, [availablePoolEnriched, userShortlistIds]);

  const candidatePlayer = useMemo(
    () =>
      candidatePlayerId && roomState
        ? (roomState.pool.find((p) => p.id === candidatePlayerId) ?? null)
        : null,
    [candidatePlayerId, roomState],
  );

  const candidateValidation = useMemo(() => {
    if (!roomState || !candidatePlayer || !userClubId) return null;
    return validateDraftPick(roomState, {
      clubId: userClubId,
      playerId: candidatePlayer.id,
      nowMs: poolSnapshotNowMs,
    });
  }, [candidatePlayer, poolSnapshotNowMs, roomState, userClubId]);

  const openPickConfirm = useCallback((player: DraftPlayer) => {
    setCandidateSubmitError(null);
    setCandidatePlayerId(player.id);
  }, []);

  const closePickConfirm = useCallback(() => {
    setCandidateSubmitError(null);
    setCandidatePlayerId(null);
  }, []);

  const handleChangeLobbyMode = useCallback(
    (mode: DraftMode) => {
      const current = roomStateRef.current;
      if (!current || !isStaffOrAdmin) return;
      const res = changeLobbyDraftMode(
        current,
        mode,
        actor,
        Date.now() + serverOffsetMs,
      );
      if (res.ok) {
        commitState(res.state, current.status);
        pushFeedback("secondary", res.message);
      } else {
        pushFeedback("tertiary", res.message);
      }
    },
    [actor, commitState, isStaffOrAdmin, pushFeedback],
  );

  const handleStartDraft = useCallback(() => {
    if (!isStaffOrAdmin) return;
    runConfirmedServerAction(
      { kind: "start", label: "Abrindo Sala de Draft e travando snapshot..." },
      (latest, nowMs) => startDraftRoom(latest, actor, nowMs),
    );
  }, [actor, isStaffOrAdmin, runConfirmedServerAction]);

  const handlePauseDraft = useCallback(() => {
    const current = roomStateRef.current;
    if (!current || !isStaffOrAdmin) return;
    const res = pauseDraftRoom(current, actor, Date.now() + serverOffsetMs);
    if (res.ok) {
      commitState(res.state, current.status);
      pushFeedback("quaternary", res.message);
    }
  }, [actor, commitState, isStaffOrAdmin, pushFeedback]);

  const handleResumeDraft = useCallback(() => {
    const current = roomStateRef.current;
    if (!current || !isStaffOrAdmin) return;
    const res = resumeDraftRoom(current, actor, Date.now() + serverOffsetMs);
    if (res.ok) {
      commitState(res.state, current.status);
      pushFeedback("primary", res.message);
    }
  }, [actor, commitState, isStaffOrAdmin, pushFeedback]);

  const handleConfirmPick = useCallback(() => {
    const current = roomStateRef.current;
    if (!current || !candidatePlayer || !userClubId) return;
    setCandidateSubmitError(null);
    const isAuction = current.config.draftMode === "opening_auction";
    runConfirmedServerAction(
      {
        kind: isAuction ? "nominate" : "pick",
        playerId: candidatePlayer.id,
        label: isAuction
          ? `Confirmando nomeação de ${candidatePlayer.name} no servidor...`
          : `Validando e registrando ${candidatePlayer.name} no servidor...`,
      },
      (latest, nowMs) =>
        isAuction
          ? nominateAuctionPlayer(latest, {
              clubId: userClubId,
              playerId: candidatePlayer.id,
              actor,
              nowMs,
            })
          : submitDraftPick(latest, {
              clubId: userClubId,
              playerId: candidatePlayer.id,
              actor,
              source: "manual_pick",
              nowMs,
            }),
      (ok, message) => {
        if (ok) {
          setCandidateSubmitError(null);
          setCandidatePlayerId(null);
        } else {
          setCandidateSubmitError(message);
        }
      },
    );
  }, [actor, candidatePlayer, runConfirmedServerAction, userClubId]);

  const handlePlaceAuctionBid = useCallback(
    (amount: number) => {
      if (!userClubId) return;
      runConfirmedServerAction(
        {
          kind: "bid",
          label: "Validando lance oficial no servidor...",
        },
        (latest, nowMs) =>
          placeOpeningAuctionBid(latest, {
            clubId: userClubId,
            amount,
            actor,
            nowMs,
          }),
      );
    },
    [actor, runConfirmedServerAction, userClubId],
  );

  const handleSettleAuctionLot = useCallback(() => {
    runConfirmedServerAction(
      { kind: "settle", label: "Liquidando lote e debitando caixa..." },
      (latest, nowMs) => settleOpeningAuctionLot(latest, actor, nowMs),
    );
  }, [actor, runConfirmedServerAction]);

  const handleForceTimeoutAutoPick = useCallback(() => {
    runConfirmedServerAction(
      { kind: "timeout", label: "Aplicando política oficial de timeout..." },
      (latest, nowMs) =>
        resolveTurnTimeout(
          latest,
          isStaffOrAdmin ? actor : { name: "Relógio Oficial", role: "system" },
          nowMs,
        ),
    );
  }, [actor, isStaffOrAdmin, runConfirmedServerAction]);

  const handleSimulateSingleRivalTurn = useCallback(() => {
    const current = roomStateRef.current;
    if (!current || current.status !== "live" || pendingAction !== null) {
      return;
    }
    const res = simulateOpponentAction(current, Date.now() + serverOffsetMs);
    if (res.ok) {
      commitState(res.state, current.status);
      pushFeedback("secondary", res.message);
    } else {
      pushFeedback("tertiary", res.message);
    }
  }, [commitState, pendingAction, pushFeedback]);

  const handleRerollBalanced = useCallback(
    (customSeed?: string) => {
      if (!isStaffOrAdmin) return;
      runConfirmedServerAction(
        { kind: "reroll", label: "Executando novo sorteio por seed..." },
        (latest, nowMs) =>
          rerollBalancedDraftRoom(latest, actor, nowMs, customSeed),
      );
    },
    [actor, isStaffOrAdmin, runConfirmedServerAction],
  );

  const handleFinalizeDraft = useCallback(() => {
    if (!isStaffOrAdmin) return;
    runConfirmedServerAction(
      {
        kind: "finalize",
        label: "Travando elencos oficiais e liberando a temporada...",
      },
      (latest, nowMs) => finalizeDraftRoom(latest, actor, nowMs),
    );
  }, [actor, isStaffOrAdmin, runConfirmedServerAction]);

  const handleResetToLivePreview = useCallback(() => {
    if (!scenario || !isStaffOrAdmin) return;
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = null;
    }
    if (rivalTimerRef.current !== null) {
      window.clearTimeout(rivalTimerRef.current);
      rivalTimerRef.current = null;
    }
    pendingActionRef.current = null;
    lastTimeoutAttemptKeyRef.current = null;
    setPendingAction(null);
    setCandidatePlayerId(null);
    setCandidateSubmitError(null);

    clearPersistedDraftRoomState(federationId);
    const fresh = buildDraftRoomInitialState({
      scenario,
      pool: ALL_OPT_PLAYERS,
      userClubId,
      nowMs: Date.now() + serverOffsetMs,
      draftConfigOverride: { draftMode: "snake" },
      forceLiveLobby: true,
    });
    roomStateRef.current = fresh;
    savePersistedDraftRoomState(fresh);
    setRoomState(fresh);
    setActiveTab("live");
    notifyUserMembershipsChanged();
    refreshMemberships();
    pushFeedback(
      "secondary",
      "Nova Sala de Draft aberta em modo Lobby para simulação de pré-temporada.",
    );
  }, [
    federationId,
    isStaffOrAdmin,
    pushFeedback,
    refreshMemberships,
    scenario,
    setActiveTab,
    userClubId,
  ]);

  const handleToggleShortlist = useCallback(
    (playerId: string) => {
      const current = roomStateRef.current;
      if (!current || !userClubId) return;
      const next = toggleShortlistPlayer(current, userClubId, playerId);
      commitState(next, current.status);
    },
    [commitState, userClubId],
  );

  const handleMoveShortlist = useCallback(
    (playerId: string, direction: "up" | "down") => {
      const current = roomStateRef.current;
      if (!current || !userClubId) return;
      const next = moveShortlistPlayer(
        current,
        userClubId,
        playerId,
        direction,
      );
      commitState(next, current.status);
    },
    [commitState, userClubId],
  );

  const validateUserBidDryRun = useCallback(
    (amount: number): DraftPickValidationResult | null => {
      if (!roomState || !userClubId) return null;
      return validateOpeningAuctionBid(roomState, {
        clubId: userClubId,
        amount,
        nowMs: Date.now() + serverOffsetMs,
      });
    },
    [roomState, userClubId],
  );

  return {
    isHydrated,
    scenario,
    roomState,
    activeTab,
    setActiveTab,
    userRole,
    isStaffOrAdmin,
    isMemberOfFederation,
    userClubId,
    userClubSummary,
    clubSummaries,
    kpis,
    isUsersTurn,
    connectionState: pendingAction ? "syncing" : "connected",
    serverOffsetMs,
    pendingAction,
    feedback,
    dismissFeedback,
    autoAdvanceRivals,
    setAutoAdvanceRivals,
    searchQuery,
    setSearchQuery,
    sectorFilter,
    setSectorFilter,
    onlyEligible,
    setOnlyEligible,
    sortKey,
    setSortKey,
    filteredPool,
    shortlistPlayers,
    sectorAvailableCounts,
    eligiblePoolCount,
    candidatePlayer,
    candidateValidation,
    candidateSubmitError,
    openPickConfirm,
    closePickConfirm,
    handleChangeLobbyMode,
    handleStartDraft,
    handlePauseDraft,
    handleResumeDraft,
    handleConfirmPick,
    handlePlaceAuctionBid,
    handleSettleAuctionLot,
    handleForceTimeoutAutoPick,
    handleSimulateSingleRivalTurn,
    handleRerollBalanced,
    handleFinalizeDraft,
    handleResetToLivePreview,
    handleToggleShortlist,
    handleMoveShortlist,
    validateUserBidDryRun,
  };
}
