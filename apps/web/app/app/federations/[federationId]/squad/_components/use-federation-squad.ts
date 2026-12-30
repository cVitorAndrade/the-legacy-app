"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  extractSquadApiError,
  getClubSquad,
  promotePrimaryGamePlan,
  updateClubTactics,
  updatePlayerShirtNumberApi,
  updatePlayerTransferListingApi,
} from "../../../../../../lib/squad.api";
import { useAuthStore } from "../../../../../../store/auth.store";
import type { PositionCategory } from "../../../../../../types/players";
import type {
  GetClubSquadApiResponse,
  Pes6DefenseMentality,
  SquadClubAuditEntryApi,
  SquadTeamSettings364BApi,
} from "../../../../../../types/squad";
import {
  applyBestFormationAndLineup,
  applyBestLineupForCurrentFormation,
  assignOrSwapPlayerToSlot,
  autoAssignAllSetPieces,
  changeActiveFormation,
  computeRosterOnlyKpiSummary,
  computeSectorDepth,
  computeSquadKpiSummary,
  getActiveGamePlan,
  getStarterSlotByPlayerId,
  hydrateSquadRosterFromApi,
  hydrateSquadStateFromApi,
  isSquadViewTab,
  promoteEditingPlanToPrimary,
  repositionPitchSlot,
  resetActiveFormationPositions,
  serializeSquadStateToTacticsPayload,
  swapTwoPlayers,
  toggleSlotAttackArrow,
  updateActivePlanTeamSettings,
  updateCbOverlapStarter,
  updateQuickStrategySlot,
  updateSetPieceAssignment,
  updateSlotDefenseMentality,
  updateStrategyAuto,
  type ClubSquadState,
  type GamePlanId,
  type PitchSlotAssignment,
  type SectorDepthEntry,
  type SetPieceRoleKey,
  type SquadGamePlanUi,
  type SquadKpiSummary,
  type SquadMutationResult,
  type SquadPlayer,
  type SquadViewTab,
  type TransferListingStatus,
} from "./squad-engine";

export type PitchInteractionMode = "swap" | "position";
export type SquadLineupFilter = "all" | "bench" | "starters";
export type SquadPositionFilter = "ALL" | PositionCategory;
export type SquadSortKey = "overall" | "position" | "age" | "salary";

export interface SquadFeedbackBanner {
  id: number;
  tone: "primary" | "secondary" | "tertiary" | "quaternary";
  message: string;
  isVersionConflict?: boolean;
}

