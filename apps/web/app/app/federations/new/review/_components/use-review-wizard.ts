"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { useRouter } from "next/navigation";
import { hasCupSemifinals } from "@repo/contracts";
import {
  buildDeployFederationApiPayload,
  deployFederationClient,
  extractDeployApiError,
} from "../../../../../../lib/federations.api";
import {
  EMPTY_OPT_CATALOG,
  type OptionFileCatalogResponse,
} from "../../../../../../lib/option-file.api";
import { useActiveOptCatalog } from "../../_shared/use-active-opt-catalog";
import {
  createDefaultClubAssignmentPolicy,
  normalizeClubAssignmentPolicyForContext,
  type ClubAssignmentPolicy,
} from "../../../_shared/club-assignment";
import { buildInviteSharePath } from "../../../_shared/federation-invites";
import {
  notifyUserMembershipsChanged,
  saveActiveFederationId,
} from "../../../_shared/user-memberships-store";
import {
  WIZARD_ROUTES,
  WIZARD_STORAGE_KEYS,
} from "../../_shared/wizard-steps";
import {
  normalizeStep4CoupledFlags,
  parseStep1SetupStorage,
  parseStep2CompetitionsStorage,
  parseStep3FinancesStorage,
  parseStep4MarketStorage,
  parseStep5DraftStorage,
  parseStep6ReviewStorage,
  publishWizardStepStatus,
  writeStep6ReviewStorage,
} from "../../_shared/wizard-storage-schemas";
import {
  DEFAULT_PLATFORM_BUDGET,
  createDefaultCupPrizeConfig,
  createDefaultDivisionPositionPrizes,
  createInitialFinancesConfig,
  getDefaultDivisionBudget,
  type CupPrizeConfig,
  type DivisionPositionPrizeTier,
  type FinancesConfig,
} from "../../finances/_components/finances-types";
import {
  createInitialOperationsConfig,
  type OperationsConfig,
} from "../../market/_components/operations-types";
import { normalizeHydratedTransferWindows } from "../../market/_components/use-operations-wizard";
import {
  createInitialDraftConfig,
  type DraftConfig,
  type DraftSimulationResult,
} from "../../draft/_components/draft-types";
import { simulateBalancedDraft } from "../../draft/_components/draft-engine";
import { resolveEffectiveOpeningBidMode } from "../../draft/_components/draft-validation";
import {
  MAX_FEDERATION_SLUG_LENGTH,
  buildDeployManifest,
  buildDraftSetupContext,
  buildFinancesContexts,
  createDefaultReviewSnapshot,
  createInitialReviewIdentity,
  slugifyFederationName,
  suggestConnectionTypeFromPlatform,
  type DeployedFederationReceipt,
  type FederationDeployManifest,
  type FederationLaunchMode,
  type FederationVisibility,
  type ReviewHydratedSnapshot,
  type ReviewIdentityConfig,
  type ReviewSectionId,
} from "./review-types";
import { validateReviewAudit } from "./review-validation";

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

export function reconcileFinancesConfig(
  merged: FinancesConfig,
  divisions: ReturnType<typeof buildFinancesContexts>["divisions"],
  clubs: ReturnType<typeof buildFinancesContexts>["clubs"],
  cups: ReturnType<typeof buildFinancesContexts>["cups"],
): FinancesConfig {
  const divisionBudgets: Record<string, number> = {};
  const positionPrizesByDivision: Record<string, DivisionPositionPrizeTier[]> =
    {};

  for (const division of divisions) {
    divisionBudgets[division.id] =
      merged.divisionBudgets[division.id] ??
      getDefaultDivisionBudget(division.divisionLevel);
    positionPrizesByDivision[division.id] =
      merged.positionPrizesByDivision[division.id] ??
      createDefaultDivisionPositionPrizes(division);
  }

  const cupPrizesByCup: Record<string, CupPrizeConfig> = {};
  for (const cup of cups) {
    const raw =
      merged.cupPrizesByCup[cup.id] ?? createDefaultCupPrizeConfig(cup);
    cupPrizesByCup[cup.id] = {
      ...raw,
      semifinalistAmount: hasCupSemifinals(cup) ? raw.semifinalistAmount : null,
    };
  }

  const clubBudgets: Record<string, number> = {};
  for (const club of clubs) {
    clubBudgets[club.id] = merged.clubBudgets[club.id] ?? DEFAULT_PLATFORM_BUDGET;
  }

  const validCompIds = new Set<string>([
    ...divisions.map((d) => d.id),
    ...cups.map((c) => c.id),
  ]);
  const matchBonusOverridesByCompetition = Object.fromEntries(
    Object.entries(merged.matchBonusOverridesByCompetition).filter(([id]) =>
      validCompIds.has(id),
    ),
  );
  const individualPrizeOverridesByCompetition = Object.fromEntries(
    Object.entries(merged.individualPrizeOverridesByCompetition).filter(
      ([id]) => validCompIds.has(id),
    ),
  );

  return {
    ...merged,
    divisionBudgets,
    clubBudgets,
    positionPrizesByDivision,
    cupPrizesByCup,
    matchBonusOverridesByCompetition,
    individualPrizeOverridesByCompetition,
  };
}

