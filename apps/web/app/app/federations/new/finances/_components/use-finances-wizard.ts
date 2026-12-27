"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { useRouter } from "next/navigation";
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
  WIZARD_ROUTES,
  WIZARD_STORAGE_KEYS,
} from "../../_shared/wizard-steps";
import { INITIAL_POSITION_COUNTS } from "../../setup/_components/draft-setup-types";
import {
  INITIAL_CUPS,
  INITIAL_LEAGUES,
} from "../../competitions/_components/types";
import { calculateTotalRounds } from "../../competitions/_components/competition-validation";
import {
  CURRENCY_PRESETS,
  DEFAULT_PLATFORM_BUDGET,
  cloneDefaultOvrReferenceValueTiers,
  cloneDefaultOvrSalaryTiers,
  createDefaultCupPrizeConfig,
  createDefaultDivisionPositionPrizes,
  createInitialFinancesConfig,
  extractMatchBonusValues,
  getDefaultDivisionBudget,
  type CompetitionMatchBonusOverride,
  type CupPrizeConfig,
  type CurrencyPresetId,
  type DivisionPositionPrizeTier,
  type FinanceSectionId,
  type FinancesConfig,
  type MatchBonusOverrideMode,
  type MatchBonusValues,
  type OvrReferenceValueTier,
  type OvrSalaryTier,
  type WizardClubContext,
  type WizardCupContext,
  type WizardDivisionContext,
} from "./finances-types";
import {
  suggestNextOvrTierRange,
  suggestNextPositionPrizeRange,
  validateFinancesConfig,
} from "./finances-validation";

const step1StorageSchema = z.object({
  selectedClubIds: z.array(z.string()).optional(),
  selectedPlayerIds: z.array(z.string()).optional(),
  positionCounts: z
    .object({
      goalkeepers: z.number().int().min(1),
      defenders: z.number().int().min(1),
      midfielders: z.number().int().min(1),
      forwards: z.number().int().min(1),
    })
    .optional(),
});

const step2StorageSchema = z.object({
  leagues: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string(),
        acronym: z.string().default(""),
        divisionLevel: z.number().int().min(1),
        clubsCount: z.number().int().min(2),
        color: z.string().default("#9cff93"),
        format: z.enum(["single", "round_trip"]).default("round_trip"),
      }),
    )
    .optional(),
  cups: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string(),
        acronym: z.string().default(""),
        category: z
          .enum(["main", "secondary", "supercup", "special"])
          .default("secondary"),
        color: z.string().default("#00e3fd"),
        totalSlots: z.number().int().min(2).default(16),
        cupFormat: z
          .enum(["knockout", "groups_knockout", "league_knockout"])
          .default("knockout"),
      }),
    )
    .optional(),
});

const step4MarketStorageSchema = z.object({
  loansEnabled: z.boolean().optional(),
});

const matchBonusOverrideSchema = z.object({
  mode: z.enum(["inherit", "custom", "disabled"]),
  winBonusEnabled: z.boolean(),
  winBonusAmount: z.number().int().min(0),
  drawBonusEnabled: z.boolean(),
  drawBonusAmount: z.number().int().min(0),
  goalScoredBonusEnabled: z.boolean(),
  goalScoredBonusAmount: z.number().int().min(0),
  cleanSheetBonusEnabled: z.boolean(),
  cleanSheetBonusAmount: z.number().int().min(0),
  lossPenaltyEnabled: z.boolean(),
  lossPenaltyAmount: z.number().int().min(0),
});

const cupPrizeSchema = z.object({
  enabled: z.boolean(),
  championAmount: z.number().int().min(0),
  runnerUpAmount: z.number().int().min(0).nullable(),
  semifinalistAmount: z.number().int().min(0).nullable(),
});

