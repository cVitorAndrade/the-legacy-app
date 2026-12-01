"use client";

import { useCallback, useEffect, useMemo, useReducer } from "react";
import { useRouter } from "next/navigation";
import {
  WIZARD_ROUTES,
  WIZARD_STORAGE_KEYS,
} from "../../_shared/wizard-steps";
import {
  validateCompetitions,
  type CompetitionTabKey,
} from "./competition-validation";
import {
  COMPETITION_PRESET_COLORS,
  createDefaultCup,
  createDefaultLeague,
  INITIAL_CUPS,
  INITIAL_LEAGUES,
  type CupConfig,
  type CupQualificationRule,
  type CupQualificationSourceType,
  type LeagueConfig,
} from "./types";

const MAX_DIVISIONS = 5;
const MAX_CUPS = 5;
const DRAFT_STORAGE_KEY = WIZARD_STORAGE_KEYS.step2Competitions;

type WizardState = {
  leagues: LeagueConfig[];
  cups: CupConfig[];
  openCompetitionIds: string[];
  activeTabs: Record<string, CompetitionTabKey>;
  nextLeagueSeq: number;
  nextCupSeq: number;
  nextRuleSeq: number;
  draftSaved: boolean;
  submitError: string | null;
};

type WizardAction =
  | {
      type: "HYDRATE_DRAFT";
      leagues: LeagueConfig[];
      cups: CupConfig[];
    }
  | { type: "UPDATE_LEAGUE"; leagueId: string; patch: Partial<LeagueConfig> }
  | { type: "ADD_LEAGUE" }
  | { type: "REMOVE_LEAGUE"; leagueId: string }
  | { type: "UPDATE_CUP"; cupId: string; patch: Partial<CupConfig> }
  | { type: "ADD_CUP" }
  | { type: "REMOVE_CUP"; cupId: string }
  | { type: "ADD_CUP_RULE"; cupId: string }
  | {
      type: "UPDATE_CUP_RULE";
      cupId: string;
      ruleId: string;
      patch: Partial<CupQualificationRule>;
    }
  | {
      type: "CHANGE_CUP_RULE_SOURCE_TYPE";
      cupId: string;
      ruleId: string;
      sourceType: CupQualificationSourceType;
    }
  | { type: "REMOVE_CUP_RULE"; cupId: string; ruleId: string }
  | { type: "SET_OPEN_COMPETITIONS"; openCompetitionIds: string[] }
  | {
      type: "OPEN_COMPETITION";
      competitionId: string;
      tab?: CompetitionTabKey;
    }
  | {
      type: "SET_ACTIVE_TAB";
      competitionId: string;
      tab: CompetitionTabKey;
    }
  | { type: "MARK_SAVED" }
  | { type: "SET_SUBMIT_ERROR"; message: string | null };

const INITIAL_STATE: WizardState = {
  leagues: INITIAL_LEAGUES,
  cups: INITIAL_CUPS,
  openCompetitionIds: [
    ...(INITIAL_LEAGUES[0] ? [INITIAL_LEAGUES[0].id] : []),
  ],
  activeTabs: {},
  nextLeagueSeq: INITIAL_LEAGUES.length + 1,
  nextCupSeq: INITIAL_CUPS.length + 1,
  nextRuleSeq: 10,
  draftSaved: false,
  submitError: null,
};

function extractMaxSeq(ids: string[], fallback: number): number {
  let max = fallback;
  for (const id of ids) {
    const match = /(\d+)$/.exec(id);
    if (match?.[1]) {
      max = Math.max(max, Number.parseInt(match[1], 10));
    }
  }
  return max + 1;
}

function isValidDraftPayload(
  raw: unknown,
): raw is { leagues: LeagueConfig[]; cups: CupConfig[] } {
  if (!raw || typeof raw !== "object") return false;
  const record = raw as Record<string, unknown>;
  if (!Array.isArray(record.leagues) || !Array.isArray(record.cups)) {
    return false;
  }
  if (record.leagues.length === 0) return false;
  return record.leagues.every(
    (item) =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as LeagueConfig).id === "string" &&
      typeof (item as LeagueConfig).clubsCount === "number" &&
      Array.isArray((item as LeagueConfig).tiebreakers),
  );
}

