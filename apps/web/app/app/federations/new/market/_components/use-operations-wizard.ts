"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { useRouter } from "next/navigation";
import z from "zod";
import {
  WIZARD_ROUTES,
  WIZARD_STORAGE_KEYS,
} from "../../_shared/wizard-steps";
import { calculateTotalRounds } from "../../competitions/_components/competition-validation";
import {
  INITIAL_CUPS,
  INITIAL_LEAGUES,
} from "../../competitions/_components/types";
import {
  createDefaultTransferWindow,
  createInitialOperationsConfig,
  type OperationCompetitionContext,
  type OperationFinancesContext,
  type OperationQuickFixAction,
  type OperationSectionId,
  type OperationsConfig,
  type TransferWindowItem,
} from "./operations-types";
import { validateOperationsConfig } from "./operations-validation";

const tiebreakerItemSchema = z.object({
  id: z.string(),
});

const step2StorageSchema = z.object({
  leagues: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string(),
        divisionLevel: z.number().int().min(1).default(1),
        clubsCount: z.number().int().min(2).default(20),
        color: z.string().default("var(--primary)"),
        leagueFormat: z
          .enum(["points", "points_knockout"])
          .default("points"),
        format: z.enum(["single", "round_trip"]).default("round_trip"),
        roundDateModel: z
          .enum(["manual", "fixed", "recurrent", "none"])
          .default("recurrent"),
        roundDurationDays: z.number().int().min(1).default(7),
        tiebreakers: z.array(tiebreakerItemSchema).default([]),
      }),
    )
    .optional(),
  cups: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string(),
        color: z.string().default("var(--secondary)"),
        cupFormat: z
          .enum(["knockout", "groups_knockout", "league_knockout"])
          .default("knockout"),
        roundDateModel: z
          .enum(["manual", "fixed", "recurrent", "none"])
          .default("recurrent"),
        roundDurationDays: z.number().int().min(1).default(7),
        tiebreakers: z.array(tiebreakerItemSchema).default([]),
      }),
    )
    .optional(),
});

const step3StorageSchema = z.object({
  config: z
    .object({
      currencySymbol: z.string().max(10).optional(),
      topScorerPrizeEnabled: z.boolean().optional(),
      fairPlayPrizeEnabled: z.boolean().optional(),
      ovrReferenceValueEnabled: z.boolean().optional(),
    })
    .optional(),
});

const transferWindowItemSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  openType: z.enum(["date", "competition_round", "manual"]),
  openDateTime: z.string().default(""),
  openCompetitionId: z.string().default("none"),
  openRound: z.number().int().min(1).default(1),
  closeType: z.enum(["date", "competition_round", "manual"]),
  closeDateTime: z.string().default(""),
  closeCompetitionId: z.string().default("none"),
  closeRound: z.number().int().min(1).default(1),
});

