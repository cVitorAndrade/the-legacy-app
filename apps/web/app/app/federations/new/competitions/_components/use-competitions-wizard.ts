"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_FEDERATION_TIMEZONE,
  MAX_CLUBS,
  MAX_CLUBS_PER_LEAGUE,
  MAX_CUPS,
  MAX_DIVISIONS,
  MAX_QUALIFICATION_RULES_PER_CUP,
  MIN_CLUBS,
  MIN_CLUBS_PER_LEAGUE,
  addDivisionToPyramid,
  calculateCupTotalCycles,
  calculateLeagueTotalCycles,
  computeDivisionBounds,
  computeEditableDivisionClubBounds,
  getEffectiveCupKnockoutSlots,
  isSingleCycleCompetition,
  moveClubBetweenDivisions,
  rebalancePyramidOnCountChange,
  removeDivisionFromPyramid,
  sliceFlatClubsByCounts,
  syncPyramidWithSelectedClubs,
} from "@repo/contracts";
import type { OptionFileCatalogResponse } from "../../../../../../lib/option-file.api";
import { selectDefaultCatalogClubIds } from "../../_shared/default-player-pool";
import { useActiveOptCatalog } from "../../_shared/use-active-opt-catalog";
import { WIZARD_ROUTES } from "../../_shared/wizard-steps";
import {
  publishWizardStepStatus,
  readStep1SetupStorage,
  readStep2CompetitionsStorage,
  writeStep2CompetitionsStorage,
} from "../../_shared/wizard-storage-schemas";
import {
  computeCupQualificationSummary,
  validateCompetitions,
  type CompetitionTabKey,
} from "./competition-validation";
import {
  COMPETITION_PRESET_COLORS,
  INITIAL_CUPS,
  INITIAL_LEAGUES,
  computeSafeMovementSlots,
  createDefaultCup,
  createDefaultLeague,
  createInitialCompetitionsForClubs,
  resolveSafeKnockoutQualifiers,
  type CupConfig,
  type CupQualificationRule,
  type CupQualificationSourceType,
  type LeagueConfig,
  type ScheduleSettings,
} from "./types";

export type CompetitionsWizardState = {
  isHydrated: boolean;
  persistedStep1ClubIds: string[] | null;
  syncedStep1ClubsKey: string | null;
  timezone: string;
  leagues: LeagueConfig[];
  cups: CupConfig[];
  hasPersistedDraft: boolean;
  hasManualDivisionsCustomization: boolean;
  hasManualInitialCupCustomization: boolean;
  openCompetitionIds: string[];
  activeTabs: Record<string, CompetitionTabKey>;
  nextLeagueSeq: number;
  nextCupSeq: number;
  nextRuleSeq: number;
  submitError: string | null;
};

export type CompetitionsWizardAction =
  | {
      type: "HYDRATE_DRAFT";
      timezone: string;
      leagues: LeagueConfig[];
      cups: CupConfig[];
      hasManualDivisionsCustomization: boolean;
      hasManualInitialCupCustomization: boolean;
      persistedStep1ClubIds?: string[] | null;
    }
  | {
      type: "MARK_HYDRATED";
      persistedStep1ClubIds: string[] | null;
    }
  | {
      type: "SYNC_WITH_STEP1_CLUBS";
      selectedClubIds: string[];
      forceInitialPyramid?: boolean;
    }
  | { type: "SET_TIMEZONE"; timezone: string }
  | { type: "UPDATE_LEAGUE"; leagueId: string; patch: Partial<LeagueConfig> }
  | { type: "ADD_LEAGUE" }
  | { type: "REMOVE_LEAGUE"; leagueId: string }
  | {
      type: "REORDER_LEAGUE";
      leagueId: string;
      direction: "up" | "down";
    }
  | {
      type: "MOVE_CLUB_BETWEEN_DIVISIONS";
      clubId: string;
      sourceLeagueId: string;
      targetLeagueId: string;
    }
  | {
      type: "SHUFFLE_DIVISION_CLUBS";
      random?: () => number;
    }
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
  | { type: "SET_SUBMIT_ERROR"; message: string | null };

