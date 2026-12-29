"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_FEDERATION_TIMEZONE,
  isStrictUtcIsoDateTime,
} from "@repo/contracts";
import {
  LOCAL_DATETIME_PATTERN,
  localDateTimeInputToUtcIso,
} from "../../_shared/step2-competitions-core";
import { WIZARD_ROUTES } from "../../_shared/wizard-steps";
import {
  publishWizardStepStatus,
  readStep2CompetitionsStorage,
  readStep3FinancesStorage,
  readStep4MarketStorage,
  writeStep3FinancesStorage,
  writeStep4MarketStorage,
} from "../../_shared/wizard-storage-schemas";
import {
  calculateTotalRounds,
  getCupStage1RoundsCount,
} from "../../competitions/_components/competition-validation";
import {
  INITIAL_CUPS,
  INITIAL_LEAGUES,
  type CupConfig,
  type LeagueConfig,
} from "../../competitions/_components/types";
import {
  createDefaultTransferWindow,
  createEmptyActiveIndividualPrizes,
  createInitialOperationsConfig,
  resolveOperationFinancesContext,
  type OperationCompetitionContext,
  type OperationFinancesContext,
  type OperationQuickFixAction,
  type OperationSectionId,
  type OperationsConfig,
  type ResultDetailLevel,
  type TransferWindowItem,
} from "./operations-types";
import { validateOperationsConfig } from "./operations-validation";

export function buildOperationCompetitionsFromStep2(
  leagues: readonly LeagueConfig[],
  cups: readonly CupConfig[],
): OperationCompetitionContext[] {
  const sortedLeagues = [...leagues].sort(
    (a, b) => a.divisionLevel - b.divisionLevel,
  );

  const mappedLeagues: OperationCompetitionContext[] = sortedLeagues.map(
    (league) => ({
      id: league.id,
      name: league.name.trim() || `${league.divisionLevel}ª Divisão`,
      kind: "league",
      color: league.color,
      hasKnockout: league.leagueFormat === "points_knockout",
      startTrigger: league.startTrigger,
      startDateTime: league.startDateTime,
      startReferenceCompetitionId: league.startReferenceCompetitionId,
      startReferenceCompetitionIds: [...league.startReferenceCompetitionIds],
      startAfterRound: league.startAfterRound,
      roundDateModel: league.roundDateModel,
      roundDurationDays: league.roundDurationDays,
      roundOpeningWeekdays: [...league.roundOpeningWeekdays],
      autoOpenNextRound: league.autoOpenNextRound,
      roundsCount: calculateTotalRounds(league.clubsCount, league.format),
      hasYellowCardTiebreaker: league.tiebreakers.some(
        (item) => item.id === "yellow_cards" && item.enabled,
      ),
      hasRedCardTiebreaker: league.tiebreakers.some(
        (item) => item.id === "red_cards" && item.enabled,
      ),
    }),
  );

  const mappedCups: OperationCompetitionContext[] = cups.map((cup, idx) => {
    const hasPointsStage = cup.cupFormat !== "knockout";
    return {
      id: cup.id,
      name: cup.name.trim() || `Copa ${idx + 1}`,
      kind: "cup",
      color: cup.color,
      hasKnockout: true,
      startTrigger: cup.startTrigger,
      startDateTime: cup.startDateTime,
      startReferenceCompetitionId: cup.startReferenceCompetitionId,
      startReferenceCompetitionIds: [...cup.startReferenceCompetitionIds],
      startAfterRound: cup.startAfterRound,
      roundDateModel: cup.roundDateModel,
      roundDurationDays: cup.roundDurationDays,
      roundOpeningWeekdays: [...cup.roundOpeningWeekdays],
      autoOpenNextRound: cup.autoOpenNextRound,
      roundsCount: getCupStage1RoundsCount(cup, sortedLeagues, [...cups]),
      hasYellowCardTiebreaker:
        hasPointsStage &&
        cup.tiebreakers.some(
          (item) => item.id === "yellow_cards" && item.enabled,
        ),
      hasRedCardTiebreaker:
        hasPointsStage &&
        cup.tiebreakers.some((item) => item.id === "red_cards" && item.enabled),
    };
  });

  return [...mappedLeagues, ...mappedCups];
}