const persistedOperationsSchema = z.object({
  loansEnabled: z.boolean().optional(),
  config: z
    .object({
      // 1. Registro de Resultados
      registerMode: z.enum(["any", "winner", "admin"]).optional(),
      autoConfirmMatchingScore: z.boolean().optional(),
      resultDetailLevel: z
        .enum(["score_only", "score_goals_assists", "full_with_cards"])
        .optional(),
      requireScoreScreenshot: z.boolean().optional(),
      approvalMode: z
        .enum(["manual", "auto_timed", "auto_immediate"])
        .optional(),
      autoApprovalHours: z.number().int().optional(),
      conflictResolver: z.enum(["admin", "admin_or_moderator"]).optional(),

      // 2. Prazos e W.O.
      postRoundGraceHours: z.number().int().optional(),
      expireAction: z
        .enum(["notify_admin", "auto_wo", "extend_once", "mark_not_played"])
        .optional(),
      expireExtendHours: z.number().int().optional(),
      earlyWarningEnabled: z.boolean().optional(),
      earlyWarningHours: z.number().int().optional(),
      woDefaultWinnerGoals: z.number().int().optional(),
      woFineEnabled: z.boolean().optional(),
      woFineAmount: z.number().int().optional(),
      woSeasonLimitEnabled: z.boolean().optional(),
      woSeasonLimitCount: z.number().int().optional(),

      // 3. Disciplina
      cardCountScope: z
        .enum(["per_competition", "federation_wide"])
        .optional(),
      yellowCardSuspensionEnabled: z.boolean().optional(),
      yellowCardsThreshold: z.number().int().optional(),
      yellowCardResetMode: z
        .enum(["never", "each_knockout_phase", "every_x_rounds"])
        .optional(),
      yellowCardResetRounds: z.number().int().optional(),
      redCardSuspensionEnabled: z.boolean().optional(),
      redCardSuspensionMatches: z.number().int().optional(),

      // 4. Treinos
      trainingEnabled: z.boolean().optional(),
      trainingProgressBy: z
        .enum(["closed_round", "calendar_week"])
        .optional(),
      trainingAllowStats: z.boolean().optional(),
      trainingAllowSpecialSkills: z.boolean().optional(),
      trainingDurationMultiplier: z.enum(["0.5", "1", "2"]).optional(),
      trainingClubSlotLimit: z.number().int().min(1).max(32).nullable().optional(),

      // 5. Propostas e Listagem
      auctionOpenerRole: z
        .enum([
          "admin_only",
          "members_with_approval",
          "members_without_approval",
        ])
        .optional(),
      directProposalsEnabled: z.boolean().optional(),
      directProposalApprovalMode: z
        .enum(["admin_or_moderator_after_accept", "auto_on_accept"])
        .optional(),
      directProposalResponseHours: z.number().int().optional(),
      allowCounterProposals: z.boolean().optional(),
      allowPlayerSwaps: z.boolean().optional(),
      minTransferPriceMode: z
        .enum(["none", "fixed_amount", "ovr_reference_pct"])
        .optional(),
      minTransferPriceFixedAmount: z.number().int().optional(),
      minTransferPriceOvrPct: z.number().int().optional(),

      // 5. Janelas
      windowRegime: z
        .enum(["always_open", "fixed_windows", "closed"])
        .optional(),
      transferWindows: z.array(transferWindowItemSchema).optional(),
      windowAppliesToDirectProposals: z.boolean().optional(),
      windowAppliesToAuctions: z.boolean().optional(),
      emergencyWindowEnabled: z.boolean().optional(),
      windowTransferLimitsEnabled: z.boolean().optional(),
      maxIncomingPerWindow: z.number().int().min(0).max(32).optional(),
      maxOutgoingPerWindow: z.number().int().min(0).max(32).optional(),

      // 6. Leilões (padrões)
      auctionDefaultDurationHours: z.number().int().optional(),
      auctionMinIncrementMode: z
        .enum(["fixed_amount", "percentage"])
        .optional(),
      auctionMinIncrementFixedAmount: z.number().int().optional(),
      auctionMinIncrementPct: z.number().int().optional(),
      auctionHiddenReserveEnabled: z.boolean().optional(),
      auctionAntiSnipingEnabled: z.boolean().optional(),
      auctionAntiSnipingWindowMinutes: z.number().int().optional(),
      auctionAntiSnipingExtensionMinutes: z.number().int().optional(),

      // 7. Empréstimos e Cláusula
      loansEnabled: z.boolean().optional(),
      loanMaxDurationRounds: z.number().int().optional(),
      loanOriginCanRecall: z.boolean().optional(),
      releaseClauseEnabled: z.boolean().optional(),
      releaseClauseMandatory: z.boolean().optional(),
    })
    .optional(),
});

