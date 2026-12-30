"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
import {
  accelerateTrainingSession,
  advanceTrainingCycle,
  autoAssignAssistantDrill,
  buildFederationTrainingPolicy,
  buildInitialClubTrainingState,
  cancelTrainingSession,
  completeTrainingSession,
  computeTrainingKpiSummary,
  getActiveSessions,
  getPlayerActiveSession,
  isTrainingViewTab,
  startTrainingSession,
  type ClubTrainingState,
  type FederationTrainingPolicy,
  type TrainingActionResult,
  type TrainingActor,
  type TrainingKpiSummary,
  type TrainingRosterPlayer,
  type TrainingSession,
  type TrainingStationId,
  type TrainingViewTab,
} from "./training-engine";
import {
  loadPersistedClubTrainingState,
  loadWizardTrainingPolicyOverride,
  savePersistedClubTrainingState,
} from "./training-store";

export interface TrainingFeedbackBanner {
  id: number;
  tone: "primary" | "secondary" | "tertiary" | "quaternary";
  message: string;
}

export type SquadAvailabilityFilter = "all" | "available" | "training";
export type SquadPositionFilter = "ALL" | PositionCategory;

export interface DeployModalState {
  stationId: TrainingStationId;
  playerId: string | null;
}

export interface UseFederationTrainingState {
  isHydrated: boolean;
  scenario: FederationOnboardingScenario | null;
  policy: FederationTrainingPolicy;
  activeClub: OnboardingClub | null;
  isOwnClub: boolean;
  canManageTraining: boolean;
  isMemberOfFederation: boolean;
  isDraftLocked: boolean;
  userRole: UserFederationRole;
  actor: TrainingActor;
  trainingState: ClubTrainingState | null;
  activeSessions: TrainingSession[];
  kpiSummary: TrainingKpiSummary | null;
  activeTab: TrainingViewTab;
  setActiveTab: (tab: TrainingViewTab) => void;
  armedPlayerId: string | null;
  armedPlayer: TrainingRosterPlayer | null;
  toggleArmPlayer: (playerId: string) => void;
  clearArmedPlayer: () => void;
  draggingPlayerId: string | null;
  setDraggingPlayerId: (playerId: string | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  positionFilter: SquadPositionFilter;
  setPositionFilter: (filter: SquadPositionFilter) => void;
  availabilityFilter: SquadAvailabilityFilter;
  setAvailabilityFilter: (filter: SquadAvailabilityFilter) => void;
  filteredRosterPlayers: TrainingRosterPlayer[];
  deployModal: DeployModalState | null;
  openDeployModal: (
    stationId: TrainingStationId,
    playerId?: string | null,
  ) => void;
  closeDeployModal: () => void;
  inspectedSession: TrainingSession | null;
  inspectedPlayer: TrainingRosterPlayer | null;
  openSessionInspector: (sessionId: string) => void;
  closeSessionInspector: () => void;
  feedback: TrainingFeedbackBanner | null;
  dismissFeedback: () => void;
  handleStartSession: (input: {
    playerId: string;
    stationId: TrainingStationId;
    drillId: string;
    accelerated: boolean;
  }) => TrainingActionResult;
  handleAccelerateSession: (sessionId: string) => TrainingActionResult;
  handleCancelSession: (sessionId: string) => TrainingActionResult;
  handleCompleteSession: (sessionId: string) => TrainingActionResult;
  handleAdvanceCycle: () => TrainingActionResult;
  handleAutoAssign: () => TrainingActionResult;
}

export function useFederationTraining(params: {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialTab?: string | null;
}): UseFederationTrainingState {
  const { federationId, initialScenario, initialTab = null } = params;

  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { memberships, activeMembership } = useActiveFederation();

  const liveQueryTab = searchParams.get("tab") ?? initialTab;

  const [resolved, setResolved] = useState<{
    federationId: string;
    isHydrated: boolean;
    scenario: FederationOnboardingScenario | null;
    liveClubs: OnboardingClub[];
    policyOverride: Partial<FederationTrainingPolicy> | null;
    persistedStateByClub: Record<string, ClubTrainingState>;
  }>(() => ({
    federationId,
    isHydrated: Boolean(initialScenario),
    scenario: initialScenario,
    liveClubs: initialScenario?.clubs ?? [],
    policyOverride: null,
    persistedStateByClub: {},
  }));

  const membershipForFederation = useMemo(
    () =>
      memberships.find((item) => item.federationId === federationId) ??
      (activeMembership?.federationId === federationId
        ? activeMembership
        : null),
    [memberships, activeMembership, federationId],
  );

  useEffect(() => {
    const { scenario } = resolveFederationScenarioClient(
      federationId,
      initialScenario,
    );
    if (!scenario) {
      setResolved({
        federationId,
        isHydrated: true,
        scenario: null,
        liveClubs: [],
        policyOverride: null,
        persistedStateByClub: {},
      });
      return;
    }

    const patch = loadStoredOnboardingPatch(scenario.federationId);
    const liveClubs =
      patch && patch.clubs.length > 0 ? patch.clubs : scenario.clubs;
    const policyOverride = loadWizardTrainingPolicyOverride(
      scenario.federationId,
    );

    const candidateClubId =
      membershipForFederation?.club?.id ??
      patch?.currentMemberClubId ??
      scenario.initialMemberClubId ??
      null;

    const persistedStateByClub: Record<string, ClubTrainingState> = {};
    if (candidateClubId) {
      const saved = loadPersistedClubTrainingState(
        scenario.federationId,
        candidateClubId,
      );
      if (saved) {
        persistedStateByClub[candidateClubId] = saved;
      }
    }

    setResolved({
      federationId,
      isHydrated: true,
      scenario,
      liveClubs,
      policyOverride,
      persistedStateByClub,
    });
  }, [
    federationId,
    initialScenario,
    memberships,
    membershipForFederation?.club?.id,
  ]);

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
  const activeIsHydrated =
    resolved.federationId === federationId
      ? resolved.isHydrated
      : Boolean(initialScenario);
  const policyOverride =
    resolved.federationId === federationId ? resolved.policyOverride : null;

  const userClubId = membershipForFederation?.club?.id ?? null;
  const userRole: UserFederationRole =
    membershipForFederation?.role ??
    activeScenario?.initialUserRole ??
    "member";
  const isMemberOfFederation = Boolean(membershipForFederation);

  const activeClub = useMemo<OnboardingClub | null>(() => {
    if (userClubId) {
      const fromScenario = activeClubs.find((club) => club.id === userClubId);
      if (fromScenario) return fromScenario;
      const fromMembership = membershipForFederation?.club;
      if (fromMembership) {
        return {
          ...fromMembership,
          divisionId: fromMembership.divisionId ?? "",
          divisionName: fromMembership.divisionName ?? "Sem divisão",
          divisionLevel: fromMembership.divisionLevel ?? 0,
        };
      }
    }
    return null;
  }, [activeClubs, userClubId, membershipForFederation?.club]);

  const isOwnClub = Boolean(activeClub && activeClub.id === userClubId);
  const isDraftLocked = Boolean(activeScenario?.isLiveDraftPending);

  const policy = useMemo(
    () =>
      buildFederationTrainingPolicy({
        federationId: activeScenario?.federationId ?? federationId,
        patchLabel: activeScenario?.patchLabel,
        override: policyOverride,
      }),
    [
      activeScenario?.federationId,
      activeScenario?.patchLabel,
      federationId,
      policyOverride,
    ],
  );

  const canManageTraining =
    policy.trainingEnabled &&
    !isDraftLocked &&
    Boolean(activeClub) &&
    (isOwnClub || userRole !== "member");

  const actor = useMemo<TrainingActor>(
    () => ({
      clubId: userClubId,
      displayName: activeScenario?.currentUser.name ?? "Você (Técnico)",
      role: userRole,
    }),
    [userClubId, activeScenario?.currentUser.name, userRole],
  );

  const trainingState = useMemo<ClubTrainingState | null>(() => {
    if (!activeClub || !activeScenario) return null;
    const persisted =
      resolved.federationId === federationId
        ? resolved.persistedStateByClub[activeClub.id]
        : undefined;
    if (persisted) return persisted;

    return buildInitialClubTrainingState({
      federationId: activeScenario.federationId,
      club: activeClub,
      policy,
    });
  }, [
    activeClub,
    activeScenario,
    resolved.federationId,
    resolved.persistedStateByClub,
    federationId,
    policy,
  ]);

  const activeSessions = useMemo(
    () => (trainingState ? getActiveSessions(trainingState) : []),
    [trainingState],
  );

  const kpiSummary = useMemo(
    () =>
      trainingState ? computeTrainingKpiSummary(trainingState, policy) : null,
    [trainingState, policy],
  );

  const [tabSelection, setTabSelection] = useState<{
    federationId: string;
    tab: TrainingViewTab;
  } | null>(null);

  const activeTab: TrainingViewTab = useMemo(() => {
    if (liveQueryTab && isTrainingViewTab(liveQueryTab)) {
      return liveQueryTab;
    }
    if (tabSelection && tabSelection.federationId === federationId) {
      return tabSelection.tab;
    }
    return "pitch";
  }, [liveQueryTab, tabSelection, federationId]);

  const setActiveTab = useCallback(
    (nextTab: TrainingViewTab) => {
      setTabSelection({ federationId, tab: nextTab });
      const cleanPath = pathname.split(/[?#]/)[0] ?? pathname;
      const query = new URLSearchParams();
      query.set("tab", nextTab);
      router.replace(`${cleanPath}?${query.toString()}`, { scroll: false });
    },
    [federationId, pathname, router],
  );

  // Estado interativo do campo e elenco
  const [armedPlayerId, setArmedPlayerId] = useState<string | null>(null);
  const [draggingPlayerId, setDraggingPlayerId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [positionFilter, setPositionFilter] =
    useState<SquadPositionFilter>("ALL");
  const [availabilityFilter, setAvailabilityFilter] =
    useState<SquadAvailabilityFilter>("all");
  const [deployModal, setDeployModal] = useState<DeployModalState | null>(null);
  const [inspectedSessionId, setInspectedSessionId] = useState<string | null>(
    null,
  );
  const [feedback, setFeedback] = useState<TrainingFeedbackBanner | null>(null);

  // Cancelar jogador armado via tecla Escape (apenas quando nenhum modal/sheet estiver aberto)
  useEffect(() => {
    if (!armedPlayerId || deployModal || inspectedSessionId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setArmedPlayerId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [armedPlayerId, deployModal, inspectedSessionId]);

  const pushFeedback = useCallback(
    (tone: TrainingFeedbackBanner["tone"], message: string) => {
      setFeedback({ id: Date.now(), tone, message });
    },
    [],
  );

  const dismissFeedback = useCallback(() => setFeedback(null), []);

  const persistNextState = useCallback(
    (nextState: ClubTrainingState) => {
      const storageFedId = activeScenario?.federationId ?? federationId;
      savePersistedClubTrainingState(storageFedId, nextState.clubId, nextState);
      setResolved((prev) => ({
        ...prev,
        federationId: storageFedId,
        persistedStateByClub:
          prev.federationId === storageFedId
            ? { ...prev.persistedStateByClub, [nextState.clubId]: nextState }
            : { [nextState.clubId]: nextState },
      }));
    },
    [activeScenario?.federationId, federationId],
  );

  const armedPlayer = useMemo(
    () =>
      armedPlayerId && trainingState
        ? (trainingState.players.find((p) => p.id === armedPlayerId) ?? null)
        : null,
    [armedPlayerId, trainingState],
  );

  const toggleArmPlayer = useCallback((playerId: string) => {
    setArmedPlayerId((prev) => (prev === playerId ? null : playerId));
  }, []);

  const clearArmedPlayer = useCallback(() => {
    setArmedPlayerId(null);
  }, []);

  const filteredRosterPlayers = useMemo(() => {
    if (!trainingState) return [];
    const query = searchQuery.trim().toLowerCase();

    return trainingState.players.filter((player) => {
      if (
        positionFilter !== "ALL" &&
        player.positionCategory !== positionFilter
      ) {
        return false;
      }

      const isTraining = Boolean(getPlayerActiveSession(trainingState, player.id));
      if (availabilityFilter === "available" && isTraining) return false;
      if (availabilityFilter === "training" && !isTraining) return false;

      if (!query) return true;
      return (
        player.name.toLowerCase().includes(query) ||
        player.position.toLowerCase().includes(query) ||
        String(player.shirtNumber) === query
      );
    });
  }, [trainingState, searchQuery, positionFilter, availabilityFilter]);

  const openDeployModal = useCallback(
    (stationId: TrainingStationId, playerId: string | null = null) => {
      setDeployModal({ stationId, playerId });
    },
    [],
  );

  const closeDeployModal = useCallback(() => {
    setDeployModal(null);
  }, []);

  const openSessionInspector = useCallback((sessionId: string) => {
    setInspectedSessionId(sessionId);
  }, []);

  const closeSessionInspector = useCallback(() => {
    setInspectedSessionId(null);
  }, []);

  const handleStartSession = useCallback(
    (input: {
      playerId: string;
      stationId: TrainingStationId;
      drillId: string;
      accelerated: boolean;
    }): TrainingActionResult => {
      if (!trainingState) {
        return {
          ok: false,
          code: "FORBIDDEN_CLUB",
          message: "Nenhum clube ativo carregado no Centro de Treinos.",
        };
      }

      const result = startTrainingSession({
        state: trainingState,
        policy,
        actor,
        playerId: input.playerId,
        stationId: input.stationId,
        drillId: input.drillId,
        accelerated: input.accelerated,
        nowIso: new Date().toISOString(),
      });

      if (result.ok) {
        persistNextState(result.state);
        setDeployModal(null);
        setArmedPlayerId(null);
        setDraggingPlayerId(null);
        pushFeedback("primary", result.message);
      } else {
        pushFeedback("tertiary", result.message);
      }
      return result;
    },
    [trainingState, policy, actor, persistNextState, pushFeedback],
  );

  const handleAccelerateSession = useCallback(
    (sessionId: string): TrainingActionResult => {
      if (!trainingState) {
        return {
          ok: false,
          code: "SESSION_NOT_FOUND",
          message: "Centro de Treinos não inicializado.",
        };
      }

      const result = accelerateTrainingSession({
        state: trainingState,
        policy,
        actor,
        sessionId,
        nowIso: new Date().toISOString(),
      });

      if (result.ok) {
        persistNextState(result.state);
        pushFeedback("quaternary", result.message);
      } else {
        pushFeedback("tertiary", result.message);
      }
      return result;
    },
    [trainingState, policy, actor, persistNextState, pushFeedback],
  );

  const handleCancelSession = useCallback(
    (sessionId: string): TrainingActionResult => {
      if (!trainingState) {
        return {
          ok: false,
          code: "SESSION_NOT_FOUND",
          message: "Centro de Treinos não inicializado.",
        };
      }

      const result = cancelTrainingSession({
        state: trainingState,
        actor,
        sessionId,
        nowIso: new Date().toISOString(),
      });

      if (result.ok) {
        persistNextState(result.state);
        setInspectedSessionId(null);
        pushFeedback("secondary", result.message);
      } else {
        pushFeedback("tertiary", result.message);
      }
      return result;
    },
    [trainingState, actor, persistNextState, pushFeedback],
  );

  const handleCompleteSession = useCallback(
    (sessionId: string): TrainingActionResult => {
      if (!trainingState) {
        return {
          ok: false,
          code: "SESSION_NOT_FOUND",
          message: "Centro de Treinos não inicializado.",
        };
      }

      const result = completeTrainingSession({
        state: trainingState,
        policy,
        actor,
        sessionId,
        nowIso: new Date().toISOString(),
      });

      if (result.ok) {
        persistNextState(result.state);
        setInspectedSessionId(null);
        pushFeedback("primary", result.message);
      } else {
        pushFeedback("tertiary", result.message);
      }
      return result;
    },
    [trainingState, policy, actor, persistNextState, pushFeedback],
  );

  const handleAdvanceCycle = useCallback((): TrainingActionResult => {
    if (!trainingState) {
      return {
        ok: false,
        code: "TRAINING_DISABLED",
        message: "Centro de Treinos não inicializado.",
      };
    }

    const result = advanceTrainingCycle({
      state: trainingState,
      policy,
      actor,
      nowIso: new Date().toISOString(),
    });

    if (result.ok) {
      persistNextState(result.state);
      pushFeedback("secondary", result.message);
    } else {
      pushFeedback("tertiary", result.message);
    }
    return result;
  }, [trainingState, policy, actor, persistNextState, pushFeedback]);

  const handleAutoAssign = useCallback((): TrainingActionResult => {
    if (!trainingState) {
      return {
        ok: false,
        code: "NO_AUTO_ASSIGN_CANDIDATE",
        message: "Centro de Treinos não inicializado.",
      };
    }

    const result = autoAssignAssistantDrill({
      state: trainingState,
      policy,
      actor,
      nowIso: new Date().toISOString(),
    });

    if (result.ok) {
      persistNextState(result.state);
      setArmedPlayerId(null);
      pushFeedback("primary", result.message);
    } else {
      pushFeedback("tertiary", result.message);
    }
    return result;
  }, [trainingState, policy, actor, persistNextState, pushFeedback]);

  const inspectedSession = useMemo(
    () =>
      inspectedSessionId && trainingState
        ? (trainingState.sessions.find((s) => s.id === inspectedSessionId) ??
          null)
        : null,
    [inspectedSessionId, trainingState],
  );

  const inspectedPlayer = useMemo(
    () =>
      inspectedSession && trainingState
        ? (trainingState.players.find(
            (p) => p.id === inspectedSession.playerId,
          ) ?? null)
        : null,
    [inspectedSession, trainingState],
  );

  return {
    isHydrated: activeIsHydrated,
    scenario: activeScenario,
    policy,
    activeClub,
    isOwnClub,
    canManageTraining,
    isMemberOfFederation,
    isDraftLocked,
    userRole,
    actor,
    trainingState,
    activeSessions,
    kpiSummary,
    activeTab,
    setActiveTab,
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
    availabilityFilter,
    setAvailabilityFilter,
    filteredRosterPlayers,
    deployModal,
    openDeployModal,
    closeDeployModal,
    inspectedSession,
    inspectedPlayer,
    openSessionInspector,
    closeSessionInspector,
    feedback,
    dismissFeedback,
    handleStartSession,
    handleAccelerateSession,
    handleCancelSession,
    handleCompleteSession,
    handleAdvanceCycle,
    handleAutoAssign,
  };
}