export const INITIAL_COMPETITIONS_WIZARD_STATE: CompetitionsWizardState = {
  isHydrated: false,
  persistedStep1ClubIds: null,
  syncedStep1ClubsKey: null,
  timezone: DEFAULT_FEDERATION_TIMEZONE,
  leagues: INITIAL_LEAGUES,
  cups: INITIAL_CUPS,
  hasPersistedDraft: false,
  hasManualDivisionsCustomization: false,
  hasManualInitialCupCustomization: false,
  openCompetitionIds: [
    ...(INITIAL_LEAGUES[0] ? [INITIAL_LEAGUES[0].id] : []),
  ],
  activeTabs: {},
  nextLeagueSeq: INITIAL_LEAGUES.length + 1,
  nextCupSeq: INITIAL_CUPS.length + 1,
  nextRuleSeq: 10,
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

function generateUniqueIdentity(
  candidates: ReadonlyArray<{ name: string; acronym: string }>,
  existingNames: ReadonlySet<string>,
  existingAcronyms: ReadonlySet<string>,
  fallbackPrefix: { name: string; acronym: string },
): { name: string; acronym: string } {
  for (const candidate of candidates) {
    if (
      !existingNames.has(candidate.name.toLowerCase()) &&
      !existingAcronyms.has(candidate.acronym.toLowerCase())
    ) {
      return candidate;
    }
  }

  for (let suffix = 1; suffix <= 99; suffix += 1) {
    const name = `${fallbackPrefix.name} ${suffix}`;
    const acronym = `${fallbackPrefix.acronym}${suffix}`.slice(0, 10);
    if (
      !existingNames.has(name.toLowerCase()) &&
      !existingAcronyms.has(acronym.toLowerCase())
    ) {
      return { name, acronym };
    }
  }

  return {
    name: `${fallbackPrefix.name} Extra`,
    acronym: `${fallbackPrefix.acronym}X`.slice(0, 10),
  };
}

function collectUsedIdentities(
  leagues: readonly LeagueConfig[],
  cups: readonly CupConfig[],
) {
  const names = new Set<string>();
  const acronyms = new Set<string>();
  for (const l of leagues) {
    if (l.name.trim()) names.add(l.name.trim().toLowerCase());
    if (l.acronym.trim()) acronyms.add(l.acronym.trim().toLowerCase());
  }
  for (const c of cups) {
    if (c.name.trim()) names.add(c.name.trim().toLowerCase());
    if (c.acronym.trim()) acronyms.add(c.acronym.trim().toLowerCase());
  }
  return { names, acronyms };
}

function normalizeSchedulePatch<T extends ScheduleSettings>(
  current: T,
  patch: Partial<T>,
): T {
  const merged = { ...current, ...patch };
  if (merged.roundDateModel === "manual" || merged.roundDateModel === "none") {
    merged.autoOpenNextRound = false;
  }
  if (
    patch.startTrigger &&
    patch.startTrigger !== current.startTrigger &&
    patch.startTrigger === "after_competition" &&
    merged.startReferenceCompetitionIds.length === 0 &&
    current.startReferenceCompetitionId !== "none"
  ) {
    merged.startReferenceCompetitionIds = [current.startReferenceCompetitionId];
  }
  return merged;
}

function clampSingleLeagueInvariants(
  league: LeagueConfig,
  index: number,
  totalDivisions: number,
  allLeagues: readonly LeagueConfig[],
): LeagueConfig {
  const divisionLevel = index + 1;
  const isTop = divisionLevel === 1;
  const isBottom = divisionLevel === totalDivisions;
  const clubsCount = league.clubsCount;

  let promotionSlots = isTop
    ? 0
    : Math.min(Math.max(0, league.promotionSlots), Math.max(0, clubsCount - 1));
  let relegationSlots = isBottom
    ? 0
    : Math.min(
        Math.max(0, league.relegationSlots),
        Math.max(0, clubsCount - 1),
      );

  if (promotionSlots + relegationSlots >= clubsCount) {
    const maxAllowed = Math.max(0, clubsCount - 1);
    if (relegationSlots > maxAllowed - promotionSlots) {
      relegationSlots = Math.max(0, maxAllowed - promotionSlots);
    }
    if (promotionSlots > maxAllowed - relegationSlots) {
      promotionSlots = Math.max(0, maxAllowed - relegationSlots);
    }
  }

  let promotionDestinationId = league.promotionDestinationId;
  if (isTop || promotionSlots === 0) {
    promotionDestinationId = "none";
  } else {
    const validTarget = allLeagues.find(
      (candidate, cIdx) =>
        candidate.id === promotionDestinationId && cIdx < index,
    );
    if (!validTarget) {
      promotionDestinationId = allLeagues[index - 1]?.id ?? "none";
      if (promotionDestinationId === "none") promotionSlots = 0;
    }
  }

  let relegationDestinationId = league.relegationDestinationId;
  if (isBottom || relegationSlots === 0) {
    relegationDestinationId = "none";
  } else {
    const validTarget = allLeagues.find(
      (candidate, cIdx) =>
        candidate.id === relegationDestinationId && cIdx > index,
    );
    if (!validTarget) {
      relegationDestinationId = allLeagues[index + 1]?.id ?? "none";
      if (relegationDestinationId === "none") relegationSlots = 0;
    }
  }

  const knockoutQualifiers =
    league.knockoutQualifiers > clubsCount
      ? resolveSafeKnockoutQualifiers(clubsCount, league.knockoutQualifiers)
      : league.knockoutQualifiers;

  // Regra: CMP-FMT-01 (A05-06) — com 2 classificados (Final Direta), apenas knockoutFinalLegs define ida/volta
  const hasTwoLegs =
    knockoutQualifiers === 2
      ? league.knockoutFinalLegs === "two_legs"
      : league.knockoutLegs === "two_legs" ||
        league.knockoutFinalLegs === "two_legs";

  // Regra: CMP-CAL-02 (7C-2) — competição de ciclo único migra recurrent -> fixed e trava autoOpenNextRound = false
  const totalCycles = calculateLeagueTotalCycles({
    clubsCount,
    format: league.format,
    leagueFormat: league.leagueFormat,
    knockoutQualifiers,
    knockoutLegs: league.knockoutLegs,
    knockoutFinalLegs: league.knockoutFinalLegs,
  });
  const isSingleCycle = isSingleCycleCompetition(totalCycles);
  const roundDateModel =
    isSingleCycle && league.roundDateModel === "recurrent"
      ? ("fixed" as const)
      : league.roundDateModel;
  const autoOpenNextRound = isSingleCycle ? false : league.autoOpenNextRound;

  return {
    ...league,
    divisionLevel,
    promotionSlots,
    promotionDestinationId,
    relegationSlots,
    relegationDestinationId,
    knockoutQualifiers,
    knockoutAwayGoalsRule: hasTwoLegs ? league.knockoutAwayGoalsRule : false,
    knockoutThirdPlaceMatch:
      knockoutQualifiers >= 4 ? league.knockoutThirdPlaceMatch : false,
    roundDateModel,
    autoOpenNextRound,
  };
}

function reconcileAllLeagues(leagues: LeagueConfig[]): LeagueConfig[] {
  return leagues.map((league, idx) =>
    clampSingleLeagueInvariants(league, idx, leagues.length, leagues),
  );
}

function sanitizeCupFormatInvariants(
  cup: CupConfig,
  leagues: LeagueConfig[],
): CupConfig {
  const totalClubs = leagues.reduce((sum, l) => sum + l.clubsCount, 0);

  // Em knockout direto, knockout_bye não é permitido -> converte para initial (A06-04)
  const rules =
    cup.cupFormat === "knockout"
      ? cup.qualificationRules.map((rule) =>
          rule.entryStage === "knockout_bye"
            ? { ...rule, entryStage: "initial" as const }
            : rule,
        )
      : cup.qualificationRules;

  const byeSlots =
    cup.cupFormat === "knockout"
      ? 0
      : rules
          .filter((r) => r.entryStage === "knockout_bye")
          .reduce((sum, r) => sum + r.slotsCount, 0);
  const effectiveInitialSlots = Math.max(2, cup.totalSlots - byeSlots);

  const maxGroups = Math.max(2, Math.floor(effectiveInitialSlots / 2));
  const groupsCount = Math.min(Math.max(2, cup.groupsCount), maxGroups);
  const clubsPerGroup = Math.max(1, Math.floor(effectiveInitialSlots / groupsCount));
  const advancePerGroup = Math.min(
    Math.max(1, cup.advancePerGroup),
    Math.max(1, clubsPerGroup),
  );

  let leagueStageQualifiers = cup.leagueStageQualifiers;
  if (cup.cupFormat === "league_knockout") {
    if (leagueStageQualifiers > effectiveInitialSlots) {
      leagueStageQualifiers = resolveSafeKnockoutQualifiers(
        effectiveInitialSlots,
        leagueStageQualifiers,
      );
    }
    if (leagueStageQualifiers < 2) {
      leagueStageQualifiers = 2;
    }
  }

  let seedingMode = cup.seedingMode;
  if (
    cup.cupFormat === "groups_knockout" &&
    advancePerGroup === clubsPerGroup &&
    seedingMode === "random"
  ) {
    seedingMode = "seeded_ranking";
  }
  if (
    cup.cupFormat === "league_knockout" &&
    leagueStageQualifiers === effectiveInitialSlots &&
    seedingMode !== "seeded_ranking"
  ) {
    seedingMode = "seeded_ranking";
  }

  const effectiveKoSlots = getEffectiveCupKnockoutSlots({
    cupFormat: cup.cupFormat,
    totalSlots: cup.totalSlots,
    groupsCount,
    advancePerGroup,
    leagueStageQualifiers,
    byeSlots,
  });

  const isFinalOnly = effectiveKoSlots <= 2;
  const hasTwoLeggedMatch = isFinalOnly
    ? cup.finalLegs === "two_legs"
    : cup.knockoutLegs === "two_legs" || cup.finalLegs === "two_legs";

  const clampedTotalSlots =
    totalClubs >= MIN_CLUBS
      ? Math.min(Math.max(MIN_CLUBS, cup.totalSlots), MAX_CLUBS)
      : Math.max(MIN_CLUBS, cup.totalSlots);

  // Regra: CMP-CAL-02 (7C-2) — ao reduzir uma copa para 1 fase/jogo único, migra automaticamente recurrent -> fixed e trava autoOpenNextRound = false
  const totalCycles = calculateCupTotalCycles({
    cupFormat: cup.cupFormat,
    totalSlots: clampedTotalSlots,
    initialStageSlots: Math.max(0, clampedTotalSlots - byeSlots),
    groupsCount,
    advancePerGroup,
    groupStageMatchFormat: cup.groupStageMatchFormat,
    leagueStageQualifiers,
    byeSlots,
    knockoutLegs: cup.knockoutLegs,
    finalLegs: cup.finalLegs,
  });
  const isSingleCycle = isSingleCycleCompetition(totalCycles);
  const roundDateModel =
    isSingleCycle && cup.roundDateModel === "recurrent"
      ? ("fixed" as const)
      : cup.roundDateModel;
  const autoOpenNextRound = isSingleCycle ? false : cup.autoOpenNextRound;

  return {
    ...cup,
    totalSlots: clampedTotalSlots,
    groupsCount,
    advancePerGroup,
    leagueStageQualifiers,
    seedingMode,
    awayGoalsRule: hasTwoLeggedMatch ? cup.awayGoalsRule : false,
    thirdPlaceMatch: effectiveKoSlots >= 4 ? cup.thirdPlaceMatch : false,
    qualificationRules: rules,
    roundDateModel,
    autoOpenNextRound,
  };
}

/**
 * Regra: CMP-QLF-01 (A06-08, A06 #5)
 * Ressincroniza `rule.slotsCount` de `league_all` e `all_federation` com o total real de clubes,
 * e mantém a Copa Nacional default adaptada a `N` enquanto não for customizada manualmente.
 */
function syncCupsDynamicRuleSlots(
  cups: CupConfig[],
  leagues: LeagueConfig[],
  hasManualInitialCupCustomization: boolean,
): CupConfig[] {
  const totalClubs = leagues.reduce((sum, l) => sum + l.clubsCount, 0);
  const leagueCountById = new Map(leagues.map((l) => [l.id, l.clubsCount]));

  return cups.map((cup) => {
    const syncedRules = cup.qualificationRules.map((rule) => {
      if (rule.sourceType === "all_federation") {
        return {
          ...rule,
          positionFrom: 1,
          slotsCount: Math.max(1, totalClubs),
        };
      }
      if (rule.sourceType === "league_all") {
        const leagueCount = leagueCountById.get(rule.sourceCompetitionId);
        if (leagueCount !== undefined) {
          return {
            ...rule,
            positionFrom: 1,
            slotsCount: leagueCount,
          };
        }
      }
      return rule;
    });

    const isAutoSyncedDefaultNacional =
      !hasManualInitialCupCustomization &&
      cup.id === "cup-nacional" &&
      syncedRules.length === 1 &&
      syncedRules[0]?.sourceType === "all_federation";

    const nextCup: CupConfig = {
      ...cup,
      totalSlots: isAutoSyncedDefaultNacional
        ? Math.max(MIN_CLUBS, totalClubs)
        : cup.totalSlots,
      qualificationRules: syncedRules,
    };

    return sanitizeCupFormatInvariants(nextCup, leagues);
  });
}

function suggestNextRuleForCup(
  cup: CupConfig,
  leagues: LeagueConfig[],
  cups: CupConfig[],
  ruleId: string,
): CupQualificationRule {
  const summary = computeCupQualificationSummary(cup, leagues, cups);
  const remaining = Math.max(1, summary.remainingSlots || 4);

  // Tenta encontrar uma liga que ainda tenha posições livres não reivindicadas
  for (const league of leagues) {
    const usedPositions = new Set<number>();
    let coveredByAll = false;
    for (const rule of cup.qualificationRules) {
      if (
        rule.sourceType === "all_federation" ||
        (rule.sourceType === "league_all" &&
          rule.sourceCompetitionId === league.id)
      ) {
        coveredByAll = true;
        break;
      }
      if (
        rule.sourceType === "league_positions" &&
        rule.sourceCompetitionId === league.id
      ) {
        for (
          let p = rule.positionFrom;
          p < rule.positionFrom + rule.slotsCount;
          p += 1
        ) {
          usedPositions.add(p);
        }
      }
    }
    if (coveredByAll) continue;

    let firstFree = -1;
    for (let p = 1; p <= league.clubsCount; p += 1) {
      if (!usedPositions.has(p)) {
        firstFree = p;
        break;
      }
    }
    if (firstFree === -1) continue;

    let contiguousFree = 0;
    for (let p = firstFree; p <= league.clubsCount; p += 1) {
      if (usedPositions.has(p)) break;
      contiguousFree += 1;
    }

    if (contiguousFree > 0) {
      return {
        id: ruleId,
        sourceType: "league_positions",
        sourceCompetitionId: league.id,
        positionFrom: firstFree,
        slotsCount: Math.min(remaining, contiguousFree),
        entryStage: "initial",
      };
    }
  }

  return {
    id: ruleId,
    sourceType: "manual_invite",
    sourceCompetitionId: "manual",
    positionFrom: 1,
    slotsCount: Math.min(remaining, Math.max(1, cup.totalSlots)),
    entryStage: "initial",
  };
}

/**
 * Regra: CMP-DIV-01 (T05-06)
 * Preserva os tamanhos originais de um rascunho legado multi-divisão sem `clubIds`
 * ao fatiar `uniqueSelected` antes de sincronizar a pirâmide.
 */
function buildLegacySeedBuckets(
  leagues: LeagueConfig[],
  uniqueSelected: string[],
): string[][] {
  if (leagues.length === 0) return [];
  const legacyCounts = leagues.map((l) =>
    Math.max(MIN_CLUBS_PER_LEAGUE, Math.min(MAX_CLUBS_PER_LEAGUE, l.clubsCount)),
  );
  const legacySum = legacyCounts.reduce((acc, c) => acc + c, 0);

  if (legacySum === uniqueSelected.length) {
    return sliceFlatClubsByCounts(uniqueSelected, legacyCounts);
  }

  if (uniqueSelected.length > legacySum) {
    return sliceFlatClubsByCounts(
      uniqueSelected.slice(0, legacySum),
      legacyCounts,
    );
  }

  // Menos clubes que o rascunho legado: se comporta D divisões (>= D*2), distribui proporcionalmente
  if (uniqueSelected.length >= leagues.length * MIN_CLUBS_PER_LEAGUE) {
    const counts = legacyCounts.map(() => MIN_CLUBS_PER_LEAGUE);
    let remaining = uniqueSelected.length - leagues.length * MIN_CLUBS_PER_LEAGUE;
    const weights = legacyCounts.map((c) => Math.max(0, c - MIN_CLUBS_PER_LEAGUE));
    const totalWeight = weights.reduce((acc, w) => acc + w, 0);

    if (totalWeight > 0) {
      const additions = weights.map((w) =>
        Math.floor((remaining * w) / totalWeight),
      );
      for (let i = 0; i < counts.length; i += 1) {
        const cap = MAX_CLUBS_PER_LEAGUE - counts[i]!;
        const add = Math.min(cap, additions[i] ?? 0);
        counts[i]! += add;
        remaining -= add;
      }
    }

    let idx = 0;
    while (remaining > 0 && idx < counts.length * MAX_CLUBS_PER_LEAGUE) {
      const pos = idx % counts.length;
      if (counts[pos]! < MAX_CLUBS_PER_LEAGUE) {
        counts[pos]! += 1;
        remaining -= 1;
      }
      idx += 1;
    }

    return sliceFlatClubsByCounts(uniqueSelected, counts);
  }

  return leagues.map(() => []);
}

export function competitionsWizardReducer(
  state: CompetitionsWizardState,
  action: CompetitionsWizardAction,
): CompetitionsWizardState {
  switch (action.type) {
    case "MARK_HYDRATED":
      return {
        ...state,
        isHydrated: true,
        persistedStep1ClubIds: action.persistedStep1ClubIds,
      };

    case "HYDRATE_DRAFT": {
      const reconciledLeagues = reconcileAllLeagues(action.leagues);
      const syncedCups = syncCupsDynamicRuleSlots(
        action.cups,
        reconciledLeagues,
        action.hasManualInitialCupCustomization,
      );
      const allRuleIds = syncedCups.flatMap((c) =>
        c.qualificationRules.map((r) => r.id),
      );
      return {
        ...state,
        isHydrated: true,
        persistedStep1ClubIds:
          action.persistedStep1ClubIds !== undefined
            ? action.persistedStep1ClubIds
            : state.persistedStep1ClubIds,
        timezone: action.timezone,
        leagues: reconciledLeagues,
        cups: syncedCups,
        hasPersistedDraft: true,
        hasManualDivisionsCustomization: action.hasManualDivisionsCustomization,
        hasManualInitialCupCustomization:
          action.hasManualInitialCupCustomization,
        openCompetitionIds: reconciledLeagues[0]
          ? [reconciledLeagues[0].id]
          : [],
        nextLeagueSeq: extractMaxSeq(
          reconciledLeagues.map((l) => l.id),
          reconciledLeagues.length,
        ),
        nextCupSeq: extractMaxSeq(
          syncedCups.map((c) => c.id),
          syncedCups.length,
        ),
        nextRuleSeq: extractMaxSeq(allRuleIds, 10),
        submitError: null,
      };
    }

    case "SYNC_WITH_STEP1_CLUBS": {
      const uniqueSelected = Array.from(new Set(action.selectedClubIds)).slice(
        0,
        MAX_CLUBS,
      );
      if (uniqueSelected.length < MIN_CLUBS) {
        return state;
      }
      const nextClubsKey = uniqueSelected.join(",");

      // Se o usuário ainda não tinha rascunho salvo e não customizou divisões (ou pediu reset explícito),
      // aplica a inicialização adaptativa limpa (CMP-DIV-01).
      if (
        action.forceInitialPyramid ||
        (!state.hasPersistedDraft && !state.hasManualDivisionsCustomization)
      ) {
        const fresh = createInitialCompetitionsForClubs(uniqueSelected);
        const nextCups = state.hasManualInitialCupCustomization
          ? syncCupsDynamicRuleSlots(state.cups, fresh.leagues, true)
          : fresh.cups;

        return {
          ...state,
          syncedStep1ClubsKey: nextClubsKey,
          leagues: fresh.leagues,
          cups: nextCups,
          hasManualDivisionsCustomization: false,
          openCompetitionIds: fresh.leagues[0] ? [fresh.leagues[0].id] : [],
          nextLeagueSeq: extractMaxSeq(
            fresh.leagues.map((l) => l.id),
            fresh.leagues.length,
          ),
          nextCupSeq: extractMaxSeq(
            nextCups.map((c) => c.id),
            nextCups.length,
          ),
          submitError: null,
        };
      }

      // Se os clubIds atuais já conservam exatamente os mesmos clubes selecionados no Passo 01, evita churn
      const currentFlatIds = state.leagues.flatMap((l) => l.clubIds);
      if (
        currentFlatIds.length === uniqueSelected.length &&
        state.leagues.every((l) => l.clubIds.length === l.clubsCount) &&
        new Set(currentFlatIds).size === uniqueSelected.length &&
        uniqueSelected.every((id) => currentFlatIds.includes(id))
      ) {
        return state.syncedStep1ClubsKey === nextClubsKey
          ? state
          : { ...state, syncedStep1ClubsKey: nextClubsKey };
      }

      // Caso já tenha customizado o Passo 02: ressincroniza preservando as divisões existentes (`CMP-DIV-01`)
      const hasLegacyEmptyClubIds =
        state.leagues.length > 0 &&
        state.leagues.every((l) => l.clubIds.length === 0);
      const currentBuckets = hasLegacyEmptyClubIds
        ? buildLegacySeedBuckets(state.leagues, uniqueSelected)
        : state.leagues.map((l) => l.clubIds);
      const syncedBuckets = syncPyramidWithSelectedClubs(
        currentBuckets,
        uniqueSelected,
      );
      if (syncedBuckets.length === 0) {
        return state;
      }

      const nextLeagues: LeagueConfig[] = [];
      let nextSeq = state.nextLeagueSeq;
      const used = collectUsedIdentities(state.leagues, state.cups);

      for (let i = 0; i < syncedBuckets.length; i += 1) {
        const bucket = syncedBuckets[i]!;
        const existing = state.leagues[i];
        if (existing) {
          nextLeagues.push({
            ...existing,
            divisionLevel: i + 1,
            clubIds: bucket,
            clubsCount: bucket.length,
          });
        } else {
          const letters = ["A", "B", "C", "D", "E"];
          const letter = letters[i] ?? String(i + 1);
          const identity = generateUniqueIdentity(
            [{ name: `Série ${letter}`, acronym: `SR${letter}` }],
            used.names,
            used.acronyms,
            { name: "Divisão", acronym: "DIV" },
          );
          used.names.add(identity.name.toLowerCase());
          used.acronyms.add(identity.acronym.toLowerCase());

          const prev = nextLeagues[i - 1];
          const movSlots = prev
            ? computeSafeMovementSlots(prev.clubsCount, bucket.length)
            : 0;
          const newId = `league-div-${nextSeq}`;
          nextSeq += 1;

          if (prev && movSlots > 0) {
            prev.relegationSlots = movSlots;
            prev.relegationDestinationId = newId;
          }

          nextLeagues.push(
            createDefaultLeague(i + 1, {
              id: newId,
              name: identity.name,
              acronym: identity.acronym,
              clubIds: bucket,
              clubsCount: bucket.length,
              promotionSlots: movSlots,
              promotionDestinationId: movSlots > 0 && prev ? prev.id : "none",
              relegationSlots: 0,
              relegationDestinationId: "none",
            }),
          );
        }
      }

      const reconciled = reconcileAllLeagues(nextLeagues);
      const remainingIds = new Set(reconciled.map((l) => l.id));

      const cleanedCups = state.cups.map((cup) => ({
        ...cup,
        startReferenceCompetitionId:
          cup.startReferenceCompetitionId !== "none" &&
          !remainingIds.has(cup.startReferenceCompetitionId) &&
          !state.cups.some((c) => c.id === cup.startReferenceCompetitionId)
            ? "none"
            : cup.startReferenceCompetitionId,
        startReferenceCompetitionIds: cup.startReferenceCompetitionIds.filter(
          (id) => remainingIds.has(id) || state.cups.some((c) => c.id === id),
        ),
        qualificationRules: cup.qualificationRules.map((rule) =>
          (rule.sourceType === "league_positions" ||
            rule.sourceType === "league_all") &&
          !remainingIds.has(rule.sourceCompetitionId)
            ? { ...rule, sourceCompetitionId: "none" }
            : rule,
        ),
      }));

      const syncedCups = syncCupsDynamicRuleSlots(
        cleanedCups,
        reconciled,
        state.hasManualInitialCupCustomization,
      );

      return {
        ...state,
        syncedStep1ClubsKey: nextClubsKey,
        leagues: reconciled,
        cups: syncedCups,
        nextLeagueSeq: nextSeq,
        openCompetitionIds: state.openCompetitionIds.filter(
          (id) =>
            remainingIds.has(id) || syncedCups.some((c) => c.id === id),
        ),
        submitError: null,
      };
    }

    case "SET_TIMEZONE":
      return {
        ...state,
        timezone: action.timezone,
        submitError: null,
      };

    case "UPDATE_LEAGUE": {
      const targetIndex = state.leagues.findIndex(
        (l) => l.id === action.leagueId,
      );
      if (targetIndex === -1) return state;

      const currentLeague = state.leagues[targetIndex]!;
      const patch = { ...action.patch };

      // Coerência direta entre zerar slots e limpar destino (A05-04)
      if (patch.promotionSlots === 0) {
        patch.promotionDestinationId = "none";
      } else if (
        patch.promotionDestinationId === "none" &&
        patch.promotionSlots === undefined
      ) {
        patch.promotionSlots = 0;
      } else if (
        typeof patch.promotionSlots === "number" &&
        patch.promotionSlots > 0 &&
        currentLeague.promotionDestinationId === "none" &&
        patch.promotionDestinationId === undefined
      ) {
        const upper = state.leagues[targetIndex - 1];
        if (upper) {
          patch.promotionDestinationId = upper.id;
        }
      }

      if (patch.relegationSlots === 0) {
        patch.relegationDestinationId = "none";
      } else if (
        patch.relegationDestinationId === "none" &&
        patch.relegationSlots === undefined
      ) {
        patch.relegationSlots = 0;
      } else if (
        typeof patch.relegationSlots === "number" &&
        patch.relegationSlots > 0 &&
        currentLeague.relegationDestinationId === "none" &&
        patch.relegationDestinationId === undefined
      ) {
        const lower = state.leagues[targetIndex + 1];
        if (lower) {
          patch.relegationDestinationId = lower.id;
        }
      }

      let nextLeagues = state.leagues.map((league, idx) => {
        if (idx !== targetIndex) return league;
        const updated = normalizeSchedulePatch(league, patch);
        if (
          patch.leagueFormat === "points_knockout" &&
          patch.knockoutQualifiers === undefined
        ) {
          updated.knockoutQualifiers = resolveSafeKnockoutQualifiers(
            updated.clubsCount,
            updated.knockoutQualifiers,
          );
        }
        return updated;
      });

      // Regra: CMP-DIV-01 (A05 #5) — Rebalanceamento em Fila Contínua ao alterar clubsCount (D >= 2)
      let touchedDivisions = state.hasManualDivisionsCustomization;
      if (
        typeof action.patch.clubsCount === "number" &&
        action.patch.clubsCount !== currentLeague.clubsCount
      ) {
        if (state.leagues.length === 1) {
          // Em liga única, clubsCount espelha diretamente N do Passo 01
          nextLeagues = state.leagues.map((l) => ({ ...l }));
        } else {
          const rebalanced = rebalancePyramidOnCountChange(
            state.leagues.map((l) => l.clubIds),
            targetIndex,
            action.patch.clubsCount,
          );
          if (!rebalanced) {
            return state;
          }
          touchedDivisions = true;
          nextLeagues = nextLeagues.map((league, idx) => ({
            ...league,
            clubIds: rebalanced[idx]!,
            clubsCount: rebalanced[idx]!.length,
          }));
        }
      }

      const reconciled = reconcileAllLeagues(nextLeagues);
      const syncedCups = syncCupsDynamicRuleSlots(
        state.cups,
        reconciled,
        state.hasManualInitialCupCustomization,
      );

      return {
        ...state,
        hasManualDivisionsCustomization: touchedDivisions,
        leagues: reconciled,
        cups: syncedCups,
        submitError: null,
      };
    }

    case "MOVE_CLUB_BETWEEN_DIVISIONS": {
      const sourceIndex = state.leagues.findIndex(
        (l) => l.id === action.sourceLeagueId,
      );
      const targetIndex = state.leagues.findIndex(
        (l) => l.id === action.targetLeagueId,
      );
      if (sourceIndex === -1 || targetIndex === -1) return state;

      const moved = moveClubBetweenDivisions(
        state.leagues.map((l) => l.clubIds),
        action.clubId,
        sourceIndex,
        targetIndex,
      );
      if (!moved) return state;

      const updatedLeagues = reconcileAllLeagues(
        state.leagues.map((league, idx) => ({
          ...league,
          clubIds: moved[idx]!,
          clubsCount: moved[idx]!.length,
        })),
      );
      const syncedCups = syncCupsDynamicRuleSlots(
        state.cups,
        updatedLeagues,
        state.hasManualInitialCupCustomization,
      );

      return {
        ...state,
        hasManualDivisionsCustomization: true,
        leagues: updatedLeagues,
        cups: syncedCups,
        submitError: null,
      };
    }

    case "SHUFFLE_DIVISION_CLUBS": {
      if (state.leagues.length < 2) return state;
      const flat = state.leagues.flatMap((l) => l.clubIds);
      const counts = state.leagues.map((l) => l.clubIds.length);
      const rng = action.random ?? Math.random;

      const shuffled = [...flat];
      for (let i = shuffled.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = shuffled[i]!;
        shuffled[i] = shuffled[j]!;
        shuffled[j] = tmp;
      }

      const sliced = sliceFlatClubsByCounts(shuffled, counts);
      const updatedLeagues = state.leagues.map((league, idx) => ({
        ...league,
        clubIds: sliced[idx]!,
        clubsCount: sliced[idx]!.length,
      }));

      return {
        ...state,
        hasManualDivisionsCustomization: true,
        leagues: updatedLeagues,
        submitError: null,
      };
    }

    case "REORDER_LEAGUE": {
      const index = state.leagues.findIndex((l) => l.id === action.leagueId);
      if (index === -1) return state;
      const targetIndex =
        action.direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= state.leagues.length) {
        return state;
      }

      const reordered = [...state.leagues];
      const [moved] = reordered.splice(index, 1);
      reordered.splice(targetIndex, 0, moved!);

      // Religar destinos hierárquicos para divisões adjacentes mantendo clubIds
      const relinked = reordered.map((league, idx) => {
        const isTop = idx === 0;
        const isBottom = idx === reordered.length - 1;
        const upper = reordered[idx - 1];
        const lower = reordered[idx + 1];

        const promoSlots = isTop
          ? 0
          : league.promotionSlots > 0
            ? league.promotionSlots
            : upper
              ? computeSafeMovementSlots(upper.clubsCount, league.clubsCount)
              : 0;
        const relSlots = isBottom
          ? 0
          : league.relegationSlots > 0
            ? league.relegationSlots
            : lower
              ? computeSafeMovementSlots(league.clubsCount, lower.clubsCount)
              : 0;

        return {
          ...league,
          divisionLevel: idx + 1,
          promotionSlots: promoSlots,
          promotionDestinationId:
            !isTop && promoSlots > 0 && upper ? upper.id : "none",
          relegationSlots: relSlots,
          relegationDestinationId:
            !isBottom && relSlots > 0 && lower ? lower.id : "none",
        };
      });

      const reconciled = reconcileAllLeagues(relinked);

      return {
        ...state,
        hasManualDivisionsCustomization: true,
        leagues: reconciled,
        submitError: null,
      };
    }

    case "ADD_LEAGUE": {
      const nextBuckets = addDivisionToPyramid(
        state.leagues.map((l) => l.clubIds),
      );
      if (!nextBuckets) return state;

      const nextDivisionLevel = state.leagues.length + 1;
      const previousLowest = state.leagues[state.leagues.length - 1];
      const newLeagueId = `league-div-${state.nextLeagueSeq}`;
      const newClubIds = nextBuckets[nextBuckets.length - 1]!;
      const prevClubIds = nextBuckets[nextBuckets.length - 2] ?? [];

      const used = collectUsedIdentities(state.leagues, state.cups);
      const letters = ["A", "B", "C", "D", "E"];
      const candidates = letters.map((letter) => ({
        name: `Série ${letter}`,
        acronym: `SR${letter}`,
      }));
      const identity = generateUniqueIdentity(
        candidates,
        used.names,
        used.acronyms,
        { name: "Divisão", acronym: "DIV" },
      );

      const safeMovSlots = computeSafeMovementSlots(
        prevClubIds.length,
        newClubIds.length,
      );

      const newLeague = createDefaultLeague(nextDivisionLevel, {
        id: newLeagueId,
        name: identity.name,
        acronym: identity.acronym,
        clubIds: newClubIds,
        clubsCount: newClubIds.length,
        promotionSlots: safeMovSlots,
        promotionDestinationId:
          safeMovSlots > 0 && previousLowest ? previousLowest.id : "none",
        relegationSlots: 0,
        relegationDestinationId: "none",
      });

      const updatedExisting = state.leagues.map((league, idx) => {
        const bucket = nextBuckets[idx]!;
        const isPreviousLowest = idx === state.leagues.length - 1;
        return {
          ...league,
          clubIds: bucket,
          clubsCount: bucket.length,
          ...(isPreviousLowest
            ? {
                relegationSlots: safeMovSlots,
                relegationDestinationId:
                  safeMovSlots > 0 ? newLeague.id : "none",
              }
            : {}),
        };
      });

      const reconciled = reconcileAllLeagues([...updatedExisting, newLeague]);
      const syncedCups = syncCupsDynamicRuleSlots(
        state.cups,
        reconciled,
        state.hasManualInitialCupCustomization,
      );

      return {
        ...state,
        hasManualDivisionsCustomization: true,
        leagues: reconciled,
        cups: syncedCups,
        openCompetitionIds: state.openCompetitionIds.includes(newLeague.id)
          ? state.openCompetitionIds
          : [...state.openCompetitionIds, newLeague.id],
        nextLeagueSeq: state.nextLeagueSeq + 1,
        submitError: null,
      };
    }

    case "REMOVE_LEAGUE": {
      const removeIndex = state.leagues.findIndex(
        (l) => l.id === action.leagueId,
      );
      if (removeIndex === -1) return state;

      const nextBuckets = removeDivisionFromPyramid(
        state.leagues.map((l) => l.clubIds),
        removeIndex,
      );
      if (!nextBuckets) return state;

      const remainingRaw = state.leagues.filter(
        (l) => l.id !== action.leagueId,
      );

      // Religar automaticamente divisões adjacentes quando remove divisão intermediária (A05-04)
      const aboveLeague = removeIndex > 0 ? remainingRaw[removeIndex - 1] : undefined;
      const belowLeague =
        removeIndex < remainingRaw.length
          ? remainingRaw[removeIndex]
          : undefined;

      const updatedLeagues = remainingRaw.map((league, idx) => {
        const bucket = nextBuckets[idx]!;
        let nextLeague: LeagueConfig = {
          ...league,
          divisionLevel: idx + 1,
          clubIds: bucket,
          clubsCount: bucket.length,
          startReferenceCompetitionId:
            league.startReferenceCompetitionId === action.leagueId
              ? "none"
              : league.startReferenceCompetitionId,
          startReferenceCompetitionIds:
            league.startReferenceCompetitionIds.filter(
              (id) => id !== action.leagueId,
            ),
        };

        if (aboveLeague && league.id === aboveLeague.id) {
          if (belowLeague) {
            const safeSlots = computeSafeMovementSlots(
              bucket.length,
              nextBuckets[idx + 1]?.length ?? 2,
            );
            const targetSlots =
              league.relegationSlots > 0
                ? Math.min(league.relegationSlots, safeSlots)
                : safeSlots;
            nextLeague = {
              ...nextLeague,
              relegationSlots: targetSlots,
              relegationDestinationId:
                targetSlots > 0 ? belowLeague.id : "none",
            };
          } else {
            nextLeague = {
              ...nextLeague,
              relegationSlots: 0,
              relegationDestinationId: "none",
            };
          }
        }

        if (belowLeague && league.id === belowLeague.id) {
          if (aboveLeague) {
            const safeSlots = computeSafeMovementSlots(
              nextBuckets[idx - 1]?.length ?? 2,
              bucket.length,
            );
            const targetSlots =
              league.promotionSlots > 0
                ? Math.min(league.promotionSlots, safeSlots)
                : safeSlots;
            nextLeague = {
              ...nextLeague,
              promotionSlots: targetSlots,
              promotionDestinationId:
                targetSlots > 0 ? aboveLeague.id : "none",
            };
          } else {
            nextLeague = {
              ...nextLeague,
              promotionSlots: 0,
              promotionDestinationId: "none",
            };
          }
        }

        return nextLeague;
      });

      const reconciled = reconcileAllLeagues(updatedLeagues);

      const cleanedCups = state.cups.map((cup) => ({
        ...cup,
        startReferenceCompetitionId:
          cup.startReferenceCompetitionId === action.leagueId
            ? "none"
            : cup.startReferenceCompetitionId,
        startReferenceCompetitionIds: cup.startReferenceCompetitionIds.filter(
          (id) => id !== action.leagueId,
        ),
        qualificationRules: cup.qualificationRules.map((rule) =>
          rule.sourceCompetitionId === action.leagueId
            ? { ...rule, sourceCompetitionId: "none" }
            : rule,
        ),
      }));

      const syncedCups = syncCupsDynamicRuleSlots(
        cleanedCups,
        reconciled,
        state.hasManualInitialCupCustomization,
      );

      return {
        ...state,
        hasManualDivisionsCustomization: true,
        leagues: reconciled,
        cups: syncedCups,
        openCompetitionIds: state.openCompetitionIds.filter(
          (id) => id !== action.leagueId,
        ),
        submitError: null,
      };
    }

    case "UPDATE_CUP": {
      const nextCups = state.cups.map((cup) => {
        if (cup.id !== action.cupId) return cup;
        const merged = normalizeSchedulePatch(cup, action.patch);
        return sanitizeCupFormatInvariants(merged, state.leagues);
      });

      return {
        ...state,
        hasManualInitialCupCustomization:
          state.hasManualInitialCupCustomization ||
          action.cupId === "cup-nacional",
        cups: nextCups,
        submitError: null,
      };
    }

    case "ADD_CUP": {
      if (state.cups.length >= MAX_CUPS) return state;

      const totalClubs = state.leagues.reduce(
        (sum, l) => sum + l.clubsCount,
        0,
      );
      const topLeague = state.leagues[0];
      const existingMainCup = state.cups.find(
        (c) => c.category === "main" || c.category === "secondary",
      );
      const newCupId = `cup-${state.nextCupSeq}`;
      const used = collectUsedIdentities(state.leagues, state.cups);

      const presetSpecs = [
        {
          name: "Copa Nacional",
          acronym: "CPN",
          category: "main" as const,
          color: COMPETITION_PRESET_COLORS[1]?.hex ?? "#00e3fd",
          preferredSlots: totalClubs,
          cupFormat: "knockout" as const,
          useAllFederation: true,
        },
        {
          name: "Supercopa",
          acronym: "SUP",
          category: "supercup" as const,
          color: COMPETITION_PRESET_COLORS[4]?.hex ?? "#bf5af2",
          preferredSlots: 2,
          cupFormat: "knockout" as const,
          useSupercupPair: true,
        },
        {
          name: "Copa da Liga",
          acronym: "CPL",
          category: "secondary" as const,
          color: COMPETITION_PRESET_COLORS[2]?.hex ?? "#ffe333",
          preferredSlots: Math.min(16, totalClubs),
          cupFormat:
            totalClubs >= 8
              ? ("groups_knockout" as const)
              : ("knockout" as const),
        },
        {
          name: "Copa Continental",
          acronym: "CPC",
          category: "secondary" as const,
          color: COMPETITION_PRESET_COLORS[5]?.hex ?? "#ff6b00",
          preferredSlots: Math.min(16, totalClubs),
          cupFormat:
            totalClubs >= 4
              ? ("league_knockout" as const)
              : ("knockout" as const),
        },
        {
          name: "Torneio de Verão",
          acronym: "TDV",
          category: "special" as const,
          color: COMPETITION_PRESET_COLORS[6]?.hex ?? "#2a8af6",
          preferredSlots: Math.min(8, totalClubs),
          cupFormat: "knockout" as const,
        },
        {
          name: "Recopa",
          acronym: "RCP",
          category: "supercup" as const,
          color: COMPETITION_PRESET_COLORS[3]?.hex ?? "#ff6e81",
          preferredSlots: 2,
          cupFormat: "knockout" as const,
        },
        {
          name: "Copa dos Campeões",
          acronym: "CDC",
          category: "special" as const,
          color: COMPETITION_PRESET_COLORS[7]?.hex ?? "#cbd5e1",
          preferredSlots: Math.min(8, totalClubs),
          cupFormat: "knockout" as const,
        },
        {
          name: "Taça da Federação",
          acronym: "TDF",
          category: "secondary" as const,
          color: COMPETITION_PRESET_COLORS[0]?.hex ?? "#9cff93",
          preferredSlots: Math.min(16, totalClubs),
          cupFormat: "knockout" as const,
        },
        {
          name: "Copa Desafio",
          acronym: "CDS",
          category: "special" as const,
          color: COMPETITION_PRESET_COLORS[1]?.hex ?? "#00e3fd",
          preferredSlots: Math.min(8, totalClubs),
          cupFormat: "knockout" as const,
        },
        {
          name: "Copa Especial",
          acronym: "CPE",
          category: "special" as const,
          color: COMPETITION_PRESET_COLORS[2]?.hex ?? "#ffe333",
          preferredSlots: Math.min(8, totalClubs),
          cupFormat: "knockout" as const,
        },
      ];

      const chosenPreset =
        presetSpecs.find(
          (spec) =>
            !used.names.has(spec.name.toLowerCase()) &&
            !used.acronyms.has(spec.acronym.toLowerCase()),
        ) ?? null;

      const identity = chosenPreset
        ? { name: chosenPreset.name, acronym: chosenPreset.acronym }
        : generateUniqueIdentity([], used.names, used.acronyms, {
            name: "Copa",
            acronym: "CP",
          });

      const targetSlots = Math.max(
        MIN_CLUBS,
        Math.min(chosenPreset?.preferredSlots ?? Math.min(8, totalClubs), totalClubs),
      );
      let nextRuleSeq = state.nextRuleSeq;
      let defaultRules: CupQualificationRule[] = [];
      let startTrigger: ScheduleSettings["startTrigger"] = "manual";
      let startReferenceCompetitionIds: string[] = [];

      if (chosenPreset?.useAllFederation) {
        defaultRules = [
          {
            id: `qual-${nextRuleSeq++}`,
            sourceType: "all_federation",
            sourceCompetitionId: "all",
            positionFrom: 1,
            slotsCount: totalClubs,
            entryStage: "initial",
          },
        ];
      } else if (
        chosenPreset?.useSupercupPair &&
        topLeague &&
        existingMainCup &&
        targetSlots === 2
      ) {
        // Supercopa T1 pronta: Campeão da Liga + Campeão da Copa aguardando ambas encerrarem (`A06 #1`)
        defaultRules = [
          {
            id: `qual-${nextRuleSeq++}`,
            sourceType: "league_positions",
            sourceCompetitionId: topLeague.id,
            positionFrom: 1,
            slotsCount: 1,
            entryStage: "initial",
          },
          {
            id: `qual-${nextRuleSeq++}`,
            sourceType: "cup_champion",
            sourceCompetitionId: existingMainCup.id,
            positionFrom: 1,
            slotsCount: 1,
            entryStage: "initial",
          },
        ];
        startTrigger = "after_competition";
        startReferenceCompetitionIds = [topLeague.id, existingMainCup.id];
      } else if (topLeague && targetSlots <= topLeague.clubsCount) {
        defaultRules = [
          {
            id: `qual-${nextRuleSeq++}`,
            sourceType: "league_positions",
            sourceCompetitionId: topLeague.id,
            positionFrom: 1,
            slotsCount: targetSlots,
            entryStage: "initial",
          },
        ];
        startTrigger = "after_competition";
        startReferenceCompetitionIds = [topLeague.id];
      } else {
        // Distribui entre as divisões até completar exatamente targetSlots
        let remaining = targetSlots;
        const positionLeagueIds: string[] = [];
        for (const league of state.leagues) {
          if (remaining <= 0) break;
          const take = Math.min(remaining, league.clubsCount);
          const sourceType =
            take === league.clubsCount ? "league_all" : "league_positions";
          defaultRules.push({
            id: `qual-${nextRuleSeq++}`,
            sourceType,
            sourceCompetitionId: league.id,
            positionFrom: 1,
            slotsCount: take,
            entryStage: "initial",
          });
          if (sourceType === "league_positions") {
            positionLeagueIds.push(league.id);
          }
          remaining -= take;
        }
        // Regra: CMP-QLF-02 (7C-2) — quando ADD_CUP gera league_positions em 2+ divisões,
        // já inicia aguardando o encerramento das ligas de origem para nascer 100% válida
        if (positionLeagueIds.length > 0) {
          startTrigger = "after_competition";
          startReferenceCompetitionIds = positionLeagueIds;
        }
      }

      const newCup = sanitizeCupFormatInvariants(
        createDefaultCup({
          id: newCupId,
          name: identity.name,
          acronym: identity.acronym,
          category: chosenPreset?.category ?? "secondary",
          color:
            chosenPreset?.color ??
            COMPETITION_PRESET_COLORS[
              state.cups.length % COMPETITION_PRESET_COLORS.length
            ]?.hex ??
            "#00e3fd",
          totalSlots: targetSlots,
          cupFormat: chosenPreset?.cupFormat ?? "knockout",
          startTrigger,
          startReferenceCompetitionIds,
          qualificationRules: defaultRules,
        }),
        state.leagues,
      );

      return {
        ...state,
        cups: [...state.cups, newCup],
        openCompetitionIds: state.openCompetitionIds.includes(newCup.id)
          ? state.openCompetitionIds
          : [...state.openCompetitionIds, newCup.id],
        nextCupSeq: state.nextCupSeq + 1,
        nextRuleSeq,
        submitError: null,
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
          startReferenceCompetitionIds:
            cup.startReferenceCompetitionIds.filter((id) => id !== action.cupId),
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
        startReferenceCompetitionIds:
          league.startReferenceCompetitionIds.filter(
            (id) => id !== action.cupId,
          ),
      }));

      return {
        ...state,
        hasManualInitialCupCustomization:
          state.hasManualInitialCupCustomization ||
          action.cupId === "cup-nacional",
        leagues: cleanedLeagues,
        cups: remainingCups,
        openCompetitionIds: state.openCompetitionIds.filter(
          (id) => id !== action.cupId,
        ),
        submitError: null,
      };
    }

    case "ADD_CUP_RULE": {
      const targetCup = state.cups.find((c) => c.id === action.cupId);
      if (!targetCup) return state;

      // Bloqueia adicionar regra acima do teto canônico da API (`MAX_QUALIFICATION_RULES_PER_CUP`) ou com `all_federation`
      if (
        targetCup.qualificationRules.length >= MAX_QUALIFICATION_RULES_PER_CUP ||
        targetCup.qualificationRules.some(
          (r) => r.sourceType === "all_federation",
        )
      ) {
        return state;
      }

      const newRule = suggestNextRuleForCup(
        targetCup,
        state.leagues,
        state.cups,
        `qual-${state.nextRuleSeq}`,
      );

      return {
        ...state,
        hasManualInitialCupCustomization:
          state.hasManualInitialCupCustomization ||
          action.cupId === "cup-nacional",
        nextRuleSeq: state.nextRuleSeq + 1,
        cups: state.cups.map((cup) =>
          cup.id === action.cupId
            ? sanitizeCupFormatInvariants(
                {
                  ...cup,
                  qualificationRules: [...cup.qualificationRules, newRule],
                },
                state.leagues,
              )
            : cup,
        ),
        submitError: null,
      };
    }

    case "UPDATE_CUP_RULE":
      return {
        ...state,
        hasManualInitialCupCustomization:
          state.hasManualInitialCupCustomization ||
          action.cupId === "cup-nacional",
        cups: state.cups.map((cup) =>
          cup.id === action.cupId
            ? sanitizeCupFormatInvariants(
                {
                  ...cup,
                  qualificationRules: cup.qualificationRules.map((rule) =>
                    rule.id === action.ruleId
                      ? {
                          ...rule,
                          ...action.patch,
                          entryStage:
                            cup.cupFormat === "knockout"
                              ? "initial"
                              : (action.patch.entryStage ?? rule.entryStage),
                        }
                      : rule,
                  ),
                },
                state.leagues,
              )
            : cup,
        ),
        submitError: null,
      };

    case "CHANGE_CUP_RULE_SOURCE_TYPE": {
      const otherCups = state.cups.filter((c) => c.id !== action.cupId);
      const defaultLeague = state.leagues[0];
      const totalClubs = state.leagues.reduce(
        (sum, l) => sum + l.clubsCount,
        0,
      );

      // Regra: A06-07 — sempre reseta positionFrom = 1 fora de league_positions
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
              ? (defaultLeague?.clubsCount ?? 2)
              : Math.min(4, defaultLeague?.clubsCount ?? 2),
        };
      } else if (action.sourceType === "cup_champion") {
        nextPatch = {
          sourceType: action.sourceType,
          sourceCompetitionId: otherCups[0]?.id ?? "none",
          positionFrom: 1,
          slotsCount: 1,
        };
      } else if (action.sourceType === "all_federation") {
        nextPatch = {
          sourceType: action.sourceType,
          sourceCompetitionId: "all",
          positionFrom: 1,
          slotsCount: Math.max(MIN_CLUBS, totalClubs),
        };
      } else {
        nextPatch = {
          sourceType: action.sourceType,
          sourceCompetitionId: "manual",
          positionFrom: 1,
          slotsCount: Math.min(2, Math.max(1, totalClubs)),
        };
      }

      return {
        ...state,
        hasManualInitialCupCustomization:
          state.hasManualInitialCupCustomization ||
          action.cupId === "cup-nacional",
        cups: state.cups.map((cup) =>
          cup.id === action.cupId
            ? sanitizeCupFormatInvariants(
                {
                  ...cup,
                  qualificationRules: cup.qualificationRules.map((rule) =>
                    rule.id === action.ruleId
                      ? { ...rule, ...nextPatch }
                      : rule,
                  ),
                },
                state.leagues,
              )
            : cup,
        ),
        submitError: null,
      };
    }

    case "REMOVE_CUP_RULE":
      return {
        ...state,
        hasManualInitialCupCustomization:
          state.hasManualInitialCupCustomization ||
          action.cupId === "cup-nacional",
        cups: state.cups.map((cup) =>
          cup.id === action.cupId
            ? sanitizeCupFormatInvariants(
                {
                  ...cup,
                  qualificationRules: cup.qualificationRules.filter(
                    (rule) => rule.id !== action.ruleId,
                  ),
                },
                state.leagues,
              )
            : cup,
        ),
        submitError: null,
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

    case "SET_SUBMIT_ERROR":
      return {
        ...state,
        submitError: action.message,
      };
  }
}

