"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { MAX_OVR, MIN_OVR } from "@repo/contracts";
import z from "zod";
import {
  EMPTY_OPT_CATALOG,
  type OptionFileCatalogResponse,
} from "../../../../../../lib/option-file.api";
import {
  selectDefaultCatalogClubIds,
  selectDefaultCatalogPlayerIds,
} from "../../_shared/default-player-pool";
import { useActiveOptCatalog } from "../../_shared/use-active-opt-catalog";
import {
  INITIAL_OVERALL_RULES,
  INITIAL_POSITION_COUNTS,
  MAX_PLAYERS_PER_CLUB,
  MIN_PLAYERS_PER_CLUB,
  type DraftSetupState,
  type OptFileStatus,
  type OverallDistributionRule,
  type PositionCounts,
  type PositionFilterCategory,
  type PreAllocatedPlayer,
} from "./draft-setup-types";
import {
  validateDraftSetup,
  type DraftSectionId,
} from "./draft-setup-validation";
import {
  WIZARD_ROUTES,
  WIZARD_STORAGE_KEYS,
} from "../../_shared/wizard-steps";

const STORAGE_KEY = WIZARD_STORAGE_KEYS.step1Setup;

const persistedDraftSchema = z.object({
  optSnapshotId: z.string().nullable().optional(),
  optStatus: z
    .enum(["idle", "ready", "uploading", "completed", "error"])
    .optional(),
  optFileName: z.string().nullable().optional(),
  positionCounts: z
    .object({
      goalkeepers: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
      defenders: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
      midfielders: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
      forwards: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
    })
    .optional(),
  selectedClubIds: z.array(z.string()).optional(),
  selectedPlayerIds: z.array(z.string()).optional(),
  overallRules: z
    .array(
      z.object({
        id: z.string().min(1),
        range: z.object({
          min: z.number().int().min(MIN_OVR).max(MAX_OVR),
          max: z.number().int().min(MIN_OVR).max(MAX_OVR),
        }),
        quantity: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
      }),
    )
    .optional(),
  preAllocatedPlayers: z
    .array(
      z.object({
        id: z.string().min(1),
        playerId: z.string().min(1),
        name: z.string().min(1),
        positions: z.array(z.string()),
        allocatedClubId: z.string().min(1),
        allocatedAt: z.string().min(1),
        overall: z.number().int().min(1).max(99),
      }),
    )
    .optional(),
});

function extractMaxNumericSuffix(ids: string[], fallback: number): number {
  let max = fallback;
  for (const id of ids) {
    const match = /(\d+)$/.exec(id);
    if (match?.[1]) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed)) {
        max = Math.max(max, parsed);
      }
    }
  }
  return max;
}

type PersistedDraftPayload = Pick<
  DraftSetupState,
  | "optSnapshotId"
  | "optStatus"
  | "optFileName"
  | "positionCounts"
  | "selectedClubIds"
  | "selectedPlayerIds"
  | "overallRules"
  | "preAllocatedPlayers"
>;

type DraftSetupAction =
  | {
      type: "SET_OPT_STATUS";
      status: OptFileStatus;
      fileName: string | null;
    }
  | {
      type: "APPLY_OPT_CATALOG";
      snapshotId: string | null;
      status: OptFileStatus;
      fileName: string | null;
      selectedClubIds: string[];
      selectedPlayerIds: string[];
    }
  | { type: "INCREMENT_POSITION"; position: keyof PositionCounts }
  | { type: "DECREMENT_POSITION"; position: keyof PositionCounts }
  | { type: "APPLY_SQUAD_PRESET"; counts: PositionCounts }
  | { type: "SET_SELECTED_CLUBS"; clubIds: string[] }
  | { type: "SET_SELECTED_PLAYERS"; playerIds: string[] }
  | { type: "ADD_OVERALL_RULE"; rule: OverallDistributionRule }
  | {
      type: "UPDATE_OVERALL_RULE";
      ruleId: string;
      range: { min: number; max: number };
      quantity: number;
    }
  | { type: "REMOVE_OVERALL_RULE"; ruleId: string }
  | { type: "ADD_PRE_ALLOCATIONS"; allocations: PreAllocatedPlayer[] }
  | {
      type: "UPDATE_PRE_ALLOCATION";
      allocationId: string;
      allocation: Omit<PreAllocatedPlayer, "id">;
    }
  | { type: "REMOVE_PRE_ALLOCATION"; allocationId: string }
  | { type: "SET_POSITION_FILTER"; category: PositionFilterCategory }
  | {
      type: "SET_OVERALL_FILTER";
      range: [number | undefined, number | undefined] | null;
    }
  | { type: "HYDRATE"; payload: Partial<PersistedDraftPayload> };