export function reconcileOperationsConfig(
  merged: OperationsConfig,
  timezone: string,
): OperationsConfig {
  const coupled = normalizeStep4CoupledFlags(merged);
  return {
    ...coupled,
    trainingProgressBy: "closed_round",
    transferWindows:
      coupled.windowRegime === "fixed_windows"
        ? normalizeHydratedTransferWindows(coupled.transferWindows, timezone)
        : [],
  };
}

function generateIdempotencyKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `deploy-${Date.now()}-${Math.random().toString(16).slice(2, 14)}`;
}

export type ReviewCopiedField = "manifest" | "invite" | "invite_link" | null;

export type ReviewWizardState = {
  isHydrated: boolean;
  snapshot: ReviewHydratedSnapshot;
  identity: ReviewIdentityConfig;
  isConfirmDialogOpen: boolean;
  isDeploying: boolean;
  deployedReceipt: DeployedFederationReceipt | null;
  deployedManifest: FederationDeployManifest | null;
  copiedField: ReviewCopiedField;
  submitError: string | null;
  submitErrorCode: string | null;
};

export type ReviewWizardAction =
  | {
      type: "HYDRATE";
      snapshot: ReviewHydratedSnapshot;
      identity: ReviewIdentityConfig;
    }
  | { type: "UPDATE_IDENTITY"; patch: Partial<ReviewIdentityConfig> }
  | { type: "SET_FEDERATION_NAME"; name: string }
  | { type: "SET_SLUG"; slug: string }
  | { type: "SYNC_SLUG_FROM_NAME" }
  | { type: "SET_VISIBILITY"; visibility: FederationVisibility }
  | { type: "SET_LAUNCH_MODE"; launchMode: FederationLaunchMode }
  | { type: "UPDATE_CLUB_ASSIGNMENT"; patch: Partial<ClubAssignmentPolicy> }
  | { type: "SET_CONFIRM_DIALOG_OPEN"; open: boolean }
  | { type: "START_DEPLOY" }
  | {
      type: "COMPLETE_DEPLOY";
      receipt: DeployedFederationReceipt;
      manifest: FederationDeployManifest;
    }
  | { type: "FAIL_DEPLOY"; message: string; code?: string | null }
  | { type: "SET_COPIED_FIELD"; field: ReviewCopiedField }
  | { type: "RESET_DEPLOYED_STATE"; snapshot: ReviewHydratedSnapshot; optPlatform?: string | null };

export function createInitialReviewState(
  initialCatalog: OptionFileCatalogResponse,
): ReviewWizardState {
  const snapshot = createDefaultReviewSnapshot(
    initialCatalog.players,
    initialCatalog.clubs,
    initialCatalog.snapshot?.id ?? null,
  );
  return {
    isHydrated: false,
    snapshot,
    identity: createInitialReviewIdentity(
      snapshot.step1.optFileName ?? initialCatalog.snapshot?.name ?? null,
      initialCatalog.snapshot?.platform ?? null,
    ),
    isConfirmDialogOpen: false,
    isDeploying: false,
    deployedReceipt: null,
    deployedManifest: null,
    copiedField: null,
    submitError: null,
    submitErrorCode: null,
  };
}

