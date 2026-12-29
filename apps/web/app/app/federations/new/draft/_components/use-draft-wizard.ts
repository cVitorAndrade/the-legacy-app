"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  EMPTY_OPT_CATALOG,
  type OptionFileCatalogResponse,
} from "../../../../../../lib/option-file.api";
import {
  WIZARD_ROUTES,
  WIZARD_STORAGE_KEYS,
} from "../../_shared/wizard-steps";
import {
  parseStep1SetupStorage,
  parseStep2CompetitionsStorage,
  parseStep3FinancesStorage,
  parseStep4MarketStorage,
  parseStep5DraftStorage,
  publishWizardStepStatus,
  writeStep5DraftStorage,
} from "../../_shared/wizard-storage-schemas";
import {
  selectDefaultCatalogClubIds,
  selectDefaultCatalogPlayerIds,
} from "../../_shared/default-player-pool";
import { useActiveOptCatalog } from "../../_shared/use-active-opt-catalog";
import { INITIAL_LEAGUES } from "../../competitions/_components/types";
import {
  DEFAULT_OVR_REFERENCE_VALUE_TIERS,
  DEFAULT_PLATFORM_BUDGET,
  getDefaultDivisionBudget,
} from "../../finances/_components/finances-types";
import {
  INITIAL_OVERALL_RULES,
  INITIAL_POSITION_COUNTS,
} from "../../setup/_components/draft-setup-types";
import {
  computeDraftSnapshotFingerprint,
  deriveNextSeed,
  simulateBalancedDraft,
} from "./draft-engine";
import {
  DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
  DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
  DEFAULT_AUCTION_LOT_TIMER_SECONDS,
  DEFAULT_DRAFT_SEED,
  DEFAULT_FIXED_OPENING_BID,
  DEFAULT_MIN_BID_INCREMENT,
  DEFAULT_OPENING_BID_OVR_PERCENT,
  DRAFT_CONFIG_VERSION,
  DRAFT_ENGINE_VERSION,
  MAX_DRAFT_HISTORY,
  MAX_OVR_SPREAD_TENTHS,
  createInitialDraftConfig,
  type DraftConfig,
  type DraftDivisionContext,
  type DraftHistoryEntry,
  type DraftSectionId,
  type DraftSetupContext,
  type DraftSimulationResult,
} from "./draft-types";
import {
  resolveEffectiveOpeningBidMode,
  validateDraftConfig,
  type DraftFinancesValidationContext,
  type DraftStepQuickFixAction,
} from "./draft-validation";

function createDefaultFinancesContext(
  divisions: readonly DraftDivisionContext[],
  clubIds: readonly string[],
): DraftFinancesValidationContext {
  const divisionBudgets: Record<string, number> = {};
  for (const div of divisions) {
    divisionBudgets[div.id] = getDefaultDivisionBudget(div.divisionLevel);
  }
  const clubBudgets: Record<string, number> = {};
  for (const clubId of clubIds) {
    clubBudgets[clubId] = DEFAULT_PLATFORM_BUDGET;
  }

  return {
    budgetMode: "platform_default",
    singleBudget: DEFAULT_PLATFORM_BUDGET,
    divisionBudgets,
    clubBudgets,
    ovrReferenceValueEnabled: false,
    ovrReferenceValueTiers: DEFAULT_OVR_REFERENCE_VALUE_TIERS.map((tier) => ({
      ...tier,
    })),
    currencySymbol: "€",
  };
}

function createDefaultSetupContext(
  catalog: OptionFileCatalogResponse,
): DraftSetupContext {
  const defaultClubIds = selectDefaultCatalogClubIds(catalog.clubs);
  const clubById = new Map(catalog.clubs.map((club) => [club.id, club]));
  const defaultDivisions: DraftDivisionContext[] = [...INITIAL_LEAGUES]
    .sort((a, b) => a.divisionLevel - b.divisionLevel)
    .map((league, idx, arr) => ({
      id: league.id,
      name: league.name,
      acronym: league.acronym,
      divisionLevel: league.divisionLevel,
      clubsCount:
        arr.length === 1 && defaultClubIds.length > 0
          ? defaultClubIds.length
          : league.clubsCount,
      clubIds:
        arr.length === 1 && defaultClubIds.length > 0
          ? [...defaultClubIds]
          : [...league.clubIds],
      color: league.color,
    }));

  const divisionByClubId = new Map<string, string>();
  for (const div of defaultDivisions) {
    for (const cid of div.clubIds ?? []) {
      divisionByClubId.set(cid, div.id);
    }
  }

  const defaultClubs = defaultClubIds
    .map((id) => clubById.get(id))
    .filter((club): club is NonNullable<typeof club> => Boolean(club))
    .map((club) => ({
      ...club,
      logoUrl: club.logoUrl ?? "",
      divisionId: divisionByClubId.get(club.id),
    }));

  const defaultPlayerIdSet = new Set(
    selectDefaultCatalogPlayerIds(catalog.players),
  );
  const defaultPlayers = catalog.players.filter((player) =>
    defaultPlayerIdSet.has(player.id),
  );

  return {
    optFileName: catalog.snapshot?.fileName ?? null,
    positionCounts: { ...INITIAL_POSITION_COUNTS },
    selectedClubs: defaultClubs,
    selectedPlayers: defaultPlayers,
    overallRules: INITIAL_OVERALL_RULES.map((rule) => ({
      ...rule,
      range: { ...rule.range },
    })),
    preAllocatedPlayers: [],
    divisions: defaultDivisions,
    marketWindowRegime: "fixed_windows",
    currencySymbol: "€",
  };
}