const persistedFinancesSchema = z.object({
  config: z
    .object({
      budgetMode: z
        .enum(["platform_default", "single_value", "by_division", "by_club"])
        .optional(),
      singleBudget: z.number().int().min(0).optional(),
      divisionBudgets: z.record(z.string(), z.number().int().min(0)).optional(),
      clubBudgets: z.record(z.string(), z.number().int().min(0)).optional(),
      currencyPreset: z
        .enum(["EUR", "BRL", "USD", "GBP", "LC", "CUSTOM"])
        .optional(),
      currencySymbol: z.string().max(10).optional(),
      seasonRolloverMode: z.enum(["accumulate", "reset"]).optional(),
      seasonInjection: z.number().int().min(0).nullable().optional(),
      balanceCap: z.number().int().min(0).nullable().optional(),
      divisionMovementAdjustmentEnabled: z.boolean().optional(),
      promotionBonus: z.number().int().min(0).optional(),
      relegationPenalty: z.number().int().min(0).optional(),
      reserveBalanceOnBid: z.boolean().optional(),
      negativeBalanceMode: z.enum(["block", "allow_up_to_limit"]).optional(),
      negativeBalanceLimit: z.number().int().min(0).optional(),
      salariesEnabled: z.boolean().optional(),
      ovrSalaryTiers: z
        .array(
          z.object({
            id: z.string().min(1),
            minOverall: z.number().int(),
            maxOverall: z.number().int(),
            salaryPerRound: z.number().int().min(0),
          }),
        )
        .optional(),
      salaryBillingCycle: z
        .enum(["per_closed_round", "season_upfront"])
        .optional(),
      loanSalaryPayer: z.enum(["receiving_club", "origin_club"]).optional(),
      salaryCapEnabled: z.boolean().optional(),
      salaryCapAmount: z.number().int().min(0).optional(),
      salaryCapExceedAction: z
        .enum(["block_signings", "fine", "points_deduction"])
        .optional(),
      salaryCapFineAmount: z.number().int().min(0).optional(),
      salaryCapPointsDeduction: z.number().int().min(1).max(30).optional(),

      // 4. Bônus por partida
      winBonusEnabled: z.boolean().optional(),
      winBonusAmount: z.number().int().min(0).optional(),
      drawBonusEnabled: z.boolean().optional(),
      drawBonusAmount: z.number().int().min(0).optional(),
      goalScoredBonusEnabled: z.boolean().optional(),
      goalScoredBonusAmount: z.number().int().min(0).optional(),
      cleanSheetBonusEnabled: z.boolean().optional(),
      cleanSheetBonusAmount: z.number().int().min(0).optional(),
      lossPenaltyEnabled: z.boolean().optional(),
      lossPenaltyAmount: z.number().int().min(0).optional(),
      matchBonusAppliesTo: z
        .object({
          leagues: z.boolean(),
          cups: z.boolean(),
        })
        .optional(),
      matchBonusOverridesByCompetition: z
        .record(z.string(), matchBonusOverrideSchema)
        .optional(),

      // 5. Premiações de fim de temporada
      positionPrizesEnabled: z.boolean().optional(),
      positionPrizesByDivision: z
        .record(
          z.string(),
          z.array(
            z.object({
              id: z.string().min(1),
              positionFrom: z.number().int(),
              positionTo: z.number().int(),
              amount: z.number().int().min(0),
            }),
          ),
        )
        .optional(),
      cupPrizesEnabled: z.boolean().optional(),
      cupPrizesByCup: z.record(z.string(), cupPrizeSchema).optional(),
      topScorerPrizeEnabled: z.boolean().optional(),
      topScorerPrizeAmount: z.number().int().min(0).optional(),
      bestGoalkeeperPrizeEnabled: z.boolean().optional(),
      bestGoalkeeperPrizeAmount: z.number().int().min(0).optional(),
      fairPlayPrizeEnabled: z.boolean().optional(),
      fairPlayPrizeAmount: z.number().int().min(0).optional(),
      prizePayoutTiming: z
        .enum(["on_competition_end", "on_season_close"])
        .optional(),

      // 6. Controle
      balanceVisibility: z.enum(["public", "club_and_admins"]).optional(),
      manualAdminAdjustmentEnabled: z.boolean().optional(),
      unassignedClubBehavior: z.enum(["frozen_economy", "normal"]).optional(),

      // 7. Regras adicionais de economia
      marketPurchaseTaxEnabled: z.boolean().optional(),
      marketPurchaseTaxPct: z.number().int().min(0).max(50).optional(),
      playerReleaseRefundMode: z.enum(["none", "percentage"]).optional(),
      playerReleaseRefundPct: z.number().int().min(0).max(100).optional(),
      ovrReferenceValueEnabled: z.boolean().optional(),
      ovrReferenceValueTiers: z
        .array(
          z.object({
            id: z.string().min(1),
            minOverall: z.number().int(),
            maxOverall: z.number().int(),
            referenceValue: z.number().int().min(0),
          }),
        )
        .optional(),
      fixedRoundRevenueEnabled: z.boolean().optional(),
      fixedRoundRevenueAmount: z.number().int().min(0).optional(),
      negativeBalanceRoundFineEnabled: z.boolean().optional(),
      negativeBalanceRoundFineAmount: z.number().int().min(0).optional(),
      dynamicMarketValueEnabled: z.boolean().optional(),
      dynamicMarketVolatility: z
        .enum(["conservative", "moderate", "aggressive"])
        .optional(),
    })
    .optional(),
});

function getDefaultPoolOveralls(catalog: OptionFileCatalogResponse): number[] {
  const defaultIds = new Set(selectDefaultCatalogPlayerIds(catalog.players));
  return catalog.players
    .filter((player) => defaultIds.has(player.id))
    .map((player) => player.overall);
}

function getDefaultSquadSize(): number {
  return (
    INITIAL_POSITION_COUNTS.goalkeepers +
    INITIAL_POSITION_COUNTS.defenders +
    INITIAL_POSITION_COUNTS.midfielders +
    INITIAL_POSITION_COUNTS.forwards
  );
}

function getDefaultClubs(
  catalog: OptionFileCatalogResponse,
): WizardClubContext[] {
  const initialSet = new Set(selectDefaultCatalogClubIds(catalog.clubs));
  return catalog.clubs
    .filter((club) => initialSet.has(club.id))
    .map((club) => ({
      id: club.id,
      name: club.name,
      abbreviation: club.abbreviation,
      logoUrl: club.logoUrl,
    }));
}