export function useCompetitionsWizard(
  initialCatalog?: OptionFileCatalogResponse,
) {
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
    competitionsWizardReducer,
    INITIAL_COMPETITIONS_WIZARD_STATE,
  );

  // 1. Hidratação inicial pós-mount (sem ler sessionStorage no render — evita hydration mismatch SSR e clobber no commit inicial)
  useEffect(() => {
    const persistedStep1 = readStep1SetupStorage();
    const persistedStep1ClubIds =
      persistedStep1?.selectedClubIds &&
      persistedStep1.selectedClubIds.length > 0
        ? persistedStep1.selectedClubIds
        : null;

    const saved = readStep2CompetitionsStorage();
    if (saved) {
      dispatch({
        type: "HYDRATE_DRAFT",
        timezone: saved.timezone,
        leagues: saved.leagues,
        cups: saved.cups,
        hasManualDivisionsCustomization:
          saved.hasManualDivisionsCustomization,
        hasManualInitialCupCustomization:
          saved.hasManualInitialCupCustomization,
        persistedStep1ClubIds,
      });
    } else {
      dispatch({
        type: "MARK_HYDRATED",
        persistedStep1ClubIds,
      });
    }
  }, []);

  // Resolve lista oficial de clubes selecionados no Passo 01 apenas após hidratação (fonte única para CMP-DIV-01)
  const step1ClubIds = useMemo(() => {
    if (!state.isHydrated) {
      return [];
    }

    const persistedIds = state.persistedStep1ClubIds;
    if (persistedIds && persistedIds.length > 0) {
      if (catalog.clubs.length > 0) {
        const validSet = new Set(catalog.clubs.map((c) => c.id));
        const filtered = persistedIds.filter((id) => validSet.has(id));
        if (filtered.length >= MIN_CLUBS) {
          return filtered;
        }
      }
      return persistedIds;
    }

    if (
      isSnapshotSettled &&
      !isLoadingSnapshot &&
      !snapshotLoadError &&
      catalog.clubs.length >= MIN_CLUBS
    ) {
      return selectDefaultCatalogClubIds(catalog.clubs);
    }

    return [];
  }, [
    state.isHydrated,
    state.persistedStep1ClubIds,
    catalog.clubs,
    isSnapshotSettled,
    isLoadingSnapshot,
    snapshotLoadError,
  ]);

  const step1ClubsKey = useMemo(() => step1ClubIds.join(","), [step1ClubIds]);

  const isCatalogReady =
    isSnapshotSettled && !isLoadingSnapshot && !snapshotLoadError;

  // 2. Sincronização automática da pirâmide com os clubes do Passo 01 (CMP-DIV-01, A05-02/03)
  useEffect(() => {
    if (!state.isHydrated || !isCatalogReady) return;
    if (step1ClubIds.length < MIN_CLUBS) return;
    if (state.syncedStep1ClubsKey === step1ClubsKey) return;

    dispatch({
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: step1ClubIds,
    });
  }, [
    state.isHydrated,
    isCatalogReady,
    step1ClubIds,
    step1ClubsKey,
    state.syncedStep1ClubsKey,
  ]);

  const isReadyToPersist =
    state.isHydrated &&
    isCatalogReady &&
    (step1ClubIds.length < MIN_CLUBS ||
      state.syncedStep1ClubsKey === step1ClubsKey);

  // 3. Auto-save contínuo em sessionStorage via schema compartilhado (A05-05, A06-15, A07-12, T05-06)
  useEffect(() => {
    if (!isReadyToPersist) return;
    writeStep2CompetitionsStorage({
      timezone: state.timezone,
      hasManualDivisionsCustomization: state.hasManualDivisionsCustomization,
      hasManualInitialCupCustomization: state.hasManualInitialCupCustomization,
      leagues: state.leagues,
      cups: state.cups,
    });
  }, [
    isReadyToPersist,
    state.timezone,
    state.hasManualDivisionsCustomization,
    state.hasManualInitialCupCustomization,
    state.leagues,
    state.cups,
  ]);

  const validation = useMemo(
    () =>
      validateCompetitions(state.leagues, state.cups, {
        step1ClubIds: step1ClubIds.length > 0 ? step1ClubIds : undefined,
        timezone: state.timezone,
      }),
    [state.leagues, state.cups, step1ClubIds, state.timezone],
  );

  // 4. Publicação reativa de status para o WizardStepHeader (T04-07)
  useEffect(() => {
    if (!isReadyToPersist) return;
    publishWizardStepStatus(2, {
      isValid: validation.isValid,
      blockingErrorsCount: validation.errorCount,
      warningsCount: validation.warningCount,
    });
  }, [
    isReadyToPersist,
    validation.isValid,
    validation.errorCount,
    validation.warningCount,
  ]);

  const effectiveTotalClubs =
    step1ClubIds.length >= MIN_CLUBS
      ? step1ClubIds.length
      : validation.totalClubs;

  const divisionBounds = useMemo(
    () => computeDivisionBounds(effectiveTotalClubs),
    [effectiveTotalClubs],
  );

  const editableDivisionClubBounds = useMemo(
    () =>
      computeEditableDivisionClubBounds(
        effectiveTotalClubs,
        state.leagues.length,
      ),
    [effectiveTotalClubs, state.leagues.length],
  );

  const canAddLeague =
    divisionBounds.maxDivisions > 0 &&
    state.leagues.length < divisionBounds.maxDivisions;
  const canRemoveLeague =
    divisionBounds.minDivisions > 0 &&
    state.leagues.length > divisionBounds.minDivisions;
  const canAddCup = state.cups.length < MAX_CUPS;

  const setTimezone = useCallback((timezone: string) => {
    dispatch({ type: "SET_TIMEZONE", timezone });
  }, []);

  const resetDivisionsToStep1 = useCallback(() => {
    if (step1ClubIds.length < MIN_CLUBS) return;
    dispatch({
      type: "SYNC_WITH_STEP1_CLUBS",
      selectedClubIds: step1ClubIds,
      forceInitialPyramid: true,
    });
  }, [step1ClubIds]);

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

  const reorderLeague = useCallback(
    (leagueId: string, direction: "up" | "down") => {
      dispatch({ type: "REORDER_LEAGUE", leagueId, direction });
    },
    [],
  );

  const moveClubBetweenDivisionsAction = useCallback(
    (clubId: string, sourceLeagueId: string, targetLeagueId: string) => {
      dispatch({
        type: "MOVE_CLUB_BETWEEN_DIVISIONS",
        clubId,
        sourceLeagueId,
        targetLeagueId,
      });
    },
    [],
  );

  const shuffleDivisionClubs = useCallback(() => {
    dispatch({ type: "SHUFFLE_DIVISION_CLUBS" });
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

  const pendingFocusRafRef = useRef<{ outer?: number; inner?: number }>({});

  useEffect(() => {
    const rafRef = pendingFocusRafRef;
    return () => {
      if (rafRef.current.outer !== undefined) {
        window.cancelAnimationFrame(rafRef.current.outer);
      }
      if (rafRef.current.inner !== undefined) {
        window.cancelAnimationFrame(rafRef.current.inner);
      }
    };
  }, []);

  const focusCompetition = useCallback(
    (
      competitionId: string,
      tab?: CompetitionTabKey,
      focusElementId?: string,
    ) => {
      if (pendingFocusRafRef.current.outer !== undefined) {
        window.cancelAnimationFrame(pendingFocusRafRef.current.outer);
        pendingFocusRafRef.current.outer = undefined;
      }
      if (pendingFocusRafRef.current.inner !== undefined) {
        window.cancelAnimationFrame(pendingFocusRafRef.current.inner);
        pendingFocusRafRef.current.inner = undefined;
      }

      dispatch({ type: "OPEN_COMPETITION", competitionId, tab });

      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const scrollBehavior: ScrollBehavior = prefersReducedMotion
        ? "auto"
        : "smooth";

      const focusTargetElement = () => {
        if (focusElementId) {
          const targetEl = document.getElementById(focusElementId);
          if (targetEl) {
            targetEl.scrollIntoView({
              behavior: scrollBehavior,
              block: "center",
            });
            const focusableChild = targetEl.querySelector<HTMLElement>(
              'button:not([disabled]), [role="radio"]:not([aria-disabled="true"]), input:not([disabled]), select:not([disabled])',
            );
            (focusableChild ?? targetEl).focus({ preventScroll: true });
            return;
          }
        }

        const element = document.getElementById(
          `competition-accordion-${competitionId}`,
        );
        if (!element) return;

        element.scrollIntoView({
          behavior: scrollBehavior,
          block: "start",
        });

        const trigger = element.querySelector<HTMLButtonElement>(
          '[data-competition-trigger="true"]',
        );
        trigger?.focus({ preventScroll: true });
      };

      if (focusElementId) {
        pendingFocusRafRef.current.outer = window.requestAnimationFrame(() => {
          pendingFocusRafRef.current.outer = undefined;
          pendingFocusRafRef.current.inner = window.requestAnimationFrame(
            () => {
              pendingFocusRafRef.current.inner = undefined;
              focusTargetElement();
            },
          );
        });
      } else {
        focusTargetElement();
      }
    },
    [],
  );

  const continueToNextStep = useCallback(() => {
    if (isLoadingSnapshot || snapshotLoadError) {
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
        message: "Corrija as pendências críticas antes de avançar.",
      });
      return;
    }

    const savedOk = writeStep2CompetitionsStorage({
      timezone: state.timezone,
      hasManualDivisionsCustomization: state.hasManualDivisionsCustomization,
      hasManualInitialCupCustomization: state.hasManualInitialCupCustomization,
      leagues: state.leagues,
      cups: state.cups,
    });

    if (!savedOk) {
      dispatch({
        type: "SET_SUBMIT_ERROR",
        message:
          "Não foi possível salvar o rascunho das competições neste navegador.",
      });
      return;
    }

    router.push(WIZARD_ROUTES.finances);
  }, [
    isLoadingSnapshot,
    snapshotLoadError,
    router,
    state.timezone,
    state.hasManualDivisionsCustomization,
    state.hasManualInitialCupCustomization,
    state.leagues,
    state.cups,
    validation.isValid,
  ]);

  return {
    catalog,
    isLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    timezone: state.timezone,
    step1ClubIds,
    effectiveTotalClubs,
    leagues: state.leagues,
    cups: state.cups,
    openCompetitionIds: state.openCompetitionIds,
    activeTabs: state.activeTabs,
    submitError: state.submitError,
    validation,
    divisionBounds,
    editableDivisionClubBounds,
    canAddLeague,
    canRemoveLeague,
    canAddCup,
    maxDivisions: divisionBounds.maxDivisions || MAX_DIVISIONS,
    maxCups: MAX_CUPS,
    setTimezone,
    resetDivisionsToStep1,
    updateLeague,
    addLeague,
    removeLeague,
    reorderLeague,
    moveClubBetweenDivisions: moveClubBetweenDivisionsAction,
    shuffleDivisionClubs,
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