function reconcileManualOrder(
  currentOrder: readonly string[],
  clubIds: readonly string[],
): string[] {
  const validSet = new Set(clubIds);
  const seen = new Set<string>();
  const next: string[] = [];

  for (const id of currentOrder) {
    if (validSet.has(id) && !seen.has(id)) {
      next.push(id);
      seen.add(id);
    }
  }
  for (const id of clubIds) {
    if (!seen.has(id)) {
      next.push(id);
      seen.add(id);
    }
  }
  return next;
}

function appendHistoryEntry(
  history: readonly DraftHistoryEntry[],
  simulation: DraftSimulationResult,
): DraftHistoryEntry[] {
  const entry: DraftHistoryEntry = {
    seed: simulation.seed,
    ovrSpread: simulation.metrics.ovrSpread,
    overallAverageOvr: simulation.metrics.overallAverageOvr,
    isFullyCompliant: simulation.isFullyCompliant,
    hasHardRuleFailures: simulation.hasHardRuleFailures,
  };
  const filtered = history.filter((item) => item.seed !== entry.seed);
  return [entry, ...filtered].slice(0, MAX_DRAFT_HISTORY);
}

function buildStep5RosterSnapshot(
  config: DraftConfig,
  simulation: DraftSimulationResult | null,
) {
  if (
    config.draftMode !== "balanced_auto" ||
    config.executionTiming !== "pre_deploy" ||
    !simulation
  ) {
    return null;
  }

  return {
    isDryRun: true as const,
    engineVersion: simulation.engineVersion,
    configVersion: simulation.configVersion,
    snapshotFingerprint: simulation.snapshotFingerprint,
    seed: simulation.seed,
    clubs: simulation.clubResults.map((clubRes) => ({
      clubId: clubRes.club.id,
      averageOvr: clubRes.averageOvr,
      playerIds: clubRes.players.map((entry) => entry.player.id),
    })),
  };
}

export type DraftWizardState = {
  isHydrated: boolean;
  setup: DraftSetupContext;
  finances: DraftFinancesValidationContext;
  config: DraftConfig;
  hasExecutedDraw: boolean;
  isDrawLocked: boolean;
  lockedFingerprint: string | null;
  autoUnlockedNote: string | null;
  history: DraftHistoryEntry[];
  draftSaved: boolean;
  submitError: string | null;
};

export type DraftWizardAction =
  | {
      type: "HYDRATE";
      setup: DraftSetupContext;
      finances: DraftFinancesValidationContext;
      configPatch?: Partial<DraftConfig>;
      isDrawLocked: boolean;
      lockedFingerprint: string | null;
      hasExecutedDraw: boolean;
      hasSavedDraft: boolean;
    }
  | { type: "UPDATE_CONFIG"; patch: Partial<DraftConfig> }
  | { type: "SET_MANUAL_CLUB_ORDER"; clubIds: string[] }
  | { type: "RESET_MANUAL_CLUB_ORDER" }
  | { type: "EXECUTE_DRAW"; seed: string; simulation: DraftSimulationResult }
  | { type: "TOGGLE_LOCK"; simulation: DraftSimulationResult | null }
  | {
      type: "APPLY_QUICK_FIX";
      fix: DraftStepQuickFixAction;
      seedOverride?: string;
      simulation: DraftSimulationResult | null;
    }
  | { type: "DISMISS_AUTO_UNLOCK_NOTE" }
  | { type: "MARK_SAVED" }
  | { type: "SET_SUBMIT_ERROR"; message: string | null };

export function createInitialWizardState(
  initialCatalog: OptionFileCatalogResponse,
): DraftWizardState {
  const setup = createDefaultSetupContext(initialCatalog);
  const clubIds = setup.selectedClubs.map((club) => club.id);
  const config = createInitialDraftConfig(clubIds);
  const finances = createDefaultFinancesContext(setup.divisions, clubIds);

  return {
    isHydrated: false,
    setup,
    finances,
    config,
    hasExecutedDraw: true,
    isDrawLocked: false,
    lockedFingerprint: null,
    autoUnlockedNote: null,
    history: [],
    draftSaved: false,
    submitError: null,
  };
}