export function reviewWizardReducer(
  state: ReviewWizardState,
  action: ReviewWizardAction,
): ReviewWizardState {
  switch (action.type) {
    case "HYDRATE":
      return {
        ...state,
        isHydrated: true,
        snapshot: action.snapshot,
        identity: action.identity,
        submitError: null,
        submitErrorCode: null,
      };

    case "UPDATE_IDENTITY":
      return {
        ...state,
        identity: {
          ...state.identity,
          ...action.patch,
        },
        submitError: null,
        submitErrorCode: null,
      };

    case "SET_FEDERATION_NAME": {
      const nextSlug = state.identity.slugTouched
        ? state.identity.slug
        : slugifyFederationName(action.name);
      return {
        ...state,
        identity: {
          ...state.identity,
          federationName: action.name,
          slug: nextSlug,
        },
        submitError: null,
        submitErrorCode: null,
      };
    }

    case "SET_SLUG":
      return {
        ...state,
        identity: {
          ...state.identity,
          slug: action.slug
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, "")
            .slice(0, MAX_FEDERATION_SLUG_LENGTH),
          slugTouched: true,
        },
        submitError: null,
        submitErrorCode: null,
      };

    case "SYNC_SLUG_FROM_NAME":
      return {
        ...state,
        identity: {
          ...state.identity,
          slug: slugifyFederationName(state.identity.federationName),
          slugTouched: false,
        },
        submitError: null,
        submitErrorCode: null,
      };

    case "SET_VISIBILITY":
      return {
        ...state,
        identity: {
          ...state.identity,
          visibility: action.visibility,
        },
        submitError: null,
        submitErrorCode: null,
      };

    case "SET_LAUNCH_MODE":
      return {
        ...state,
        identity: {
          ...state.identity,
          launchMode: action.launchMode,
        },
        submitError: null,
        submitErrorCode: null,
      };

    case "UPDATE_CLUB_ASSIGNMENT": {
      const nextClubAssignment: ClubAssignmentPolicy = {
        ...state.identity.clubAssignment,
        ...action.patch,
      };
      // Sincroniza `respectDivisionsOnDraw` quando `drawMode` mudar diretamente
      if (action.patch.drawMode !== undefined) {
        nextClubAssignment.respectDivisionsOnDraw =
          action.patch.drawMode === "division_pots";
      } else if (action.patch.respectDivisionsOnDraw !== undefined) {
        nextClubAssignment.drawMode =
          state.snapshot.step2.leagues.length <= 1
            ? "random_all"
            : action.patch.respectDivisionsOnDraw
              ? "division_pots"
              : "top_down_divisions";
      }

      // Regra: FED-CAD-01, A11-01 — se selecionar `club_draw` com `active_season`, volta para `open_registrations`
      const nextLaunchMode: FederationLaunchMode =
        nextClubAssignment.mode === "club_draw" &&
        state.identity.launchMode === "active_season"
          ? "open_registrations"
          : state.identity.launchMode;

      return {
        ...state,
        identity: {
          ...state.identity,
          launchMode: nextLaunchMode,
          clubAssignment: nextClubAssignment,
        },
        submitError: null,
        submitErrorCode: null,
      };
    }

    case "SET_CONFIRM_DIALOG_OPEN":
      return {
        ...state,
        isConfirmDialogOpen: action.open,
        submitError: action.open ? null : state.submitError,
        submitErrorCode: action.open ? null : state.submitErrorCode,
      };

    case "START_DEPLOY":
      return {
        ...state,
        isDeploying: true,
        submitError: null,
        submitErrorCode: null,
      };

    case "COMPLETE_DEPLOY":
      return {
        ...state,
        isDeploying: false,
        isConfirmDialogOpen: false,
        deployedReceipt: action.receipt,
        deployedManifest: action.manifest,
        submitError: null,
        submitErrorCode: null,
      };

    case "FAIL_DEPLOY":
      return {
        ...state,
        isDeploying: false,
        isConfirmDialogOpen: false,
        submitError: action.message,
        submitErrorCode: action.code ?? null,
      };

    case "SET_COPIED_FIELD":
      return {
        ...state,
        copiedField: action.field,
      };

    case "RESET_DEPLOYED_STATE":
      return {
        ...state,
        isHydrated: false,
        snapshot: action.snapshot,
        identity: createInitialReviewIdentity(
          action.snapshot.step1.optFileName,
          action.optPlatform ?? null,
        ),
        isConfirmDialogOpen: false,
        isDeploying: false,
        deployedReceipt: null,
        deployedManifest: null,
        copiedField: null,
        submitError: null,
        submitErrorCode: null,
      };
  }
}

export function scrollToReviewSection(
  sectionId: ReviewSectionId,
  focusFieldSelector?: string,
) {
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

  if (focusFieldSelector) {
    const specificField =
      element.querySelector<HTMLElement>(focusFieldSelector);
    if (specificField) {
      specificField.focus({ preventScroll: true });
      return;
    }
  }

  const firstFocusable = element.querySelector<HTMLElement>(
    'input:not(:disabled):not([tabindex="-1"]), textarea:not(:disabled):not([tabindex="-1"]), button:not(:disabled):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])',
  );
  if (firstFocusable) {
    firstFocusable.focus({ preventScroll: true });
    return;
  }

  element.setAttribute("tabindex", "-1");
  element.focus({ preventScroll: true });
}