export interface UseFederationSquadState {
  isLoading: boolean;
  isSaving: boolean;
  loadError: { code: string; message: string } | null;
  hasCustomQueryParams: boolean;
  resetQueryParams: () => void;
  apiData: GetClubSquadApiResponse | null;
  squadState: ClubSquadState | null;
  /** Lista de jogadores hidratada mesmo para clubes temporariamente com 1..10 atletas (D5, A16-13). */
  rosterPlayers: SquadPlayer[];
  activePlan: SquadGamePlanUi | null;
  starterSlotByPlayerId: Map<string, PitchSlotAssignment>;
  kpiSummary: SquadKpiSummary | null;
  sectorDepth: SectorDepthEntry[];
  canManageSquad: boolean;
  isReadOnlySeason: boolean;
  isDraftLocked: boolean;
  isRosterMasked: boolean;
  activeTab: SquadViewTab;
  setActiveTab: (tab: SquadViewTab) => void;
  selectedClubId: string | null;
  selectClub: (clubId: string) => void;
  selectedSeasonId: string | null;
  selectSeason: (seasonId: string) => void;
  reloadSquad: () => Promise<void>;
  pitchMode: PitchInteractionMode;
  setPitchMode: (mode: PitchInteractionMode) => void;
  selectedTacticalSlotIndex: number | null;
  setSelectedTacticalSlotIndex: (slotIndex: number | null) => void;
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
  /** Regra: D1 (A16-05) — alterna apenas qual plano (A/B/C) está aberto para edição na prancheta. */
  handleSwitchPlan: (planId: GamePlanId) => void;
  /** Regra: D1 (A16-05) — promove Plano B ou C para Plano A (Normal / Slot 0) no PES 6. */
  handlePromotePlanToPrimary: (sourcePlanId: "plan_b" | "plan_c") => Promise<void>;
  handleChangeFormation: (formationId: string) => Promise<void>;
  handleAssignOrSwapToSlot: (
    playerId: string,
    targetSlotIndex: number,
  ) => Promise<void>;
  handleSwapPlayers: (playerAId: string, playerBId: string) => Promise<void>;
  handleRepositionSlot: (
    slotIndex: number,
    webX: number,
    webY: number,
  ) => Promise<void>;
  handleResetPositions: () => Promise<void>;
  handleApplyBestLineup: () => Promise<void>;
  handleApplyBestFormation: () => Promise<void>;
  handleToggleSlotAttackArrow: (
    slotIndex: number,
    bitMask: number,
  ) => Promise<void>;
  handleUpdateSlotDefenseMentality: (
    slotIndex: number,
    mentality: Pes6DefenseMentality,
  ) => Promise<void>;
  handleUpdateTeamSettings: (
    patch: Partial<SquadTeamSettings364BApi>,
  ) => Promise<void>;
  handleUpdateSetPiece: (
    role: SetPieceRoleKey,
    playerId: string,
  ) => Promise<void>;
  handleAutoAssignSetPieces: () => Promise<void>;
  handleUpdateQuickStrategySlot: (
    buttonIndex: 0 | 1 | 2 | 3,
    code: number,
  ) => Promise<void>;
  handleUpdateCbOverlap: (starterIndex: number) => Promise<void>;
  handleUpdateStrategyAuto: (strategyAuto: boolean) => Promise<void>;
  handleUpdateShirtNumber: (
    playerId: string,
    shirtNumber: number,
  ) => Promise<void>;
  handleUpdateTransferListing: (
    playerId: string,
    listing: TransferListingStatus,
  ) => Promise<void>;
}

const POSITION_SORT_ORDER: Record<PositionCategory, number> = {
  GK: 0,
  DEF: 1,
  MID: 2,
  FWD: 3,
};

function prependAuditEntry(
  current: readonly SquadClubAuditEntryApi[],
  nextEntry: SquadClubAuditEntryApi | null | undefined,
): SquadClubAuditEntryApi[] {
  if (!nextEntry) {
    return [...current];
  }
  const deduped = current.filter((item) => item.id !== nextEntry.id);
  return [nextEntry, ...deduped].slice(0, 12);
}