function getDefaultDivisions(): WizardDivisionContext[] {
  return INITIAL_LEAGUES.map((league) => ({
    id: league.id,
    name: league.name,
    acronym: league.acronym,
    divisionLevel: league.divisionLevel,
    clubsCount: league.clubsCount,
    color: league.color,
    roundsCount: calculateTotalRounds(league.clubsCount, league.format),
  }));
}

function getDefaultCups(): WizardCupContext[] {
  return INITIAL_CUPS.map((cup) => ({
    id: cup.id,
    name: cup.name,
    acronym: cup.acronym,
    category: cup.category,
    color: cup.color,
    totalSlots: cup.totalSlots,
    cupFormat: cup.cupFormat,
  }));
}

type FinancesWizardState = {
  loansEnabled: boolean;
  divisions: WizardDivisionContext[];
  cups: WizardCupContext[];
  clubs: WizardClubContext[];
  squadSize: number;
  poolOveralls: number[];
  config: FinancesConfig;
  draftSaved: boolean;
  submitError: string | null;
};

type FinancesWizardAction =
  | {
      type: "HYDRATE";
      divisions: WizardDivisionContext[];
      cups: WizardCupContext[];
      clubs: WizardClubContext[];
      squadSize: number;
      poolOveralls: number[];
      loansEnabled: boolean;
      configPatch?: Partial<FinancesConfig>;
      hasSavedDraft: boolean;
    }
  | { type: "SET_LOANS_ENABLED"; loansEnabled: boolean }
  | { type: "UPDATE_CONFIG"; patch: Partial<FinancesConfig> }
  | { type: "SELECT_CURRENCY_PRESET"; preset: CurrencyPresetId }
  | { type: "SET_CURRENCY_SYMBOL"; symbol: string }
  | { type: "SET_DIVISION_BUDGET"; divisionId: string; amount: number }
  | { type: "SET_CLUB_BUDGET"; clubId: string; amount: number }
  | { type: "APPLY_BUDGET_TO_ALL_CLUBS"; amount: number }
  | { type: "ADD_OVR_TIER"; tier: OvrSalaryTier }
  | {
      type: "UPDATE_OVR_TIER";
      tierId: string;
      patch: Partial<Omit<OvrSalaryTier, "id">>;
    }
  | { type: "REMOVE_OVR_TIER"; tierId: string }
  | { type: "RESET_OVR_TIERS" }
  | {
      type: "SET_COMPETITION_MATCH_BONUS_MODE";
      competitionId: string;
      mode: MatchBonusOverrideMode;
    }
  | {
      type: "UPDATE_COMPETITION_MATCH_BONUS";
      competitionId: string;
      patch: Partial<MatchBonusValues>;
    }
  | {
      type: "COPY_GLOBAL_TO_COMPETITION_MATCH_BONUS";
      competitionId: string;
    }
  | {
      type: "ADD_POSITION_PRIZE_ROW";
      divisionId: string;
      row: DivisionPositionPrizeTier;
    }
  | {
      type: "UPDATE_POSITION_PRIZE_ROW";
      divisionId: string;
      rowId: string;
      patch: Partial<Omit<DivisionPositionPrizeTier, "id">>;
    }
  | { type: "REMOVE_POSITION_PRIZE_ROW"; divisionId: string; rowId: string }
  | { type: "RESET_DIVISION_POSITION_PRIZES"; divisionId: string }
  | {
      type: "UPDATE_CUP_PRIZE";
      cupId: string;
      patch: Partial<CupPrizeConfig>;
    }
  | { type: "RESET_CUP_PRIZE"; cupId: string }
  | { type: "ADD_OVR_REFERENCE_TIER"; tier: OvrReferenceValueTier }
  | {
      type: "UPDATE_OVR_REFERENCE_TIER";
      tierId: string;
      patch: Partial<Omit<OvrReferenceValueTier, "id">>;
    }
  | { type: "REMOVE_OVR_REFERENCE_TIER"; tierId: string }
  | { type: "RESET_OVR_REFERENCE_TIERS" }
  | { type: "MARK_SAVED" }
  | { type: "SET_SUBMIT_ERROR"; message: string | null };

function mergeDivisionBudgets(
  divisions: WizardDivisionContext[],
  existing: Record<string, number>,
): Record<string, number> {
  const next: Record<string, number> = {};
  for (const division of divisions) {
    next[division.id] =
      existing[division.id] ?? getDefaultDivisionBudget(division.divisionLevel);
  }
  return next;
}

function mergeClubBudgets(
  clubs: WizardClubContext[],
  existing: Record<string, number>,
): Record<string, number> {
  const next: Record<string, number> = {};
  for (const club of clubs) {
    next[club.id] = existing[club.id] ?? DEFAULT_PLATFORM_BUDGET;
  }
  return next;
}

function mergeDivisionPositionPrizes(
  divisions: WizardDivisionContext[],
  existing: Record<string, DivisionPositionPrizeTier[]>,
): Record<string, DivisionPositionPrizeTier[]> {
  const next: Record<string, DivisionPositionPrizeTier[]> = {};
  for (const division of divisions) {
    next[division.id] =
      existing[division.id] ?? createDefaultDivisionPositionPrizes(division);
  }
  return next;
}