function getDefaultCompetitions(): OperationCompetitionContext[] {
  const leagues: OperationCompetitionContext[] = INITIAL_LEAGUES.map(
    (league) => ({
      id: league.id,
      name: league.name,
      kind: "league",
      color: league.color,
      hasKnockout: league.leagueFormat === "points_knockout",
      roundDateModel: league.roundDateModel,
      roundDurationDays: league.roundDurationDays,
      roundsCount: calculateTotalRounds(league.clubsCount, league.format),
      hasYellowCardTiebreaker: league.tiebreakers.some(
        (item) => item.id === "yellow_cards",
      ),
      hasRedCardTiebreaker: league.tiebreakers.some(
        (item) => item.id === "red_cards",
      ),
    }),
  );

  const cups: OperationCompetitionContext[] = INITIAL_CUPS.map((cup) => {
    const hasPointsStage = cup.cupFormat !== "knockout";
    return {
      id: cup.id,
      name: cup.name,
      kind: "cup",
      color: cup.color,
      hasKnockout: true,
      roundDateModel: cup.roundDateModel,
      roundDurationDays: cup.roundDurationDays,
      roundsCount: null,
      hasYellowCardTiebreaker:
        hasPointsStage &&
        cup.tiebreakers.some((item) => item.id === "yellow_cards"),
      hasRedCardTiebreaker:
        hasPointsStage &&
        cup.tiebreakers.some((item) => item.id === "red_cards"),
    };
  });

  return [...leagues, ...cups];
}