function getSquadTotal(counts: PositionCounts): number {
  return (
    counts.goalkeepers +
    counts.defenders +
    counts.midfielders +
    counts.forwards
  );
}

function draftSetupReducer(
  state: DraftSetupState,
  action: DraftSetupAction,
): DraftSetupState {
  switch (action.type) {
    case "SET_OPT_STATUS":
      return {
        ...state,
        optStatus: action.status,
        optFileName: action.fileName,
      };

    case "APPLY_OPT_CATALOG":
      return {
        ...state,
        optSnapshotId: action.snapshotId,
        optStatus: action.status,
        optFileName: action.fileName,
        selectedClubIds: action.selectedClubIds,
        selectedPlayerIds: action.selectedPlayerIds,
        preAllocatedPlayers: [],
        playerPositionCategoryFilter: "ALL",
        playerOverallFilter: null,
      };

    case "INCREMENT_POSITION": {
      const currentTotal = getSquadTotal(state.positionCounts);
      if (currentTotal >= MAX_PLAYERS_PER_CLUB) return state;
      return {
        ...state,
        positionCounts: {
          ...state.positionCounts,
          [action.position]: state.positionCounts[action.position] + 1,
        },
      };
    }

    case "DECREMENT_POSITION": {
      const currentTotal = getSquadTotal(state.positionCounts);
      if (currentTotal <= MIN_PLAYERS_PER_CLUB) return state;
      if (state.positionCounts[action.position] <= 1) return state;
      return {
        ...state,
        positionCounts: {
          ...state.positionCounts,
          [action.position]: state.positionCounts[action.position] - 1,
        },
      };
    }

    case "APPLY_SQUAD_PRESET":
      return {
        ...state,
        positionCounts: action.counts,
      };

    case "SET_SELECTED_CLUBS":
      return {
        ...state,
        selectedClubIds: action.clubIds,
      };

    case "SET_SELECTED_PLAYERS":
      return {
        ...state,
        selectedPlayerIds: action.playerIds,
      };

    case "ADD_OVERALL_RULE":
      return {
        ...state,
        overallRules: [...state.overallRules, action.rule].sort(
          (a, b) => b.range.min - a.range.min,
        ),
      };

    case "UPDATE_OVERALL_RULE":
      return {
        ...state,
        overallRules: state.overallRules
          .map((rule) =>
            rule.id === action.ruleId
              ? { ...rule, range: action.range, quantity: action.quantity }
              : rule,
          )
          .sort((a, b) => b.range.min - a.range.min),
      };

    case "REMOVE_OVERALL_RULE":
      return {
        ...state,
        overallRules: state.overallRules.filter(
          (rule) => rule.id !== action.ruleId,
        ),
      };

    case "ADD_PRE_ALLOCATIONS": {
      const existingPlayerIds = new Set(
        state.preAllocatedPlayers.map((item) => item.playerId),
      );
      const uniqueNew = action.allocations.filter(
        (item) => !existingPlayerIds.has(item.playerId),
      );
      if (uniqueNew.length === 0) return state;
      return {
        ...state,
        preAllocatedPlayers: [...state.preAllocatedPlayers, ...uniqueNew],
      };
    }

    case "UPDATE_PRE_ALLOCATION": {
      const hasDuplicatePlayer = state.preAllocatedPlayers.some(
        (item) =>
          item.id !== action.allocationId &&
          item.playerId === action.allocation.playerId,
      );
      if (hasDuplicatePlayer) return state;
      return {
        ...state,
        preAllocatedPlayers: state.preAllocatedPlayers.map((item) =>
          item.id === action.allocationId
            ? { ...action.allocation, id: item.id }
            : item,
        ),
      };
    }

    case "REMOVE_PRE_ALLOCATION":
      return {
        ...state,
        preAllocatedPlayers: state.preAllocatedPlayers.filter(
          (item) => item.id !== action.allocationId,
        ),
      };

    case "SET_POSITION_FILTER":
      return {
        ...state,
        playerPositionCategoryFilter: action.category,
      };

    case "SET_OVERALL_FILTER":
      return {
        ...state,
        playerOverallFilter: action.range,
      };

    case "HYDRATE":
      return {
        ...state,
        optSnapshotId:
          action.payload.optSnapshotId !== undefined
            ? action.payload.optSnapshotId
            : state.optSnapshotId,
        optStatus: action.payload.optStatus ?? state.optStatus,
        optFileName:
          action.payload.optFileName !== undefined
            ? action.payload.optFileName
            : state.optFileName,
        positionCounts: action.payload.positionCounts ?? state.positionCounts,
        selectedClubIds:
          action.payload.selectedClubIds ?? state.selectedClubIds,
        selectedPlayerIds:
          action.payload.selectedPlayerIds ?? state.selectedPlayerIds,
        overallRules: action.payload.overallRules ?? state.overallRules,
        preAllocatedPlayers:
          action.payload.preAllocatedPlayers ?? state.preAllocatedPlayers,
      };

    default:
      return state;
  }
}

