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
import z from "zod";
import {
  INITIAL_OVERALL_RULES,
  INITIAL_POSITION_COUNTS,
  INITIAL_PRE_ALLOCATED_PLAYERS,
  INITIAL_SELECTED_CLUB_IDS,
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
import type { Player as TablePlayer } from "./player-selection-table/columns";
import {
  WIZARD_ROUTES,
  WIZARD_STORAGE_KEYS,
} from "../../_shared/wizard-steps";

const STORAGE_KEY = WIZARD_STORAGE_KEYS.step1Setup;

const persistedDraftSchema = z.object({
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
          min: z.number().int().min(60).max(99),
          max: z.number().int().min(60).max(99),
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

function createInitialSelectedPlayerIds(allPlayers: TablePlayer[]): string[] {
  const excludedGkIds = new Set([
    "166",
    "167",
    "168",
    "169",
    "170",
    "171",
    "172",
    "173",
    "174",
    "175",
  ]);
  return allPlayers
    .filter((player) => !excludedGkIds.has(player.id))
    .map((player) => player.id);
}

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
        optStatus: action.payload.optStatus ?? state.optStatus,
        optFileName: action.payload.optFileName ?? state.optFileName,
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

export function useDraftSetupWizard(allPlayers: TablePlayer[]) {
  const router = useRouter();
  const nextIdCounterRef = useRef(10);
  const hasHydratedRef = useRef(false);
  const [filterResetNonce, setFilterResetNonce] = useState(0);

  const [state, dispatch] = useReducer(
    draftSetupReducer,
    allPlayers,
    (players): DraftSetupState => ({
      optStatus: "idle",
      optFileName: null,
      positionCounts: INITIAL_POSITION_COUNTS,
      selectedClubIds: INITIAL_SELECTED_CLUB_IDS,
      selectedPlayerIds: createInitialSelectedPlayerIds(players),
      overallRules: INITIAL_OVERALL_RULES,
      preAllocatedPlayers: INITIAL_PRE_ALLOCATED_PLAYERS,
      playerPositionCategoryFilter: "ALL",
      playerOverallFilter: null,
    }),
  );

  useEffect(() => {
    if (hasHydratedRef.current) return;
    hasHydratedRef.current = true;
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      const result = persistedDraftSchema.safeParse(parsed);
      if (!result.success) return;

      const payload = result.data;
      const hydratedIds = [
        ...(payload.overallRules?.map((rule) => rule.id) ?? []),
        ...(payload.preAllocatedPlayers?.map((item) => item.id) ?? []),
      ];
      nextIdCounterRef.current =
        extractMaxNumericSuffix(hydratedIds, nextIdCounterRef.current) + 1;

      dispatch({ type: "HYDRATE", payload });
    } catch {
      // Ignora erro de parse/storage indisponível
    }
  }, []);

  const {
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
        allPlayers,
      ),
    [
      optStatus,
      optFileName,
      positionCounts,
      selectedClubIds,
      selectedPlayerIds,
      overallRules,
      preAllocatedPlayers,
      allPlayers,
    ],
  );

  const setOptStatus = useCallback(
    (status: OptFileStatus, fileName: string | null) => {
      dispatch({ type: "SET_OPT_STATUS", status, fileName });
    },
    [],
  );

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
    state,
    validation,
    filterResetNonce,
    setOptStatus,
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
