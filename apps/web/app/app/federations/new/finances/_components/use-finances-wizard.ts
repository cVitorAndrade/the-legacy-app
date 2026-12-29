"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  CURRENCY_SYMBOL_MAX_LENGTH,
  calculateLeagueMatchesPerClub,
  calculateLeagueTotalRounds,
  hasCupSemifinals,
  type TransferWindowRegime,
} from "@repo/contracts";
import {
  DEFAULT_FIXED_OPENING_BID,
  DEFAULT_OPENING_BID_OVR_PERCENT,
} from "@repo/draft-core";
import {
  EMPTY_OPT_CATALOG,
  type OptionFileCatalogResponse,
} from "../../../../../../lib/option-file.api";
import {
  selectDefaultCatalogClubIds,
  selectDefaultCatalogPlayerIds,
} from "../../_shared/default-player-pool";
import { createInitialCompetitionsForClubs } from "../../competitions/_components/types";
import { useActiveOptCatalog } from "../../_shared/use-active-opt-catalog";
import {
  WIZARD_ROUTES,
  WIZARD_STORAGE_KEYS,
} from "../../_shared/wizard-steps";
import {
  publishWizardStepStatus,
  readStep1SetupStorage,
  readStep2CompetitionsStorage,
  readStep3FinancesStorage,
  readStep4MarketStorage,
  readStep5DraftStorage,
  writeStep3FinancesStorage,
} from "../../_shared/wizard-storage-schemas";
import {
  INITIAL_OVERALL_RULES,
  INITIAL_POSITION_COUNTS,
} from "../../setup/_components/draft-setup-types";
import {
  CURRENCY_PRESETS,
  DEFAULT_PLATFORM_BUDGET,
  cloneDefaultOvrReferenceValueTiers,
  cloneDefaultOvrSalaryTiers,
  createDefaultCupPrizeConfig,
  createDefaultDivisionPositionPrizes,
  createInitialFinancesConfig,
  extractIndividualPrizeValues,
  extractMatchBonusValues,
  getDefaultDivisionBudget,
  type CompetitionIndividualPrizeOverride,
  type CompetitionMatchBonusOverride,
  type CupPrizeConfig,
  type CurrencyPresetId,
  type DivisionPositionPrizeTier,
  type FinanceSectionId,
  type FinancesConfig,
  type IndividualPrizeOverrideMode,
  type IndividualPrizeValues,
  type MatchBonusOverrideMode,
  type MatchBonusValues,
  type OvrReferenceValueTier,
  type OvrSalaryTier,
  type WizardClubContext,
  type WizardCupContext,
  type WizardDivisionContext,
} from "./finances-types";
import {
  clampDivisionPositionPrizesToClubCount,
  suggestNextOvrTierRange,
  suggestNextPositionPrizeRange,
  validateFinancesConfig,
  type FinanceOpeningAuctionContext,
  type FinanceOperationsContext,
} from "./finances-validation";

