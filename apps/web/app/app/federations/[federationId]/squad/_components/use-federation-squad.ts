"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import type { PositionCategory } from "../../../../../../types/players";
import type { OnboardingClub } from "../../../_shared/club-assignment";
import {
  loadStoredOnboardingPatch,
  resolveFederationScenarioClient,
} from "../../../_shared/federation-invites-store";
import type { UserFederationRole } from "../../../_shared/user-memberships";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import type { ClubTrainingState } from "../../training/_components/training-engine";
import { loadPersistedClubTrainingState } from "../../training/_components/training-store";
import {
  applyBestFormationAndLineup,
  applyBestLineupForCurrentFormation,
  assignOrSwapPlayerToSlot,
  autoAssignAllSetPieces,
  buildFederationSquadRules,
  buildInitialClubSquadState,
  changeActiveFormation,
  computeSectorDepth,
  computeSquadKpiSummary,
  getActiveGamePlan,
  getStarterSlotByPlayerId,
  isSquadViewTab,
  repositionPitchSlot,
  resetActiveFormationPositions,
  swapTwoPlayers,
  switchSquadGamePlan,
  syncTrainingEvolutionsIntoSquad,
  updatePlayerShirtNumber,
  updatePlayerTransferListing,
  updateSetPieceAssignment,
  updateTacticalInstructions,
  type ClubSquadState,
  type FormationId,
  type GamePlanId,
  type PitchSlotAssignment,
  type SectorDepthEntry,
  type SetPieceRoleKey,
  type SquadActionResult,
  type SquadActor,
  type SquadFederationRules,
  type SquadGamePlan,
  type SquadKpiSummary,
  type SquadPlayer,
  type SquadViewTab,
  type TacticalInstructions,
  type TransferListingStatus,
} from "./squad-engine";
import {
  loadPersistedClubSquadState,
  savePersistedClubSquadState,
} from "./squad-store";

export type PitchInteractionMode = "swap" | "position";
export type SquadLineupFilter = "all" | "bench" | "starters";
export type SquadPositionFilter = "ALL" | PositionCategory;
export type SquadSortKey = "overall" | "position" | "age" | "salary";

export interface SquadFeedbackBanner {
  id: number;
  tone: "primary" | "secondary" | "tertiary" | "quaternary";
  message: string;
}

export interface UseFederationSquadState {
  isHydrated: boolean;
  scenario: FederationOnboardingScenario | null;
  activeClub: OnboardingClub | null;
  rules: SquadFederationRules | null;
  isOwnClub: boolean;
  canManageSquad: boolean;
  isMemberOfFederation: boolean;
  isDraftLocked: boolean;
  userRole: UserFederationRole;
  squadState: ClubSquadState | null;
  activePlan: SquadGamePlan | null;
  starterSlotByPlayerId: Map<string, PitchSlotAssignment>;
  kpiSummary: SquadKpiSummary | null;
  sectorDepth: SectorDepthEntry[];
  activeTab: SquadViewTab;
  setActiveTab: (tab: SquadViewTab) => void;
  pitchMode: PitchInteractionMode;
  setPitchMode: (mode: PitchInteractionMode) => void;
  armedPlayerId: string | null;
  armedPlayer: SquadPlayer | null;
  toggleArmPlayer: (playerId: string) => void;
  clearArmedPlayer: () => void;
  draggingPlayerId: string | null;
  setDraggingPlayerId: (playerId: string | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  positionFilter: SquadPositionFilter;
  setPositionFilter: (filter: SquadPositionFilter) => void;
  lineupFilter: SquadLineupFilter;
  setLineupFilter: (filter: SquadLineupFilter) => void;
  sortKey: SquadSortKey;
  setSortKey: (sort: SquadSortKey) => void;
  filteredSidebarPlayers: SquadPlayer[];
  inspectedPlayer: SquadPlayer | null;
  openPlayerInspector: (playerId: string) => void;
  closePlayerInspector: () => void;
  feedback: SquadFeedbackBanner | null;
  dismissFeedback: () => void;
  handleSwitchPlan: (planId: GamePlanId) => SquadActionResult;
  handleChangeFormation: (formationId: FormationId) => SquadActionResult;
  handleAssignOrSwapToSlot: (
    playerId: string,
    targetSlotId: string,
  ) => SquadActionResult;
  handleSwapPlayers: (
    playerAId: string,
    playerBId: string,
  ) => SquadActionResult;
  handleRepositionSlot: (
    slotId: string,
    x: number,
    y: number,
  ) => SquadActionResult;
  handleResetPositions: () => SquadActionResult;
  handleApplyBestLineup: () => SquadActionResult;
  handleApplyBestFormation: () => SquadActionResult;
  handleUpdateSetPiece: (
    role: SetPieceRoleKey,
    playerId: string,
  ) => SquadActionResult;
  handleAutoAssignSetPieces: () => SquadActionResult;
  handleUpdateInstructions: (
    patch: Partial<TacticalInstructions>,
  ) => SquadActionResult;
  handleUpdateShirtNumber: (
    playerId: string,
    shirtNumber: number,
  ) => SquadActionResult;
  handleUpdateTransferListing: (
    playerId: string,
    listing: TransferListingStatus,
  ) => SquadActionResult;
}

const POSITION_SORT_ORDER: Record<PositionCategory, number> = {
  GK: 0,
  DEF: 1,
  MID: 2,
  FWD: 3,
};

export function useFederationSquad(params: {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialTab?: string | null;
}): UseFederationSquadState {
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
    persistedStateByClub: Record<string, ClubSquadState>;
    trainingStateByClub: Record<string, ClubTrainingState>;
  }>(() => ({
    federationId,
    hydratedKey: null,
    scenario: initialScenario,
    liveClubs: initialScenario?.clubs ?? [],
    persistedStateByClub: {},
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
        persistedStateByClub: {},
        trainingStateByClub: {},
      });
      return;
    }