function getDefaultCompetitions(): OperationCompetitionContext[] {
  return buildOperationCompetitionsFromStep2(INITIAL_LEAGUES, INITIAL_CUPS);
}

function getDefaultFinancesContext(): OperationFinancesContext {
  return {
    currencySymbol: "€",
    ovrReferenceValueEnabled: false,
    activeIndividualPrizes: createEmptyActiveIndividualPrizes(),
  };
}

function extractMaxWindowSeq(ids: string[], fallback: number): number {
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
  return max + 1;
}

/**
 * Regra: PLT-TIM-01, T02-07 (A10-02, A10-07)
 * Converte datas naive legadas (`YYYY-MM-DDTHH:mm`) para UTC ISO-8601 (`Z`) usando o
 * `Federation.timezone`, SEM reescrever silenciosamente `openCompetitionId`/`closeCompetitionId`
 * órfãos de competições excluídas no Passo 02 (para que o erro apareça explicitamente na UI).
 */
export function normalizeHydratedTransferWindows(
  windows: readonly TransferWindowItem[],
  timezone: string,
): TransferWindowItem[] {
  const normalizeDate = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed || isStrictUtcIsoDateTime(trimmed)) {
      return trimmed;
    }
    if (LOCAL_DATETIME_PATTERN.test(trimmed)) {
      return localDateTimeInputToUtcIso(trimmed, timezone);
    }
    return trimmed;
  };

  return windows.map((win) => ({
    ...win,
    openDateTime:
      win.openType === "date" ? normalizeDate(win.openDateTime) : win.openDateTime,
    closeDateTime:
      win.closeType === "date"
        ? normalizeDate(win.closeDateTime)
        : win.closeDateTime,
  }));
}

function findFirstRoundBasedCompetition(
  competitions: readonly OperationCompetitionContext[],
): OperationCompetitionContext | undefined {
  return competitions.find(
    (comp) => comp.roundsCount !== null && comp.roundsCount >= 1,
  );
}

export type OperationsWizardState = {
  isHydrated: boolean;
  timezone: string;
  competitions: OperationCompetitionContext[];
  finances: OperationFinancesContext;
  config: OperationsConfig;
  autoPromotedDetailNote: string | null;
  previousDetailLevelBeforeAutoPromote: ResultDetailLevel | null;
  autoExpireAdjustedNote: string | null;
  draftSaved: boolean;
  submitError: string | null;
};

export type OperationsWizardAction =
  | {
      type: "HYDRATE";
      timezone: string;
      competitions: OperationCompetitionContext[];
      finances: OperationFinancesContext;
      loansEnabledOverride?: boolean;
      configPatch?: Partial<OperationsConfig>;
      hasSavedDraft: boolean;
    }
  | { type: "UPDATE_CONFIG"; patch: Partial<OperationsConfig> }
  | { type: "TOGGLE_YELLOW_SUSPENSION"; enabled: boolean }
  | { type: "TOGGLE_RED_SUSPENSION"; enabled: boolean }
  | { type: "UNDO_AUTO_PROMOTED_DETAIL" }
  | { type: "ADD_TRANSFER_WINDOW"; window: TransferWindowItem }
  | {
      type: "UPDATE_TRANSFER_WINDOW";
      windowId: string;
      patch: Partial<Omit<TransferWindowItem, "id">>;
    }
  | { type: "REMOVE_TRANSFER_WINDOW"; windowId: string }
  | {
      type: "APPLY_QUICK_FIX";
      fix: OperationQuickFixAction;
      nextWindowId: string;
      updatedFinances?: OperationFinancesContext;
    }
  | { type: "DISMISS_AUTO_DETAIL_NOTE" }
  | { type: "DISMISS_AUTO_EXPIRE_NOTE" }
  | { type: "MARK_SAVED" }
  | { type: "SET_SUBMIT_ERROR"; message: string | null };

export function createInitialOperationsWizardState(): OperationsWizardState {
  const competitions = getDefaultCompetitions();
  const defaultRoundComp = findFirstRoundBasedCompetition(competitions);
  return {
    isHydrated: false,
    timezone: DEFAULT_FEDERATION_TIMEZONE,
    competitions,
    finances: getDefaultFinancesContext(),
    config: createInitialOperationsConfig(
      defaultRoundComp
        ? { id: defaultRoundComp.id, roundsCount: defaultRoundComp.roundsCount }
        : undefined,
    ),
    autoPromotedDetailNote: null,
    previousDetailLevelBeforeAutoPromote: null,
    autoExpireAdjustedNote: null,
    draftSaved: false,
    submitError: null,
  };
}