function getDefaultPoolPlayers(catalog: OptionFileCatalogResponse) {
  const defaultIds = new Set(selectDefaultCatalogPlayerIds(catalog.players));
  return catalog.players
    .filter((player) => defaultIds.has(player.id))
    .map((player) => ({
      id: player.id,
      position: player.position,
      overall: player.overall,
    }));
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

/**
 * Regra: CMP-DIV-01, T02-04, T02-05, T02-08 — Gera divisões e copas padrão consistentes
 * com os clubes selecionados no Passo 01, ordenadas por `divisionLevel ASC`.
 */
function buildDefaultCompetitionsForClubs(
  clubs: readonly WizardClubContext[],
): {
  divisions: WizardDivisionContext[];
  cups: WizardCupContext[];
} {
  const clubIds = clubs.map((c) => c.id);
  const generated = createInitialCompetitionsForClubs(clubIds);
  const divisions: WizardDivisionContext[] = [...generated.leagues]
    .sort((a, b) => a.divisionLevel - b.divisionLevel)
    .map((league) => ({
      id: league.id,
      name: league.name.trim() || `${league.divisionLevel}ª Divisão`,
      acronym: league.acronym,
      divisionLevel: league.divisionLevel,
      clubsCount: league.clubsCount,
      clubIds: [...league.clubIds],
      color: league.color,
      roundsCount: calculateLeagueTotalRounds(league.clubsCount, league.format),
      matchesPerClub: calculateLeagueMatchesPerClub(
        league.clubsCount,
        league.format,
      ),
      promotionSlots: league.promotionSlots,
      relegationSlots: league.relegationSlots,
      leagueFormat: league.leagueFormat,
      knockoutQualifiers: league.knockoutQualifiers,
    }));

  const cups: WizardCupContext[] = generated.cups.map((cup, idx) => ({
    id: cup.id,
    name: cup.name.trim() || `Copa ${idx + 1}`,
    acronym: cup.acronym,
    category: cup.category,
    color: cup.color,
    totalSlots: cup.totalSlots,
    cupFormat: cup.cupFormat,
    groupStageMatchFormat: cup.groupStageMatchFormat,
    groupsCount: cup.groupsCount,
    advancePerGroup: cup.advancePerGroup,
    leagueStageQualifiers: cup.leagueStageQualifiers,
    qualificationRules: cup.qualificationRules.map((rule) => ({
      entryStage: rule.entryStage,
      slotsCount: rule.slotsCount,
    })),
  }));

  return { divisions, cups };
}

function enrichClubsWithDivisions(
  clubs: readonly WizardClubContext[],
  divisions: readonly WizardDivisionContext[],
): WizardClubContext[] {
  const clubToDivision = new Map<string, WizardDivisionContext>();
  for (const division of divisions) {
    for (const clubId of division.clubIds ?? []) {
      if (!clubToDivision.has(clubId)) {
        clubToDivision.set(clubId, division);
      }
    }
  }

  // Fallback legado (T05-06): quando 2+ divisões vierem sem `clubIds` e nenhum clube tiver `divisionId`,
  // particiona deterministicamente por `clubsCount` em ordem `divisionLevel ASC`.
  if (
    divisions.length >= 2 &&
    clubToDivision.size === 0 &&
    clubs.every((club) => !club.divisionId)
  ) {
    let offset = 0;
    for (let i = 0; i < divisions.length; i++) {
      const division = divisions[i]!;
      const isLast = i === divisions.length - 1;
      const count = isLast
        ? Math.max(0, clubs.length - offset)
        : Math.max(0, Math.trunc(division.clubsCount));
      for (let j = 0; j < count && offset < clubs.length; j++, offset++) {
        const club = clubs[offset];
        if (club) {
          clubToDivision.set(club.id, division);
        }
      }
    }
  }

  return clubs.map((club) => {
    const div =
      clubToDivision.get(club.id) ??
      (divisions.length === 1 ? divisions[0] : undefined);
    if (!div) return club;
    return {
      ...club,
      divisionId: div.id,
      divisionName: div.name,
      divisionLevel: div.divisionLevel,
      divisionColor: div.color,
    };
  });
}

export type FinancesWizardState = {
  isHydrated: boolean;
  loansEnabled: boolean;
  marketWindowRegime: TransferWindowRegime;
  operationsContext: FinanceOperationsContext | undefined;
  openingAuctionContext: FinanceOpeningAuctionContext;
  divisions: WizardDivisionContext[];
  cups: WizardCupContext[];
  clubs: WizardClubContext[];
  squadSize: number;
  poolOveralls: number[];
  config: FinancesConfig;
  draftSaved: boolean;
  submitError: string | null;
};

export type FinancesWizardAction =
  | {
      type: "HYDRATE";
      divisions: WizardDivisionContext[];
      cups: WizardCupContext[];
      clubs: WizardClubContext[];
      squadSize: number;
      poolOveralls: number[];
      loansEnabled: boolean;
      marketWindowRegime: TransferWindowRegime;
      operationsContext?: FinanceOperationsContext;
      openingAuctionContext: FinanceOpeningAuctionContext;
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
      type: "SET_COMPETITION_INDIVIDUAL_PRIZE_MODE";
      competitionId: string;
      mode: IndividualPrizeOverrideMode;
    }
  | {
      type: "UPDATE_COMPETITION_INDIVIDUAL_PRIZE";
      competitionId: string;
      patch: Partial<IndividualPrizeValues>;
    }
  | {
      type: "COPY_GLOBAL_TO_COMPETITION_INDIVIDUAL_PRIZE";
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
  | { type: "CLAMP_DIVISION_POSITION_PRIZES"; divisionId: string }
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
  divisions: readonly WizardDivisionContext[],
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
  clubs: readonly WizardClubContext[],
  existing: Record<string, number>,
): Record<string, number> {
  const next: Record<string, number> = {};
  for (const club of clubs) {
    next[club.id] = existing[club.id] ?? DEFAULT_PLATFORM_BUDGET;
  }
  return next;
}

function mergeDivisionPositionPrizes(
  divisions: readonly WizardDivisionContext[],
  existing: Record<string, DivisionPositionPrizeTier[]>,
): Record<string, DivisionPositionPrizeTier[]> {
  const next: Record<string, DivisionPositionPrizeTier[]> = {};
  for (const division of divisions) {
    next[division.id] =
      existing[division.id] ?? createDefaultDivisionPositionPrizes(division);
  }
  return next;
}

/**
 * Regra: A08-08, T02-06 — Reconcilia prêmios por copa podando copas removidas
 * e limpando `semifinalistAmount: null` quando `!hasCupSemifinals(cup)`.
 */
function mergeCupPrizes(
  cups: readonly WizardCupContext[],
  existing: Record<string, CupPrizeConfig>,
): Record<string, CupPrizeConfig> {
  const next: Record<string, CupPrizeConfig> = {};
  for (const cup of cups) {
    const raw = existing[cup.id] ?? createDefaultCupPrizeConfig(cup);
    next[cup.id] = {
      ...raw,
      semifinalistAmount: hasCupSemifinals(cup) ? raw.semifinalistAmount : null,
    };
  }
  return next;
}

/**
 * Regra: A08-08, T04-02 — Poda chaves órfãs de mapas indexados por ID de competição
 * (`matchBonusOverridesByCompetition` e `individualPrizeOverridesByCompetition`).
 */
function pruneOverridesByActiveCompetitions<T>(
  divisions: readonly WizardDivisionContext[],
  cups: readonly WizardCupContext[],
  existing: Record<string, T>,
): Record<string, T> {
  const validIds = new Set<string>([
    ...divisions.map((d) => d.id),
    ...cups.map((c) => c.id),
  ]);
  const next: Record<string, T> = {};
  for (const [compId, value] of Object.entries(existing)) {
    if (validIds.has(compId)) {
      next[compId] = value;
    }
  }
  return next;
}

export function createInitialFinancesWizardState(
  initialCatalog: OptionFileCatalogResponse,
): FinancesWizardState {
  const rawClubs = getDefaultClubs(initialCatalog);
  const { divisions, cups } = buildDefaultCompetitionsForClubs(rawClubs);
  const clubs = enrichClubsWithDivisions(rawClubs, divisions);
  const poolPlayers = getDefaultPoolPlayers(initialCatalog);

  return {
    isHydrated: false,
    loansEnabled: true,
    marketWindowRegime: "always_open",
    operationsContext: undefined,
    openingAuctionContext: {
      draftMode: null,
      openingBidMode: "fixed",
      fixedOpeningBid: DEFAULT_FIXED_OPENING_BID,
      openingBidOvrPercent: DEFAULT_OPENING_BID_OVR_PERCENT,
      positionCounts: { ...INITIAL_POSITION_COUNTS },
      overallRules: INITIAL_OVERALL_RULES.map((rule) => ({
        id: rule.id,
        range: { ...rule.range },
        quantity: rule.quantity,
      })),
      preAllocatedPlayers: [],
      poolPlayers,
    },
    divisions,
    cups,
    clubs,
    squadSize: getDefaultSquadSize(),
    poolOveralls: poolPlayers.map((p) => p.overall),
    config: createInitialFinancesConfig(divisions, clubs, cups),
    draftSaved: false,
    submitError: null,
  };
}

export function financesWizardReducer(
  state: FinancesWizardState,
  action: FinancesWizardAction,
): FinancesWizardState {
  switch (action.type) {
    case "HYDRATE": {
      const sortedDivisions = [...action.divisions].sort(
        (a, b) => a.divisionLevel - b.divisionLevel,
      );
      const enrichedClubs = enrichClubsWithDivisions(
        action.clubs,
        sortedDivisions,
      );

      // Constrói defaults limpos a partir das divisões/clubes/copas reais hidratados,
      // sem herdar faixas dummy pré-catálogo (ex.: fallback de 16 clubes antes do OPT carregar).
      const baseConfig = createInitialFinancesConfig(
        sortedDivisions,
        enrichedClubs,
        action.cups,
      );
      const patch = action.configPatch;
      const nextSalariesEnabled =
        patch?.salariesEnabled ?? baseConfig.salariesEnabled;
      const nextSalaryCapEnabled = nextSalariesEnabled
        ? (patch?.salaryCapEnabled ?? baseConfig.salaryCapEnabled)
        : false;

      const mergedConfig: FinancesConfig = {
        ...baseConfig,
        ...patch,
        seasonRolloverMode: "accumulate",
        salaryBillingCycle: "per_closed_round",
        salariesEnabled: nextSalariesEnabled,
        salaryCapEnabled: nextSalaryCapEnabled,
        divisionBudgets: mergeDivisionBudgets(
          sortedDivisions,
          patch?.divisionBudgets ?? {},
        ),
        clubBudgets: mergeClubBudgets(enrichedClubs, patch?.clubBudgets ?? {}),
        positionPrizesByDivision: mergeDivisionPositionPrizes(
          sortedDivisions,
          patch?.positionPrizesByDivision ?? {},
        ),
        cupPrizesByCup: mergeCupPrizes(
          action.cups,
          patch?.cupPrizesByCup ?? {},
        ),
        matchBonusOverridesByCompetition: pruneOverridesByActiveCompetitions(
          sortedDivisions,
          action.cups,
          patch?.matchBonusOverridesByCompetition ?? {},
        ),
        individualPrizeOverridesByCompetition:
          pruneOverridesByActiveCompetitions(
            sortedDivisions,
            action.cups,
            patch?.individualPrizeOverridesByCompetition ?? {},
          ),
      };

      return {
        ...state,
        isHydrated: true,
        divisions: sortedDivisions,
        cups: action.cups,
        clubs: enrichedClubs,
        squadSize: action.squadSize,
        poolOveralls: action.poolOveralls,
        loansEnabled: action.loansEnabled,
        marketWindowRegime: action.marketWindowRegime,
        operationsContext: action.operationsContext,
        openingAuctionContext: action.openingAuctionContext,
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

    case "UPDATE_CONFIG": {
      const nextConfig: FinancesConfig = {
        ...state.config,
        ...action.patch,
        seasonRolloverMode: "accumulate",
        salaryBillingCycle: "per_closed_round",
      };
      // Regra: FIN-CAP-01 / DeployFinancesDto — desligar salários desativa automaticamente o teto salarial
      if (action.patch.salariesEnabled === false) {
        nextConfig.salaryCapEnabled = false;
      }
      // Regra: DeployCupPrizeConfigDto — limpa runnerUp/semifinalist zerados ao desligar premiação por copa
      if (action.patch.cupPrizesEnabled === false) {
        const cleanedCups: Record<string, CupPrizeConfig> = {};
        for (const [cupId, prize] of Object.entries(nextConfig.cupPrizesByCup)) {
          cleanedCups[cupId] = {
            ...prize,
            runnerUpAmount:
              prize.runnerUpAmount === 0 ? null : prize.runnerUpAmount,
            semifinalistAmount:
              prize.semifinalistAmount === 0 ? null : prize.semifinalistAmount,
          };
        }
        nextConfig.cupPrizesByCup = cleanedCups;
      }
      return {
        ...state,
        config: nextConfig,
        draftSaved: false,
        submitError: null,
      };
    }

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
      const cleaned = action.symbol.slice(0, CURRENCY_SYMBOL_MAX_LENGTH);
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
      const safeAmount = Math.trunc(action.amount);
      if (safeAmount <= 0) {
        return state;
      }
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

    case "SET_COMPETITION_INDIVIDUAL_PRIZE_MODE": {
      const existing =
        state.config.individualPrizeOverridesByCompetition[
          action.competitionId
        ];
      const baseValues = existing
        ? extractIndividualPrizeValues(existing)
        : extractIndividualPrizeValues(state.config);

      const nextOverride: CompetitionIndividualPrizeOverride = {
        ...baseValues,
        mode: action.mode,
      };

      return {
        ...state,
        config: {
          ...state.config,
          individualPrizeOverridesByCompetition: {
            ...state.config.individualPrizeOverridesByCompetition,
            [action.competitionId]: nextOverride,
          },
        },
        draftSaved: false,
        submitError: null,
      };
    }

    case "UPDATE_COMPETITION_INDIVIDUAL_PRIZE": {
      const existing =
        state.config.individualPrizeOverridesByCompetition[
          action.competitionId
        ];
      const baseValues = existing
        ? extractIndividualPrizeValues(existing)
        : extractIndividualPrizeValues(state.config);

      return {
        ...state,
        config: {
          ...state.config,
          individualPrizeOverridesByCompetition: {
            ...state.config.individualPrizeOverridesByCompetition,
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

    case "COPY_GLOBAL_TO_COMPETITION_INDIVIDUAL_PRIZE":
      return {
        ...state,
        config: {
          ...state.config,
          individualPrizeOverridesByCompetition: {
            ...state.config.individualPrizeOverridesByCompetition,
            [action.competitionId]: {
              ...extractIndividualPrizeValues(state.config),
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

    case "CLAMP_DIVISION_POSITION_PRIZES": {
      const division = state.divisions.find(
        (item) => item.id === action.divisionId,
      );
      if (!division) return state;
      const existing =
        state.config.positionPrizesByDivision[action.divisionId] ?? [];
      const clamped = clampDivisionPositionPrizesToClubCount(
        existing,
        division.clubsCount,
      );
      return {
        ...state,
        config: {
          ...state.config,
          positionPrizesByDivision: {
            ...state.config.positionPrizesByDivision,
            [action.divisionId]: clamped,
          },
        },
        draftSaved: false,
        submitError: null,
      };
    }

    case "UPDATE_CUP_PRIZE": {
      const cup = state.cups.find((item) => item.id === action.cupId);
      const fallbackCup = cup ?? {
        category: "secondary" as const,
        cupFormat: "knockout" as const,
        totalSlots: 16,
      };
      const existing =
        state.config.cupPrizesByCup[action.cupId] ??
        createDefaultCupPrizeConfig(fallbackCup);
      const nextPrize: CupPrizeConfig = {
        ...existing,
        ...action.patch,
      };
      if (cup && !hasCupSemifinals(cup)) {
        nextPrize.semifinalistAmount = null;
      }
      if (!nextPrize.enabled) {
        if (nextPrize.runnerUpAmount === 0) nextPrize.runnerUpAmount = null;
        if (nextPrize.semifinalistAmount === 0) {
          nextPrize.semifinalistAmount = null;
        }
      }
      return {
        ...state,
        config: {
          ...state.config,
          cupPrizesByCup: {
            ...state.config.cupPrizesByCup,
            [action.cupId]: nextPrize,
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

/**
 * Regra: A08-16, estados-de-interface — rola suavemente (respeitando `prefers-reduced-motion`)
 * e move o foco de teclado para o primeiro elemento focável da seção destino.
 */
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

  const firstInvalid = element.querySelector<HTMLElement>(
    '[aria-invalid="true"]:not(:disabled):not([tabindex="-1"])',
  );
  if (firstInvalid) {
    firstInvalid.focus({ preventScroll: true });
    return;
  }

  const firstFocusable = element.querySelector<HTMLElement>(
    'input:not(:disabled):not([tabindex="-1"]), select:not(:disabled):not([tabindex="-1"]), textarea:not(:disabled):not([tabindex="-1"]), button:not(:disabled):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])',
  );
  if (firstFocusable) {
    firstFocusable.focus({ preventScroll: true });
    return;
  }

  if (!element.hasAttribute("tabindex")) {
    element.setAttribute("tabindex", "-1");
  }
  element.focus({ preventScroll: true });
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
    createInitialFinancesWizardState,
  );
  const nextSeqRef = useRef(20);
  const hydratedSnapshotKeyRef = useRef<string | null>(null);

  const isCatalogReady =
    isSnapshotSettled && !isLoadingSnapshot && !snapshotLoadError;

  // 1. Hidratação segura pós-mount (aguarda catálogo pronto para não sobrescrever `.opt` customizado — A08-06)
  useEffect(() => {
    if (!isCatalogReady) return;
    const snapshotKey = catalog.snapshot?.id ?? "__empty__";
    if (hydratedSnapshotKeyRef.current === snapshotKey) return;
    hydratedSnapshotKeyRef.current = snapshotKey;

    let clubs = getDefaultClubs(catalog);
    let poolPlayers = getDefaultPoolPlayers(catalog);
    let positionCounts = { ...INITIAL_POSITION_COUNTS };
    let overallRules = INITIAL_OVERALL_RULES.map((rule) => ({
      id: rule.id,
      range: { ...rule.range },
      quantity: rule.quantity,
    }));
    let preAllocatedPlayers: NonNullable<
      FinanceOpeningAuctionContext["preAllocatedPlayers"]
    > = [];
    let squadSize = getDefaultSquadSize();

    const step1Data = readStep1SetupStorage();
    if (step1Data) {
      if (step1Data.selectedClubIds && step1Data.selectedClubIds.length > 0) {
        const selectedSet = new Set(step1Data.selectedClubIds);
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
        step1Data.selectedPlayerIds &&
        step1Data.selectedPlayerIds.length > 0
      ) {
        const playerSet = new Set(step1Data.selectedPlayerIds);
        const resolvedPlayers = catalog.players
          .filter((player) => playerSet.has(player.id))
          .map((player) => ({
            id: player.id,
            position: player.position,
            overall: player.overall,
          }));
        if (resolvedPlayers.length > 0) {
          poolPlayers = resolvedPlayers;
        }
      }

      if (step1Data.positionCounts) {
        positionCounts = { ...step1Data.positionCounts };
        squadSize =
          positionCounts.goalkeepers +
          positionCounts.defenders +
          positionCounts.midfielders +
          positionCounts.forwards;
      }

      if (step1Data.overallRules) {
        overallRules = step1Data.overallRules.map((rule) => ({
          id: rule.id,
          range: { ...rule.range },
          quantity: rule.quantity,
        }));
      }

      if (step1Data.preAllocatedPlayers) {
        preAllocatedPlayers = step1Data.preAllocatedPlayers.map((item) => ({
          playerId: item.playerId,
          allocatedClubId: item.allocatedClubId,
          positions: [...item.positions],
          overall: item.overall,
        }));
      }
    }

    let { divisions, cups } = buildDefaultCompetitionsForClubs(clubs);
    const step2Data = readStep2CompetitionsStorage();
    if (step2Data) {
      if (step2Data.leagues.length > 0) {
        divisions = [...step2Data.leagues]
          .sort((a, b) => a.divisionLevel - b.divisionLevel)
          .map((league) => ({
            id: league.id,
            name: league.name.trim() || `${league.divisionLevel}ª Divisão`,
            acronym: league.acronym,
            divisionLevel: league.divisionLevel,
            clubsCount: league.clubsCount,
            clubIds: [...league.clubIds],
            color: league.color,
            roundsCount: calculateLeagueTotalRounds(
              league.clubsCount,
              league.format,
            ),
            matchesPerClub: calculateLeagueMatchesPerClub(
              league.clubsCount,
              league.format,
            ),
            promotionSlots: league.promotionSlots,
            relegationSlots: league.relegationSlots,
            leagueFormat: league.leagueFormat,
            knockoutQualifiers: league.knockoutQualifiers,
          }));
      }
      cups = step2Data.cups.map((cup, idx) => ({
        id: cup.id,
        name: cup.name.trim() || `Copa ${idx + 1}`,
        acronym: cup.acronym,
        category: cup.category,
        color: cup.color,
        totalSlots: cup.totalSlots,
        cupFormat: cup.cupFormat,
        groupStageMatchFormat: cup.groupStageMatchFormat,
        groupsCount: cup.groupsCount,
        advancePerGroup: cup.advancePerGroup,
        leagueStageQualifiers: cup.leagueStageQualifiers,
        qualificationRules: cup.qualificationRules.map((rule) => ({
          entryStage: rule.entryStage,
          slotsCount: rule.slotsCount,
        })),
      }));
    }

    let loansEnabled = true;
    let marketWindowRegime: TransferWindowRegime = "always_open";
    let operationsContext: FinanceOperationsContext | undefined;

    const step4Data = readStep4MarketStorage();
    if (step4Data) {
      const resolvedLoans =
        step4Data.config?.loansEnabled ?? step4Data.loansEnabled;
      if (typeof resolvedLoans === "boolean") {
        loansEnabled = resolvedLoans;
      }
      if (step4Data.config?.windowRegime) {
        marketWindowRegime = step4Data.config.windowRegime;
      }
      if (
        step4Data.config?.resultDetailLevel ||
        step4Data.config?.playerRatingsMode
      ) {
        operationsContext = {
          resultDetailLevel: step4Data.config.resultDetailLevel,
          playerRatingsMode: step4Data.config.playerRatingsMode,
        };
      }
    }

    const step5Data = readStep5DraftStorage();
    const step5Config = step5Data?.config;
    const resolvedOpeningBidMode =
      step5Config?.openingBidMode ??
      (step5Config?.openingBidByOvrReference ? "ovr_reference_pct" : "fixed");

    const openingAuctionContext: FinanceOpeningAuctionContext = {
      draftMode: step5Config?.draftMode ?? null,
      openingBidMode: resolvedOpeningBidMode,
      fixedOpeningBid:
        step5Config?.fixedOpeningBid ?? DEFAULT_FIXED_OPENING_BID,
      openingBidOvrPercent:
        step5Config?.openingBidOvrPercent ?? DEFAULT_OPENING_BID_OVR_PERCENT,
      positionCounts,
      overallRules,
      preAllocatedPlayers,
      poolPlayers,
    };

    let savedConfigPatch: Partial<FinancesConfig> | undefined;
    let hasSavedDraft = false;

    const step3Data = readStep3FinancesStorage();
    if (step3Data?.config) {
      savedConfigPatch = step3Data.config as Partial<FinancesConfig>;
      hasSavedDraft = true;

      const allIds: string[] = [
        ...(step3Data.config.ovrSalaryTiers?.map((t) => t.id) ?? []),
        ...(step3Data.config.ovrReferenceValueTiers?.map((t) => t.id) ?? []),
        ...Object.values(
          step3Data.config.positionPrizesByDivision ?? {},
        ).flatMap((rows) => rows.map((row) => row.id)),
      ];
      nextSeqRef.current = extractMaxIdSuffix(allIds, nextSeqRef.current);
    }

    dispatch({
      type: "HYDRATE",
      divisions,
      cups,
      clubs,
      squadSize,
      poolOveralls: poolPlayers.map((p) => p.overall),
      loansEnabled,
      marketWindowRegime,
      operationsContext,
      openingAuctionContext,
      configPatch: savedConfigPatch,
      hasSavedDraft,
    });
  }, [catalog, isCatalogReady]);

  const effectiveLoansEnabled =
    state.marketWindowRegime !== "closed" && state.loansEnabled;

  // 2. Auto-save contínuo em sessionStorage via schema compartilhado (`A08-06`, `T05-06`)
  useEffect(() => {
    if (!state.isHydrated || !isCatalogReady) return;
    writeStep3FinancesStorage(state.config);
  }, [state.isHydrated, isCatalogReady, state.config]);

  const validation = useMemo(
    () =>
      validateFinancesConfig({
        config: state.config,
        divisions: state.divisions,
        clubs: state.clubs,
        cups: state.cups,
        loansEnabled: effectiveLoansEnabled,
        poolOveralls: state.poolOveralls,
        squadSize: state.squadSize,
        operationsContext: state.operationsContext,
        openingAuctionContext: state.openingAuctionContext,
      }),
    [
      state.config,
      state.divisions,
      state.clubs,
      state.cups,
      effectiveLoansEnabled,
      state.poolOveralls,
      state.squadSize,
      state.operationsContext,
      state.openingAuctionContext,
    ],
  );

  // 3. Publicação reativa de status para o WizardStepHeader (`T04-07`)
  useEffect(() => {
    if (!state.isHydrated || !isCatalogReady) return;
    publishWizardStepStatus(3, {
      isValid: validation.isValid,
      blockingErrorsCount: validation.errorCount,
      warningsCount: validation.warningCount,
    });
  }, [
    state.isHydrated,
    isCatalogReady,
    validation.isValid,
    validation.errorCount,
    validation.warningCount,
  ]);

  // Sincronização completa de `loansEnabled` no `step4Market` (raiz + `config.loansEnabled` — A08-06)
  const setLoansEnabled = useCallback(
    (loansEnabled: boolean) => {
      if (!isCatalogReady || !state.isHydrated) return;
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
        const existingConfig =
          existingRecord.config &&
          typeof existingRecord.config === "object" &&
          !Array.isArray(existingRecord.config)
            ? (existingRecord.config as Record<string, unknown>)
            : undefined;

        window.sessionStorage.setItem(
          WIZARD_STORAGE_KEYS.step4Market,
          JSON.stringify({
            ...existingRecord,
            loansEnabled,
            ...(existingConfig
              ? { config: { ...existingConfig, loansEnabled } }
              : {}),
          }),
        );
      } catch {
        // Ignora indisponibilidade de sessionStorage
      }
    },
    [isCatalogReady, state.isHydrated],
  );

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

  const setCompetitionIndividualPrizeMode = useCallback(
    (competitionId: string, mode: IndividualPrizeOverrideMode) => {
      dispatch({
        type: "SET_COMPETITION_INDIVIDUAL_PRIZE_MODE",
        competitionId,
        mode,
      });
    },
    [],
  );

  const updateCompetitionIndividualPrize = useCallback(
    (competitionId: string, patch: Partial<IndividualPrizeValues>) => {
      dispatch({
        type: "UPDATE_COMPETITION_INDIVIDUAL_PRIZE",
        competitionId,
        patch,
      });
    },
    [],
  );

  const copyGlobalToCompetitionIndividualPrize = useCallback(
    (competitionId: string) => {
      dispatch({
        type: "COPY_GLOBAL_TO_COMPETITION_INDIVIDUAL_PRIZE",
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

  const clampDivisionPositionPrizes = useCallback((divisionId: string) => {
    dispatch({ type: "CLAMP_DIVISION_POSITION_PRIZES", divisionId });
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
    if (!isCatalogReady || !state.isHydrated) {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message: snapshotLoadError
          ? "Resolva o erro de carregamento do catálogo OPT antes de avançar."
          : "Aguarde o carregamento do catálogo OPT antes de avançar.",
      });
      return;
    }

    if (!validation.isValid) {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message: "Corrija as pendências críticas antes de salvar.",
      });
      return;
    }

    const saved = writeStep3FinancesStorage(state.config);
    if (!saved) {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message:
          "Não foi possível salvar o rascunho financeiro neste navegador.",
      });
      return;
    }

    dispatch({ type: "MARK_SAVED" });
    router.push(WIZARD_ROUTES.market);
  }, [
    isCatalogReady,
    state.isHydrated,
    snapshotLoadError,
    router,
    state.config,
    validation.isValid,
  ]);

  return {
    isHydrated: state.isHydrated,
    isCatalogReady,
    isLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    loansEnabled: effectiveLoansEnabled,
    rawLoansEnabled: state.loansEnabled,
    marketWindowRegime: state.marketWindowRegime,
    operationsContext: state.operationsContext,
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
    setCompetitionIndividualPrizeMode,
    updateCompetitionIndividualPrize,
    copyGlobalToCompetitionIndividualPrize,
    addPositionPrizeRow,
    updatePositionPrizeRow,
    removePositionPrizeRow,
    resetDivisionPositionPrizes,
    clampDivisionPositionPrizes,
    updateCupPrize,
    resetCupPrize,
    addOvrReferenceTier,
    updateOvrReferenceTier,
    removeOvrReferenceTier,
    resetOvrReferenceTiers,
    saveDraft,
  };
}
