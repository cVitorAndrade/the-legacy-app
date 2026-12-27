"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { useRouter } from "next/navigation";
import { MAX_OVR, MIN_OVR } from "@repo/contracts";
import z from "zod";
import {
  EMPTY_OPT_CATALOG,
  type OptionFileCatalogResponse,
} from "../../../../../../lib/option-file.api";
import {
  WIZARD_ROUTES,
  WIZARD_STORAGE_KEYS,
} from "../../_shared/wizard-steps";
import {
  selectDefaultCatalogClubIds,
  selectDefaultCatalogPlayerIds,
} from "../../_shared/default-player-pool";
import { useActiveOptCatalog } from "../../_shared/use-active-opt-catalog";
import { INITIAL_LEAGUES } from "../../competitions/_components/types";
import {
  INITIAL_OVERALL_RULES,
  INITIAL_POSITION_COUNTS,
  MAX_PLAYERS_PER_CLUB,
  MIN_PLAYERS_PER_CLUB,
} from "../../setup/_components/draft-setup-types";
import {
  computeDraftSnapshotFingerprint,
  deriveNextSeed,
  simulateBalancedDraft,
} from "./draft-engine";
import {
  DEFAULT_DRAFT_SEED,
  DRAFT_CONFIG_VERSION,
  DRAFT_ENGINE_VERSION,
  MAX_DRAFT_HISTORY,
  MAX_DRAFT_SEED_LENGTH,
  MAX_OVR_SPREAD_TENTHS,
  MAX_PICK_TIMER_SECONDS,
  MAX_POST_DEPLOY_REROLLS,
  MIN_OVR_SPREAD_TENTHS,
  MIN_PICK_TIMER_SECONDS,
  MIN_POST_DEPLOY_REROLLS,
  createInitialDraftConfig,
  type DraftConfig,
  type DraftDivisionContext,
  type DraftHistoryEntry,
  type DraftQuickFixAction,
  type DraftSectionId,
  type DraftSetupContext,
  type DraftSimulationResult,
} from "./draft-types";
import { validateDraftConfig } from "./draft-validation";