export function useReviewWizard(initialCatalog?: OptionFileCatalogResponse) {
  const router = useRouter();
  const {
    catalog,
    defaultCatalog,
    resetToDefault,
    retry: retryCatalog,
    isLoadingSnapshot,
    isSnapshotSettled,
    snapshotLoadError,
    snapshotFallbackNotice,
  } = useActiveOptCatalog(initialCatalog);
  const [state, dispatch] = useReducer(
    reviewWizardReducer,
    initialCatalog ?? catalog ?? EMPTY_OPT_CATALOG,
    createInitialReviewState,
  );
  const hydratedSnapshotKeyRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);
  const deployInFlightRef = useRef(false);
  const copyTimeoutRef = useRef<number | null>(null);
  const deployIdempotencyRef = useRef<{
    fingerprint: string;
    key: string;
  } | null>(null);

  const clearPendingTimers = useCallback(() => {
    if (copyTimeoutRef.current !== null) {
      window.clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearPendingTimers();
    };
  }, [clearPendingTimers]);

  const isCatalogReady =
    isSnapshotSettled && !isLoadingSnapshot && !snapshotLoadError;

  // Hidrata os 5 passos anteriores + rascunho de identidade do Passo 06 via fonte única `wizard-storage-schemas.ts` (`T05-06`)
  useEffect(() => {
    if (!isCatalogReady) return;
    const snapshotKey = catalog.snapshot?.id ?? "__empty__";
    if (hydratedSnapshotKeyRef.current === snapshotKey) return;
    hydratedSnapshotKeyRef.current = snapshotKey;

    const snapshot = createDefaultReviewSnapshot(
      catalog.players,
      catalog.clubs,
      catalog.snapshot?.id ?? null,
    );

    const validClubIds = new Set(catalog.clubs.map((club) => club.id));
    const catalogPlayerById = new Map(
      catalog.players.map((player) => [player.id, player]),
    );

    // Passo 01 — sem mascarar vazios com defaults e sem descartar pré-alocações inválidas (A11-04, T01-06)
    try {
      const rawStep1 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step1Setup,
      );
      if (rawStep1) {
        const data = parseStep1SetupStorage(JSON.parse(rawStep1));
        if (data) {
          snapshot.persistedSteps.step1 = true;
          snapshot.step1.optSnapshotId = catalog.snapshot?.id ?? null;
          if (data.optStatus) snapshot.step1.optStatus = data.optStatus;
          if (data.optFileName !== undefined) {
            snapshot.step1.optFileName = data.optFileName;
          }
          if (data.positionCounts) {
            snapshot.step1.positionCounts = data.positionCounts;
          }
          if (data.selectedClubIds !== undefined) {
            snapshot.step1.selectedClubIds = data.selectedClubIds.filter((id) =>
              validClubIds.has(id),
            );
          }
          if (data.selectedPlayerIds !== undefined) {
            snapshot.step1.selectedPlayerIds = data.selectedPlayerIds.filter(
              (id) => catalogPlayerById.has(id),
            );
          }
          if (data.overallRules !== undefined) {
            snapshot.step1.overallRules = data.overallRules;
          }
          if (data.preAllocatedPlayers !== undefined) {
            snapshot.step1.preAllocatedPlayers = data.preAllocatedPlayers.map(
              (item) => {
                const livePlayer = catalogPlayerById.get(item.playerId);
                if (!livePlayer) return item;
                return {
                  ...item,
                  name: livePlayer.name,
                  overall: livePlayer.overall,
                  positions: [livePlayer.position],
                };
              },
            );
          }
        }
      }
    } catch {
      // Mantém defaults do Passo 01
    }

    // Passo 02
    try {
      const rawStep2 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step2Competitions,
      );
      if (rawStep2) {
        const parsed = parseStep2CompetitionsStorage(JSON.parse(rawStep2));
        if (parsed) {
          snapshot.persistedSteps.step2 = true;
          snapshot.step2 = {
            timezone: parsed.timezone,
            leagues: [...parsed.leagues].sort(
              (a, b) => a.divisionLevel - b.divisionLevel,
            ),
            cups: parsed.cups,
          };
        }
      }
    } catch {
      // Mantém defaults do Passo 02
    }

    // Passo 03 (reconciliado com clubes do Passo 01 e competições do Passo 02)
    const { divisions, cups, clubs } = buildFinancesContexts(
      snapshot.step1,
      snapshot.step2,
      catalog.clubs,
    );
    const defaultFinances = createInitialFinancesConfig(divisions, clubs, cups);
    snapshot.step3 = defaultFinances;

    try {
      const rawStep3 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step3Finances,
      );
      if (rawStep3) {
        const parsed = parseStep3FinancesStorage(JSON.parse(rawStep3));
        if (parsed?.config) {
          snapshot.persistedSteps.step3 = true;
          snapshot.step3 = reconcileFinancesConfig(
            {
              ...defaultFinances,
              ...(parsed.config as Partial<FinancesConfig>),
              seasonRolloverMode: "accumulate",
              salaryBillingCycle: "per_closed_round",
            },
            divisions,
            clubs,
            cups,
          );
        }
      }
    } catch {
      // Mantém defaults do Passo 03
    }

    // Passo 04 (via schema compartilhado — T05-06)
    const defaultOperations = createInitialOperationsConfig(
      snapshot.step2.leagues[0]?.id,
    );
    snapshot.step4 = defaultOperations;

    try {
      const rawStep4 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step4Market,
      );
      if (rawStep4) {
        const parsed = parseStep4MarketStorage(JSON.parse(rawStep4));
        if (parsed) {
          if (parsed.config) {
            snapshot.persistedSteps.step4 = true;
          }
          const resolvedLoansEnabled =
            parsed.config?.loansEnabled ??
            parsed.loansEnabled ??
            defaultOperations.loansEnabled;
          snapshot.step4 = reconcileOperationsConfig(
            {
              ...defaultOperations,
              ...(parsed.config as Partial<OperationsConfig> | undefined),
              loansEnabled: resolvedLoansEnabled,
            },
            snapshot.step2.timezone,
          );
        }
      }
    } catch {
      // Mantém defaults do Passo 04
    }

    // Passo 05 (via schema compartilhado — T05-06, reconciliando manualClubOrder na ordem de selectedClubIds)
    const defaultDraft = createInitialDraftConfig(
      snapshot.step1.selectedClubIds,
    );
    snapshot.step5 = defaultDraft;

    try {
      const rawStep5 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step5Draft,
      );
      if (rawStep5) {
        const parsed = parseStep5DraftStorage(JSON.parse(rawStep5));
        if (parsed?.config) {
          snapshot.persistedSteps.step5 = true;
          const mergedDraft: DraftConfig = {
            ...defaultDraft,
            ...(parsed.config as Partial<DraftConfig>),
          };
          if (mergedDraft.draftMode !== "balanced_auto") {
            mergedDraft.executionTiming = "post_deploy";
          }
          const resolvedBidMode = resolveEffectiveOpeningBidMode(mergedDraft);
          mergedDraft.openingBidMode = resolvedBidMode;
          mergedDraft.openingBidByOvrReference =
            resolvedBidMode === "ovr_reference_pct";
          mergedDraft.manualClubOrder = reconcileManualOrder(
            mergedDraft.manualClubOrder,
            snapshot.step1.selectedClubIds,
          );
          snapshot.step5 = mergedDraft;
          snapshot.step5IsDrawLocked = parsed.isDrawLocked ?? false;
          snapshot.step5LockedFingerprint = parsed.lockedFingerprint ?? null;
          snapshot.step5HasExecutedDraw = parsed.hasExecutedDraw ?? true;
        }
      }
    } catch {
      // Mantém defaults do Passo 05
    }

    // Rascunho do Passo 06 (identidade/publicação via schema compartilhado)
    let identity = createInitialReviewIdentity(
      snapshot.step1.optFileName ?? catalog.snapshot?.name ?? null,
      catalog.snapshot?.platform ?? null,
    );

    const isPreDeployAuto =
      snapshot.step5.draftMode === "balanced_auto" &&
      snapshot.step5.executionTiming === "pre_deploy";

    try {
      const rawStep6 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step6Review,
      );
      if (rawStep6) {
        const parsed = parseStep6ReviewStorage(JSON.parse(rawStep6));
        if (parsed) {
          const {
            clubAssignment: parsedClubAssignment,
            connectionType: parsedConnectionType,
            schemaVersion: _ignoredVersion,
            ...restIdentity
          } = parsed;
          void _ignoredVersion;

          const basePolicy = createDefaultClubAssignmentPolicy(
            parsedClubAssignment,
          );
          const normalizedPolicy = normalizeClubAssignmentPolicyForContext({
            policy: basePolicy,
            leaguesCount: snapshot.step2.leagues.length,
            hasPreDeployAutoRoster: isPreDeployAuto,
          });

          identity = {
            ...identity,
            ...restIdentity,
            connectionType:
              parsedConnectionType !== undefined
                ? (parsedConnectionType ?? "")
                : suggestConnectionTypeFromPlatform(catalog.snapshot?.platform),
            clubAssignment: normalizedPolicy,
          };
        }
      } else {
        identity = {
          ...identity,
          clubAssignment: normalizeClubAssignmentPolicyForContext({
            policy: identity.clubAssignment,
            leaguesCount: snapshot.step2.leagues.length,
            hasPreDeployAutoRoster: isPreDeployAuto,
          }),
        };
      }
    } catch {
      // Ignora rascunho corrompido
    }

    dispatch({
      type: "HYDRATE",
      snapshot,
      identity,
    });
  }, [catalog, isCatalogReady]);

  // Persiste alterações de identidade via schema compartilhado SOMENTE após hidratação concluída com catálogo OPT saudável
  useEffect(() => {
    if (!state.isHydrated || !isCatalogReady) return;
    writeStep6ReviewStorage({
      federationName: state.identity.federationName,
      slug: state.identity.slug,
      slugTouched: state.identity.slugTouched,
      seasonName: state.identity.seasonName,
      patchLabel: state.identity.patchLabel,
      connectionType: state.identity.connectionType.trim() || null,
      description: state.identity.description,
      visibility: state.identity.visibility,
      launchMode: state.identity.launchMode,
      clubAssignment: state.identity.clubAssignment,
    });
  }, [
    state.isHydrated,
    isCatalogReady,
    state.identity.federationName,
    state.identity.slug,
    state.identity.slugTouched,
    state.identity.seasonName,
    state.identity.patchLabel,
    state.identity.connectionType,
    state.identity.description,
    state.identity.visibility,
    state.identity.launchMode,
    state.identity.clubAssignment,
  ]);

  const draftSetupContext = useMemo(
    () => buildDraftSetupContext(state.snapshot, catalog.players, catalog.clubs),
    [state.snapshot, catalog.players, catalog.clubs],
  );

  const simulation = useMemo<DraftSimulationResult | null>(() => {
    if (!state.snapshot.step5HasExecutedDraw) return null;
    if (!state.snapshot.step5.seed.trim()) return null;
    if (draftSetupContext.selectedClubs.length === 0) return null;
    return simulateBalancedDraft(draftSetupContext, state.snapshot.step5);
  }, [
    state.snapshot.step5HasExecutedDraw,
    state.snapshot.step5,
    draftSetupContext,
  ]);

  const audit = useMemo(
    () =>
      validateReviewAudit({
        snapshot: state.snapshot,
        identity: state.identity,
        allPlayers: catalog.players,
        catalogClubs: catalog.clubs,
        simulation,
      }),
    [state.snapshot, state.identity, catalog.players, catalog.clubs, simulation],
  );

  const isPreDeployAuto =
    state.snapshot.step5.draftMode === "balanced_auto" &&
    state.snapshot.step5.executionTiming === "pre_deploy";

  const manifest = useMemo(
    () =>
      buildDeployManifest({
        snapshot: state.snapshot,
        identity: state.identity,
        simulation,
        isDrawLockedEffective: isPreDeployAuto ? true : false,
      }),
    [state.snapshot, state.identity, simulation, isPreDeployAuto],
  );

  const effectiveIsLoadingSnapshot = isLoadingSnapshot || !isSnapshotSettled;

  // Regra: T04-07 — publica status reativo do Passo 06 para o WizardStepHeader sem sobrescrever rascunho sob erro OPT
  useEffect(() => {
    if (effectiveIsLoadingSnapshot) return;
    if (snapshotLoadError) {
      publishWizardStepStatus(6, {
        isValid: false,
        blockingErrorsCount: 1,
        warningsCount: 0,
      });
      return;
    }
    if (!state.isHydrated) return;
    const step6Status = audit.stepStatuses[5];
    if (!step6Status) return;
    publishWizardStepStatus(6, {
      isValid: step6Status.errorCount === 0,
      blockingErrorsCount: step6Status.errorCount,
      warningsCount: step6Status.warningCount,
    });
  }, [
    state.isHydrated,
    effectiveIsLoadingSnapshot,
    snapshotLoadError,
    audit.stepStatuses,
  ]);

  const activeExportManifest = state.deployedManifest ?? manifest;

  const updateIdentity = useCallback((patch: Partial<ReviewIdentityConfig>) => {
    dispatch({ type: "UPDATE_IDENTITY", patch });
  }, []);

  const setFederationName = useCallback((name: string) => {
    dispatch({ type: "SET_FEDERATION_NAME", name });
  }, []);

  const setSlug = useCallback((slug: string) => {
    dispatch({ type: "SET_SLUG", slug });
  }, []);

  const syncSlugFromName = useCallback(() => {
    dispatch({ type: "SYNC_SLUG_FROM_NAME" });
  }, []);

  const setVisibility = useCallback((visibility: FederationVisibility) => {
    dispatch({ type: "SET_VISIBILITY", visibility });
  }, []);

  const setLaunchMode = useCallback((launchMode: FederationLaunchMode) => {
    dispatch({ type: "SET_LAUNCH_MODE", launchMode });
  }, []);

  const updateClubAssignment = useCallback(
    (patch: Partial<ClubAssignmentPolicy>) => {
      dispatch({ type: "UPDATE_CLUB_ASSIGNMENT", patch });
    },
    [],
  );

  const openConfirmDeploy = useCallback(() => {
    if (effectiveIsLoadingSnapshot || deployInFlightRef.current) {
      return;
    }
    if (snapshotLoadError) {
      dispatch({
        type: "FAIL_DEPLOY",
        message: snapshotLoadError,
      });
      return;
    }
    if (!audit.canDeploy) {
      dispatch({
        type: "FAIL_DEPLOY",
        message: "Resolva os itens bloqueantes antes de publicar a federação.",
      });
      return;
    }
    dispatch({ type: "SET_CONFIRM_DIALOG_OPEN", open: true });
  }, [audit.canDeploy, effectiveIsLoadingSnapshot, snapshotLoadError]);

  const setConfirmDialogOpen = useCallback((open: boolean) => {
    dispatch({ type: "SET_CONFIRM_DIALOG_OPEN", open });
  }, []);

  const executeDeploy = useCallback(async () => {
    if (
      !audit.canDeploy ||
      state.isDeploying ||
      effectiveIsLoadingSnapshot ||
      Boolean(snapshotLoadError) ||
      deployInFlightRef.current
    ) {
      return;
    }

    deployInFlightRef.current = true;
    dispatch({ type: "START_DEPLOY" });

    // Regra: A11-06 — Idempotency-Key estável por fingerprint do manifesto para retries seguros em timeout
    if (
      !deployIdempotencyRef.current ||
      deployIdempotencyRef.current.fingerprint !== manifest.fingerprint
    ) {
      deployIdempotencyRef.current = {
        fingerprint: manifest.fingerprint,
        key: generateIdempotencyKey(),
      };
    }

    try {
      const payload = buildDeployFederationApiPayload({
        snapshot: state.snapshot,
        identity: state.identity,
        manifest,
        optSnapshotId: catalog.snapshot?.id ?? null,
      });

      const apiReceipt = await deployFederationClient(payload, {
        idempotencyKey: deployIdempotencyRef.current.key,
      });
      if (!isMountedRef.current) return;

      const enrichedReceipt: DeployedFederationReceipt = {
        ...apiReceipt,
        timezone: state.snapshot.step2.timezone,
        executionTiming: state.snapshot.step5.executionTiming,
        connectionType: state.identity.connectionType.trim() || null,
      };

      deployIdempotencyRef.current = null;

      try {
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step1Setup);
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step2Competitions);
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step3Finances);
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step4Market);
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step5Draft);
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step6Review);
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.stepStatuses);
        window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.deployedFederation);
      } catch {
        // Ignora storage indisponível
      }

      saveActiveFederationId(enrichedReceipt.federationId);
      notifyUserMembershipsChanged();
      router.refresh();
      dispatch({
        type: "COMPLETE_DEPLOY",
        receipt: enrichedReceipt,
        manifest: {
          ...manifest,
          serverManifestHash: enrichedReceipt.manifestHash,
        },
      });
    } catch (error) {
      if (!isMountedRef.current) return;
      const extracted = extractDeployApiError(error);

      // Se houve conflito de chave de idempotência ou slug, renova chave na próxima tentativa
      if (
        extracted.code === "DEPLOY_IDEMPOTENCY_KEY_CONFLICT" ||
        extracted.code === "FEDERATION_SLUG_ALREADY_EXISTS"
      ) {
        deployIdempotencyRef.current = null;
      }

      dispatch({
        type: "FAIL_DEPLOY",
        message: extracted.message,
        code: extracted.code,
      });
    } finally {
      deployInFlightRef.current = false;
    }
  }, [
    audit.canDeploy,
    catalog.snapshot?.id,
    effectiveIsLoadingSnapshot,
    manifest,
    router,
    snapshotLoadError,
    state.identity,
    state.isDeploying,
    state.snapshot,
  ]);

  const scheduleCopiedReset = useCallback((field: ReviewCopiedField) => {
    if (!isMountedRef.current) return;
    dispatch({ type: "SET_COPIED_FIELD", field });
    if (copyTimeoutRef.current !== null) {
      window.clearTimeout(copyTimeoutRef.current);
    }
    copyTimeoutRef.current = window.setTimeout(() => {
      copyTimeoutRef.current = null;
      if (!isMountedRef.current) return;
      dispatch({ type: "SET_COPIED_FIELD", field: null });
    }, 2200);
  }, []);

  const copyManifestJson = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(activeExportManifest, null, 2),
      );
      scheduleCopiedReset("manifest");
    } catch {
      if (!isMountedRef.current) return;
      dispatch({
        type: "FAIL_DEPLOY",
        message:
          "Não foi possível copiar o manifesto para a área de transferência.",
      });
    }
  }, [activeExportManifest, scheduleCopiedReset]);

  const copyInviteCode = useCallback(async () => {
    if (!state.deployedReceipt) return;
    try {
      await navigator.clipboard.writeText(state.deployedReceipt.inviteCode);
      scheduleCopiedReset("invite");
    } catch {
      if (!isMountedRef.current) return;
      dispatch({
        type: "FAIL_DEPLOY",
        message:
          "Não foi possível copiar o código de convite para a área de transferência.",
      });
    }
  }, [state.deployedReceipt, scheduleCopiedReset]);

  const copyInviteLink = useCallback(async () => {
    if (!state.deployedReceipt) return;
    try {
      const sharePath = buildInviteSharePath(state.deployedReceipt.inviteCode);
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      await navigator.clipboard.writeText(`${origin}${sharePath}`);
      scheduleCopiedReset("invite_link");
    } catch {
      if (!isMountedRef.current) return;
      dispatch({
        type: "FAIL_DEPLOY",
        message:
          "Não foi possível copiar o link de convite para a área de transferência.",
      });
    }
  }, [state.deployedReceipt, scheduleCopiedReset]);

  const downloadManifestJson = useCallback(() => {
    let url: string | null = null;
    try {
      const json = JSON.stringify(activeExportManifest, null, 2);
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const safeSlug = activeExportManifest.identity.slug || "federacao";
      anchor.href = url;
      anchor.download = `the-legacy-${safeSlug}-manifest.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch {
      if (!isMountedRef.current) return;
      dispatch({
        type: "FAIL_DEPLOY",
        message: "Não foi possível exportar o arquivo JSON do manifesto.",
      });
    } finally {
      if (url !== null) {
        const objectUrl = url;
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      }
    }
  }, [activeExportManifest]);

  const startFreshFederation = useCallback(() => {
    clearPendingTimers();
    deployIdempotencyRef.current = null;
    try {
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step1Setup);
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step2Competitions);
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step3Finances);
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step4Market);
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step5Draft);
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.step6Review);
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.stepStatuses);
      window.sessionStorage.removeItem(WIZARD_STORAGE_KEYS.deployedFederation);
      notifyUserMembershipsChanged();
    } catch {
      // Continua mesmo sem acesso ao storage
    }

    void resetToDefault();
    const freshCatalog = defaultCatalog.snapshot ? defaultCatalog : catalog;
    dispatch({
      type: "RESET_DEPLOYED_STATE",
      snapshot: createDefaultReviewSnapshot(
        freshCatalog.players,
        freshCatalog.clubs,
        freshCatalog.snapshot?.id ?? null,
      ),
      optPlatform: freshCatalog.snapshot?.platform ?? null,
    });
    router.push(WIZARD_ROUTES.setup);
  }, [
    catalog,
    clearPendingTimers,
    defaultCatalog,
    resetToDefault,
    router,
  ]);

  return {
    catalog,
    isLoadingSnapshot: effectiveIsLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    snapshot: state.snapshot,
    identity: state.identity,
    simulation,
    audit,
    manifest,
    isConfirmDialogOpen: state.isConfirmDialogOpen,
    isDeploying: state.isDeploying,
    deployedReceipt: state.deployedReceipt,
    copiedField: state.copiedField,
    submitError: state.submitError,
    submitErrorCode: state.submitErrorCode,
    updateIdentity,
    setFederationName,
    setSlug,
    syncSlugFromName,
    setVisibility,
    setLaunchMode,
    updateClubAssignment,
    openConfirmDeploy,
    setConfirmDialogOpen,
    executeDeploy,
    copyManifestJson,
    copyInviteCode,
    copyInviteLink,
    downloadManifestJson,
    startFreshFederation,
  };
}