export function scrollToDraftSection(sectionId: DraftSectionId) {
  if (typeof window === "undefined") return;
  const element = document.getElementById(sectionId);
  if (!element) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  element.scrollIntoView({
    behavior: prefersReducedMotion ? "auto" : "smooth",
    block: "start",
  });
}

export function useDraftSetupWizard(
  initialCatalog?: OptionFileCatalogResponse,
) {
  const router = useRouter();
  const nextIdCounterRef = useRef(10);
  const hydratedSnapshotKeyRef = useRef<string | null>(null);
  const [filterResetNonce, setFilterResetNonce] = useState(0);

  const {
    catalog,
    defaultCatalog,
    setCatalog,
    resetToDefault,
    retry: retryCatalog,
    isLoadingSnapshot,
    isSnapshotSettled,
    snapshotLoadError,
    snapshotFallbackNotice,
  } = useActiveOptCatalog(initialCatalog);

  const seedCatalog = initialCatalog ?? catalog ?? EMPTY_OPT_CATALOG;

  const [state, dispatch] = useReducer(
    draftSetupReducer,
    seedCatalog,
    (initial): DraftSetupState => ({
      optSnapshotId: initial.snapshot?.id ?? null,
      optStatus: "idle",
      optFileName: null,
      positionCounts: INITIAL_POSITION_COUNTS,
      selectedClubIds: selectDefaultCatalogClubIds(initial.clubs),
      selectedPlayerIds: selectDefaultCatalogPlayerIds(initial.players),
      overallRules: INITIAL_OVERALL_RULES,
      preAllocatedPlayers: [],
      playerPositionCategoryFilter: "ALL",
      playerOverallFilter: null,
    }),
  );

  useEffect(() => {
    if (!isSnapshotSettled) return;
    const snapshotKey = catalog.snapshot?.id ?? "__empty__";
    if (hydratedSnapshotKeyRef.current === snapshotKey) return;
    hydratedSnapshotKeyRef.current = snapshotKey;

    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) {
        if (catalog.clubs.length > 0 || catalog.players.length > 0) {
          dispatch({
            type: "HYDRATE",
            payload: {
              optSnapshotId: catalog.snapshot?.id ?? null,
              selectedClubIds: selectDefaultCatalogClubIds(catalog.clubs),
              selectedPlayerIds: selectDefaultCatalogPlayerIds(catalog.players),
            },
          });
        }
        return;
      }
      const parsed: unknown = JSON.parse(raw);
      const result = persistedDraftSchema.safeParse(parsed);
      if (!result.success) {
        if (catalog.clubs.length > 0 || catalog.players.length > 0) {
          dispatch({
            type: "HYDRATE",
            payload: {
              optSnapshotId: catalog.snapshot?.id ?? null,
              selectedClubIds: selectDefaultCatalogClubIds(catalog.clubs),
              selectedPlayerIds: selectDefaultCatalogPlayerIds(catalog.players),
            },
          });
        }
        return;
      }

      const payload = result.data;
      const validClubIds = new Set(catalog.clubs.map((club) => club.id));
      const validPlayerIds = new Set(catalog.players.map((player) => player.id));

      const filteredClubIds = payload.selectedClubIds?.filter((id) =>
        validClubIds.has(id),
      );
      const filteredPlayerIds = payload.selectedPlayerIds?.filter((id) =>
        validPlayerIds.has(id),
      );
      const filteredPreAllocations = payload.preAllocatedPlayers?.filter(
        (item) =>
          validClubIds.has(item.allocatedClubId) &&
          validPlayerIds.has(item.playerId),
      );

      const hydratedIds = [
        ...(payload.overallRules?.map((rule) => rule.id) ?? []),
        ...(filteredPreAllocations?.map((item) => item.id) ?? []),
      ];
      nextIdCounterRef.current =
        extractMaxNumericSuffix(hydratedIds, nextIdCounterRef.current) + 1;

      dispatch({
        type: "HYDRATE",
        payload: {
          optSnapshotId: catalog.snapshot?.id ?? null,
          optStatus: payload.optStatus,
          optFileName: payload.optFileName,
          positionCounts: payload.positionCounts,
          selectedClubIds:
            filteredClubIds && filteredClubIds.length > 0
              ? filteredClubIds
              : selectDefaultCatalogClubIds(catalog.clubs),
          selectedPlayerIds:
            filteredPlayerIds && filteredPlayerIds.length > 0
              ? filteredPlayerIds
              : selectDefaultCatalogPlayerIds(catalog.players),
          overallRules: payload.overallRules,
          preAllocatedPlayers: filteredPreAllocations ?? [],
        },
      });
    } catch {
      // Ignora erro de parse/storage indisponível
    }
  }, [catalog, isSnapshotSettled]);

  const {
    optSnapshotId,
    optStatus,
    optFileName,
    positionCounts,
    selectedClubIds,
    selectedPlayerIds,
    overallRules,
    preAllocatedPlayers,
  } = state;

  const validation = useMemo(
    () =>
      validateDraftSetup(
        {
          optStatus,
          optFileName,
          positionCounts,
          selectedClubIds,
          selectedPlayerIds,
          overallRules,
          preAllocatedPlayers,
        },
        catalog.players,
      ),
    [
      optStatus,
      optFileName,
      positionCounts,
      selectedClubIds,
      selectedPlayerIds,
      overallRules,
      preAllocatedPlayers,
      catalog.players,
    ],
  );

  const setOptStatus = useCallback(
    (status: OptFileStatus, fileName: string | null) => {
      dispatch({ type: "SET_OPT_STATUS", status, fileName });
    },
    [],
  );

  const applyParsedCatalog = useCallback(
    (nextCatalog: OptionFileCatalogResponse) => {
      const nextSnapshotId = nextCatalog.snapshot?.id ?? null;
      const nextFileName = nextCatalog.snapshot?.fileName ?? null;
      const nextClubIds = selectDefaultCatalogClubIds(nextCatalog.clubs);
      const nextPlayerIds = selectDefaultCatalogPlayerIds(nextCatalog.players);

      hydratedSnapshotKeyRef.current = nextSnapshotId ?? "__empty__";
      setCatalog(nextCatalog);
      dispatch({
        type: "APPLY_OPT_CATALOG",
        snapshotId: nextSnapshotId,
        status: "completed",
        fileName: nextFileName,
        selectedClubIds: nextClubIds,
        selectedPlayerIds: nextPlayerIds,
      });

      try {
        const persisted: PersistedDraftPayload = {
          optSnapshotId: nextSnapshotId,
          optStatus: "completed",
          optFileName: nextFileName,
          positionCounts,
          selectedClubIds: nextClubIds,
          selectedPlayerIds: nextPlayerIds,
          overallRules,
          preAllocatedPlayers: [],
        };
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
      } catch {
        // Ignora indisponibilidade de sessionStorage
      }

      setFilterResetNonce((prev) => prev + 1);
    },
    [overallRules, positionCounts, setCatalog],
  );

  const resetToDefaultCatalog = useCallback(() => {
    void resetToDefault().then((resolvedDefault) => {
      if (!resolvedDefault.snapshot && resolvedDefault.clubs.length === 0) {
        return;
      }

      const defaultSnapshotId = resolvedDefault.snapshot?.id ?? null;
      const defaultClubIds = selectDefaultCatalogClubIds(resolvedDefault.clubs);
      const defaultPlayerIds = selectDefaultCatalogPlayerIds(
        resolvedDefault.players,
      );

      hydratedSnapshotKeyRef.current = defaultSnapshotId ?? "__empty__";
      dispatch({
        type: "APPLY_OPT_CATALOG",
        snapshotId: defaultSnapshotId,
        status: "idle",
        fileName: null,
        selectedClubIds: defaultClubIds,
        selectedPlayerIds: defaultPlayerIds,
      });

      try {
        const persisted: PersistedDraftPayload = {
          optSnapshotId: defaultSnapshotId,
          optStatus: "idle",
          optFileName: null,
          positionCounts,
          selectedClubIds: defaultClubIds,
          selectedPlayerIds: defaultPlayerIds,
          overallRules,
          preAllocatedPlayers: [],
        };
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
      } catch {
        // Ignora indisponibilidade de sessionStorage
      }

      setFilterResetNonce((prev) => prev + 1);
    });
  }, [overallRules, positionCounts, resetToDefault]);

  const incrementPosition = useCallback((position: keyof PositionCounts) => {
    dispatch({ type: "INCREMENT_POSITION", position });
  }, []);

  const decrementPosition = useCallback((position: keyof PositionCounts) => {
    dispatch({ type: "DECREMENT_POSITION", position });
  }, []);

  const applySquadPreset = useCallback((counts: PositionCounts) => {
    dispatch({ type: "APPLY_SQUAD_PRESET", counts });
  }, []);

  const setSelectedClubIds = useCallback((clubIds: string[]) => {
    dispatch({ type: "SET_SELECTED_CLUBS", clubIds });
  }, []);

  const setSelectedPlayerIds = useCallback((playerIds: string[]) => {
    dispatch({ type: "SET_SELECTED_PLAYERS", playerIds });
  }, []);

  const addOverallRule = useCallback(
    (range: { min: number; max: number }, quantity: number) => {
      const id = `ovr-custom-${nextIdCounterRef.current++}`;
      dispatch({
        type: "ADD_OVERALL_RULE",
        rule: { id, range, quantity },
      });
    },
    [],
  );

  const updateOverallRule = useCallback(
    (ruleId: string, range: { min: number; max: number }, quantity: number) => {
      dispatch({
        type: "UPDATE_OVERALL_RULE",
        ruleId,
        range,
        quantity,
      });
    },
    [],
  );

  const removeOverallRule = useCallback((ruleId: string) => {
    dispatch({ type: "REMOVE_OVERALL_RULE", ruleId });
  }, []);

  const addPreAllocations = useCallback(
    (allocations: Array<Omit<PreAllocatedPlayer, "id">>) => {
      const withIds: PreAllocatedPlayer[] = allocations.map((item) => ({
        ...item,
        id: `alloc-custom-${nextIdCounterRef.current++}`,
      }));
      dispatch({ type: "ADD_PRE_ALLOCATIONS", allocations: withIds });
    },
    [],
  );

  const updatePreAllocation = useCallback(
    (allocationId: string, allocation: Omit<PreAllocatedPlayer, "id">) => {
      dispatch({
        type: "UPDATE_PRE_ALLOCATION",
        allocationId,
        allocation,
      });
    },
    [],
  );

  const removePreAllocation = useCallback((allocationId: string) => {
    dispatch({ type: "REMOVE_PRE_ALLOCATION", allocationId });
  }, []);

  const setPositionCategoryFilter = useCallback(
    (category: PositionFilterCategory) => {
      dispatch({ type: "SET_POSITION_FILTER", category });
    },
    [],
  );

  const setOverallRangeFilter = useCallback(
    (range: [number | undefined, number | undefined] | null) => {
      dispatch({ type: "SET_OVERALL_FILTER", range });
    },
    [],
  );

  const jumpToPlayersWithPosition = useCallback(
    (category: PositionFilterCategory) => {
      dispatch({ type: "SET_OVERALL_FILTER", range: null });
      dispatch({ type: "SET_POSITION_FILTER", category });
      setFilterResetNonce((prev) => prev + 1);
      scrollToDraftSection("step1-player-selector");
    },
    [],
  );

  const jumpToPlayersWithOverallRange = useCallback(
    (range: [number, number]) => {
      dispatch({ type: "SET_POSITION_FILTER", category: "ALL" });
      dispatch({ type: "SET_OVERALL_FILTER", range });
      setFilterResetNonce((prev) => prev + 1);
      scrollToDraftSection("step1-player-selector");
    },
    [],
  );

  const continueToNextStep = useCallback(() => {
    if (!validation.isValid) return;
    try {
      const payload: PersistedDraftPayload = {
        optSnapshotId: catalog.snapshot?.id ?? optSnapshotId ?? null,
        optStatus,
        optFileName,
        positionCounts,
        selectedClubIds,
        selectedPlayerIds,
        overallRules,
        preAllocatedPlayers,
      };
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Continua navegação mesmo sem sessionStorage
    }
    router.push(WIZARD_ROUTES.competitions);
  }, [
    router,
    optSnapshotId,
    catalog.snapshot?.id,
    optStatus,
    optFileName,
    positionCounts,
    selectedClubIds,
    selectedPlayerIds,
    overallRules,
    preAllocatedPlayers,
    validation.isValid,
  ]);

  return {
    catalog,
    defaultCatalog,
    isLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    state,
    validation,
    filterResetNonce,
    setOptStatus,
    applyParsedCatalog,
    resetToDefaultCatalog,
    incrementPosition,
    decrementPosition,
    applySquadPreset,
    setSelectedClubIds,
    setSelectedPlayerIds,
    addOverallRule,
    updateOverallRule,
    removeOverallRule,
    addPreAllocations,
    updatePreAllocation,
    removePreAllocation,
    setPositionCategoryFilter,
    setOverallRangeFilter,
    jumpToPlayersWithPosition,
    jumpToPlayersWithOverallRange,
    continueToNextStep,
  };
}