export function draftWizardReducer(
  state: DraftWizardState,
  action: DraftWizardAction,
): DraftWizardState {
  switch (action.type) {
    case "HYDRATE": {
      const clubIds = action.setup.selectedClubs.map((club) => club.id);
      const baseConfig = createInitialDraftConfig(clubIds);
      const mergedConfig: DraftConfig = {
        ...baseConfig,
        ...action.configPatch,
        configVersion: action.configPatch?.configVersion ?? DRAFT_CONFIG_VERSION,
      };
      if (mergedConfig.draftMode !== "balanced_auto") {
        mergedConfig.executionTiming = "post_deploy";
      }
      const resolvedBidMode = resolveEffectiveOpeningBidMode(mergedConfig);
      mergedConfig.openingBidMode = resolvedBidMode;
      mergedConfig.openingBidByOvrReference =
        resolvedBidMode === "ovr_reference_pct";
      mergedConfig.fixedOpeningBid =
        mergedConfig.fixedOpeningBid ?? DEFAULT_FIXED_OPENING_BID;
      mergedConfig.openingBidOvrPercent =
        mergedConfig.openingBidOvrPercent ?? DEFAULT_OPENING_BID_OVR_PERCENT;
      mergedConfig.minBidIncrement =
        mergedConfig.minBidIncrement ?? DEFAULT_MIN_BID_INCREMENT;
      mergedConfig.auctionLotTimerSeconds =
        mergedConfig.auctionLotTimerSeconds ?? DEFAULT_AUCTION_LOT_TIMER_SECONDS;
      mergedConfig.auctionAntiSnipingWindowSec =
        mergedConfig.auctionAntiSnipingWindowSec ??
        DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC;
      mergedConfig.auctionAntiSnipingExtensionSec =
        mergedConfig.auctionAntiSnipingExtensionSec ??
        DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC;

      mergedConfig.manualClubOrder = reconcileManualOrder(
        mergedConfig.manualClubOrder,
        clubIds,
      );

      const currentFingerprint = computeDraftSnapshotFingerprint(
        action.setup,
        mergedConfig,
      );
      const fingerprintStillMatches =
        action.isDrawLocked &&
        action.lockedFingerprint !== null &&
        action.lockedFingerprint === currentFingerprint;

      const sim =
        action.hasExecutedDraw && action.setup.selectedClubs.length > 0
          ? simulateBalancedDraft(action.setup, mergedConfig)
          : null;

      const keepLocked =
        fingerprintStillMatches && Boolean(sim && !sim.hasHardRuleFailures);
      const unlockedDueToBaseChange = action.isDrawLocked && !keepLocked;

      return {
        ...state,
        isHydrated: true,
        setup: action.setup,
        finances: action.finances,
        config: mergedConfig,
        hasExecutedDraw: action.hasExecutedDraw,
        isDrawLocked: keepLocked,
        lockedFingerprint: keepLocked ? currentFingerprint : null,
        autoUnlockedNote: unlockedDueToBaseChange
          ? "A base do Passo 01 ou as divisões foram alteradas — o sorteio travado anteriormente foi destravado para nova auditoria."
          : null,
        history: sim ? appendHistoryEntry([], sim) : [],
        draftSaved: action.hasSavedDraft && !unlockedDueToBaseChange,
        submitError: null,
      };
    }

    case "UPDATE_CONFIG": {
      const nextConfig: DraftConfig = {
        ...state.config,
        ...action.patch,
      };

      if (
        action.patch.draftMode &&
        action.patch.draftMode !== "balanced_auto"
      ) {
        nextConfig.executionTiming = "post_deploy";
      }

      if (action.patch.openingBidMode !== undefined) {
        nextConfig.openingBidByOvrReference =
          action.patch.openingBidMode === "ovr_reference_pct";
      } else if (action.patch.openingBidByOvrReference !== undefined) {
        nextConfig.openingBidMode = action.patch.openingBidByOvrReference
          ? "ovr_reference_pct"
          : "fixed";
      }

      // Regra: T01-10 — ao ativar re-sorteio pós-deploy com 0, eleva para 1
      if (
        action.patch.allowPostDeployReroll === true &&
        nextConfig.maxPostDeployRerolls < 1
      ) {
        nextConfig.maxPostDeployRerolls = 1;
      }

      const affectsDrawSnapshot =
        action.patch.draftMode !== undefined ||
        action.patch.executionTiming !== undefined ||
        action.patch.balanceOvrEnabled !== undefined ||
        action.patch.maxOvrSpreadTenths !== undefined ||
        action.patch.clubOrderMode !== undefined ||
        action.patch.divisionPriority !== undefined ||
        action.patch.seed !== undefined;

      const didAutoUnlock = state.isDrawLocked && affectsDrawSnapshot;

      return {
        ...state,
        config: nextConfig,
        isDrawLocked: affectsDrawSnapshot ? false : state.isDrawLocked,
        lockedFingerprint: affectsDrawSnapshot ? null : state.lockedFingerprint,
        autoUnlockedNote: didAutoUnlock
          ? "Os parâmetros do sorteio foram alterados e o snapshot foi destravado para revalidação."
          : state.autoUnlockedNote,
        draftSaved: false,
        submitError: null,
      };
    }

    case "SET_MANUAL_CLUB_ORDER": {
      const didAutoUnlock = state.isDrawLocked;
      return {
        ...state,
        config: {
          ...state.config,
          manualClubOrder: action.clubIds,
        },
        isDrawLocked: false,
        lockedFingerprint: null,
        autoUnlockedNote: didAutoUnlock
          ? "A ordem manual dos clubes mudou e o sorteio foi destravado para nova auditoria."
          : state.autoUnlockedNote,
        draftSaved: false,
        submitError: null,
      };
    }

    case "RESET_MANUAL_CLUB_ORDER": {
      const didAutoUnlock = state.isDrawLocked;
      return {
        ...state,
        config: {
          ...state.config,
          manualClubOrder: state.setup.selectedClubs.map((club) => club.id),
        },
        isDrawLocked: false,
        lockedFingerprint: null,
        autoUnlockedNote: didAutoUnlock
          ? "A ordem manual foi restaurada e o sorteio foi destravado."
          : state.autoUnlockedNote,
        draftSaved: false,
        submitError: null,
      };
    }

    case "EXECUTE_DRAW": {
      const nextSeed = action.seed.trim() || DEFAULT_DRAFT_SEED;
      return {
        ...state,
        config: {
          ...state.config,
          seed: nextSeed,
        },
        hasExecutedDraw: true,
        isDrawLocked: false,
        lockedFingerprint: null,
        autoUnlockedNote: null,
        history: appendHistoryEntry(state.history, action.simulation),
        draftSaved: false,
        submitError: null,
      };
    }

    case "TOGGLE_LOCK": {
      if (state.isDrawLocked) {
        return {
          ...state,
          isDrawLocked: false,
          lockedFingerprint: null,
          autoUnlockedNote: null,
          draftSaved: false,
          submitError: null,
        };
      }
      if (!action.simulation || action.simulation.hasHardRuleFailures) {
        return state;
      }
      return {
        ...state,
        hasExecutedDraw: true,
        isDrawLocked: true,
        lockedFingerprint: action.simulation.snapshotFingerprint,
        autoUnlockedNote: null,
        history: appendHistoryEntry(state.history, action.simulation),
        draftSaved: false,
        submitError: null,
      };
    }

    case "APPLY_QUICK_FIX": {
      switch (action.fix) {
        case "enable_ovr_balance":
          return {
            ...state,
            config: {
              ...state.config,
              balanceOvrEnabled: true,
            },
            isDrawLocked: false,
            lockedFingerprint: null,
            draftSaved: false,
            submitError: null,
          };

        case "relax_ovr_spread": {
          const observedTenths = action.simulation
            ? Math.ceil(action.simulation.metrics.ovrSpread * 10)
            : state.config.maxOvrSpreadTenths + 5;
          const nextTenths = Math.min(
            MAX_OVR_SPREAD_TENTHS,
            Math.max(state.config.maxOvrSpreadTenths + 5, observedTenths),
          );
          return {
            ...state,
            config: {
              ...state.config,
              maxOvrSpreadTenths: nextTenths,
            },
            isDrawLocked: false,
            lockedFingerprint: null,
            draftSaved: false,
            submitError: null,
          };
        }

        case "switch_surplus_to_free_agents":
          return {
            ...state,
            config: {
              ...state.config,
              surplusPolicy: "free_agents",
            },
            draftSaved: false,
            submitError: null,
          };

        case "switch_timeout_to_auto_best":
          return {
            ...state,
            config: {
              ...state.config,
              timeoutPolicy: "auto_pick_best_fit",
            },
            draftSaved: false,
            submitError: null,
          };

        case "switch_execution_to_post_deploy":
          return {
            ...state,
            config: {
              ...state.config,
              executionTiming: "post_deploy",
            },
            isDrawLocked: false,
            lockedFingerprint: null,
            draftSaved: false,
            submitError: null,
          };

        case "switch_opening_bid_to_fixed":
          return {
            ...state,
            config: {
              ...state.config,
              openingBidMode: "fixed",
              openingBidByOvrReference: false,
              fixedOpeningBid: Math.max(
                1,
                state.config.fixedOpeningBid ?? DEFAULT_FIXED_OPENING_BID,
              ),
            },
            draftSaved: false,
            submitError: null,
          };

        case "fix_post_deploy_rerolls_min":
          return {
            ...state,
            config: {
              ...state.config,
              maxPostDeployRerolls: 1,
            },
            draftSaved: false,
            submitError: null,
          };

        case "run_initial_draw": {
          const resolvedSeed =
            action.seedOverride?.trim() ||
            state.config.seed.trim() ||
            DEFAULT_DRAFT_SEED;
          return {
            ...state,
            config: {
              ...state.config,
              seed: resolvedSeed,
            },
            hasExecutedDraw: true,
            history: action.simulation
              ? appendHistoryEntry(state.history, action.simulation)
              : state.history,
            draftSaved: false,
            submitError: null,
          };
        }

        case "lock_current_draw":
          if (!action.simulation || action.simulation.hasHardRuleFailures) {
            return state;
          }
          return {
            ...state,
            hasExecutedDraw: true,
            isDrawLocked: true,
            lockedFingerprint: action.simulation.snapshotFingerprint,
            autoUnlockedNote: null,
            history: appendHistoryEntry(state.history, action.simulation),
            draftSaved: false,
            submitError: null,
          };
      }
      return state;
    }

    case "DISMISS_AUTO_UNLOCK_NOTE":
      return {
        ...state,
        autoUnlockedNote: null,
      };

    case "MARK_SAVED":
      return {
        ...state,
        draftSaved: true,
        submitError: null,
      };

    case "SET_SUBMIT_ERROR":
      return {
        ...state,
        draftSaved: false,
        submitError: action.message,
      };
  }
}