function getDefaultFinancesContext(): OperationFinancesContext {
  return {
    currencySymbol: "€",
    topScorerPrizeEnabled: false,
    fairPlayPrizeEnabled: false,
    ovrReferenceValueEnabled: false,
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

function reconcileTransferWindows(
  windows: TransferWindowItem[],
  competitions: readonly OperationCompetitionContext[],
): TransferWindowItem[] {
  const validIds = new Set(competitions.map((c) => c.id));
  const fallbackId = competitions[0]?.id ?? "none";

  return windows.map((win) => ({
    ...win,
    openCompetitionId:
      win.openCompetitionId !== "none" && validIds.has(win.openCompetitionId)
        ? win.openCompetitionId
        : win.openType === "competition_round"
          ? fallbackId
          : "none",
    closeCompetitionId:
      win.closeCompetitionId !== "none" && validIds.has(win.closeCompetitionId)
        ? win.closeCompetitionId
        : win.closeType === "competition_round"
          ? fallbackId
          : "none",
  }));
}

type OperationsWizardState = {
  competitions: OperationCompetitionContext[];
  finances: OperationFinancesContext;
  config: OperationsConfig;
  autoPromotedDetailNote: string | null;
  autoExpireAdjustedNote: string | null;
  draftSaved: boolean;
  submitError: string | null;
};

type OperationsWizardAction =
  | {
      type: "HYDRATE";
      competitions: OperationCompetitionContext[];
      finances: OperationFinancesContext;
      loansEnabledOverride?: boolean;
      configPatch?: Partial<OperationsConfig>;
      hasSavedDraft: boolean;
    }
  | { type: "UPDATE_CONFIG"; patch: Partial<OperationsConfig> }
  | { type: "TOGGLE_YELLOW_SUSPENSION"; enabled: boolean }
  | { type: "TOGGLE_RED_SUSPENSION"; enabled: boolean }
  | { type: "ADD_TRANSFER_WINDOW"; window: TransferWindowItem }
  | {
      type: "UPDATE_TRANSFER_WINDOW";
      windowId: string;
      patch: Partial<Omit<TransferWindowItem, "id">>;
    }
  | { type: "REMOVE_TRANSFER_WINDOW"; windowId: string }
  | { type: "APPLY_QUICK_FIX"; fix: OperationQuickFixAction; nextWindowId: string }
  | { type: "DISMISS_AUTO_DETAIL_NOTE" }
  | { type: "DISMISS_AUTO_EXPIRE_NOTE" }
  | { type: "MARK_SAVED" }
  | { type: "SET_SUBMIT_ERROR"; message: string | null };

function createInitialState(): OperationsWizardState {
  const competitions = getDefaultCompetitions();
  return {
    competitions,
    finances: getDefaultFinancesContext(),
    config: createInitialOperationsConfig(competitions[0]?.id),
    autoPromotedDetailNote: null,
    autoExpireAdjustedNote: null,
    draftSaved: false,
    submitError: null,
  };
}

function operationsWizardReducer(
  state: OperationsWizardState,
  action: OperationsWizardAction,
): OperationsWizardState {
  switch (action.type) {
    case "HYDRATE": {
      const mergedConfig: OperationsConfig = {
        ...state.config,
        ...action.configPatch,
      };
      if (typeof action.loansEnabledOverride === "boolean") {
        mergedConfig.loansEnabled = action.loansEnabledOverride;
      }
      mergedConfig.transferWindows = reconcileTransferWindows(
        mergedConfig.transferWindows,
        action.competitions,
      );

      return {
        ...state,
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
      };

      const revertedAutoWo =
        action.patch.registerMode === "admin" &&
        nextConfig.expireAction === "auto_wo";

      if (revertedAutoWo) {
        nextConfig.expireAction = "notify_admin";
      }

      return {
        ...state,
        config: nextConfig,
        autoPromotedDetailNote:
          action.patch.resultDetailLevel !== undefined
            ? null
            : state.autoPromotedDetailNote,
        autoExpireAdjustedNote: revertedAutoWo
          ? "Ação ao expirar na Seção 2 foi ajustada automaticamente de W.O. duplo automático para Avisar o admin."
          : action.patch.expireAction !== undefined ||
              action.patch.registerMode !== undefined
            ? null
            : state.autoExpireAdjustedNote,
        draftSaved: false,
        submitError: null,
      };
    }

    case "TOGGLE_YELLOW_SUSPENSION": {
      const needsPromotion =
        action.enabled && state.config.resultDetailLevel !== "full_with_cards";
      return {
        ...state,
        config: {
          ...state.config,
          yellowCardSuspensionEnabled: action.enabled,
          resultDetailLevel: needsPromotion
            ? "full_with_cards"
            : state.config.resultDetailLevel,
        },
        autoPromotedDetailNote: needsPromotion
          ? "Detalhe do registro (Seção 1) ajustado automaticamente para Completo, com cartões para suportar suspensões por amarelos."
          : state.autoPromotedDetailNote,
        draftSaved: false,
        submitError: null,
      };
    }

    case "TOGGLE_RED_SUSPENSION": {
      const needsPromotion =
        action.enabled && state.config.resultDetailLevel !== "full_with_cards";
      return {
        ...state,
        config: {
          ...state.config,
          redCardSuspensionEnabled: action.enabled,
          resultDetailLevel: needsPromotion
            ? "full_with_cards"
            : state.config.resultDetailLevel,
        },
        autoPromotedDetailNote: needsPromotion
          ? "Detalhe do registro (Seção 1) ajustado automaticamente para Completo, com cartões para suportar suspensões por vermelho direto."
          : state.autoPromotedDetailNote,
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
            },
            autoPromotedDetailNote: null,
            draftSaved: false,
            submitError: null,
          };
        case "upgrade_detail_to_goals":
          return {
            ...state,
            config: {
              ...state.config,
              resultDetailLevel: "score_goals_assists",
            },
            autoPromotedDetailNote: null,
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
        case "add_default_transfer_window":
          return {
            ...state,
            config: {
              ...state.config,
              transferWindows: [
                ...state.config.transferWindows,
                createDefaultTransferWindow(action.nextWindowId, {
                  name: "Janela de Meio de Temporada",
                  competitionId: state.competitions[0]?.id,
                  openRound: 10,
                  closeRound: 15,
                }),
              ],
            },
            draftSaved: false,
            submitError: null,
          };
        case "enable_window_proposals_scope":
          return {
            ...state,
            config: {
              ...state.config,
              windowAppliesToDirectProposals: true,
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

  const firstFocusable = element.querySelector<HTMLElement>(
    'button:not(:disabled):not([tabindex="-1"]), input:not(:disabled):not([tabindex="-1"]), select:not(:disabled):not([tabindex="-1"]), textarea:not(:disabled):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])',
  );
  if (firstFocusable) {
    firstFocusable.focus({ preventScroll: true });
    return;
  }

  element.setAttribute("tabindex", "-1");
  element.focus({ preventScroll: true });
}

export function useOperationsWizard() {
  const router = useRouter();
  const [state, dispatch] = useReducer(
    operationsWizardReducer,
    undefined,
    createInitialState,
  );
  const nextWindowSeqRef = useRef(2);
  const hasHydratedRef = useRef(false);

  useEffect(() => {
    if (hasHydratedRef.current) return;
    hasHydratedRef.current = true;

    let competitions = getDefaultCompetitions();
    let finances = getDefaultFinancesContext();
    let loansEnabledOverride: boolean | undefined;
    let savedConfigPatch: Partial<OperationsConfig> | undefined;
    let hasSavedDraft = false;

    try {
      const rawStep2 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step2Competitions,
      );
      if (rawStep2) {
        const parsed = step2StorageSchema.safeParse(JSON.parse(rawStep2));
        if (parsed.success) {
          const parsedLeagues: OperationCompetitionContext[] = (
            parsed.data.leagues ?? []
          ).map((league) => ({
            id: league.id,
            name: league.name.trim() || `${league.divisionLevel}ª Divisão`,
            kind: "league",
            color: league.color,
            hasKnockout: league.leagueFormat === "points_knockout",
            roundDateModel: league.roundDateModel,
            roundDurationDays: league.roundDurationDays,
            roundsCount: calculateTotalRounds(league.clubsCount, league.format),
            hasYellowCardTiebreaker: league.tiebreakers.some(
              (item) => item.id === "yellow_cards",
            ),
            hasRedCardTiebreaker: league.tiebreakers.some(
              (item) => item.id === "red_cards",
            ),
          }));

          const parsedCups: OperationCompetitionContext[] = (
            parsed.data.cups ?? []
          ).map((cup, idx) => {
            const hasPointsStage = cup.cupFormat !== "knockout";
            return {
              id: cup.id,
              name: cup.name.trim() || `Copa ${idx + 1}`,
              kind: "cup",
              color: cup.color,
              hasKnockout: true,
              roundDateModel: cup.roundDateModel,
              roundDurationDays: cup.roundDurationDays,
              roundsCount: null,
              hasYellowCardTiebreaker:
                hasPointsStage &&
                cup.tiebreakers.some((item) => item.id === "yellow_cards"),
              hasRedCardTiebreaker:
                hasPointsStage &&
                cup.tiebreakers.some((item) => item.id === "red_cards"),
            };
          });

          if (parsedLeagues.length > 0 || parsedCups.length > 0) {
            competitions = [...parsedLeagues, ...parsedCups];
          }
        }
      }
    } catch {
      // Usa fallback padrão do Passo 02
    }

    try {
      const rawStep3 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step3Finances,
      );
      if (rawStep3) {
        const parsed = step3StorageSchema.safeParse(JSON.parse(rawStep3));
        if (parsed.success && parsed.data.config) {
          finances = {
            currencySymbol:
              parsed.data.config.currencySymbol?.trim() ||
              finances.currencySymbol,
            topScorerPrizeEnabled:
              parsed.data.config.topScorerPrizeEnabled ??
              finances.topScorerPrizeEnabled,
            fairPlayPrizeEnabled:
              parsed.data.config.fairPlayPrizeEnabled ??
              finances.fairPlayPrizeEnabled,
            ovrReferenceValueEnabled:
              parsed.data.config.ovrReferenceValueEnabled ??
              finances.ovrReferenceValueEnabled,
          };
        }
      }
    } catch {
      // Usa fallback padrão do Passo 03
    }

    try {
      const rawStep4 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step4Market,
      );
      if (rawStep4) {
        const parsed = persistedOperationsSchema.safeParse(
          JSON.parse(rawStep4),
        );
        if (parsed.success) {
          if (typeof parsed.data.loansEnabled === "boolean") {
            loansEnabledOverride = parsed.data.loansEnabled;
          }
          if (parsed.data.config) {
            savedConfigPatch = {
              ...parsed.data.config,
              // Regra: MKT-TRF-02 (ADR 0006) — multa rescisória desabilitada por ora
              releaseClauseEnabled: false,
              releaseClauseMandatory: false,
            };
            hasSavedDraft = true;
            if (parsed.data.config.transferWindows) {
              nextWindowSeqRef.current = extractMaxWindowSeq(
                parsed.data.config.transferWindows.map((w) => w.id),
                nextWindowSeqRef.current,
              );
            }
          }
        }
      }
    } catch {
      // Ignora rascunho corrompido
    }

    dispatch({
      type: "HYDRATE",
      competitions,
      finances,
      loansEnabledOverride,
      configPatch: savedConfigPatch,
      hasSavedDraft,
    });
  }, []);

  const validation = useMemo(
    () =>
      validateOperationsConfig({
        config: state.config,
        competitions: state.competitions,
        finances: state.finances,
      }),
    [state.config, state.competitions, state.finances],
  );

  const updateConfig = useCallback((patch: Partial<OperationsConfig>) => {
    dispatch({ type: "UPDATE_CONFIG", patch });

    if (typeof patch.loansEnabled === "boolean") {
      try {
        const rawExisting = window.sessionStorage.getItem(
          WIZARD_STORAGE_KEYS.step4Market,
        );
        let existingRecord: Record<string, unknown> = {};
        if (rawExisting) {
          const parsed: unknown = JSON.parse(rawExisting);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            existingRecord = parsed as Record<string, unknown>;
          }
        }
        const existingConfig =
          existingRecord.config &&
          typeof existingRecord.config === "object" &&
          !Array.isArray(existingRecord.config)
            ? {
                ...(existingRecord.config as Record<string, unknown>),
                loansEnabled: patch.loansEnabled,
              }
            : undefined;

        window.sessionStorage.setItem(
          WIZARD_STORAGE_KEYS.step4Market,
          JSON.stringify({
            ...existingRecord,
            loansEnabled: patch.loansEnabled,
            ...(existingConfig ? { config: existingConfig } : {}),
          }),
        );
      } catch {
        // Ignora indisponibilidade de sessionStorage
      }
    }
  }, []);

  const toggleYellowSuspension = useCallback((enabled: boolean) => {
    dispatch({ type: "TOGGLE_YELLOW_SUSPENSION", enabled });
  }, []);

  const toggleRedSuspension = useCallback((enabled: boolean) => {
    dispatch({ type: "TOGGLE_RED_SUSPENSION", enabled });
  }, []);

  const addTransferWindow = useCallback(() => {
    const seq = nextWindowSeqRef.current++;
    const defaultCompId = state.competitions[0]?.id;
    const count = state.config.transferWindows.length + 1;
    dispatch({
      type: "ADD_TRANSFER_WINDOW",
      window: createDefaultTransferWindow(`window-${seq}`, {
        name: count === 1 ? "Janela Principal" : `Janela ${count}`,
        competitionId: defaultCompId,
        openRound: 1,
        closeRound: 5,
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

  const applyQuickFix = useCallback((fix: OperationQuickFixAction) => {
    const nextWindowId = `window-${nextWindowSeqRef.current++}`;
    dispatch({ type: "APPLY_QUICK_FIX", fix, nextWindowId });
  }, []);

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

    try {
      const rawExisting = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step4Market,
      );
      let existingRecord: Record<string, unknown> = {};
      if (rawExisting) {
        const parsed: unknown = JSON.parse(rawExisting);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          existingRecord = parsed as Record<string, unknown>;
        }
      }

      window.sessionStorage.setItem(
        WIZARD_STORAGE_KEYS.step4Market,
        JSON.stringify({
          ...existingRecord,
          loansEnabled: state.config.loansEnabled,
          config: state.config,
        }),
      );
      dispatch({ type: "MARK_SAVED" });
      router.push(WIZARD_ROUTES.draft);
    } catch {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message:
          "Não foi possível salvar o rascunho operacional neste navegador.",
      });
    }
  }, [router, state.config, validation.isValid]);

  return {
    competitions: state.competitions,
    finances: state.finances,
    config: state.config,
    autoPromotedDetailNote: state.autoPromotedDetailNote,
    autoExpireAdjustedNote: state.autoExpireAdjustedNote,
    draftSaved: state.draftSaved,
    submitError: state.submitError,
    validation,
    updateConfig,
    toggleYellowSuspension,
    toggleRedSuspension,
    addTransferWindow,
    updateTransferWindow,
    removeTransferWindow,
    applyQuickFix,
    dismissAutoDetailNote,
    dismissAutoExpireNote,
    saveDraft,
  };
}