export function operationsWizardReducer(
  state: OperationsWizardState,
  action: OperationsWizardAction,
): OperationsWizardState {
  switch (action.type) {
    case "HYDRATE": {
      const defaultRoundComp = findFirstRoundBasedCompetition(
        action.competitions,
      );
      const baseConfig = createInitialOperationsConfig(
        defaultRoundComp
          ? {
              id: defaultRoundComp.id,
              roundsCount: defaultRoundComp.roundsCount,
            }
          : undefined,
      );

      const mergedConfig: OperationsConfig = {
        ...baseConfig,
        ...action.configPatch,
        trainingProgressBy: "closed_round",
      };

      if (typeof action.loansEnabledOverride === "boolean") {
        mergedConfig.loansEnabled = action.loansEnabledOverride;
      }

      // Normaliza flags impossíveis em modos inativos (`A09-01`, `A09-12`)
      if (mergedConfig.registerMode === "admin") {
        mergedConfig.autoConfirmMatchingScore = false;
        mergedConfig.requireScoreScreenshot = false;
      }
      if (mergedConfig.approvalMode === "manual") {
        mergedConfig.autoConfirmMatchingScore = false;
      }
      if (mergedConfig.resultDetailLevel !== "full_with_cards") {
        mergedConfig.playerRatingsMode = "off";
      } else if (
        action.finances.activeIndividualPrizes.highestAvgRating.length > 0
      ) {
        // Regra: FIN-PRZ-01, MAT-RPT-01 — Maior Nota Média torna playerRatingsMode automaticamente "required"
        mergedConfig.playerRatingsMode = "required";
      }

      mergedConfig.transferWindows = normalizeHydratedTransferWindows(
        mergedConfig.transferWindows,
        action.timezone,
      );

      return {
        ...state,
        isHydrated: true,
        timezone: action.timezone,
        competitions: action.competitions,
        finances: action.finances,
        config: mergedConfig,
        draftSaved: action.hasSavedDraft,
        submitError: null,
      };
    }

    case "UPDATE_CONFIG": {
      const nextConfig: OperationsConfig = {
        ...state.config,
        ...action.patch,
        trainingProgressBy: "closed_round",
      };

      // Regra: MAT-WO-01 (A07-08) — Só o admin bloqueia auto_wo e mark_not_played
      let autoExpireNote =
        action.patch.expireAction !== undefined ||
        action.patch.registerMode !== undefined
          ? null
          : state.autoExpireAdjustedNote;

      if (action.patch.registerMode === "admin") {
        nextConfig.autoConfirmMatchingScore = false;
        nextConfig.requireScoreScreenshot = false;

        if (
          nextConfig.expireAction === "auto_wo" ||
          nextConfig.expireAction === "mark_not_played"
        ) {
          const previousLabel =
            nextConfig.expireAction === "auto_wo"
              ? "W.O. duplo automático"
              : "Não realizada";
          nextConfig.expireAction = "notify_admin";
          autoExpireNote = `Ação ao expirar na Seção 2 foi ajustada automaticamente de "${previousLabel}" para "Avisar o admin".`;
        }
      }

      // Regra: MAT-PRZ-01 (A09-01) — Sob aprovação manual, trava autoConfirmMatchingScore = false
      if (action.patch.approvalMode === "manual") {
        nextConfig.autoConfirmMatchingScore = false;
      }

      // Regra: MAT-RPT-01 / FIN-PRZ-01 — Sincroniza playerRatingsMode com resultDetailLevel
      if (action.patch.resultDetailLevel !== undefined) {
        if (action.patch.resultDetailLevel !== "full_with_cards") {
          nextConfig.playerRatingsMode = "off";
        } else if (
          state.finances.activeIndividualPrizes.highestAvgRating.length > 0
        ) {
          nextConfig.playerRatingsMode = "required";
        } else if (nextConfig.playerRatingsMode === "off") {
          nextConfig.playerRatingsMode = "optional";
        }
      }

      // Regra: MAT-DIS-01 (A09-07) — each_knockout_phase indisponível sob federation_wide
      if (
        action.patch.cardCountScope === "federation_wide" &&
        nextConfig.yellowCardResetMode === "each_knockout_phase"
      ) {
        nextConfig.yellowCardResetMode = "never";
      }

      // Regra: MKT-LOA-01 (A10-08) — Desligar Propostas Diretas desliga Empréstimos junto
      if (
        action.patch.directProposalsEnabled === false &&
        nextConfig.loansEnabled
      ) {
        nextConfig.loansEnabled = false;
      }

      const clearedDetailNote = action.patch.resultDetailLevel !== undefined;

      return {
        ...state,
        config: nextConfig,
        autoPromotedDetailNote: clearedDetailNote
          ? null
          : state.autoPromotedDetailNote,
        previousDetailLevelBeforeAutoPromote: clearedDetailNote
          ? null
          : state.previousDetailLevelBeforeAutoPromote,
        autoExpireAdjustedNote: autoExpireNote,
        draftSaved: false,
        submitError: null,
      };
    }

    case "TOGGLE_YELLOW_SUSPENSION": {
      const needsPromotion =
        action.enabled && state.config.resultDetailLevel !== "full_with_cards";
      const nextBothDisabled =
        !action.enabled && !state.config.redCardSuspensionEnabled;

      const nextRatingsMode = needsPromotion
        ? state.finances.activeIndividualPrizes.highestAvgRating.length > 0
          ? "required"
          : "optional"
        : state.config.playerRatingsMode;

      return {
        ...state,
        config: {
          ...state.config,
          yellowCardSuspensionEnabled: action.enabled,
          resultDetailLevel: needsPromotion
            ? "full_with_cards"
            : state.config.resultDetailLevel,
          playerRatingsMode: nextRatingsMode,
        },
        autoPromotedDetailNote: needsPromotion
          ? "Detalhe do registro (Seção 1) ajustado automaticamente para Completo, com cartões para suportar suspensões por amarelos."
          : nextBothDisabled
            ? null
            : state.autoPromotedDetailNote,
        previousDetailLevelBeforeAutoPromote: needsPromotion
          ? state.config.resultDetailLevel
          : nextBothDisabled
            ? null
            : state.previousDetailLevelBeforeAutoPromote,
        draftSaved: false,
        submitError: null,
      };
    }

    case "TOGGLE_RED_SUSPENSION": {
      const needsPromotion =
        action.enabled && state.config.resultDetailLevel !== "full_with_cards";
      const nextBothDisabled =
        !action.enabled && !state.config.yellowCardSuspensionEnabled;

      const nextRatingsMode = needsPromotion
        ? state.finances.activeIndividualPrizes.highestAvgRating.length > 0
          ? "required"
          : "optional"
        : state.config.playerRatingsMode;

      return {
        ...state,
        config: {
          ...state.config,
          redCardSuspensionEnabled: action.enabled,
          resultDetailLevel: needsPromotion
            ? "full_with_cards"
            : state.config.resultDetailLevel,
          playerRatingsMode: nextRatingsMode,
        },
        autoPromotedDetailNote: needsPromotion
          ? "Detalhe do registro (Seção 1) ajustado automaticamente para Completo, com cartões para suportar suspensões por expulsões."
          : nextBothDisabled
            ? null
            : state.autoPromotedDetailNote,
        previousDetailLevelBeforeAutoPromote: needsPromotion
          ? state.config.resultDetailLevel
          : nextBothDisabled
            ? null
            : state.previousDetailLevelBeforeAutoPromote,
        draftSaved: false,
        submitError: null,
      };
    }

    case "UNDO_AUTO_PROMOTED_DETAIL": {
      const prevLevel = state.previousDetailLevelBeforeAutoPromote;
      if (!prevLevel) {
        return {
          ...state,
          autoPromotedDetailNote: null,
          previousDetailLevelBeforeAutoPromote: null,
        };
      }
      return {
        ...state,
        config: {
          ...state.config,
          resultDetailLevel: prevLevel,
          playerRatingsMode:
            prevLevel === "full_with_cards"
              ? state.config.playerRatingsMode
              : "off",
          yellowCardSuspensionEnabled: false,
          redCardSuspensionEnabled: false,
        },
        autoPromotedDetailNote: null,
        previousDetailLevelBeforeAutoPromote: null,
        draftSaved: false,
        submitError: null,
      };
    }

    case "ADD_TRANSFER_WINDOW":
      return {
        ...state,
        config: {
          ...state.config,
          transferWindows: [...state.config.transferWindows, action.window],
        },
        draftSaved: false,
        submitError: null,
      };

    case "UPDATE_TRANSFER_WINDOW":
      return {
        ...state,
        config: {
          ...state.config,
          transferWindows: state.config.transferWindows.map((win) =>
            win.id === action.windowId ? { ...win, ...action.patch } : win,
          ),
        },
        draftSaved: false,
        submitError: null,
      };

    case "REMOVE_TRANSFER_WINDOW":
      return {
        ...state,
        config: {
          ...state.config,
          transferWindows: state.config.transferWindows.filter(
            (win) => win.id !== action.windowId,
          ),
        },
        draftSaved: false,
        submitError: null,
      };

    case "APPLY_QUICK_FIX": {
      switch (action.fix) {
        case "upgrade_detail_to_full":
          return {
            ...state,
            config: {
              ...state.config,
              resultDetailLevel: "full_with_cards",
              playerRatingsMode:
                state.finances.activeIndividualPrizes.highestAvgRating.length >
                0
                  ? "required"
                  : state.config.playerRatingsMode === "off"
                    ? "optional"
                    : state.config.playerRatingsMode,
            },
            autoPromotedDetailNote: null,
            previousDetailLevelBeforeAutoPromote: null,
            draftSaved: false,
            submitError: null,
          };
        case "upgrade_detail_to_scorers":
          return {
            ...state,
            config: {
              ...state.config,
              resultDetailLevel: "score_and_scorers",
              playerRatingsMode: "off",
            },
            autoPromotedDetailNote: null,
            previousDetailLevelBeforeAutoPromote: null,
            draftSaved: false,
            submitError: null,
          };
        case "set_player_ratings_required":
          return {
            ...state,
            config: {
              ...state.config,
              resultDetailLevel: "full_with_cards",
              playerRatingsMode: "required",
            },
            autoPromotedDetailNote: null,
            previousDetailLevelBeforeAutoPromote: null,
            draftSaved: false,
            submitError: null,
          };
        case "disable_incompatible_prizes":
          return {
            ...state,
            finances: action.updatedFinances ?? state.finances,
            draftSaved: false,
            submitError: null,
          };
        case "disable_card_suspensions":
          return {
            ...state,
            config: {
              ...state.config,
              yellowCardSuspensionEnabled: false,
              redCardSuspensionEnabled: false,
            },
            autoPromotedDetailNote: null,
            previousDetailLevelBeforeAutoPromote: null,
            draftSaved: false,
            submitError: null,
          };
        case "set_expire_notify_admin":
          return {
            ...state,
            config: {
              ...state.config,
              expireAction: "notify_admin",
            },
            autoExpireAdjustedNote: null,
            draftSaved: false,
            submitError: null,
          };
        case "set_yellow_reset_never":
          return {
            ...state,
            config: {
              ...state.config,
              yellowCardResetMode: "never",
            },
            draftSaved: false,
            submitError: null,
          };
        case "add_default_transfer_window": {
          const defaultComp = findFirstRoundBasedCompetition(state.competitions);
          return {
            ...state,
            config: {
              ...state.config,
              transferWindows: [
                ...state.config.transferWindows,
                createDefaultTransferWindow(action.nextWindowId, {
                  name: "Janela de Meio de Temporada",
                  competitionId: defaultComp?.id,
                  roundsCount: defaultComp?.roundsCount ?? null,
                }),
              ],
            },
            draftSaved: false,
            submitError: null,
          };
        }
        case "set_min_price_fixed":
          return {
            ...state,
            config: {
              ...state.config,
              minTransferPriceMode: "fixed_amount",
            },
            draftSaved: false,
            submitError: null,
          };
        case "set_min_price_none":
          return {
            ...state,
            config: {
              ...state.config,
              minTransferPriceMode: "none",
            },
            draftSaved: false,
            submitError: null,
          };
        case "enable_direct_proposals":
          return {
            ...state,
            config: {
              ...state.config,
              directProposalsEnabled: true,
            },
            draftSaved: false,
            submitError: null,
          };
        case "disable_loans":
          return {
            ...state,
            config: {
              ...state.config,
              loansEnabled: false,
            },
            draftSaved: false,
            submitError: null,
          };
        case "enable_training_special_skills":
          return {
            ...state,
            config: {
              ...state.config,
              trainingAllowSpecialSkills: true,
            },
            draftSaved: false,
            submitError: null,
          };
        default:
          return state;
      }
    }

    case "DISMISS_AUTO_DETAIL_NOTE":
      return {
        ...state,
        autoPromotedDetailNote: null,
        previousDetailLevelBeforeAutoPromote: null,
      };

    case "DISMISS_AUTO_EXPIRE_NOTE":
      return {
        ...state,
        autoExpireAdjustedNote: null,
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

export function scrollToOperationSection(sectionId: OperationSectionId) {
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

  const firstFocusable =
    element.querySelector<HTMLElement>(
      '[aria-invalid="true"]:not(:disabled):not([tabindex="-1"])',
    ) ??
    element.querySelector<HTMLElement>(
      'input:not(:disabled):not([tabindex="-1"]), select:not(:disabled):not([tabindex="-1"]), textarea:not(:disabled):not([tabindex="-1"])',
    ) ??
    element.querySelector<HTMLElement>(
      'button:not(:disabled):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])',
    );
  if (firstFocusable) {
    firstFocusable.focus({ preventScroll: true });
    return;
  }

  element.setAttribute("tabindex", "-1");
  element.focus({ preventScroll: true });
}

function disableIncompatiblePrizesInStep3Storage(
  incompatibleKeys: ReadonlySet<
    "topScorer" | "fairPlay" | "topAssister" | "mostMotms" | "highestAvgRating"
  >,
  competitions: readonly OperationCompetitionContext[],
  currentFinances: OperationFinancesContext,
): OperationFinancesContext {
  const step3Data = readStep3FinancesStorage();
  if (step3Data?.config) {
    const nextConfig = { ...step3Data.config };
    if (incompatibleKeys.has("topScorer")) {
      nextConfig.topScorerPrizeEnabled = false;
    }
    if (incompatibleKeys.has("fairPlay")) {
      nextConfig.fairPlayPrizeEnabled = false;
    }
    if (incompatibleKeys.has("topAssister")) {
      nextConfig.topAssisterPrizeEnabled = false;
    }
    if (incompatibleKeys.has("mostMotms")) {
      nextConfig.mostMotmsPrizeEnabled = false;
    }
    if (incompatibleKeys.has("highestAvgRating")) {
      nextConfig.highestAvgRatingPrizeEnabled = false;
    }

    if (nextConfig.individualPrizeOverridesByCompetition) {
      const updatedOverrides = Object.fromEntries(
        Object.entries(nextConfig.individualPrizeOverridesByCompetition).map(
          ([compId, ov]) => {
            const updated = {
              ...ov,
              ...(incompatibleKeys.has("topScorer")
                ? { topScorerPrizeEnabled: false }
                : {}),
              ...(incompatibleKeys.has("fairPlay")
                ? { fairPlayPrizeEnabled: false }
                : {}),
              ...(incompatibleKeys.has("topAssister")
                ? { topAssisterPrizeEnabled: false }
                : {}),
              ...(incompatibleKeys.has("mostMotms")
                ? { mostMotmsPrizeEnabled: false }
                : {}),
              ...(incompatibleKeys.has("highestAvgRating")
                ? { highestAvgRatingPrizeEnabled: false }
                : {}),
            };
            const hasAnyCustomPrize =
              Boolean(updated.topScorerPrizeEnabled) ||
              Boolean(updated.bestGoalkeeperPrizeEnabled) ||
              Boolean(updated.fairPlayPrizeEnabled) ||
              Boolean(updated.topAssisterPrizeEnabled) ||
              Boolean(updated.mostMotmsPrizeEnabled) ||
              Boolean(updated.highestAvgRatingPrizeEnabled);
            if (updated.mode === "custom" && !hasAnyCustomPrize) {
              updated.mode = "disabled";
            }
            return [compId, updated];
          },
        ),
      );
      nextConfig.individualPrizeOverridesByCompetition = updatedOverrides;
    }

    writeStep3FinancesStorage(nextConfig);
    return resolveOperationFinancesContext(nextConfig, competitions);
  }

  return {
    ...currentFinances,
    activeIndividualPrizes: {
      ...currentFinances.activeIndividualPrizes,
      ...(incompatibleKeys.has("topScorer") ? { topScorer: [] } : {}),
      ...(incompatibleKeys.has("fairPlay") ? { fairPlay: [] } : {}),
      ...(incompatibleKeys.has("topAssister") ? { topAssister: [] } : {}),
      ...(incompatibleKeys.has("mostMotms") ? { mostMotms: [] } : {}),
      ...(incompatibleKeys.has("highestAvgRating")
        ? { highestAvgRating: [] }
        : {}),
    },
  };
}

export function useOperationsWizard() {
  const router = useRouter();
  const [state, dispatch] = useReducer(
    operationsWizardReducer,
    undefined,
    createInitialOperationsWizardState,
  );
  const nextWindowSeqRef = useRef(2);
  const hasHydratedRef = useRef(false);

  // 1. Hidratação unificada via schemas compartilhados (`T05-06`, `A07-12`, `A09-12`, `A10-13`)
  useEffect(() => {
    if (hasHydratedRef.current) return;
    hasHydratedRef.current = true;

    let timezone = DEFAULT_FEDERATION_TIMEZONE;
    let competitions = getDefaultCompetitions();
    let finances = getDefaultFinancesContext();
    let loansEnabledOverride: boolean | undefined;
    let savedConfigPatch: Partial<OperationsConfig> | undefined;
    let hasSavedDraft = false;

    const step2Data = readStep2CompetitionsStorage();
    if (step2Data) {
      timezone = step2Data.timezone;
      const parsedCompetitions = buildOperationCompetitionsFromStep2(
        step2Data.leagues,
        step2Data.cups,
      );
      if (parsedCompetitions.length > 0) {
        competitions = parsedCompetitions;
      }
    }

    const step3Data = readStep3FinancesStorage();
    if (step3Data?.config) {
      finances = resolveOperationFinancesContext(step3Data.config, competitions);
    }

    const step4Data = readStep4MarketStorage();
    if (step4Data) {
      if (step4Data.config) {
        savedConfigPatch = step4Data.config as Partial<OperationsConfig>;
        hasSavedDraft = true;
        if (step4Data.config.transferWindows) {
          nextWindowSeqRef.current = extractMaxWindowSeq(
            step4Data.config.transferWindows.map((w) => w.id),
            nextWindowSeqRef.current,
          );
        }
      }
      // Se o Passo 03 gravou override de loansEnabled (ou config parcial recuperada sem config.loansEnabled)
      if (
        step4Data.config?.loansEnabled === undefined &&
        typeof step4Data.loansEnabled === "boolean"
      ) {
        loansEnabledOverride = step4Data.loansEnabled;
      }
    }

    dispatch({
      type: "HYDRATE",
      timezone,
      competitions,
      finances,
      loansEnabledOverride,
      configPatch: savedConfigPatch,
      hasSavedDraft,
    });
  }, []);

  // 2. Auto-save contínuo completo em sessionStorage (`A07-12`, `A09-10`, `A10-10`, `T04-07`)
  useEffect(() => {
    if (!state.isHydrated) return;
    writeStep4MarketStorage(state.config);
  }, [state.isHydrated, state.config]);

  const validation = useMemo(
    () =>
      validateOperationsConfig({
        config: state.config,
        competitions: state.competitions,
        finances: state.finances,
      }),
    [state.config, state.competitions, state.finances],
  );

  // 3. Publicação reativa de status para o WizardStepHeader (`T04-07`)
  useEffect(() => {
    if (!state.isHydrated) return;
    publishWizardStepStatus(4, {
      isValid: validation.isValid,
      blockingErrorsCount: validation.errorCount,
      warningsCount: validation.warningCount,
    });
  }, [
    state.isHydrated,
    validation.isValid,
    validation.errorCount,
    validation.warningCount,
  ]);

  const updateConfig = useCallback((patch: Partial<OperationsConfig>) => {
    dispatch({ type: "UPDATE_CONFIG", patch });
  }, []);

  const toggleYellowSuspension = useCallback((enabled: boolean) => {
    dispatch({ type: "TOGGLE_YELLOW_SUSPENSION", enabled });
  }, []);

  const toggleRedSuspension = useCallback((enabled: boolean) => {
    dispatch({ type: "TOGGLE_RED_SUSPENSION", enabled });
  }, []);

  const undoAutoPromotedDetail = useCallback(() => {
    dispatch({ type: "UNDO_AUTO_PROMOTED_DETAIL" });
  }, []);

  const addTransferWindow = useCallback(() => {
    const seq = nextWindowSeqRef.current++;
    const defaultComp = findFirstRoundBasedCompetition(state.competitions);
    const count = state.config.transferWindows.length + 1;
    dispatch({
      type: "ADD_TRANSFER_WINDOW",
      window: createDefaultTransferWindow(`window-${seq}`, {
        name: count === 1 ? "Janela Principal" : `Janela ${count}`,
        competitionId: defaultComp?.id,
        roundsCount: defaultComp?.roundsCount ?? null,
      }),
    });
  }, [state.competitions, state.config.transferWindows.length]);

  const updateTransferWindow = useCallback(
    (windowId: string, patch: Partial<Omit<TransferWindowItem, "id">>) => {
      dispatch({ type: "UPDATE_TRANSFER_WINDOW", windowId, patch });
    },
    [],
  );

  const removeTransferWindow = useCallback((windowId: string) => {
    dispatch({ type: "REMOVE_TRANSFER_WINDOW", windowId });
  }, []);

  const applyQuickFix = useCallback(
    (fix: OperationQuickFixAction) => {
      const nextWindowId =
        fix === "add_default_transfer_window"
          ? `window-${nextWindowSeqRef.current++}`
          : `window-${nextWindowSeqRef.current}`;
      if (fix === "disable_incompatible_prizes") {
        const incompatibleKeys = new Set(
          validation.incompatiblePrizes.map((entry) => entry.key),
        );
        const updatedFinances = disableIncompatiblePrizesInStep3Storage(
          incompatibleKeys,
          state.competitions,
          state.finances,
        );
        dispatch({
          type: "APPLY_QUICK_FIX",
          fix,
          nextWindowId,
          updatedFinances,
        });
        return;
      }

      dispatch({ type: "APPLY_QUICK_FIX", fix, nextWindowId });
    },
    [state.competitions, state.finances, validation.incompatiblePrizes],
  );

  const dismissAutoDetailNote = useCallback(() => {
    dispatch({ type: "DISMISS_AUTO_DETAIL_NOTE" });
  }, []);

  const dismissAutoExpireNote = useCallback(() => {
    dispatch({ type: "DISMISS_AUTO_EXPIRE_NOTE" });
  }, []);

  const saveDraft = useCallback(() => {
    if (!validation.isValid) {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message: "Corrija as pendências bloqueantes antes de salvar.",
      });
      return;
    }

    const ok = writeStep4MarketStorage(state.config);
    if (!ok) {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message:
          "Não foi possível salvar o rascunho operacional neste navegador.",
      });
      return;
    }

    dispatch({ type: "MARK_SAVED" });
    router.push(WIZARD_ROUTES.draft);
  }, [router, state.config, validation.isValid]);

  return {
    isHydrated: state.isHydrated,
    timezone: state.timezone,
    competitions: state.competitions,
    finances: state.finances,
    config: state.config,
    autoPromotedDetailNote: state.autoPromotedDetailNote,
    canUndoAutoPromotedDetail:
      state.previousDetailLevelBeforeAutoPromote !== null,
    autoExpireAdjustedNote: state.autoExpireAdjustedNote,
    draftSaved: state.draftSaved,
    submitError: state.submitError,
    validation,
    updateConfig,
    toggleYellowSuspension,
    toggleRedSuspension,
    undoAutoPromotedDetail,
    addTransferWindow,
    updateTransferWindow,
    removeTransferWindow,
    applyQuickFix,
    dismissAutoDetailNote,
    dismissAutoExpireNote,
    saveDraft,
  };
}