function competitionsWizardReducer(
  state: WizardState,
  action: WizardAction,
): WizardState {
  switch (action.type) {
    case "HYDRATE_DRAFT": {
      const allRuleIds = action.cups.flatMap((c) =>
        c.qualificationRules.map((r) => r.id),
      );
      return {
        ...state,
        leagues: action.leagues,
        cups: action.cups,
        openCompetitionIds: action.leagues[0] ? [action.leagues[0].id] : [],
        nextLeagueSeq: extractMaxSeq(
          action.leagues.map((l) => l.id),
          action.leagues.length,
        ),
        nextCupSeq: extractMaxSeq(
          action.cups.map((c) => c.id),
          action.cups.length,
        ),
        nextRuleSeq: extractMaxSeq(allRuleIds, 10),
        draftSaved: true,
        submitError: null,
      };
    }

    case "UPDATE_LEAGUE":
      return {
        ...state,
        draftSaved: false,
        submitError: null,
        leagues: state.leagues.map((league) =>
          league.id === action.leagueId
            ? { ...league, ...action.patch }
            : league,
        ),
      };

    case "ADD_LEAGUE": {
      if (state.leagues.length >= MAX_DIVISIONS) return state;

      const nextDivisionLevel = state.leagues.length + 1;
      const previousLowest = state.leagues[state.leagues.length - 1];
      const newLeagueId = `league-div-${state.nextLeagueSeq}`;

      const newLeague = createDefaultLeague(nextDivisionLevel, {
        id: newLeagueId,
        promotionSlots: 4,
        promotionDestinationId: previousLowest?.id ?? "none",
        relegationSlots: 0,
        relegationDestinationId: "none",
      });

      const updatedExisting = state.leagues.map((league, idx) => {
        if (
          idx === state.leagues.length - 1 &&
          league.relegationDestinationId === "none"
        ) {
          return {
            ...league,
            relegationSlots: league.relegationSlots || 4,
            relegationDestinationId: newLeague.id,
          };
        }
        return league;
      });

      return {
        ...state,
        draftSaved: false,
        submitError: null,
        leagues: [...updatedExisting, newLeague],
        openCompetitionIds: state.openCompetitionIds.includes(newLeague.id)
          ? state.openCompetitionIds
          : [...state.openCompetitionIds, newLeague.id],
        nextLeagueSeq: state.nextLeagueSeq + 1,
      };
    }

    case "REMOVE_LEAGUE": {
      if (state.leagues.length <= 1) return state;

      const remainingLeagues = state.leagues
        .filter((league) => league.id !== action.leagueId)
        .map((league, index) => {
          const newDivisionLevel = index + 1;
          const isNowTop = newDivisionLevel === 1;

          return {
            ...league,
            divisionLevel: newDivisionLevel,
            promotionSlots: isNowTop ? 0 : league.promotionSlots,
            promotionPlayoffSlots: isNowTop ? 0 : league.promotionPlayoffSlots,
            promotionDestinationId:
              isNowTop || league.promotionDestinationId === action.leagueId
                ? "none"
                : league.promotionDestinationId,
            relegationDestinationId:
              league.relegationDestinationId === action.leagueId
                ? "none"
                : league.relegationDestinationId,
            startReferenceCompetitionId:
              league.startReferenceCompetitionId === action.leagueId
                ? "none"
                : league.startReferenceCompetitionId,
          };
        });

      const cleanedCups = state.cups.map((cup) => ({
        ...cup,
        startReferenceCompetitionId:
          cup.startReferenceCompetitionId === action.leagueId
            ? "none"
            : cup.startReferenceCompetitionId,
        qualificationRules: cup.qualificationRules.map((rule) =>
          rule.sourceCompetitionId === action.leagueId
            ? { ...rule, sourceCompetitionId: "none" }
            : rule,
        ),
      }));

      return {
        ...state,
        draftSaved: false,
        submitError: null,
        leagues: remainingLeagues,
        cups: cleanedCups,
        openCompetitionIds: state.openCompetitionIds.filter(
          (id) => id !== action.leagueId,
        ),
      };
    }

    case "UPDATE_CUP":
      return {
        ...state,
        draftSaved: false,
        submitError: null,
        cups: state.cups.map((cup) =>
          cup.id === action.cupId ? { ...cup, ...action.patch } : cup,
        ),
      };

    case "ADD_CUP": {
      if (state.cups.length >= MAX_CUPS) return state;

      const cupIndex = state.cups.length + 1;
      const newCupId = `cup-${state.nextCupSeq}`;
      const topLeague = state.leagues[0];
      const presets = [
        {
          name: "Copa Nacional",
          acronym: "CPN",
          category: "main" as const,
          color: COMPETITION_PRESET_COLORS[1]?.hex ?? "#00e3fd",
          totalSlots: 32,
          cupFormat: "knockout" as const,
          leagueStageQualifiers: 8,
        },
        {
          name: "Copa da Liga",
          acronym: "CPL",
          category: "secondary" as const,
          color: COMPETITION_PRESET_COLORS[2]?.hex ?? "#ffe333",
          totalSlots: 16,
          cupFormat: "groups_knockout" as const,
          leagueStageQualifiers: 8,
        },
        {
          name: "Supercopa",
          acronym: "SUP",
          category: "supercup" as const,
          color: COMPETITION_PRESET_COLORS[4]?.hex ?? "#bf5af2",
          totalSlots: 4,
          cupFormat: "knockout" as const,
          leagueStageQualifiers: 2,
        },
        {
          name: "Torneio de Acesso",
          acronym: "TAC",
          category: "special" as const,
          color: COMPETITION_PRESET_COLORS[5]?.hex ?? "#ff6b00",
          totalSlots: 8,
          cupFormat: "league_knockout" as const,
          leagueStageQualifiers: 4,
        },
        {
          name: "Copa Especial",
          acronym: "CPE",
          category: "special" as const,
          color: COMPETITION_PRESET_COLORS[6]?.hex ?? "#2a8af6",
          totalSlots: 16,
          cupFormat: "knockout" as const,
          leagueStageQualifiers: 8,
        },
      ];
      const preset = presets[(cupIndex - 1) % presets.length] ?? {
        name: `Copa ${cupIndex}`,
        acronym: `CP${cupIndex}`,
        category: "secondary" as const,
        color: COMPETITION_PRESET_COLORS[1]?.hex ?? "#00e3fd",
        totalSlots: 16,
        cupFormat: "knockout" as const,
        leagueStageQualifiers: 8,
      };

      const defaultRules: CupQualificationRule[] = topLeague
        ? [
            {
              id: `qual-${state.nextRuleSeq}`,
              sourceType: "league_positions",
              sourceCompetitionId: topLeague.id,
              positionFrom: 1,
              slotsCount: Math.min(preset.totalSlots, topLeague.clubsCount),
              entryStage: "initial",
            },
          ]
        : [];

      const newCup = createDefaultCup({
        id: newCupId,
        name: preset.name,
        acronym: preset.acronym,
        category: preset.category,
        color: preset.color,
        totalSlots: preset.totalSlots,
        cupFormat: preset.cupFormat,
        leagueStageQualifiers: preset.leagueStageQualifiers,
        startReferenceCompetitionId: topLeague?.id ?? "none",
        qualificationRules: defaultRules,
      });

      return {
        ...state,
        draftSaved: false,
        submitError: null,
        cups: [...state.cups, newCup],
        openCompetitionIds: state.openCompetitionIds.includes(newCup.id)
          ? state.openCompetitionIds
          : [...state.openCompetitionIds, newCup.id],
        nextCupSeq: state.nextCupSeq + 1,
        nextRuleSeq: state.nextRuleSeq + 1,
      };
    }

    case "REMOVE_CUP": {
      const remainingCups = state.cups
        .filter((cup) => cup.id !== action.cupId)
        .map((cup) => ({
          ...cup,
          startReferenceCompetitionId:
            cup.startReferenceCompetitionId === action.cupId
              ? "none"
              : cup.startReferenceCompetitionId,
          qualificationRules: cup.qualificationRules.map((rule) =>
            rule.sourceCompetitionId === action.cupId
              ? { ...rule, sourceCompetitionId: "none" }
              : rule,
          ),
        }));

      const cleanedLeagues = state.leagues.map((league) => ({
        ...league,
        startReferenceCompetitionId:
          league.startReferenceCompetitionId === action.cupId
            ? "none"
            : league.startReferenceCompetitionId,
      }));

      return {
        ...state,
        draftSaved: false,
        submitError: null,
        leagues: cleanedLeagues,
        cups: remainingCups,
        openCompetitionIds: state.openCompetitionIds.filter(
          (id) => id !== action.cupId,
        ),
      };
    }

    case "ADD_CUP_RULE": {
      const defaultLeagueId = state.leagues[0]?.id ?? "none";
      const newRule: CupQualificationRule = {
        id: `qual-${state.nextRuleSeq}`,
        sourceType: "league_positions",
        sourceCompetitionId: defaultLeagueId,
        positionFrom: 1,
        slotsCount: 4,
        entryStage: "initial",
      };

      return {
        ...state,
        draftSaved: false,
        submitError: null,
        nextRuleSeq: state.nextRuleSeq + 1,
        cups: state.cups.map((cup) =>
          cup.id === action.cupId
            ? {
                ...cup,
                qualificationRules: [...cup.qualificationRules, newRule],
              }
            : cup,
        ),
      };
    }

    case "UPDATE_CUP_RULE":
      return {
        ...state,
        draftSaved: false,
        submitError: null,
        cups: state.cups.map((cup) =>
          cup.id === action.cupId
            ? {
                ...cup,
                qualificationRules: cup.qualificationRules.map((rule) =>
                  rule.id === action.ruleId
                    ? { ...rule, ...action.patch }
                    : rule,
                ),
              }
            : cup,
        ),
      };

    case "CHANGE_CUP_RULE_SOURCE_TYPE": {
      const otherCups = state.cups.filter((c) => c.id !== action.cupId);
      const defaultLeague = state.leagues[0];

      let nextPatch: Partial<CupQualificationRule>;
      if (
        action.sourceType === "league_positions" ||
        action.sourceType === "league_all"
      ) {
        nextPatch = {
          sourceType: action.sourceType,
          sourceCompetitionId: defaultLeague?.id ?? "none",
          positionFrom: 1,
          slotsCount:
            action.sourceType === "league_all"
              ? (defaultLeague?.clubsCount ?? 20)
              : Math.min(4, defaultLeague?.clubsCount ?? 4),
        };
      } else if (action.sourceType === "cup_champion") {
        nextPatch = {
          sourceType: action.sourceType,
          sourceCompetitionId: otherCups[0]?.id ?? "none",
          slotsCount: 1,
        };
      } else if (action.sourceType === "all_federation") {
        nextPatch = {
          sourceType: action.sourceType,
          sourceCompetitionId: "all",
          slotsCount: state.leagues.reduce((sum, l) => sum + l.clubsCount, 0),
        };
      } else {
        nextPatch = {
          sourceType: action.sourceType,
          sourceCompetitionId: "manual",
          slotsCount: 2,
        };
      }

      return {
        ...state,
        draftSaved: false,
        submitError: null,
        cups: state.cups.map((cup) =>
          cup.id === action.cupId
            ? {
                ...cup,
                qualificationRules: cup.qualificationRules.map((rule) =>
                  rule.id === action.ruleId
                    ? { ...rule, ...nextPatch }
                    : rule,
                ),
              }
            : cup,
        ),
      };
    }

    case "REMOVE_CUP_RULE":
      return {
        ...state,
        draftSaved: false,
        submitError: null,
        cups: state.cups.map((cup) =>
          cup.id === action.cupId
            ? {
                ...cup,
                qualificationRules: cup.qualificationRules.filter(
                  (rule) => rule.id !== action.ruleId,
                ),
              }
            : cup,
        ),
      };

    case "SET_OPEN_COMPETITIONS":
      return {
        ...state,
        openCompetitionIds: action.openCompetitionIds,
      };

    case "OPEN_COMPETITION":
      return {
        ...state,
        openCompetitionIds: state.openCompetitionIds.includes(
          action.competitionId,
        )
          ? state.openCompetitionIds
          : [...state.openCompetitionIds, action.competitionId],
        activeTabs: action.tab
          ? {
              ...state.activeTabs,
              [action.competitionId]: action.tab,
            }
          : state.activeTabs,
      };

    case "SET_ACTIVE_TAB":
      return {
        ...state,
        activeTabs: {
          ...state.activeTabs,
          [action.competitionId]: action.tab,
        },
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

export function useCompetitionsWizard() {
  const router = useRouter();
  const [state, dispatch] = useReducer(
    competitionsWizardReducer,
    INITIAL_STATE,
  );

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (!saved) return;
      const parsed: unknown = JSON.parse(saved);
      if (isValidDraftPayload(parsed)) {
        dispatch({
          type: "HYDRATE_DRAFT",
          leagues: parsed.leagues,
          cups: parsed.cups,
        });
      }
    } catch {
      // Ignora rascunho corrompido ou indisponível
    }
  }, []);

  const validation = useMemo(
    () => validateCompetitions(state.leagues, state.cups),
    [state.leagues, state.cups],
  );

  const canAddLeague = state.leagues.length < MAX_DIVISIONS;
  const canRemoveLeague = state.leagues.length > 1;
  const canAddCup = state.cups.length < MAX_CUPS;

  const updateLeague = useCallback(
    (leagueId: string, patch: Partial<LeagueConfig>) => {
      dispatch({ type: "UPDATE_LEAGUE", leagueId, patch });
    },
    [],
  );

  const addLeague = useCallback(() => dispatch({ type: "ADD_LEAGUE" }), []);
  const removeLeague = useCallback((leagueId: string) => {
    dispatch({ type: "REMOVE_LEAGUE", leagueId });
  }, []);

  const updateCup = useCallback((cupId: string, patch: Partial<CupConfig>) => {
    dispatch({ type: "UPDATE_CUP", cupId, patch });
  }, []);

  const addCup = useCallback(() => dispatch({ type: "ADD_CUP" }), []);
  const removeCup = useCallback((cupId: string) => {
    dispatch({ type: "REMOVE_CUP", cupId });
  }, []);

  const addCupRule = useCallback((cupId: string) => {
    dispatch({ type: "ADD_CUP_RULE", cupId });
  }, []);

  const updateCupRule = useCallback(
    (
      cupId: string,
      ruleId: string,
      patch: Partial<CupQualificationRule>,
    ) => {
      dispatch({ type: "UPDATE_CUP_RULE", cupId, ruleId, patch });
    },
    [],
  );

  const changeCupRuleSourceType = useCallback(
    (
      cupId: string,
      ruleId: string,
      sourceType: CupQualificationSourceType,
    ) => {
      dispatch({
        type: "CHANGE_CUP_RULE_SOURCE_TYPE",
        cupId,
        ruleId,
        sourceType,
      });
    },
    [],
  );

  const removeCupRule = useCallback((cupId: string, ruleId: string) => {
    dispatch({ type: "REMOVE_CUP_RULE", cupId, ruleId });
  }, []);

  const setOpenCompetitionIds = useCallback((openCompetitionIds: string[]) => {
    dispatch({ type: "SET_OPEN_COMPETITIONS", openCompetitionIds });
  }, []);

  const setActiveTab = useCallback(
    (competitionId: string, tab: CompetitionTabKey) => {
      dispatch({ type: "SET_ACTIVE_TAB", competitionId, tab });
    },
    [],
  );

  const focusCompetition = useCallback(
    (competitionId: string, tab?: CompetitionTabKey) => {
      dispatch({ type: "OPEN_COMPETITION", competitionId, tab });

      const element = document.getElementById(
        `competition-accordion-${competitionId}`,
      );
      if (!element) return;

      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      element.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });

      const trigger = element.querySelector<HTMLButtonElement>(
        '[data-competition-trigger="true"]',
      );
      trigger?.focus({ preventScroll: true });
    },
    [],
  );

  const continueToNextStep = useCallback(() => {
    if (!validation.isValid) {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message: "Corrija as pendências críticas antes de avançar.",
      });
      return;
    }

    try {
      window.sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ leagues: state.leagues, cups: state.cups }),
      );
      dispatch({ type: "MARK_SAVED" });
      router.push(WIZARD_ROUTES.finances);
    } catch {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message:
          "Não foi possível salvar o rascunho das competições neste navegador.",
      });
    }
  }, [router, state.leagues, state.cups, validation.isValid]);

  return {
    leagues: state.leagues,
    cups: state.cups,
    openCompetitionIds: state.openCompetitionIds,
    activeTabs: state.activeTabs,
    draftSaved: state.draftSaved,
    submitError: state.submitError,
    validation,
    canAddLeague,
    canRemoveLeague,
    canAddCup,
    maxDivisions: MAX_DIVISIONS,
    maxCups: MAX_CUPS,
    updateLeague,
    addLeague,
    removeLeague,
    updateCup,
    addCup,
    removeCup,
    addCupRule,
    updateCupRule,
    changeCupRuleSourceType,
    removeCupRule,
    setOpenCompetitionIds,
    setActiveTab,
    focusCompetition,
    continueToNextStep,
  };
}