export function useFederationSquad(params: {
  federationId: string;
}): UseFederationSquadState {
  const { federationId } = params;

  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isAuthHydrated = useAuthStore((s) => s.isHydrated);
  const accessToken = useAuthStore((s) => s.accessToken);

  const urlTab = searchParams.get("tab");
  const urlClubId = searchParams.get("club");
  const urlSeasonId = searchParams.get("season");

  const activeTab: SquadViewTab = isSquadViewTab(urlTab) ? urlTab : "tactics";
  const hasCustomQueryParams = Boolean(urlClubId || urlSeasonId);

  const [apiData, setApiData] = useState<GetClubSquadApiResponse | null>(null);
  const [squadState, setSquadState] = useState<ClubSquadState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingMutations, setPendingMutations] = useState(0);
  const [loadError, setLoadError] = useState<{
    code: string;
    message: string;
  } | null>(null);

  const [pitchMode, setPitchMode] = useState<PitchInteractionMode>("swap");
  const [selectedTacticalSlotIndex, setSelectedTacticalSlotIndex] = useState<
    number | null
  >(null);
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

  const feedbackSeqRef = useRef(0);
  const fetchSeqRef = useRef(0);
  const mountedRef = useRef(true);
  const apiDataRef = useRef<GetClubSquadApiResponse | null>(null);
  const squadStateRef = useRef<ClubSquadState | null>(null);
  const activeContextKeyRef = useRef(
    `${federationId}:${urlClubId ?? ""}:${urlSeasonId ?? ""}`,
  );
  // Fila FIFO para serializar mutações táticas e evitar 409 falso em cliques rápidos
  const mutationQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    activeContextKeyRef.current = `${federationId}:${urlClubId ?? ""}:${urlSeasonId ?? ""}`;
  }, [federationId, urlClubId, urlSeasonId]);

  const applyApiAndSquadState = useCallback(
    (
      nextApi: GetClubSquadApiResponse | null,
      options?: { preserveEditingPlanId?: GamePlanId },
    ) => {
      const prevSquad = squadStateRef.current;
      const sameClubContext =
        Boolean(prevSquad && nextApi) &&
        prevSquad?.clubId === nextApi?.club.id &&
        prevSquad?.seasonId === nextApi?.season.id;
      const previousBaseFormations =
        sameClubContext && prevSquad
          ? {
              plan_a: prevSquad.plans.plan_a.baseFormationId,
              plan_b: prevSquad.plans.plan_b.baseFormationId,
              plan_c: prevSquad.plans.plan_c.baseFormationId,
            }
          : undefined;

      apiDataRef.current = nextApi;
      const nextSquad = nextApi
        ? hydrateSquadStateFromApi(nextApi, {
            preserveEditingPlanId:
              options?.preserveEditingPlanId ??
              (sameClubContext ? prevSquad?.activePlanId : "plan_a"),
            previousBaseFormations,
          })
        : null;
      squadStateRef.current = nextSquad;
      setApiData(nextApi);
      setSquadState(nextSquad);
    },
    [],
  );

  const applySquadOnly = useCallback((nextSquad: ClubSquadState | null) => {
    squadStateRef.current = nextSquad;
    setSquadState(nextSquad);
  }, []);

  const pushFeedback = useCallback(
    (
      tone: SquadFeedbackBanner["tone"],
      message: string,
      isVersionConflict = false,
    ) => {
      if (!mountedRef.current) return;
      feedbackSeqRef.current += 1;
      setFeedback({
        id: feedbackSeqRef.current,
        tone,
        message,
        isVersionConflict,
      });
    },
    [],
  );

  const updateUrlParams = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, val] of Object.entries(updates)) {
        if (!val) {
          next.delete(key);
        } else {
          next.set(key, val);
        }
      }
      const queryStr = next.toString();
      router.replace(queryStr ? `${pathname}?${queryStr}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  const resetLocalFilters = useCallback(() => {
    setSearchQuery("");
    setPositionFilter("ALL");
    setLineupFilter("all");
    setSortKey("overall");
  }, []);

  const setActiveTab = useCallback(
    (tab: SquadViewTab) => {
      setArmedPlayerId(null);
      updateUrlParams({ tab: tab === "tactics" ? null : tab });
    },
    [updateUrlParams],
  );

  // Regra: A16-13 — limpa filtros locais e seleções ao trocar de clube ou temporada
  const selectClub = useCallback(
    (clubId: string) => {
      setArmedPlayerId(null);
      setInspectedPlayerId(null);
      setSelectedTacticalSlotIndex(null);
      setPitchMode("swap");
      setFeedback(null);
      resetLocalFilters();
      updateUrlParams({ club: clubId });
    },
    [resetLocalFilters, updateUrlParams],
  );

  const selectSeason = useCallback(
    (seasonId: string) => {
      setArmedPlayerId(null);
      setInspectedPlayerId(null);
      setSelectedTacticalSlotIndex(null);
      setPitchMode("swap");
      setFeedback(null);
      resetLocalFilters();
      updateUrlParams({ season: seasonId });
    },
    [resetLocalFilters, updateUrlParams],
  );

  const resetQueryParams = useCallback(() => {
    setFeedback(null);
    resetLocalFilters();
    updateUrlParams({ club: null, season: null });
  }, [resetLocalFilters, updateUrlParams]);

  const fetchSquad = useCallback(async () => {
    if (!isAuthHydrated) return;
    if (!accessToken) {
      applyApiAndSquadState(null);
      setIsLoading(false);
      setLoadError({
        code: "UNAUTHENTICATED",
        message: "Faça login para visualizar e gerenciar o elenco.",
      });
      return;
    }

    const requestId = ++fetchSeqRef.current;
    setIsLoading(true);
    setLoadError(null);

    try {
      const data = await getClubSquad(federationId, {
        clubId: urlClubId ?? undefined,
        seasonId: urlSeasonId ?? undefined,
      });
      if (!mountedRef.current || requestId !== fetchSeqRef.current) return;
      applyApiAndSquadState(data);
    } catch (error) {
      if (!mountedRef.current || requestId !== fetchSeqRef.current) return;
      const extracted = extractSquadApiError(error);
      setLoadError({ code: extracted.code, message: extracted.message });
    } finally {
      if (mountedRef.current && requestId === fetchSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [
    accessToken,
    applyApiAndSquadState,
    federationId,
    isAuthHydrated,
    urlClubId,
    urlSeasonId,
  ]);

  useEffect(() => {
    void fetchSquad();
  }, [fetchSquad]);

  const enqueueMutation = useCallback(
    (task: (contextKey: string) => Promise<void>): Promise<void> => {
      const capturedContextKey = activeContextKeyRef.current;
      const nextPromise = mutationQueueRef.current
        .catch(() => undefined)
        .then(async () => {
          if (
            !mountedRef.current ||
            activeContextKeyRef.current !== capturedContextKey
          ) {
            return;
          }
          setPendingMutations((c) => c + 1);
          try {
            await task(capturedContextKey);
          } finally {
            if (mountedRef.current) {
              setPendingMutations((c) => Math.max(0, c - 1));
            }
          }
        });
      mutationQueueRef.current = nextPromise;
      return nextPromise;
    },
    [],
  );

  const canManageSquad = Boolean(apiData?.viewer.canEdit);
  const isReadOnlySeason = Boolean(apiData?.season.isReadOnly);
  const isDraftLocked = Boolean(apiData?.season.isLiveDraftPending);
  const isRosterMasked = Boolean(apiData?.isRosterMasked);
  const isSaving = pendingMutations > 0;

  const rosterPlayers = useMemo(() => {
    if (squadState) return squadState.players;
    if (!apiData || apiData.isRosterMasked) return [];
    return hydrateSquadRosterFromApi(apiData);
  }, [apiData, squadState]);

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

  const kpiSummary = useMemo(() => {
    if (squadState) {
      return computeSquadKpiSummary(squadState, apiData?.summary ?? null);
    }
    if (rosterPlayers.length > 0) {
      return computeRosterOnlyKpiSummary(
        rosterPlayers,
        apiData?.summary ?? null,
      );
    }
    return null;
  }, [apiData?.summary, rosterPlayers, squadState]);

  const sectorDepth = useMemo(
    () => computeSectorDepth(rosterPlayers),
    [rosterPlayers],
  );

  const filteredSidebarPlayers = useMemo(() => {
    if (!squadState) return [];
    const query = searchQuery.trim().toLowerCase();

    return squadState.players
      .filter((player) => {
        const isStarter = starterSlotByPlayerId.has(player.id);
        if (lineupFilter === "starters" && !isStarter) return false;
        if (lineupFilter === "bench" && isStarter) return false;
        if (
          positionFilter !== "ALL" &&
          player.positionCategory !== positionFilter
        ) {
          return false;
        }
        if (!query) return true;
        return (
          player.name.toLowerCase().includes(query) ||
          player.position.toLowerCase().includes(query) ||
          String(player.shirtNumber) === query
        );
      })
      .sort((a, b) => {
        if (sortKey === "position") {
          const diff =
            POSITION_SORT_ORDER[a.positionCategory] -
            POSITION_SORT_ORDER[b.positionCategory];
          if (diff !== 0) return diff;
          return b.overall - a.overall;
        }
        if (sortKey === "age") {
          return a.age - b.age || b.overall - a.overall;
        }
        if (sortKey === "salary") {
          return b.salary - a.salary || b.overall - a.overall;
        }
        return b.overall - a.overall || a.shirtNumber - b.shirtNumber;
      });
  }, [
    lineupFilter,
    positionFilter,
    searchQuery,
    sortKey,
    squadState,
    starterSlotByPlayerId,
  ]);

  const armedPlayer = useMemo(() => {
    if (!armedPlayerId || !squadState) return null;
    return squadState.players.find((p) => p.id === armedPlayerId) ?? null;
  }, [armedPlayerId, squadState]);

  const inspectedPlayer = useMemo(() => {
    if (!inspectedPlayerId) return null;
    return rosterPlayers.find((p) => p.id === inspectedPlayerId) ?? null;
  }, [inspectedPlayerId, rosterPlayers]);

  const commitTacticsMutation = useCallback(
    async (
      mutator: (current: ClubSquadState) => SquadMutationResult,
      successTone: SquadFeedbackBanner["tone"] = "primary",
    ) => {
      await enqueueMutation(async (capturedContextKey) => {
        const currentApi = apiDataRef.current;
        const previous = squadStateRef.current;
        if (!previous || !currentApi) return;

        if (!currentApi.viewer.canEdit) {
          pushFeedback(
            "tertiary",
            "Modo somente leitura: apenas o técnico do clube ou admin pode salvar alterações.",
          );
          return;
        }

        const result = mutator(previous);
        if (!result.ok) {
          pushFeedback("tertiary", result.message);
          return;
        }

        const editingPlanId = result.state.activePlanId;
        applySquadOnly(result.state);
        try {
          const payload = serializeSquadStateToTacticsPayload(result.state);
          const saved = await updateClubTactics(
            federationId,
            currentApi.club.id,
            payload,
          );
          if (
            !mountedRef.current ||
            activeContextKeyRef.current !== capturedContextKey
          ) {
            return;
          }
          const latestApi = apiDataRef.current ?? currentApi;
          const refreshedApi: GetClubSquadApiResponse = {
            ...latestApi,
            gamePlan: saved,
            recentAuditLogs: prependAuditEntry(
              latestApi.recentAuditLogs,
              saved.auditEntry,
            ),
          };
          applyApiAndSquadState(refreshedApi, {
            preserveEditingPlanId: editingPlanId,
          });
          pushFeedback(successTone, result.message);
        } catch (error) {
          if (
            !mountedRef.current ||
            activeContextKeyRef.current !== capturedContextKey
          ) {
            return;
          }
          applySquadOnly(previous);
          const extracted = extractSquadApiError(error);
          pushFeedback(
            "tertiary",
            extracted.message,
            extracted.code === "SQUAD_TACTICS_VERSION_CONFLICT",
          );
        }
      });
    },
    [
      applyApiAndSquadState,
      applySquadOnly,
      enqueueMutation,
      federationId,
      pushFeedback,
    ],
  );

  // Regra: SQD-TAC-01, OPT-EXP-01 (A16-05, D1) — alternar entre A/B/C apenas muda o plano em edição localmente
  const handleSwitchPlan = useCallback(
    (planId: GamePlanId) => {
      const previous = squadStateRef.current;
      if (!previous || previous.activePlanId === planId) return;
      setSelectedTacticalSlotIndex(null);
      applySquadOnly({ ...previous, activePlanId: planId });
    },
    [applySquadOnly],
  );

  // Regra: SQD-TAC-01, OPT-EXP-01 (A16-05, D1) — ação explícita "Tornar este o Plano Principal (Trocar com Plano A)"
  const handlePromotePlanToPrimary = useCallback(
    async (sourcePlanId: "plan_b" | "plan_c") => {
      await enqueueMutation(async (capturedContextKey) => {
        const currentApi = apiDataRef.current;
        const previous = squadStateRef.current;
        if (!previous || !currentApi) return;

        if (!currentApi.viewer.canEdit) {
          pushFeedback(
            "tertiary",
            "Modo somente leitura: apenas o técnico do clube ou admin pode alterar o Plano Principal.",
          );
          return;
        }

        const promoted = promoteEditingPlanToPrimary(previous, sourcePlanId);
        if (!promoted.ok) {
          pushFeedback("tertiary", promoted.message);
          return;
        }

        applySquadOnly(promoted.state);
        try {
          const saved =
            previous.version === 0
              ? await updateClubTactics(
                  federationId,
                  currentApi.club.id,
                  serializeSquadStateToTacticsPayload(promoted.state),
                )
              : await promotePrimaryGamePlan(federationId, currentApi.club.id, {
                  sourcePlanId,
                  expectedVersion: previous.version,
                });

          if (
            !mountedRef.current ||
            activeContextKeyRef.current !== capturedContextKey
          ) {
            return;
          }
          const latestApi = apiDataRef.current ?? currentApi;
          const refreshedApi: GetClubSquadApiResponse = {
            ...latestApi,
            gamePlan: saved,
            recentAuditLogs: prependAuditEntry(
              latestApi.recentAuditLogs,
              saved.auditEntry,
            ),
          };
          applyApiAndSquadState(refreshedApi, {
            preserveEditingPlanId: "plan_a",
          });
          pushFeedback("primary", promoted.message);
        } catch (error) {
          if (
            !mountedRef.current ||
            activeContextKeyRef.current !== capturedContextKey
          ) {
            return;
          }
          applySquadOnly(previous);
          const extracted = extractSquadApiError(error);
          pushFeedback(
            "tertiary",
            extracted.message,
            extracted.code === "SQUAD_TACTICS_VERSION_CONFLICT",
          );
        }
      });
    },
    [
      applyApiAndSquadState,
      applySquadOnly,
      enqueueMutation,
      federationId,
      pushFeedback,
    ],
  );

  const handleChangeFormation = useCallback(
    async (formationId: string) => {
      setArmedPlayerId(null);
      await commitTacticsMutation(
        (cur) => changeActiveFormation(cur, formationId),
        "primary",
      );
    },
    [commitTacticsMutation],
  );

  const handleAssignOrSwapToSlot = useCallback(
    async (playerId: string, targetSlotIndex: number) => {
      setArmedPlayerId(null);
      await commitTacticsMutation(
        (cur) => assignOrSwapPlayerToSlot(cur, playerId, targetSlotIndex),
        "primary",
      );
    },
    [commitTacticsMutation],
  );

  const handleSwapPlayers = useCallback(
    async (playerAId: string, playerBId: string) => {
      setArmedPlayerId(null);
      await commitTacticsMutation(
        (cur) => swapTwoPlayers(cur, playerAId, playerBId),
        "primary",
      );
    },
    [commitTacticsMutation],
  );

  const handleRepositionSlot = useCallback(
    async (slotIndex: number, webX: number, webY: number) => {
      await commitTacticsMutation(
        (cur) => repositionPitchSlot(cur, slotIndex, webX, webY),
        "secondary",
      );
    },
    [commitTacticsMutation],
  );

  const handleResetPositions = useCallback(async () => {
    await commitTacticsMutation(
      (cur) => resetActiveFormationPositions(cur),
      "secondary",
    );
  }, [commitTacticsMutation]);

  const handleApplyBestLineup = useCallback(async () => {
    setArmedPlayerId(null);
    await commitTacticsMutation(
      (cur) => applyBestLineupForCurrentFormation(cur),
      "primary",
    );
  }, [commitTacticsMutation]);

  const handleApplyBestFormation = useCallback(async () => {
    setArmedPlayerId(null);
    await commitTacticsMutation(
      (cur) => applyBestFormationAndLineup(cur),
      "primary",
    );
  }, [commitTacticsMutation]);

  const handleToggleSlotAttackArrow = useCallback(
    async (slotIndex: number, bitMask: number) => {
      await commitTacticsMutation(
        (cur) => toggleSlotAttackArrow(cur, slotIndex, bitMask),
        "secondary",
      );
    },
    [commitTacticsMutation],
  );

  const handleUpdateSlotDefenseMentality = useCallback(
    async (slotIndex: number, mentality: Pes6DefenseMentality) => {
      await commitTacticsMutation(
        (cur) => updateSlotDefenseMentality(cur, slotIndex, mentality),
        "secondary",
      );
    },
    [commitTacticsMutation],
  );

  const handleUpdateTeamSettings = useCallback(
    async (patch: Partial<SquadTeamSettings364BApi>) => {
      await commitTacticsMutation(
        (cur) => updateActivePlanTeamSettings(cur, patch),
        "secondary",
      );
    },
    [commitTacticsMutation],
  );

  const handleUpdateSetPiece = useCallback(
    async (role: SetPieceRoleKey, playerId: string) => {
      await commitTacticsMutation(
        (cur) => updateSetPieceAssignment(cur, role, playerId),
        "quaternary",
      );
    },
    [commitTacticsMutation],
  );

  const handleAutoAssignSetPieces = useCallback(async () => {
    await commitTacticsMutation(
      (cur) => autoAssignAllSetPieces(cur),
      "quaternary",
    );
  }, [commitTacticsMutation]);

  const handleUpdateQuickStrategySlot = useCallback(
    async (buttonIndex: 0 | 1 | 2 | 3, code: number) => {
      await commitTacticsMutation(
        (cur) => updateQuickStrategySlot(cur, buttonIndex, code),
        "secondary",
      );
    },
    [commitTacticsMutation],
  );

  const handleUpdateCbOverlap = useCallback(
    async (starterIndex: number) => {
      await commitTacticsMutation(
        (cur) => updateCbOverlapStarter(cur, starterIndex),
        "secondary",
      );
    },
    [commitTacticsMutation],
  );

  const handleUpdateStrategyAuto = useCallback(
    async (strategyAuto: boolean) => {
      await commitTacticsMutation(
        (cur) => updateStrategyAuto(cur, strategyAuto),
        "secondary",
      );
    },
    [commitTacticsMutation],
  );

  const handleUpdateShirtNumber = useCallback(
    async (playerId: string, shirtNumber: number) => {
      await enqueueMutation(async (capturedContextKey) => {
        const currentApi = apiDataRef.current;
        if (!currentApi || !currentApi.viewer.canEdit) return;
        try {
          const res = await updatePlayerShirtNumberApi(
            federationId,
            currentApi.club.id,
            playerId,
            shirtNumber,
          );
          if (
            !mountedRef.current ||
            activeContextKeyRef.current !== capturedContextKey
          ) {
            return;
          }
          const latestApi = apiDataRef.current ?? currentApi;
          const updatedRoster = latestApi.roster.map((p) => {
            if (p.id === res.playerId) {
              return { ...p, shirtNumber: res.shirtNumber };
            }
            if (res.swappedWithPlayerId && p.id === res.swappedWithPlayerId) {
              return { ...p, shirtNumber: res.previousShirtNumber };
            }
            return p;
          });
          applyApiAndSquadState({
            ...latestApi,
            roster: updatedRoster,
            recentAuditLogs: prependAuditEntry(
              latestApi.recentAuditLogs,
              res.auditEntry,
            ),
          });

          const targetName =
            latestApi.roster.find((p) => p.id === playerId)?.name ?? "Atleta";
          const msg = res.swappedWithPlayerName
            ? `${targetName} assumiu a camisa #${res.shirtNumber} (troca automática com ${res.swappedWithPlayerName}, agora #${res.previousShirtNumber}).`
            : `${targetName} agora veste a camisa #${res.shirtNumber}.`;
          pushFeedback("primary", msg);
        } catch (error) {
          if (
            !mountedRef.current ||
            activeContextKeyRef.current !== capturedContextKey
          ) {
            return;
          }
          const extracted = extractSquadApiError(error);
          pushFeedback("tertiary", extracted.message);
        }
      });
    },
    [applyApiAndSquadState, enqueueMutation, federationId, pushFeedback],
  );

  const handleUpdateTransferListing = useCallback(
    async (playerId: string, listing: TransferListingStatus) => {
      await enqueueMutation(async (capturedContextKey) => {
        const currentApi = apiDataRef.current;
        if (!currentApi || !currentApi.viewer.canEdit) return;
        try {
          const res = await updatePlayerTransferListingApi(
            federationId,
            currentApi.club.id,
            playerId,
            listing,
          );
          if (
            !mountedRef.current ||
            activeContextKeyRef.current !== capturedContextKey
          ) {
            return;
          }
          const latestApi = apiDataRef.current ?? currentApi;
          const updatedRoster = latestApi.roster.map((p) =>
            p.id === res.playerId
              ? { ...p, transferListing: res.transferListing }
              : p,
          );
          const listedForSaleCount = updatedRoster.filter(
            (p) => p.transferListing === "for_sale",
          ).length;
          const listedForLoanCount = updatedRoster.filter(
            (p) => p.transferListing === "for_loan",
          ).length;

          // Regra: A16-13 — atualiza summary e auditLog localmente sem GET /squad integral duplicado
          applyApiAndSquadState({
            ...latestApi,
            roster: updatedRoster,
            summary: {
              ...latestApi.summary,
              listedForSaleCount,
              listedForLoanCount,
            },
            recentAuditLogs: prependAuditEntry(
              latestApi.recentAuditLogs,
              res.auditEntry,
            ),
          });

          const targetName =
            latestApi.roster.find((p) => p.id === playerId)?.name ?? "Atleta";
          const label =
            listing === "for_sale"
              ? "Lista de Venda"
              : listing === "for_loan"
                ? "Disponível p/ Empréstimo"
                : "Inegociável";
          pushFeedback("quaternary", `${targetName} marcado como ${label}.`);
        } catch (error) {
          if (
            !mountedRef.current ||
            activeContextKeyRef.current !== capturedContextKey
          ) {
            return;
          }
          const extracted = extractSquadApiError(error);
          pushFeedback("tertiary", extracted.message);
        }
      });
    },
    [applyApiAndSquadState, enqueueMutation, federationId, pushFeedback],
  );

  const toggleArmPlayer = useCallback((playerId: string) => {
    setArmedPlayerId((prev) => (prev === playerId ? null : playerId));
  }, []);

  const clearArmedPlayer = useCallback(() => setArmedPlayerId(null), []);
  const openPlayerInspector = useCallback((playerId: string) => {
    setInspectedPlayerId(playerId);
  }, []);
  const closePlayerInspector = useCallback(() => {
    setInspectedPlayerId(null);
  }, []);
  const dismissFeedback = useCallback(() => setFeedback(null), []);

  return {
    isLoading,
    isSaving,
    loadError,
    hasCustomQueryParams,
    resetQueryParams,
    apiData,
    squadState,
    rosterPlayers,
    activePlan,
    starterSlotByPlayerId,
    kpiSummary,
    sectorDepth,
    canManageSquad,
    isReadOnlySeason,
    isDraftLocked,
    isRosterMasked,
    activeTab,
    setActiveTab,
    selectedClubId: apiData?.club.id ?? urlClubId,
    selectClub,
    selectedSeasonId: apiData?.season.id ?? urlSeasonId,
    selectSeason,
    reloadSquad: fetchSquad,
    pitchMode,
    setPitchMode,
    selectedTacticalSlotIndex,
    setSelectedTacticalSlotIndex,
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
    handlePromotePlanToPrimary,
    handleChangeFormation,
    handleAssignOrSwapToSlot,
    handleSwapPlayers,
    handleRepositionSlot,
    handleResetPositions,
    handleApplyBestLineup,
    handleApplyBestFormation,
    handleToggleSlotAttackArrow,
    handleUpdateSlotDefenseMentality,
    handleUpdateTeamSettings,
    handleUpdateSetPiece,
    handleAutoAssignSetPieces,
    handleUpdateQuickStrategySlot,
    handleUpdateCbOverlap,
    handleUpdateStrategyAuto,
    handleUpdateShirtNumber,
    handleUpdateTransferListing,
  };
}