    const patch = loadStoredOnboardingPatch(scenario.federationId);
    const liveClubs =
      patch && patch.clubs.length > 0 ? patch.clubs : scenario.clubs;

    const candidateClubId =
      membershipForFederation?.club?.id ??
      patch?.currentMemberClubId ??
      scenario.initialMemberClubId ??
      null;

    const persistedStateByClub: Record<string, ClubSquadState> = {};
    const trainingStateByClub: Record<string, ClubTrainingState> = {};

    if (candidateClubId) {
      const trainingSaved = loadPersistedClubTrainingState(
        scenario.federationId,
        candidateClubId,
      );
      if (trainingSaved) {
        trainingStateByClub[candidateClubId] = trainingSaved;
      }

      const squadSaved = loadPersistedClubSquadState(
        scenario.federationId,
        candidateClubId,
      );
      if (squadSaved) {
        persistedStateByClub[candidateClubId] = squadSaved;
      }
    }

    setResolved({
      federationId,
      hydratedKey: expectedHydrationKey,
      scenario,
      liveClubs,
      persistedStateByClub,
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
  const activeClubs = useMemo(
    () =>
      resolved.federationId === federationId
        ? resolved.liveClubs
        : (initialScenario?.clubs ?? []),
    [resolved.federationId, resolved.liveClubs, federationId, initialScenario],
  );

  const userClubId = membershipForFederation?.club?.id ?? null;
  const isMemberOfFederation = Boolean(membershipForFederation);
  // Nunca eleva papel de não-membro usando initialUserRole do cenário mockado
  const userRole: UserFederationRole = membershipForFederation?.role ?? "member";

  const activeClub = useMemo(() => {
    if (userClubId) {
      return (
        activeClubs.find((club) => club.id === userClubId) ??
        membershipForFederation?.club ??
        null
      );
    }
    return null;
  }, [activeClubs, userClubId, membershipForFederation?.club]);

  const isOwnClub = Boolean(activeClub && activeClub.id === userClubId);
  const isDraftLocked = Boolean(activeScenario?.isLiveDraftPending);
  const canManageSquad =
    activeIsHydrated &&
    isMemberOfFederation &&
    !isDraftLocked &&
    Boolean(activeClub) &&
    (isOwnClub || userRole !== "member");

  const actor = useMemo<SquadActor>(
    () => ({
      federationId: activeScenario?.federationId ?? federationId,
      clubId: userClubId,
      displayName: activeScenario?.currentUser.name ?? "Você (Técnico)",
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

  const rules = useMemo<SquadFederationRules | null>(() => {
    if (!activeClub || !activeScenario) return null;
    return buildFederationSquadRules({
      club: activeClub,
      seasonLabel: activeScenario.seasonLabel,
    });
  }, [activeClub, activeScenario]);

  const squadState = useMemo<ClubSquadState | null>(() => {
    if (!activeIsHydrated || !activeClub || !activeScenario) return null;
    const isSameFed = resolved.federationId === federationId;
    const persisted = isSameFed
      ? resolved.persistedStateByClub[activeClub.id]
      : undefined;
    const trainingOverlay = isSameFed
      ? (resolved.trainingStateByClub[activeClub.id] ?? null)
      : null;

    if (persisted) {
      return syncTrainingEvolutionsIntoSquad(persisted, trainingOverlay);
    }

    return buildInitialClubSquadState({
      federationId: activeScenario.federationId,
      club: activeClub,
      trainingState: trainingOverlay,
    });
  }, [
    activeIsHydrated,
    activeClub,
    activeScenario,
    resolved.federationId,
    resolved.persistedStateByClub,
    resolved.trainingStateByClub,
    federationId,
  ]);

  const activePlan = useMemo(
    () => (squadState ? getActiveGamePlan(squadState) : null),
    [squadState],
  );

  const starterSlotByPlayerId = useMemo(
    () =>
      activePlan
        ? getStarterSlotByPlayerId(activePlan)
        : new Map<string, PitchSlotAssignment>(),
    [activePlan],
  );

  const kpiSummary = useMemo(
    () =>
      squadState && rules ? computeSquadKpiSummary(squadState, rules) : null,
    [squadState, rules],
  );

  const sectorDepth = useMemo(
    () => (squadState ? computeSectorDepth(squadState.players) : []),
    [squadState],
  );

  const [pendingTab, setPendingTab] = useState<{
    federationId: string;
    tab: SquadViewTab;
    previousQueryTab: string | null;
  } | null>(null);

  const activeTab: SquadViewTab = useMemo(() => {
    if (
      pendingTab &&
      pendingTab.federationId === federationId &&
      liveQueryTab === pendingTab.previousQueryTab
    ) {
      return pendingTab.tab;
    }
    if (liveQueryTab && isSquadViewTab(liveQueryTab)) {
      return liveQueryTab;
    }
    if (pendingTab && pendingTab.federationId === federationId) {
      return pendingTab.tab;
    }
    return "tactics";
  }, [liveQueryTab, pendingTab, federationId]);

  const setActiveTab = useCallback(
    (nextTab: SquadViewTab) => {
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

  const [pitchMode, setPitchModeState] = useState<PitchInteractionMode>("swap");
  const [armedPlayerId, setArmedPlayerId] = useState<string | null>(null);
  const [draggingPlayerId, setDraggingPlayerId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [positionFilter, setPositionFilter] =
    useState<SquadPositionFilter>("ALL");
  const [lineupFilter, setLineupFilter] = useState<SquadLineupFilter>("all");
  const [sortKey, setSortKey] = useState<SquadSortKey>("overall");
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(
    null,
  );
  const [feedback, setFeedback] = useState<SquadFeedbackBanner | null>(null);

  const setPitchMode = useCallback((mode: PitchInteractionMode) => {
    setPitchModeState(mode);
    setArmedPlayerId(null);
    setDraggingPlayerId(null);
  }, []);

  // Cancela jogador armado ou sai de Posição Livre via tecla Escape (sem Sheet aberto)
  useEffect(() => {
    if ((!armedPlayerId && pitchMode !== "position") || inspectedPlayerId) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (armedPlayerId) {
          setArmedPlayerId(null);
        } else if (pitchMode === "position") {
          setPitchModeState("swap");
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [armedPlayerId, pitchMode, inspectedPlayerId]);

  const pushFeedback = useCallback(
    (tone: SquadFeedbackBanner["tone"], message: string) => {
      feedbackSeqRef.current += 1;
      setFeedback({ id: feedbackSeqRef.current, tone, message });
    },
    [],
  );

  const dismissFeedback = useCallback(() => setFeedback(null), []);

  const persistNextState = useCallback(
    (nextState: ClubSquadState) => {
      const storageFedId = activeScenario?.federationId ?? federationId;
      savePersistedClubSquadState(storageFedId, nextState.clubId, nextState);
      setResolved((prev) => ({
        ...prev,
        federationId,
        persistedStateByClub:
          prev.federationId === federationId
            ? { ...prev.persistedStateByClub, [nextState.clubId]: nextState }
            : { [nextState.clubId]: nextState },
      }));
    },
    [activeScenario?.federationId, federationId],
  );

  const armedPlayer = useMemo(
    () =>
      armedPlayerId && squadState
        ? (squadState.players.find((p) => p.id === armedPlayerId) ?? null)
        : null,
    [armedPlayerId, squadState],
  );

  const toggleArmPlayer = useCallback((playerId: string) => {
    setArmedPlayerId((prev) => (prev === playerId ? null : playerId));
  }, []);

  const clearArmedPlayer = useCallback(() => {
    setArmedPlayerId(null);
  }, []);

  const filteredSidebarPlayers = useMemo(() => {
    if (!squadState) return [];
    const query = searchQuery.trim().toLowerCase();

    const filtered = squadState.players.filter((player) => {
      if (
        positionFilter !== "ALL" &&
        player.positionCategory !== positionFilter
      ) {
        return false;
      }

      const isStarter = starterSlotByPlayerId.has(player.id);
      if (lineupFilter === "bench" && isStarter) return false;
      if (lineupFilter === "starters" && !isStarter) return false;

      if (!query) return true;
      return (
        player.name.toLowerCase().includes(query) ||
        player.position.toLowerCase().includes(query) ||
        player.secondaryPositions.some((pos) =>
          pos.toLowerCase().includes(query),
        ) ||
        String(player.shirtNumber) === query
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortKey === "position") {
        return (
          POSITION_SORT_ORDER[a.positionCategory] -
            POSITION_SORT_ORDER[b.positionCategory] || b.overall - a.overall
        );
      }
      if (sortKey === "age") {
        return a.age - b.age || b.overall - a.overall;
      }
      if (sortKey === "salary") {
        return b.salary - a.salary || b.overall - a.overall;
      }
      if (lineupFilter === "all") {
        const aStarter = starterSlotByPlayerId.has(a.id) ? 1 : 0;
        const bStarter = starterSlotByPlayerId.has(b.id) ? 1 : 0;
        if (aStarter !== bStarter) return aStarter - bStarter;
      }
      return b.overall - a.overall || a.shirtNumber - b.shirtNumber;
    });
  }, [
    squadState,
    searchQuery,
    positionFilter,
    lineupFilter,
    sortKey,
    starterSlotByPlayerId,
  ]);

  const inspectedPlayer = useMemo(
    () =>
      inspectedPlayerId && squadState
        ? (squadState.players.find((p) => p.id === inspectedPlayerId) ?? null)
        : null,
    [inspectedPlayerId, squadState],
  );

  const openPlayerInspector = useCallback((playerId: string) => {
    setInspectedPlayerId(playerId);
  }, []);

  const closePlayerInspector = useCallback(() => {
    setInspectedPlayerId(null);
  }, []);

  const runMutation = useCallback(
    (
      fn: (state: ClubSquadState, nowIso: string) => SquadActionResult,
      successTone: SquadFeedbackBanner["tone"] = "primary",
      options?: { clearArmed?: boolean },
    ): SquadActionResult => {
      if (!canManageSquad || isDraftLocked) {
        const blocked: SquadActionResult = {
          ok: false,
          code: "FORBIDDEN_CLUB",
          message: isDraftLocked
            ? "A prancheta de elenco será liberada após o encerramento do Draft."
            : "Sem permissão para alterar a escalação deste clube.",
        };
        pushFeedback("tertiary", blocked.message);
        return blocked;
      }

      if (!squadState) {
        return {
          ok: false,
          code: "FORBIDDEN_CLUB",
          message: "Nenhum clube ativo carregado na Central de Elenco.",
        };
      }
      const result = fn(squadState, new Date().toISOString());
      if (result.ok) {
        persistNextState(result.state);
        if (options?.clearArmed) {
          setArmedPlayerId(null);
          setDraggingPlayerId(null);
        }
        pushFeedback(successTone, result.message);
      } else if (result.code !== "NO_CHANGES") {
        pushFeedback("tertiary", result.message);
      }
      return result;
    },
    [canManageSquad, isDraftLocked, squadState, persistNextState, pushFeedback],
  );

  const handleSwitchPlan = useCallback(
    (planId: GamePlanId) =>
      runMutation(
        (state, nowIso) =>
          switchSquadGamePlan({ state, actor, planId, nowIso }),
        "secondary",
        { clearArmed: true },
      ),
    [runMutation, actor],
  );

  const handleChangeFormation = useCallback(
    (formationId: FormationId) =>
      runMutation(
        (state, nowIso) =>
          changeActiveFormation({ state, actor, formationId, nowIso }),
        "secondary",
        { clearArmed: true },
      ),
    [runMutation, actor],
  );

  const handleAssignOrSwapToSlot = useCallback(
    (playerId: string, targetSlotId: string) =>
      runMutation(
        (state, nowIso) =>
          assignOrSwapPlayerToSlot({
            state,
            actor,
            playerId,
            targetSlotId,
            nowIso,
          }),
        "primary",
        { clearArmed: true },
      ),
    [runMutation, actor],
  );

  const handleSwapPlayers = useCallback(
    (playerAId: string, playerBId: string) =>
      runMutation(
        (state, nowIso) =>
          swapTwoPlayers({ state, actor, playerAId, playerBId, nowIso }),
        "primary",
        { clearArmed: true },
      ),
    [runMutation, actor],
  );

  const handleRepositionSlot = useCallback(
    (slotId: string, x: number, y: number) =>
      runMutation(
        (state, nowIso) =>
          repositionPitchSlot({ state, actor, slotId, x, y, nowIso }),
        "secondary",
      ),
    [runMutation, actor],
  );

  const handleResetPositions = useCallback(
    () =>
      runMutation(
        (state, nowIso) =>
          resetActiveFormationPositions({ state, actor, nowIso }),
        "secondary",
      ),
    [runMutation, actor],
  );

  const handleApplyBestLineup = useCallback(
    () =>
      runMutation(
        (state, nowIso) =>
          applyBestLineupForCurrentFormation({ state, actor, nowIso }),
        "primary",
        { clearArmed: true },
      ),
    [runMutation, actor],
  );

  const handleApplyBestFormation = useCallback(
    () =>
      runMutation(
        (state, nowIso) =>
          applyBestFormationAndLineup({ state, actor, nowIso }),
        "quaternary",
        { clearArmed: true },
      ),
    [runMutation, actor],
  );

  const handleUpdateSetPiece = useCallback(
    (role: SetPieceRoleKey, playerId: string) =>
      runMutation(
        (state, nowIso) =>
          updateSetPieceAssignment({ state, actor, role, playerId, nowIso }),
        "secondary",
      ),
    [runMutation, actor],
  );

  const handleAutoAssignSetPieces = useCallback(
    () =>
      runMutation(
        (state, nowIso) => autoAssignAllSetPieces({ state, actor, nowIso }),
        "primary",
      ),
    [runMutation, actor],
  );

  const handleUpdateInstructions = useCallback(
    (patch: Partial<TacticalInstructions>) =>
      runMutation(
        (state, nowIso) =>
          updateTacticalInstructions({ state, actor, patch, nowIso }),
        "secondary",
      ),
    [runMutation, actor],
  );

  const handleUpdateShirtNumber = useCallback(
    (playerId: string, shirtNumber: number) =>
      runMutation(
        (state, nowIso) =>
          updatePlayerShirtNumber({
            state,
            actor,
            playerId,
            shirtNumber,
            nowIso,
          }),
        "secondary",
      ),
    [runMutation, actor],
  );

  const handleUpdateTransferListing = useCallback(
    (playerId: string, listing: TransferListingStatus) =>
      runMutation(
        (state, nowIso) =>
          updatePlayerTransferListing({
            state,
            actor,
            playerId,
            listing,
            nowIso,
          }),
        "quaternary",
      ),
    [runMutation, actor],
  );

  return {
    isHydrated: activeIsHydrated,
    scenario: activeScenario,
    activeClub,
    rules,
    isOwnClub,
    canManageSquad,
    isMemberOfFederation,
    isDraftLocked,
    userRole,
    squadState,
    activePlan,
    starterSlotByPlayerId,
    kpiSummary,
    sectorDepth,
    activeTab,
    setActiveTab,
    pitchMode,
    setPitchMode,
    armedPlayerId,
    armedPlayer,
    toggleArmPlayer,
    clearArmedPlayer,
    draggingPlayerId,
    setDraggingPlayerId,
    searchQuery,
    setSearchQuery,
    positionFilter,
    setPositionFilter,
    lineupFilter,
    setLineupFilter,
    sortKey,
    setSortKey,
    filteredSidebarPlayers,
    inspectedPlayer,
    openPlayerInspector,
    closePlayerInspector,
    feedback,
    dismissFeedback,
    handleSwitchPlan,
    handleChangeFormation,
    handleAssignOrSwapToSlot,
    handleSwapPlayers,
    handleRepositionSlot,
    handleResetPositions,
    handleApplyBestLineup,
    handleApplyBestFormation,
    handleUpdateSetPiece,
    handleAutoAssignSetPieces,
    handleUpdateInstructions,
    handleUpdateShirtNumber,
    handleUpdateTransferListing,
  };
}