const step1StorageSchema = z.object({
  optFileName: z.string().nullable().optional(),
  positionCounts: z
    .object({
      goalkeepers: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
      defenders: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
      midfielders: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
      forwards: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
    })
    .refine(
      (counts) => {
        const total =
          counts.goalkeepers +
          counts.defenders +
          counts.midfielders +
          counts.forwards;
        return total >= MIN_PLAYERS_PER_CLUB && total <= MAX_PLAYERS_PER_CLUB;
      },
      { message: "Total de atletas por clube fora da faixa do PES 6" },
    )
    .optional(),
  selectedClubIds: z.array(z.string()).optional(),
  selectedPlayerIds: z.array(z.string()).optional(),
  overallRules: z
    .array(
      z
        .object({
          id: z.string().min(1),
          range: z.object({
            min: z.number().int().min(MIN_OVR).max(MAX_OVR),
            max: z.number().int().min(MIN_OVR).max(MAX_OVR),
          }),
          quantity: z.number().int().min(1).max(MAX_PLAYERS_PER_CLUB),
        })
        .refine((rule) => rule.range.min <= rule.range.max, {
          message: "Intervalo de Overall invertido",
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

const step2StorageSchema = z.object({
  leagues: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string(),
        acronym: z.string().default(""),
        divisionLevel: z.number().int().min(1).default(1),
        clubsCount: z.number().int().min(2).default(16),
        color: z.string().default("var(--primary)"),
      }),
    )
    .optional(),
});

const step3StorageSchema = z.object({
  config: z
    .object({
      currencySymbol: z.string().max(10).optional(),
    })
    .optional(),
});

const step4StorageSchema = z.object({
  config: z
    .object({
      windowRegime: z
        .enum(["always_open", "fixed_windows", "closed"])
        .optional(),
    })
    .optional(),
});

const persistedStep5Schema = z.object({
  engineVersion: z.string().optional(),
  lockedFingerprint: z.string().nullable().optional(),
  isDrawLocked: z.boolean().optional(),
  hasExecutedDraw: z.boolean().optional(),
  config: z
    .object({
      configVersion: z.number().int().min(1).optional(),
      draftMode: z
        .enum(["balanced_auto", "snake", "position_snake", "opening_auction"])
        .optional(),
      executionTiming: z.enum(["pre_deploy", "post_deploy"]).optional(),
      allowPostDeployReroll: z.boolean().optional(),
      maxPostDeployRerolls: z
        .number()
        .int()
        .min(MIN_POST_DEPLOY_REROLLS)
        .max(MAX_POST_DEPLOY_REROLLS)
        .optional(),
      balanceOvrEnabled: z.boolean().optional(),
      maxOvrSpreadTenths: z
        .number()
        .int()
        .min(MIN_OVR_SPREAD_TENTHS)
        .max(MAX_OVR_SPREAD_TENTHS)
        .optional(),
      clubOrderMode: z.enum(["random_seed", "manual", "by_division"]).optional(),
      divisionPriority: z.enum(["lower_first", "top_first"]).optional(),
      manualClubOrder: z.array(z.string()).optional(),
      surplusPolicy: z
        .enum(["free_agents", "admin_pool", "auction_pool", "excluded"])
        .transform((value): "free_agents" | "admin_pool" =>
          value === "free_agents" ? "free_agents" : "admin_pool",
        )
        .optional(),
      seed: z.string().max(MAX_DRAFT_SEED_LENGTH).optional(),
      pickTimerSeconds: z
        .number()
        .int()
        .min(MIN_PICK_TIMER_SECONDS)
        .max(MAX_PICK_TIMER_SECONDS)
        .optional(),
      timeoutPolicy: z
        .enum(["auto_pick_best_fit", "auto_pick_random_fit", "skip_turn"])
        .transform((value): "auto_pick_best_fit" | "auto_pick_random_fit" =>
          value === "auto_pick_random_fit"
            ? "auto_pick_random_fit"
            : "auto_pick_best_fit",
        )
        .optional(),
      openingBidByOvrReference: z.boolean().optional(),
    })
    .optional(),
});

function createDefaultSetupContext(
  catalog: OptionFileCatalogResponse,
): DraftSetupContext {
  const defaultClubIdSet = new Set(selectDefaultCatalogClubIds(catalog.clubs));
  const defaultClubs = catalog.clubs.filter((club) =>
    defaultClubIdSet.has(club.id),
  );
  const defaultPlayerIdSet = new Set(
    selectDefaultCatalogPlayerIds(catalog.players),
  );
  const defaultPlayers = catalog.players.filter((player) =>
    defaultPlayerIdSet.has(player.id),
  );
  const defaultDivisions: DraftDivisionContext[] = INITIAL_LEAGUES.map(
    (league) => ({
      id: league.id,
      name: league.name,
      acronym: league.acronym,
      divisionLevel: league.divisionLevel,
      clubsCount: league.clubsCount,
      color: league.color,
    }),
  );

  return {
    optFileName: catalog.snapshot?.fileName ?? null,
    positionCounts: { ...INITIAL_POSITION_COUNTS },
    selectedClubs: defaultClubs.map((club) => ({
      ...club,
      logoUrl: club.logoUrl ?? "",
    })),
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

export type DraftWizardState = {
  setup: DraftSetupContext;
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
      fix: DraftQuickFixAction;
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

  return {
    setup,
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
      const mergedConfig: DraftConfig = {
        ...state.config,
        ...action.configPatch,
        configVersion: action.configPatch?.configVersion ?? DRAFT_CONFIG_VERSION,
      };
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
        setup: action.setup,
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

  useEffect(() => {
    if (!isSnapshotSettled) return;
    const snapshotKey = catalog.snapshot?.id ?? "__empty__";
    if (hydratedSnapshotKeyRef.current === snapshotKey) return;
    hydratedSnapshotKeyRef.current = snapshotKey;

    const setup = createDefaultSetupContext(catalog);
    let savedConfigPatch: Partial<DraftConfig> | undefined;
    let savedLocked = false;
    let savedLockedFingerprint: string | null = null;
    let savedHasExecuted = true;
    let hasSavedDraft = false;

    try {
      const rawStep1 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step1Setup,
      );
      if (rawStep1) {
        const parsed = step1StorageSchema.safeParse(JSON.parse(rawStep1));
        if (parsed.success) {
          const data = parsed.data;
          if (data.optFileName !== undefined) {
            setup.optFileName = data.optFileName;
          }
          if (data.positionCounts) {
            setup.positionCounts = data.positionCounts;
          }
          if (data.selectedClubIds) {
            const idSet = new Set(data.selectedClubIds);
            const resolvedClubs = catalog.clubs.filter((club) =>
              idSet.has(club.id),
            );
            if (resolvedClubs.length > 0) {
              setup.selectedClubs = resolvedClubs.map((club) => ({
                ...club,
                logoUrl: club.logoUrl ?? "",
              }));
            }
          }
          if (data.selectedPlayerIds) {
            const playerSet = new Set(data.selectedPlayerIds);
            const resolvedPlayers = catalog.players.filter((player) =>
              playerSet.has(player.id),
            );
            if (resolvedPlayers.length > 0) {
              setup.selectedPlayers = resolvedPlayers;
            }
          }
          if (data.overallRules) {
            setup.overallRules = data.overallRules;
          }
          if (data.preAllocatedPlayers) {
            const validClubIds = new Set(catalog.clubs.map((c) => c.id));
            const validPlayerIds = new Set(catalog.players.map((p) => p.id));
            setup.preAllocatedPlayers = data.preAllocatedPlayers.filter(
              (item) =>
                validClubIds.has(item.allocatedClubId) &&
                validPlayerIds.has(item.playerId),
            );
          }
        }
      }
    } catch {
      // Usa defaults do Passo 01
    }

    try {
      const rawStep2 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step2Competitions,
      );
      if (rawStep2) {
        const parsed = step2StorageSchema.safeParse(JSON.parse(rawStep2));
        if (
          parsed.success &&
          parsed.data.leagues &&
          parsed.data.leagues.length > 0
        ) {
          setup.divisions = parsed.data.leagues.map((league) => ({
            id: league.id,
            name: league.name.trim() || `${league.divisionLevel}ª Divisão`,
            acronym: league.acronym,
            divisionLevel: league.divisionLevel,
            clubsCount: league.clubsCount,
            color: league.color,
          }));
        }
      }
    } catch {
      // Usa defaults do Passo 02
    }

    try {
      const rawStep3 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step3Finances,
      );
      if (rawStep3) {
        const parsed = step3StorageSchema.safeParse(JSON.parse(rawStep3));
        if (parsed.success && parsed.data.config?.currencySymbol?.trim()) {
          setup.currencySymbol = parsed.data.config.currencySymbol.trim();
        }
      }
    } catch {
      // Usa moeda padrão
    }

    try {
      const rawStep4 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step4Market,
      );
      if (rawStep4) {
        const parsed = step4StorageSchema.safeParse(JSON.parse(rawStep4));
        if (parsed.success && parsed.data.config?.windowRegime) {
          setup.marketWindowRegime = parsed.data.config.windowRegime;
        }
      }
    } catch {
      // Usa regime padrão do Passo 04
    }

    try {
      const rawStep5 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step5Draft,
      );
      if (rawStep5) {
        const parsed = persistedStep5Schema.safeParse(JSON.parse(rawStep5));
        if (parsed.success && parsed.data.config) {
          savedConfigPatch = parsed.data.config;
          savedLocked = parsed.data.isDrawLocked ?? false;
          savedLockedFingerprint = parsed.data.lockedFingerprint ?? null;
          savedHasExecuted = parsed.data.hasExecutedDraw ?? true;
          hasSavedDraft = true;
        }
      }
    } catch {
      // Ignora rascunho corrompido
    }

    dispatch({
      type: "HYDRATE",
      setup,
      configPatch: savedConfigPatch,
      isDrawLocked: savedLocked,
      lockedFingerprint: savedLockedFingerprint,
      hasExecutedDraw: savedHasExecuted,
      hasSavedDraft,
    });
  }, [catalog, isSnapshotSettled]);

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
      }),
    [state.config, state.setup, simulation, state.isDrawLocked],
  );

  const updateConfig = useCallback((patch: Partial<DraftConfig>) => {
    dispatch({ type: "UPDATE_CONFIG", patch });
  }, []);

  const setManualClubOrder = useCallback((clubIds: string[]) => {
    dispatch({ type: "SET_MANUAL_CLUB_ORDER", clubIds });
  }, []);

  const resetManualClubOrder = useCallback(() => {
    dispatch({ type: "RESET_MANUAL_CLUB_ORDER" });
  }, []);

  const runDrawWithSeed = useCallback(
    (customSeed?: string) => {
      const targetSeed =
        customSeed?.trim() || state.config.seed.trim() || DEFAULT_DRAFT_SEED;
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
    (fix: DraftQuickFixAction) => {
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
    if (!validation.isValid) {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message: "Corrija as pendências bloqueantes antes de salvar.",
      });
      return;
    }

    try {
      const rosterSnapshot =
        state.config.draftMode === "balanced_auto" &&
        state.config.executionTiming === "pre_deploy" &&
        simulation
          ? {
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
            }
          : null;

      window.sessionStorage.setItem(
        WIZARD_STORAGE_KEYS.step5Draft,
        JSON.stringify({
          engineVersion: DRAFT_ENGINE_VERSION,
          config: state.config,
          isDrawLocked: state.isDrawLocked,
          lockedFingerprint: state.lockedFingerprint,
          hasExecutedDraw: state.hasExecutedDraw,
          rosterSnapshot,
        }),
      );
      dispatch({ type: "MARK_SAVED" });
      router.push(WIZARD_ROUTES.review);
    } catch {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message: "Não foi possível salvar o rascunho do sorteio neste navegador.",
      });
    }
  }, [
    router,
    state.config,
    state.hasExecutedDraw,
    state.isDrawLocked,
    state.lockedFingerprint,
    simulation,
    validation.isValid,
  ]);

  return {
    isLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    setup: state.setup,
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
    runDrawWithSeed,
    rerollDraw,
    toggleDrawLock,
    dismissAutoUnlockNote,
    applyQuickFix,
    saveDraft,
  };
}