export function scrollToDraftStepSection(sectionId: DraftSectionId) {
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

  const firstFocusable = element.querySelector<HTMLElement>(
    'button:not(:disabled):not([tabindex="-1"]), input:not(:disabled):not([tabindex="-1"]), select:not(:disabled):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])',
  );
  if (firstFocusable) {
    firstFocusable.focus({ preventScroll: true });
    return;
  }

  element.setAttribute("tabindex", "-1");
  element.focus({ preventScroll: true });
}

export function useDraftWizard(initialCatalog?: OptionFileCatalogResponse) {
  const router = useRouter();
  const {
    catalog,
    isLoadingSnapshot,
    isSnapshotSettled,
    snapshotLoadError,
    snapshotFallbackNotice,
    retry: retryCatalog,
  } = useActiveOptCatalog(initialCatalog);
  const [state, dispatch] = useReducer(
    draftWizardReducer,
    initialCatalog ?? catalog ?? EMPTY_OPT_CATALOG,
    createInitialWizardState,
  );
  const hydratedSnapshotKeyRef = useRef<string | null>(null);
  const rerollCountRef = useRef(1);
  const pendingSeedDraftRef = useRef<string | null>(null);

  const isCatalogReady =
    isSnapshotSettled && !isLoadingSnapshot && !snapshotLoadError;

  useEffect(() => {
    if (!isCatalogReady) return;
    const snapshotKey = catalog.snapshot?.id ?? "__empty__";
    if (hydratedSnapshotKeyRef.current === snapshotKey) return;
    hydratedSnapshotKeyRef.current = snapshotKey;

    const setup = createDefaultSetupContext(catalog);
    const catalogClubById = new Map(catalog.clubs.map((club) => [club.id, club]));
    const catalogPlayerById = new Map(
      catalog.players.map((player) => [player.id, player]),
    );

    let savedConfigPatch: Partial<DraftConfig> | undefined;
    let savedLocked = false;
    let savedLockedFingerprint: string | null = null;
    let savedHasExecuted = true;
    let hasSavedDraft = false;

    // Passo 01 — via schema compartilhado, preservando ordem de selectedClubIds e sem descartar pré-alocações inválidas (A11-04, T01-04, T01-06)
    try {
      const rawStep1 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step1Setup,
      );
      if (rawStep1) {
        const data = parseStep1SetupStorage(JSON.parse(rawStep1));
        if (data) {
          if (data.optFileName !== undefined) {
            setup.optFileName = data.optFileName;
          }
          if (data.positionCounts) {
            setup.positionCounts = data.positionCounts;
          }
          if (data.selectedClubIds !== undefined) {
            setup.selectedClubs = data.selectedClubIds
              .map((id) => catalogClubById.get(id))
              .filter((club): club is NonNullable<typeof club> => Boolean(club))
              .map((club) => ({
                ...club,
                logoUrl: club.logoUrl ?? "",
              }));
          }
          if (data.selectedPlayerIds !== undefined) {
            setup.selectedPlayers = data.selectedPlayerIds
              .map((id) => catalogPlayerById.get(id))
              .filter((player): player is NonNullable<typeof player> =>
                Boolean(player),
              );
          }
          if (data.overallRules !== undefined) {
            setup.overallRules = data.overallRules;
          }
          if (data.preAllocatedPlayers !== undefined) {
            // Regra: T01-06 — não descarta silenciosamente; atualiza overall/posição vivos quando disponíveis no catálogo
            setup.preAllocatedPlayers = data.preAllocatedPlayers.map((item) => {
              const livePlayer = catalogPlayerById.get(item.playerId);
              if (!livePlayer) return item;
              return {
                ...item,
                name: livePlayer.name,
                overall: livePlayer.overall,
                positions: [livePlayer.position],
              };
            });
          }
        }
      }
    } catch {
      // Usa defaults do Passo 01
    }

    // Passo 02 — divisões ordenadas por divisionLevel ASC com clubIds explícitos (CMP-DIV-01, T01-04, T02-04, T02-08)
    try {
      const rawStep2 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step2Competitions,
      );
      if (rawStep2) {
        const parsed = parseStep2CompetitionsStorage(JSON.parse(rawStep2));
        if (parsed && parsed.leagues.length > 0) {
          setup.divisions = [...parsed.leagues]
            .sort((a, b) => a.divisionLevel - b.divisionLevel)
            .map((league) => ({
              id: league.id,
              name: league.name.trim() || `${league.divisionLevel}ª Divisão`,
              acronym: league.acronym,
              divisionLevel: league.divisionLevel,
              clubsCount:
                league.clubIds.length > 0
                  ? league.clubIds.length
                  : league.clubsCount,
              clubIds: [...league.clubIds],
              color: league.color,
            }));
        }
      }
    } catch {
      // Usa defaults do Passo 02
    }

    // Vincula cada clube selecionado à sua divisão explícita (CMP-DIV-01, T01-04)
    const divisionByClubId = new Map<string, string>();
    for (const div of setup.divisions) {
      for (const cid of div.clubIds ?? []) {
        divisionByClubId.set(cid, div.id);
      }
    }
    setup.selectedClubs = setup.selectedClubs.map((club) => ({
      ...club,
      divisionId: divisionByClubId.get(club.id),
    }));

    // Passo 03 — contexto financeiro completo para DRF-FIN-01 e FIN-VAL-01 (A11-02)
    const selectedClubIds = setup.selectedClubs.map((club) => club.id);
    const finances = createDefaultFinancesContext(
      setup.divisions,
      selectedClubIds,
    );

    try {
      const rawStep3 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step3Finances,
      );
      if (rawStep3) {
        const parsed = parseStep3FinancesStorage(JSON.parse(rawStep3));
        if (parsed?.config) {
          const cfg = parsed.config;
          if (cfg.budgetMode) finances.budgetMode = cfg.budgetMode;
          if (typeof cfg.singleBudget === "number") {
            finances.singleBudget = cfg.singleBudget;
          }
          if (cfg.divisionBudgets) {
            finances.divisionBudgets = {
              ...finances.divisionBudgets,
              ...cfg.divisionBudgets,
            };
          }
          if (cfg.clubBudgets) {
            finances.clubBudgets = {
              ...finances.clubBudgets,
              ...cfg.clubBudgets,
            };
          }
          if (typeof cfg.ovrReferenceValueEnabled === "boolean") {
            finances.ovrReferenceValueEnabled = cfg.ovrReferenceValueEnabled;
          }
          if (cfg.ovrReferenceValueTiers) {
            finances.ovrReferenceValueTiers = cfg.ovrReferenceValueTiers;
          }
          if (cfg.currencySymbol?.trim()) {
            finances.currencySymbol = cfg.currencySymbol.trim();
            setup.currencySymbol = cfg.currencySymbol.trim();
          }
        }
      }
    } catch {
      // Usa contexto financeiro padrão
    }

    // Passo 04 — regime de mercado via schema compartilhado
    try {
      const rawStep4 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step4Market,
      );
      if (rawStep4) {
        const parsed = parseStep4MarketStorage(JSON.parse(rawStep4));
        if (parsed?.config?.windowRegime) {
          setup.marketWindowRegime = parsed.config.windowRegime;
        }
      }
    } catch {
      // Usa regime padrão do Passo 04
    }

    // Passo 05 — via schema compartilhado (T05-06)
    try {
      const rawStep5 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step5Draft,
      );
      if (rawStep5) {
        const parsed = parseStep5DraftStorage(JSON.parse(rawStep5));
        if (parsed?.config) {
          savedConfigPatch = parsed.config as Partial<DraftConfig>;
          savedLocked = parsed.isDrawLocked ?? false;
          savedLockedFingerprint = parsed.lockedFingerprint ?? null;
          savedHasExecuted = parsed.hasExecutedDraw ?? true;
          hasSavedDraft = true;
        }
      }
    } catch {
      // Ignora rascunho corrompido
    }

    dispatch({
      type: "HYDRATE",
      setup,
      finances,
      configPatch: savedConfigPatch,
      isDrawLocked: savedLocked,
      lockedFingerprint: savedLockedFingerprint,
      hasExecutedDraw: savedHasExecuted,
      hasSavedDraft,
    });
  }, [catalog, isCatalogReady]);

  const {
    configVersion,
    draftMode,
    balanceOvrEnabled,
    maxOvrSpreadTenths,
    clubOrderMode,
    divisionPriority,
    manualClubOrder,
    seed,
  } = state.config;

  const simulation = useMemo<DraftSimulationResult | null>(() => {
    if (!state.hasExecutedDraw) return null;
    if (!seed.trim()) return null;
    if (state.setup.selectedClubs.length === 0) return null;
    return simulateBalancedDraft(state.setup, state.config);
    // Restringe recomputação aos campos que afetam o sorteio
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    state.hasExecutedDraw,
    state.setup,
    configVersion,
    draftMode,
    balanceOvrEnabled,
    maxOvrSpreadTenths,
    clubOrderMode,
    divisionPriority,
    manualClubOrder,
    seed,
  ]);

  const validation = useMemo(
    () =>
      validateDraftConfig({
        config: state.config,
        setup: state.setup,
        simulation,
        isDrawLocked: state.isDrawLocked,
        finances: state.finances,
      }),
    [state.config, state.setup, simulation, state.isDrawLocked, state.finances],
  );

  const effectiveIsLoadingSnapshot = isLoadingSnapshot || !isSnapshotSettled;

  // Regra: A11-04 — auto-save reativo somente após hidratação concluída com catálogo OPT saudável (evita sobrescrever manualClubOrder/trava sob erro transitório)
  useEffect(() => {
    if (!state.isHydrated || !isCatalogReady) return;

    writeStep5DraftStorage({
      engineVersion: DRAFT_ENGINE_VERSION,
      config: state.config,
      isDrawLocked: state.isDrawLocked,
      lockedFingerprint: state.lockedFingerprint,
      hasExecutedDraw: state.hasExecutedDraw,
      rosterSnapshot: buildStep5RosterSnapshot(state.config, simulation),
    });
  }, [
    state.isHydrated,
    isCatalogReady,
    state.config,
    state.isDrawLocked,
    state.lockedFingerprint,
    state.hasExecutedDraw,
    simulation,
  ]);

  // Regra: T04-07 — publica status reativo do Passo 05 (inclusive bloqueio por OPT indisponível sem mutar rascunho salvo)
  useEffect(() => {
    if (effectiveIsLoadingSnapshot) return;
    if (snapshotLoadError) {
      publishWizardStepStatus(5, {
        isValid: false,
        blockingErrorsCount: 1,
        warningsCount: 0,
      });
      return;
    }
    if (!state.isHydrated) return;

    publishWizardStepStatus(5, {
      isValid: validation.isValid,
      blockingErrorsCount: validation.errorCount,
      warningsCount: validation.warningCount,
    });
  }, [
    state.isHydrated,
    effectiveIsLoadingSnapshot,
    snapshotLoadError,
    validation.isValid,
    validation.errorCount,
    validation.warningCount,
  ]);

  const updateConfig = useCallback((patch: Partial<DraftConfig>) => {
    dispatch({ type: "UPDATE_CONFIG", patch });
  }, []);

  const setManualClubOrder = useCallback((clubIds: string[]) => {
    dispatch({ type: "SET_MANUAL_CLUB_ORDER", clubIds });
  }, []);

  const resetManualClubOrder = useCallback(() => {
    dispatch({ type: "RESET_MANUAL_CLUB_ORDER" });
  }, []);

  const setPendingSeedDraft = useCallback((value: string | null) => {
    pendingSeedDraftRef.current = value;
  }, []);

  const runDrawWithSeed = useCallback(
    (customSeed?: string) => {
      const targetSeed =
        customSeed?.trim() || state.config.seed.trim() || DEFAULT_DRAFT_SEED;
      pendingSeedDraftRef.current = null;
      const nextConfig: DraftConfig = {
        ...state.config,
        seed: targetSeed,
      };
      const nextSimulation = simulateBalancedDraft(state.setup, nextConfig);
      dispatch({
        type: "EXECUTE_DRAW",
        seed: targetSeed,
        simulation: nextSimulation,
      });
    },
    [state.config, state.setup],
  );

  const rerollDraw = useCallback(() => {
    const nextSeed = deriveNextSeed(state.config.seed, rerollCountRef.current++);
    runDrawWithSeed(nextSeed);
  }, [state.config.seed, runDrawWithSeed]);

  const toggleDrawLock = useCallback(() => {
    dispatch({ type: "TOGGLE_LOCK", simulation });
  }, [simulation]);

  const dismissAutoUnlockNote = useCallback(() => {
    dispatch({ type: "DISMISS_AUTO_UNLOCK_NOTE" });
  }, []);

  const applyQuickFix = useCallback(
    (fix: DraftStepQuickFixAction) => {
      if (fix === "run_initial_draw") {
        const nextSeed = state.config.seed.trim() || DEFAULT_DRAFT_SEED;
        const nextSim = simulateBalancedDraft(state.setup, {
          ...state.config,
          seed: nextSeed,
        });
        dispatch({
          type: "APPLY_QUICK_FIX",
          fix,
          seedOverride: nextSeed,
          simulation: nextSim,
        });
        return;
      }
      dispatch({ type: "APPLY_QUICK_FIX", fix, simulation });
    },
    [state.config, state.setup, simulation],
  );

  const saveDraft = useCallback(() => {
    if (effectiveIsLoadingSnapshot) {
      return;
    }
    if (snapshotLoadError) {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message: snapshotLoadError,
      });
      return;
    }

    // Regra: T01-10 — se houver seed editada pendente no input, aplica-a sem descarte antes de salvar
    let effectiveConfig = state.config;
    let effectiveSimulation = simulation;
    let effectiveIsDrawLocked = state.isDrawLocked;
    let effectiveLockedFingerprint = state.lockedFingerprint;

    const pendingSeed = pendingSeedDraftRef.current?.trim();
    if (
      !state.isDrawLocked &&
      pendingSeed &&
      pendingSeed !== state.config.seed.trim()
    ) {
      effectiveConfig = {
        ...state.config,
        seed: pendingSeed,
      };
      effectiveSimulation =
        state.hasExecutedDraw && state.setup.selectedClubs.length > 0
          ? simulateBalancedDraft(state.setup, effectiveConfig)
          : null;
      effectiveIsDrawLocked = false;
      effectiveLockedFingerprint = null;
      pendingSeedDraftRef.current = null;
      if (effectiveSimulation) {
        dispatch({
          type: "EXECUTE_DRAW",
          seed: pendingSeed,
          simulation: effectiveSimulation,
        });
      } else {
        dispatch({ type: "UPDATE_CONFIG", patch: { seed: pendingSeed } });
      }
    }

    const finalValidation =
      effectiveConfig === state.config
        ? validation
        : validateDraftConfig({
            config: effectiveConfig,
            setup: state.setup,
            simulation: effectiveSimulation,
            isDrawLocked: effectiveIsDrawLocked,
            finances: state.finances,
          });

    if (!finalValidation.isValid) {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message: "Corrija as pendências bloqueantes antes de salvar.",
      });
      return;
    }

    const persisted = writeStep5DraftStorage({
      engineVersion: DRAFT_ENGINE_VERSION,
      config: effectiveConfig,
      isDrawLocked: effectiveIsDrawLocked,
      lockedFingerprint: effectiveLockedFingerprint,
      hasExecutedDraw: state.hasExecutedDraw,
      rosterSnapshot: buildStep5RosterSnapshot(
        effectiveConfig,
        effectiveSimulation,
      ),
    });

    if (!persisted) {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message: "Não foi possível salvar o rascunho do sorteio neste navegador.",
      });
      return;
    }

    dispatch({ type: "MARK_SAVED" });
    router.push(WIZARD_ROUTES.review);
  }, [
    effectiveIsLoadingSnapshot,
    router,
    simulation,
    snapshotLoadError,
    state.config,
    state.finances,
    state.hasExecutedDraw,
    state.isDrawLocked,
    state.lockedFingerprint,
    state.setup,
    validation,
  ]);

  return {
    isLoadingSnapshot: effectiveIsLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    setup: state.setup,
    finances: state.finances,
    config: state.config,
    simulation,
    validation,
    hasExecutedDraw: state.hasExecutedDraw,
    isDrawLocked: state.isDrawLocked,
    autoUnlockedNote: state.autoUnlockedNote,
    history: state.history,
    draftSaved: state.draftSaved,
    submitError: state.submitError,
    updateConfig,
    setManualClubOrder,
    resetManualClubOrder,
    setPendingSeedDraft,
    runDrawWithSeed,
    rerollDraw,
    toggleDrawLock,
    dismissAutoUnlockNote,
    applyQuickFix,
    saveDraft,
  };
}