function mergeCupPrizes(
  cups: WizardCupContext[],
  existing: Record<string, CupPrizeConfig>,
): Record<string, CupPrizeConfig> {
  const next: Record<string, CupPrizeConfig> = {};
  for (const cup of cups) {
    next[cup.id] = existing[cup.id] ?? createDefaultCupPrizeConfig(cup);
  }
  return next;
}

function createInitialState(
  initialCatalog: OptionFileCatalogResponse,
): FinancesWizardState {
  const divisions = getDefaultDivisions();
  const cups = getDefaultCups();
  const clubs = getDefaultClubs(initialCatalog);
  return {
    loansEnabled: true,
    divisions,
    cups,
    clubs,
    squadSize: getDefaultSquadSize(),
    poolOveralls: getDefaultPoolOveralls(initialCatalog),
    config: createInitialFinancesConfig(divisions, clubs, cups),
    draftSaved: false,
    submitError: null,
  };
}

function financesWizardReducer(
  state: FinancesWizardState,
  action: FinancesWizardAction,
): FinancesWizardState {
  switch (action.type) {
    case "HYDRATE": {
      const mergedConfig: FinancesConfig = {
        ...state.config,
        ...action.configPatch,
        divisionBudgets: mergeDivisionBudgets(action.divisions, {
          ...state.config.divisionBudgets,
          ...action.configPatch?.divisionBudgets,
        }),
        clubBudgets: mergeClubBudgets(action.clubs, {
          ...state.config.clubBudgets,
          ...action.configPatch?.clubBudgets,
        }),
        positionPrizesByDivision: mergeDivisionPositionPrizes(
          action.divisions,
          {
            ...state.config.positionPrizesByDivision,
            ...action.configPatch?.positionPrizesByDivision,
          },
        ),
        cupPrizesByCup: mergeCupPrizes(action.cups, {
          ...state.config.cupPrizesByCup,
          ...action.configPatch?.cupPrizesByCup,
        }),
        matchBonusOverridesByCompetition: {
          ...state.config.matchBonusOverridesByCompetition,
          ...action.configPatch?.matchBonusOverridesByCompetition,
        },
      };

      return {
        ...state,
        divisions: action.divisions,
        cups: action.cups,
        clubs: action.clubs,
        squadSize: action.squadSize,
        poolOveralls: action.poolOveralls,
        loansEnabled: action.loansEnabled,
        config: mergedConfig,
        draftSaved: action.hasSavedDraft,
        submitError: null,
      };
    }

    case "SET_LOANS_ENABLED":
      return {
        ...state,
        loansEnabled: action.loansEnabled,
        draftSaved: false,
        submitError: null,
      };

    case "UPDATE_CONFIG":
      return {
        ...state,
        config: {
          ...state.config,
          ...action.patch,
        },
        draftSaved: false,
        submitError: null,
      };

    case "SELECT_CURRENCY_PRESET": {
      if (action.preset === "CUSTOM") {
        return {
          ...state,
          config: {
            ...state.config,
            currencyPreset: "CUSTOM",
          },
          draftSaved: false,
          submitError: null,
        };
      }

      const preset = CURRENCY_PRESETS.find((item) => item.id === action.preset);
      return {
        ...state,
        config: {
          ...state.config,
          currencyPreset: action.preset,
          currencySymbol: preset?.symbol ?? state.config.currencySymbol,
        },
        draftSaved: false,
        submitError: null,
      };
    }

    case "SET_CURRENCY_SYMBOL": {
      const cleaned = action.symbol.slice(0, 10);
      const matchingPreset = CURRENCY_PRESETS.find(
        (item) => item.symbol === cleaned.trim(),
      );
      return {
        ...state,
        config: {
          ...state.config,
          currencySymbol: cleaned,
          currencyPreset: matchingPreset ? matchingPreset.id : "CUSTOM",
        },
        draftSaved: false,
        submitError: null,
      };
    }

    case "SET_DIVISION_BUDGET":
      return {
        ...state,
        config: {
          ...state.config,
          divisionBudgets: {
            ...state.config.divisionBudgets,
            [action.divisionId]: Math.max(0, Math.trunc(action.amount)),
          },
        },
        draftSaved: false,
        submitError: null,
      };

    case "SET_CLUB_BUDGET":
      return {
        ...state,
        config: {
          ...state.config,
          clubBudgets: {
            ...state.config.clubBudgets,
            [action.clubId]: Math.max(0, Math.trunc(action.amount)),
          },
        },
        draftSaved: false,
        submitError: null,
      };

    case "APPLY_BUDGET_TO_ALL_CLUBS": {
      const safeAmount = Math.max(0, Math.trunc(action.amount));
      const updatedClubBudgets: Record<string, number> = {};
      for (const club of state.clubs) {
        updatedClubBudgets[club.id] = safeAmount;
      }
      return {
        ...state,
        config: {
          ...state.config,
          clubBudgets: updatedClubBudgets,
        },
        draftSaved: false,
        submitError: null,
      };
    }

    case "ADD_OVR_TIER":
      return {
        ...state,
        config: {
          ...state.config,
          ovrSalaryTiers: [...state.config.ovrSalaryTiers, action.tier],
        },
        draftSaved: false,
        submitError: null,
      };

    case "UPDATE_OVR_TIER":
      return {
        ...state,
        config: {
          ...state.config,
          ovrSalaryTiers: state.config.ovrSalaryTiers.map((tier) =>
            tier.id === action.tierId ? { ...tier, ...action.patch } : tier,
          ),
        },
        draftSaved: false,
        submitError: null,
      };

    case "REMOVE_OVR_TIER":
      return {
        ...state,
        config: {
          ...state.config,
          ovrSalaryTiers: state.config.ovrSalaryTiers.filter(
            (tier) => tier.id !== action.tierId,
          ),
        },
        draftSaved: false,
        submitError: null,
      };

    case "RESET_OVR_TIERS":
      return {
        ...state,
        config: {
          ...state.config,
          ovrSalaryTiers: cloneDefaultOvrSalaryTiers(),
        },
        draftSaved: false,
        submitError: null,
      };

    case "SET_COMPETITION_MATCH_BONUS_MODE": {
      const existing =
        state.config.matchBonusOverridesByCompetition[action.competitionId];
      const baseValues = existing
        ? extractMatchBonusValues(existing)
        : extractMatchBonusValues(state.config);

      const nextOverride: CompetitionMatchBonusOverride = {
        ...baseValues,
        mode: action.mode,
      };

      return {
        ...state,
        config: {
          ...state.config,
          matchBonusOverridesByCompetition: {
            ...state.config.matchBonusOverridesByCompetition,
            [action.competitionId]: nextOverride,
          },
        },
        draftSaved: false,
        submitError: null,
      };
    }

    case "UPDATE_COMPETITION_MATCH_BONUS": {
      const existing =
        state.config.matchBonusOverridesByCompetition[action.competitionId];
      const baseValues = existing
        ? extractMatchBonusValues(existing)
        : extractMatchBonusValues(state.config);

      return {
        ...state,
        config: {
          ...state.config,
          matchBonusOverridesByCompetition: {
            ...state.config.matchBonusOverridesByCompetition,
            [action.competitionId]: {
              ...baseValues,
              ...action.patch,
              mode: "custom",
            },
          },
        },
        draftSaved: false,
        submitError: null,
      };
    }

    case "COPY_GLOBAL_TO_COMPETITION_MATCH_BONUS":
      return {
        ...state,
        config: {
          ...state.config,
          matchBonusOverridesByCompetition: {
            ...state.config.matchBonusOverridesByCompetition,
            [action.competitionId]: {
              ...extractMatchBonusValues(state.config),
              mode: "custom",
            },
          },
        },
        draftSaved: false,
        submitError: null,
      };

    case "ADD_POSITION_PRIZE_ROW": {
      const existing =
        state.config.positionPrizesByDivision[action.divisionId] ?? [];
      return {
        ...state,
        config: {
          ...state.config,
          positionPrizesByDivision: {
            ...state.config.positionPrizesByDivision,
            [action.divisionId]: [...existing, action.row],
          },
        },
        draftSaved: false,
        submitError: null,
      };
    }

    case "UPDATE_POSITION_PRIZE_ROW": {
      const existing =
        state.config.positionPrizesByDivision[action.divisionId] ?? [];
      return {
        ...state,
        config: {
          ...state.config,
          positionPrizesByDivision: {
            ...state.config.positionPrizesByDivision,
            [action.divisionId]: existing.map((row) =>
              row.id === action.rowId ? { ...row, ...action.patch } : row,
            ),
          },
        },
        draftSaved: false,
        submitError: null,
      };
    }

    case "REMOVE_POSITION_PRIZE_ROW": {
      const existing =
        state.config.positionPrizesByDivision[action.divisionId] ?? [];
      return {
        ...state,
        config: {
          ...state.config,
          positionPrizesByDivision: {
            ...state.config.positionPrizesByDivision,
            [action.divisionId]: existing.filter(
              (row) => row.id !== action.rowId,
            ),
          },
        },
        draftSaved: false,
        submitError: null,
      };
    }

    case "RESET_DIVISION_POSITION_PRIZES": {
      const division = state.divisions.find(
        (item) => item.id === action.divisionId,
      );
      if (!division) return state;
      return {
        ...state,
        config: {
          ...state.config,
          positionPrizesByDivision: {
            ...state.config.positionPrizesByDivision,
            [action.divisionId]: createDefaultDivisionPositionPrizes(division),
          },
        },
        draftSaved: false,
        submitError: null,
      };
    }

    case "UPDATE_CUP_PRIZE": {
      const cup = state.cups.find((item) => item.id === action.cupId);
      const existing =
        state.config.cupPrizesByCup[action.cupId] ??
        createDefaultCupPrizeConfig(
          cup ?? { category: "secondary", totalSlots: 16 },
        );
      return {
        ...state,
        config: {
          ...state.config,
          cupPrizesByCup: {
            ...state.config.cupPrizesByCup,
            [action.cupId]: {
              ...existing,
              ...action.patch,
            },
          },
        },
        draftSaved: false,
        submitError: null,
      };
    }

    case "RESET_CUP_PRIZE": {
      const cup = state.cups.find((item) => item.id === action.cupId);
      if (!cup) return state;
      return {
        ...state,
        config: {
          ...state.config,
          cupPrizesByCup: {
            ...state.config.cupPrizesByCup,
            [action.cupId]: createDefaultCupPrizeConfig(cup),
          },
        },
        draftSaved: false,
        submitError: null,
      };
    }

    case "ADD_OVR_REFERENCE_TIER":
      return {
        ...state,
        config: {
          ...state.config,
          ovrReferenceValueTiers: [
            ...state.config.ovrReferenceValueTiers,
            action.tier,
          ],
        },
        draftSaved: false,
        submitError: null,
      };

    case "UPDATE_OVR_REFERENCE_TIER":
      return {
        ...state,
        config: {
          ...state.config,
          ovrReferenceValueTiers: state.config.ovrReferenceValueTiers.map(
            (tier) =>
              tier.id === action.tierId ? { ...tier, ...action.patch } : tier,
          ),
        },
        draftSaved: false,
        submitError: null,
      };

    case "REMOVE_OVR_REFERENCE_TIER":
      return {
        ...state,
        config: {
          ...state.config,
          ovrReferenceValueTiers: state.config.ovrReferenceValueTiers.filter(
            (tier) => tier.id !== action.tierId,
          ),
        },
        draftSaved: false,
        submitError: null,
      };

    case "RESET_OVR_REFERENCE_TIERS":
      return {
        ...state,
        config: {
          ...state.config,
          ovrReferenceValueTiers: cloneDefaultOvrReferenceValueTiers(),
        },
        draftSaved: false,
        submitError: null,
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

export function scrollToFinanceSection(sectionId: FinanceSectionId) {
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

function extractMaxIdSuffix(ids: string[], fallback: number): number {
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

export function useFinancesWizard(initialCatalog?: OptionFileCatalogResponse) {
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
    financesWizardReducer,
    initialCatalog ?? catalog ?? EMPTY_OPT_CATALOG,
    createInitialState,
  );
  const nextSeqRef = useRef(20);
  const hydratedSnapshotKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isSnapshotSettled) return;
    const snapshotKey = catalog.snapshot?.id ?? "__empty__";
    if (hydratedSnapshotKeyRef.current === snapshotKey) return;
    hydratedSnapshotKeyRef.current = snapshotKey;

    let clubs = getDefaultClubs(catalog);
    let divisions = getDefaultDivisions();
    let cups = getDefaultCups();
    let squadSize = getDefaultSquadSize();
    let poolOveralls = getDefaultPoolOveralls(catalog);
    let loansEnabled = true;
    let savedConfigPatch: Partial<FinancesConfig> | undefined;
    let hasSavedDraft = false;

    try {
      const rawStep1 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step1Setup,
      );
      if (rawStep1) {
        const parsed = step1StorageSchema.safeParse(JSON.parse(rawStep1));
        if (parsed.success) {
          if (
            parsed.data.selectedClubIds &&
            parsed.data.selectedClubIds.length > 0
          ) {
            const selectedSet = new Set(parsed.data.selectedClubIds);
            const resolved = catalog.clubs
              .filter((club) => selectedSet.has(club.id))
              .map((club) => ({
                id: club.id,
                name: club.name,
                abbreviation: club.abbreviation,
                logoUrl: club.logoUrl,
              }));
            if (resolved.length > 0) {
              clubs = resolved;
            }
          }

          if (
            parsed.data.selectedPlayerIds &&
            parsed.data.selectedPlayerIds.length > 0
          ) {
            const playerSet = new Set(parsed.data.selectedPlayerIds);
            const resolvedOveralls = catalog.players
              .filter((player) => playerSet.has(player.id))
              .map((player) => player.overall);
            if (resolvedOveralls.length > 0) {
              poolOveralls = resolvedOveralls;
            }
          }

          if (parsed.data.positionCounts) {
            const pc = parsed.data.positionCounts;
            squadSize =
              pc.goalkeepers + pc.defenders + pc.midfielders + pc.forwards;
          }
        }
      }
    } catch {
      // Usa fallback padrão do Passo 01
    }

    try {
      const rawStep2 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step2Competitions,
      );
      if (rawStep2) {
        const parsed = step2StorageSchema.safeParse(JSON.parse(rawStep2));
        if (parsed.success) {
          if (parsed.data.leagues && parsed.data.leagues.length > 0) {
            divisions = parsed.data.leagues.map((league) => ({
              id: league.id,
              name: league.name.trim() || `${league.divisionLevel}ª Divisão`,
              acronym: league.acronym,
              divisionLevel: league.divisionLevel,
              clubsCount: league.clubsCount,
              color: league.color,
              roundsCount: calculateTotalRounds(
                league.clubsCount,
                league.format,
              ),
            }));
          }
          if (parsed.data.cups) {
            cups = parsed.data.cups.map((cup, idx) => ({
              id: cup.id,
              name: cup.name.trim() || `Copa ${idx + 1}`,
              acronym: cup.acronym,
              category: cup.category,
              color: cup.color,
              totalSlots: cup.totalSlots,
              cupFormat: cup.cupFormat,
            }));
          }
        }
      }
    } catch {
      // Usa fallback padrão do Passo 02
    }

    try {
      const rawStep4 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step4Market,
      );
      if (rawStep4) {
        const parsed = step4MarketStorageSchema.safeParse(JSON.parse(rawStep4));
        if (parsed.success && typeof parsed.data.loansEnabled === "boolean") {
          loansEnabled = parsed.data.loansEnabled;
        }
      }
    } catch {
      // Usa padrão de empréstimos ativos
    }

    try {
      const rawStep3 = window.sessionStorage.getItem(
        WIZARD_STORAGE_KEYS.step3Finances,
      );
      if (rawStep3) {
        const parsed = persistedFinancesSchema.safeParse(JSON.parse(rawStep3));
        if (parsed.success) {
          savedConfigPatch = parsed.data.config
            ? {
                ...parsed.data.config,
                // Regra: FIN-ROL-01 (ADR 0006) — normaliza rascunhos legados ("reset") para acumulação contínua
                seasonRolloverMode: "accumulate",
              }
            : undefined;
          hasSavedDraft = true;

          const allIds: string[] = [
            ...(parsed.data.config?.ovrSalaryTiers?.map((t) => t.id) ?? []),
            ...(parsed.data.config?.ovrReferenceValueTiers?.map((t) => t.id) ??
              []),
            ...Object.values(
              parsed.data.config?.positionPrizesByDivision ?? {},
            ).flatMap((rows) => rows.map((row) => row.id)),
          ];
          nextSeqRef.current = extractMaxIdSuffix(allIds, nextSeqRef.current);
        }
      }
    } catch {
      // Ignora rascunho corrompido
    }

    dispatch({
      type: "HYDRATE",
      divisions,
      cups,
      clubs,
      squadSize,
      poolOveralls,
      loansEnabled,
      configPatch: savedConfigPatch,
      hasSavedDraft,
    });
  }, [catalog, isSnapshotSettled]);

  const validation = useMemo(
    () =>
      validateFinancesConfig({
        config: state.config,
        divisions: state.divisions,
        clubs: state.clubs,
        cups: state.cups,
        loansEnabled: state.loansEnabled,
        poolOveralls: state.poolOveralls,
        squadSize: state.squadSize,
      }),
    [
      state.config,
      state.divisions,
      state.clubs,
      state.cups,
      state.loansEnabled,
      state.poolOveralls,
      state.squadSize,
    ],
  );

  const setLoansEnabled = useCallback((loansEnabled: boolean) => {
    dispatch({ type: "SET_LOANS_ENABLED", loansEnabled });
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
        JSON.stringify({ ...existingRecord, loansEnabled }),
      );
    } catch {
      // Ignora indisponibilidade de sessionStorage
    }
  }, []);

  const updateConfig = useCallback((patch: Partial<FinancesConfig>) => {
    dispatch({ type: "UPDATE_CONFIG", patch });
  }, []);

  const selectCurrencyPreset = useCallback((preset: CurrencyPresetId) => {
    dispatch({ type: "SELECT_CURRENCY_PRESET", preset });
  }, []);

  const setCurrencySymbol = useCallback((symbol: string) => {
    dispatch({ type: "SET_CURRENCY_SYMBOL", symbol });
  }, []);

  const setDivisionBudget = useCallback(
    (divisionId: string, amount: number) => {
      dispatch({ type: "SET_DIVISION_BUDGET", divisionId, amount });
    },
    [],
  );

  const setClubBudget = useCallback((clubId: string, amount: number) => {
    dispatch({ type: "SET_CLUB_BUDGET", clubId, amount });
  }, []);

  const applyBudgetToAllClubs = useCallback((amount: number) => {
    dispatch({ type: "APPLY_BUDGET_TO_ALL_CLUBS", amount });
  }, []);

  const addOvrTier = useCallback(() => {
    const suggested = suggestNextOvrTierRange(state.config.ovrSalaryTiers);
    const id = `ovr-tier-${nextSeqRef.current++}`;
    dispatch({
      type: "ADD_OVR_TIER",
      tier: {
        id,
        minOverall: suggested.minOverall,
        maxOverall: suggested.maxOverall,
        salaryPerRound: 50_000,
      },
    });
  }, [state.config.ovrSalaryTiers]);

  const updateOvrTier = useCallback(
    (tierId: string, patch: Partial<Omit<OvrSalaryTier, "id">>) => {
      dispatch({ type: "UPDATE_OVR_TIER", tierId, patch });
    },
    [],
  );

  const removeOvrTier = useCallback((tierId: string) => {
    dispatch({ type: "REMOVE_OVR_TIER", tierId });
  }, []);

  const resetOvrTiers = useCallback(() => {
    dispatch({ type: "RESET_OVR_TIERS" });
  }, []);

  const setCompetitionMatchBonusMode = useCallback(
    (competitionId: string, mode: MatchBonusOverrideMode) => {
      dispatch({
        type: "SET_COMPETITION_MATCH_BONUS_MODE",
        competitionId,
        mode,
      });
    },
    [],
  );

  const updateCompetitionMatchBonus = useCallback(
    (competitionId: string, patch: Partial<MatchBonusValues>) => {
      dispatch({
        type: "UPDATE_COMPETITION_MATCH_BONUS",
        competitionId,
        patch,
      });
    },
    [],
  );

  const copyGlobalToCompetitionMatchBonus = useCallback(
    (competitionId: string) => {
      dispatch({
        type: "COPY_GLOBAL_TO_COMPETITION_MATCH_BONUS",
        competitionId,
      });
    },
    [],
  );

  const addPositionPrizeRow = useCallback(
    (divisionId: string) => {
      const division = state.divisions.find((item) => item.id === divisionId);
      const existing = state.config.positionPrizesByDivision[divisionId] ?? [];
      const suggested = suggestNextPositionPrizeRange(
        existing,
        division?.clubsCount ?? 20,
      );
      const id = `pos-prize-${divisionId}-${nextSeqRef.current++}`;
      dispatch({
        type: "ADD_POSITION_PRIZE_ROW",
        divisionId,
        row: {
          id,
          positionFrom: suggested.positionFrom,
          positionTo: suggested.positionTo,
          amount: 1_500_000,
        },
      });
    },
    [state.config.positionPrizesByDivision, state.divisions],
  );

  const updatePositionPrizeRow = useCallback(
    (
      divisionId: string,
      rowId: string,
      patch: Partial<Omit<DivisionPositionPrizeTier, "id">>,
    ) => {
      dispatch({
        type: "UPDATE_POSITION_PRIZE_ROW",
        divisionId,
        rowId,
        patch,
      });
    },
    [],
  );

  const removePositionPrizeRow = useCallback(
    (divisionId: string, rowId: string) => {
      dispatch({ type: "REMOVE_POSITION_PRIZE_ROW", divisionId, rowId });
    },
    [],
  );

  const resetDivisionPositionPrizes = useCallback((divisionId: string) => {
    dispatch({ type: "RESET_DIVISION_POSITION_PRIZES", divisionId });
  }, []);

  const updateCupPrize = useCallback(
    (cupId: string, patch: Partial<CupPrizeConfig>) => {
      dispatch({ type: "UPDATE_CUP_PRIZE", cupId, patch });
    },
    [],
  );

  const resetCupPrize = useCallback((cupId: string) => {
    dispatch({ type: "RESET_CUP_PRIZE", cupId });
  }, []);

  const addOvrReferenceTier = useCallback(() => {
    const suggested = suggestNextOvrTierRange(
      state.config.ovrReferenceValueTiers,
    );
    const id = `ovr-ref-${nextSeqRef.current++}`;
    dispatch({
      type: "ADD_OVR_REFERENCE_TIER",
      tier: {
        id,
        minOverall: suggested.minOverall,
        maxOverall: suggested.maxOverall,
        referenceValue: 2_000_000,
      },
    });
  }, [state.config.ovrReferenceValueTiers]);

  const updateOvrReferenceTier = useCallback(
    (tierId: string, patch: Partial<Omit<OvrReferenceValueTier, "id">>) => {
      dispatch({ type: "UPDATE_OVR_REFERENCE_TIER", tierId, patch });
    },
    [],
  );

  const removeOvrReferenceTier = useCallback((tierId: string) => {
    dispatch({ type: "REMOVE_OVR_REFERENCE_TIER", tierId });
  }, []);

  const resetOvrReferenceTiers = useCallback(() => {
    dispatch({ type: "RESET_OVR_REFERENCE_TIERS" });
  }, []);

  const saveDraft = useCallback(() => {
    if (!validation.isValid) {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message: "Corrija as pendências críticas antes de salvar.",
      });
      return;
    }

    try {
      window.sessionStorage.setItem(
        WIZARD_STORAGE_KEYS.step3Finances,
        JSON.stringify({
          config: state.config,
        }),
      );
      dispatch({ type: "MARK_SAVED" });
      router.push(WIZARD_ROUTES.market);
    } catch {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message:
          "Não foi possível salvar o rascunho financeiro neste navegador.",
      });
    }
  }, [router, state.config, validation.isValid]);

  return {
    isLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    loansEnabled: state.loansEnabled,
    divisions: state.divisions,
    cups: state.cups,
    clubs: state.clubs,
    squadSize: state.squadSize,
    poolCount: state.poolOveralls.length,
    config: state.config,
    draftSaved: state.draftSaved,
    submitError: state.submitError,
    validation,
    setLoansEnabled,
    updateConfig,
    selectCurrencyPreset,
    setCurrencySymbol,
    setDivisionBudget,
    setClubBudget,
    applyBudgetToAllClubs,
    addOvrTier,
    updateOvrTier,
    removeOvrTier,
    resetOvrTiers,
    setCompetitionMatchBonusMode,
    updateCompetitionMatchBonus,
    copyGlobalToCompetitionMatchBonus,
    addPositionPrizeRow,
    updatePositionPrizeRow,
    removePositionPrizeRow,
    resetDivisionPositionPrizes,
    updateCupPrize,
    resetCupPrize,
    addOvrReferenceTier,
    updateOvrReferenceTier,
    removeOvrReferenceTier,
    resetOvrReferenceTiers,
    saveDraft,
  };
}
