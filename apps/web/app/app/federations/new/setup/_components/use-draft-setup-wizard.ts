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
  WIZARD_ROUTES,
} from "../../_shared/wizard-steps";
import {
  publishWizardStepStatus,
  readStep1SetupStorage,
  writeStep1SetupStorage,
  type Step1SetupStorageInput,
} from "../../_shared/wizard-storage-schemas";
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

function deduplicateStrings(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of ids) {
    if (!seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

function areStringSetsEqual(
  a: readonly string[],
  b: readonly string[],
): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  if (setA.size !== b.length) return false;
  for (const item of b) {
    if (!setA.has(item)) return false;
  }
  return true;
}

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

export type DraftSetupAction =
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
  | { type: "SET_POSITION_COUNT"; position: keyof PositionCounts; value: number }
  | { type: "APPLY_SQUAD_PRESET"; counts: PositionCounts }
  | { type: "SET_SELECTED_CLUBS"; clubIds: string[] }
  | { type: "REACTIVATE_CLUB"; clubId: string }
  | { type: "SET_SELECTED_PLAYERS"; playerIds: string[] }
  | { type: "REINCLUDE_PLAYER_IN_POOL"; playerId: string }
  | { type: "ADD_OVERALL_RULE"; rule: OverallDistributionRule }
  | {
      type: "UPDATE_OVERALL_RULE";
      ruleId: string;
      range: { min: number; max: number };
      quantity: number;
    }
  | { type: "REMOVE_OVERALL_RULE"; ruleId: string }
  | { type: "REMOVE_OVERALL_RULES"; ruleIds: string[] }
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

export function draftSetupReducer(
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
        hasHydrated: true,
        optSnapshotId: action.snapshotId,
        optStatus: action.status,
        optFileName: action.fileName,
        selectedClubIds: deduplicateStrings(action.selectedClubIds),
        selectedPlayerIds: deduplicateStrings(action.selectedPlayerIds),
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

    case "SET_POSITION_COUNT": {
      if (!Number.isFinite(action.value)) return state;
      const othersTotal =
        getSquadTotal(state.positionCounts) -
        state.positionCounts[action.position];
      const minForSector = Math.max(1, MIN_PLAYERS_PER_CLUB - othersTotal);
      const maxForSector = Math.max(
        minForSector,
        MAX_PLAYERS_PER_CLUB - othersTotal,
      );
      const nextValue = Math.min(
        maxForSector,
        Math.max(minForSector, Math.trunc(action.value)),
      );
      if (nextValue === state.positionCounts[action.position]) return state;
      return {
        ...state,
        positionCounts: {
          ...state.positionCounts,
          [action.position]: nextValue,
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
        selectedClubIds: deduplicateStrings(action.clubIds),
      };

    case "REACTIVATE_CLUB":
      if (state.selectedClubIds.includes(action.clubId)) return state;
      return {
        ...state,
        selectedClubIds: [...state.selectedClubIds, action.clubId],
      };

    case "SET_SELECTED_PLAYERS":
      return {
        ...state,
        selectedPlayerIds: deduplicateStrings(action.playerIds),
      };

    case "REINCLUDE_PLAYER_IN_POOL":
      if (state.selectedPlayerIds.includes(action.playerId)) return state;
      return {
        ...state,
        selectedPlayerIds: [...state.selectedPlayerIds, action.playerId],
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

    case "REMOVE_OVERALL_RULES": {
      if (action.ruleIds.length === 0) return state;
      const removeSet = new Set(action.ruleIds);
      return {
        ...state,
        overallRules: state.overallRules.filter(
          (rule) => !removeSet.has(rule.id),
        ),
      };
    }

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
        hasHydrated: true,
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
        selectedClubIds: action.payload.selectedClubIds
          ? deduplicateStrings(action.payload.selectedClubIds)
          : state.selectedClubIds,
        selectedPlayerIds: action.payload.selectedPlayerIds
          ? deduplicateStrings(action.payload.selectedPlayerIds)
          : state.selectedPlayerIds,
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
  const isMountedRef = useRef(true);
  const nextIdCounterRef = useRef(10);
  const hydratedSnapshotKeyRef = useRef<string | null>(null);
  const latestPersistableRef = useRef<Step1SetupStorageInput | null>(null);
  const hasPendingFlushRef = useRef(false);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
      hasHydrated: false,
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

  const latestRulesAndCountsRef = useRef({
    positionCounts: state.positionCounts,
    overallRules: state.overallRules,
  });

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    latestRulesAndCountsRef.current = {
      positionCounts: state.positionCounts,
      overallRules: state.overallRules,
    };
  }, [state.positionCounts, state.overallRules]);

  // Regra: A04-02 — nunca executa hidratação destrutiva enquanto carrega ou quando o snapshot falhou;
  // `hasHydrated` vive no estado do reducer para impedir auto-save pré-hidratação no mesmo commit.
  useEffect(() => {
    if (!isSnapshotSettled || isLoadingSnapshot || snapshotLoadError) return;
    const snapshotKey = catalog.snapshot?.id ?? "__empty__";
    if (hydratedSnapshotKeyRef.current === snapshotKey) return;
    hydratedSnapshotKeyRef.current = snapshotKey;

    const payload = readStep1SetupStorage();
    if (!payload) {
      dispatch({
        type: "HYDRATE",
        payload:
          catalog.clubs.length > 0 || catalog.players.length > 0
            ? {
                optSnapshotId: catalog.snapshot?.id ?? null,
                optStatus:
                  catalog.snapshot && !catalog.snapshot.isDefaultTemplate
                    ? "completed"
                    : "idle",
                optFileName:
                  catalog.snapshot && !catalog.snapshot.isDefaultTemplate
                    ? catalog.snapshot.fileName
                    : null,
                selectedClubIds: selectDefaultCatalogClubIds(catalog.clubs),
                selectedPlayerIds: selectDefaultCatalogPlayerIds(
                  catalog.players,
                ),
              }
            : {},
      });
      return;
    }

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

    const isDefaultFallback = Boolean(snapshotFallbackNotice);
    const resolvedOptStatus: OptFileStatus = isDefaultFallback
      ? "idle"
      : payload.optStatus === "completed" &&
          Boolean(catalog.snapshot && !catalog.snapshot.isDefaultTemplate)
        ? "completed"
        : "idle";
    const resolvedOptFileName =
      resolvedOptStatus === "completed"
        ? (payload.optFileName ?? catalog.snapshot?.fileName ?? null)
        : null;

    // Preserva seleção vazia intencional (`[]` após clicar "Limpar"),
    // mas recai no default quando IDs salvos pertenciam a outro catálogo OPT.
    const resolvedClubIds =
      payload.selectedClubIds === undefined
        ? selectDefaultCatalogClubIds(catalog.clubs)
        : payload.selectedClubIds.length === 0
          ? []
          : filteredClubIds && filteredClubIds.length > 0
            ? filteredClubIds
            : selectDefaultCatalogClubIds(catalog.clubs);

    const resolvedPlayerIds =
      payload.selectedPlayerIds === undefined
        ? selectDefaultCatalogPlayerIds(catalog.players)
        : payload.selectedPlayerIds.length === 0
          ? []
          : filteredPlayerIds && filteredPlayerIds.length > 0
            ? filteredPlayerIds
            : selectDefaultCatalogPlayerIds(catalog.players);

    dispatch({
      type: "HYDRATE",
      payload: {
        optSnapshotId: catalog.snapshot?.id ?? null,
        optStatus: resolvedOptStatus,
        optFileName: resolvedOptFileName,
        positionCounts: payload.positionCounts,
        selectedClubIds: resolvedClubIds,
        selectedPlayerIds: resolvedPlayerIds,
        overallRules: payload.overallRules,
        preAllocatedPlayers: filteredPreAllocations ?? [],
      },
    });
  }, [
    catalog,
    isLoadingSnapshot,
    isSnapshotSettled,
    snapshotFallbackNotice,
    snapshotLoadError,
  ]);

  const {
    hasHydrated,
    optSnapshotId,
    optStatus,
    optFileName,
    positionCounts,
    selectedClubIds,
    selectedPlayerIds,
    overallRules,
    preAllocatedPlayers,
  } = state;

  const effectiveOptSnapshotId = catalog.snapshot?.id ?? optSnapshotId ?? null;

  const validation = useMemo(
    () =>
      validateDraftSetup(
        {
          optSnapshotId: effectiveOptSnapshotId,
          optStatus,
          optFileName,
          positionCounts,
          selectedClubIds,
          selectedPlayerIds,
          overallRules,
          preAllocatedPlayers,
          catalogLoadError: snapshotLoadError,
        },
        catalog.players,
      ),
    [
      effectiveOptSnapshotId,
      optStatus,
      optFileName,
      positionCounts,
      selectedClubIds,
      selectedPlayerIds,
      overallRules,
      preAllocatedPlayers,
      snapshotLoadError,
      catalog.players,
    ],
  );

  // Regra: A04-01 — auto-save com debounce real (120ms); flush síncrono só no unmount/pagehide
  useEffect(() => {
    if (
      !hasHydrated ||
      !isSnapshotSettled ||
      isLoadingSnapshot ||
      snapshotLoadError
    ) {
      if (autoSaveTimerRef.current !== null) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      hasPendingFlushRef.current = false;
      if (snapshotLoadError) {
        latestPersistableRef.current = null;
      }
      return;
    }

    const persistable: Step1SetupStorageInput = {
      optSnapshotId: effectiveOptSnapshotId,
      optStatus,
      optFileName,
      positionCounts,
      selectedClubIds,
      selectedPlayerIds,
      overallRules,
      preAllocatedPlayers,
    };
    latestPersistableRef.current = persistable;
    hasPendingFlushRef.current = true;

    if (autoSaveTimerRef.current !== null) {
      clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = setTimeout(() => {
      autoSaveTimerRef.current = null;
      if (hasPendingFlushRef.current && latestPersistableRef.current) {
        hasPendingFlushRef.current = false;
        writeStep1SetupStorage(latestPersistableRef.current);
      }
    }, 120);

    return () => {
      if (autoSaveTimerRef.current !== null) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [
    hasHydrated,
    effectiveOptSnapshotId,
    optStatus,
    optFileName,
    positionCounts,
    selectedClubIds,
    selectedPlayerIds,
    overallRules,
    preAllocatedPlayers,
    isLoadingSnapshot,
    isSnapshotSettled,
    snapshotLoadError,
  ]);

  useEffect(() => {
    const flushPending = () => {
      if (autoSaveTimerRef.current !== null) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      if (hasPendingFlushRef.current && latestPersistableRef.current) {
        hasPendingFlushRef.current = false;
        writeStep1SetupStorage(latestPersistableRef.current);
      }
    };
    window.addEventListener("pagehide", flushPending);
    return () => {
      window.removeEventListener("pagehide", flushPending);
      flushPending();
    };
  }, []);

  // Regra: T04-07 — publica status de validação do Passo 01 para o WizardStepHeader
  useEffect(() => {
    if (!hasHydrated || isLoadingSnapshot) return;
    publishWizardStepStatus(1, {
      isValid: validation.isValid,
      blockingErrorsCount: validation.blockingErrorsCount,
      warningsCount: validation.warningsCount,
    });
  }, [
    hasHydrated,
    isLoadingSnapshot,
    validation.isValid,
    validation.blockingErrorsCount,
    validation.warningsCount,
  ]);

  // Regra: A04-10 (Decisão #5a) — detecta se o organizador já customizou seleções/vínculos antes de trocar OPT
  const hasUserCustomizations = useMemo(() => {
    if (preAllocatedPlayers.length > 0) return true;
    if (catalog.clubs.length === 0 && catalog.players.length === 0) {
      return false;
    }
    const defaultClubIds = selectDefaultCatalogClubIds(catalog.clubs);
    const defaultPlayerIds = selectDefaultCatalogPlayerIds(catalog.players);
    return (
      !areStringSetsEqual(selectedClubIds, defaultClubIds) ||
      !areStringSetsEqual(selectedPlayerIds, defaultPlayerIds)
    );
  }, [
    catalog.clubs,
    catalog.players,
    preAllocatedPlayers.length,
    selectedClubIds,
    selectedPlayerIds,
  ]);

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
      const { positionCounts: currentCounts, overallRules: currentRules } =
        latestRulesAndCountsRef.current;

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

      if (autoSaveTimerRef.current !== null) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      const persisted: Step1SetupStorageInput = {
        optSnapshotId: nextSnapshotId,
        optStatus: "completed",
        optFileName: nextFileName,
        positionCounts: currentCounts,
        selectedClubIds: nextClubIds,
        selectedPlayerIds: nextPlayerIds,
        overallRules: currentRules,
        preAllocatedPlayers: [],
      };
      latestPersistableRef.current = persisted;
      hasPendingFlushRef.current = false;
      writeStep1SetupStorage(persisted);

      setFilterResetNonce((prev) => prev + 1);
    },
    [setCatalog],
  );

  const resetToDefaultCatalog = useCallback(() => {
    void resetToDefault().then((resolvedDefault) => {
      if (!isMountedRef.current) {
        return;
      }
      // Só descarta customizações/pré-alocações após confirmação real do catálogo padrão
      if (
        !resolvedDefault ||
        (!resolvedDefault.snapshot && resolvedDefault.clubs.length === 0)
      ) {
        return;
      }

      const defaultSnapshotId = resolvedDefault.snapshot?.id ?? null;
      const defaultClubIds = selectDefaultCatalogClubIds(resolvedDefault.clubs);
      const defaultPlayerIds = selectDefaultCatalogPlayerIds(
        resolvedDefault.players,
      );
      const { positionCounts: currentCounts, overallRules: currentRules } =
        latestRulesAndCountsRef.current;

      hydratedSnapshotKeyRef.current = defaultSnapshotId ?? "__empty__";
      dispatch({
        type: "APPLY_OPT_CATALOG",
        snapshotId: defaultSnapshotId,
        status: "idle",
        fileName: null,
        selectedClubIds: defaultClubIds,
        selectedPlayerIds: defaultPlayerIds,
      });

      if (autoSaveTimerRef.current !== null) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      const persisted: Step1SetupStorageInput = {
        optSnapshotId: defaultSnapshotId,
        optStatus: "idle",
        optFileName: null,
        positionCounts: currentCounts,
        selectedClubIds: defaultClubIds,
        selectedPlayerIds: defaultPlayerIds,
        overallRules: currentRules,
        preAllocatedPlayers: [],
      };
      latestPersistableRef.current = persisted;
      hasPendingFlushRef.current = false;
      writeStep1SetupStorage(persisted);

      setFilterResetNonce((prev) => prev + 1);
    });
  }, [resetToDefault]);

  const incrementPosition = useCallback((position: keyof PositionCounts) => {
    dispatch({ type: "INCREMENT_POSITION", position });
  }, []);

  const decrementPosition = useCallback((position: keyof PositionCounts) => {
    dispatch({ type: "DECREMENT_POSITION", position });
  }, []);

  const setPositionCount = useCallback(
    (position: keyof PositionCounts, value: number) => {
      dispatch({ type: "SET_POSITION_COUNT", position, value });
    },
    [],
  );

  const applySquadPreset = useCallback((counts: PositionCounts) => {
    dispatch({ type: "APPLY_SQUAD_PRESET", counts });
  }, []);

  const setSelectedClubIds = useCallback((clubIds: string[]) => {
    dispatch({ type: "SET_SELECTED_CLUBS", clubIds });
  }, []);

  const reactivateClub = useCallback((clubId: string) => {
    dispatch({ type: "REACTIVATE_CLUB", clubId });
  }, []);

  const setSelectedPlayerIds = useCallback((playerIds: string[]) => {
    dispatch({ type: "SET_SELECTED_PLAYERS", playerIds });
  }, []);

  const reincludePlayerInPool = useCallback((playerId: string) => {
    dispatch({ type: "REINCLUDE_PLAYER_IN_POOL", playerId });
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

  const removeIncompatibleOverallRules = useCallback(() => {
    if (validation.incompatibleOverallRuleIds.length === 0) return;
    dispatch({
      type: "REMOVE_OVERALL_RULES",
      ruleIds: validation.incompatibleOverallRuleIds,
    });
  }, [validation.incompatibleOverallRuleIds]);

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

  // Regra: A04-12 — permite saltar aplicando setor e faixa OVR simultaneamente (ex.: erro 2D)
  const jumpToPlayersWithFilters = useCallback(
    (category?: PositionFilterCategory, range?: [number, number] | null) => {
      dispatch({
        type: "SET_POSITION_FILTER",
        category: category ?? "ALL",
      });
      dispatch({
        type: "SET_OVERALL_FILTER",
        range: range ?? null,
      });
      setFilterResetNonce((prev) => prev + 1);
      scrollToDraftSection("step1-player-selector");
    },
    [],
  );

  const continueToNextStep = useCallback(() => {
    if (!validation.isValid || isLoadingSnapshot || Boolean(snapshotLoadError)) {
      return;
    }
    if (autoSaveTimerRef.current !== null) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const payload: Step1SetupStorageInput = {
      optSnapshotId: effectiveOptSnapshotId,
      optStatus,
      optFileName,
      positionCounts,
      selectedClubIds,
      selectedPlayerIds,
      overallRules,
      preAllocatedPlayers,
    };
    latestPersistableRef.current = payload;
    hasPendingFlushRef.current = false;
    writeStep1SetupStorage(payload);
    publishWizardStepStatus(1, {
      isValid: true,
      blockingErrorsCount: 0,
      warningsCount: validation.warningsCount,
    });
    router.push(WIZARD_ROUTES.competitions);
  }, [
    router,
    effectiveOptSnapshotId,
    optStatus,
    optFileName,
    positionCounts,
    selectedClubIds,
    selectedPlayerIds,
    overallRules,
    preAllocatedPlayers,
    validation.isValid,
    validation.warningsCount,
    isLoadingSnapshot,
    snapshotLoadError,
  ]);

  return {
    catalog,
    defaultCatalog,
    isLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    hasUserCustomizations,
    state,
    validation,
    filterResetNonce,
    setOptStatus,
    applyParsedCatalog,
    resetToDefaultCatalog,
    incrementPosition,
    decrementPosition,
    setPositionCount,
    applySquadPreset,
    setSelectedClubIds,
    reactivateClub,
    setSelectedPlayerIds,
    reincludePlayerInPool,
    addOverallRule,
    updateOverallRule,
    removeOverallRule,
    removeIncompatibleOverallRules,
    addPreAllocations,
    updatePreAllocation,
    removePreAllocation,
    setPositionCategoryFilter,
    setOverallRangeFilter,
    jumpToPlayersWithPosition,
    jumpToPlayersWithOverallRange,
    jumpToPlayersWithFilters,
    continueToNextStep,
  };
}
