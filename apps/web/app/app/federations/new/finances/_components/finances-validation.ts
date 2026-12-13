import {
  DEFAULT_PLATFORM_BUDGET,
  MAX_PES_OVERALL,
  MIN_PES_OVERALL,
  createDefaultCupPrizeConfig,
  formatCompactCurrencyAmount,
  formatCurrencyAmount,
  type BudgetMode,
  type CupPrizeConfig,
  type DivisionPositionPrizeTier,
  type FinanceSectionId,
  type FinancesConfig,
  type MatchBonusValues,
  type OvrReferenceValueTier,
  type OvrSalaryTier,
  type WizardClubContext,
  type WizardCupContext,
  type WizardDivisionContext,
} from "./finances-types";

export type FinanceValidationSeverity = "success" | "warning" | "error" | "info";

export type FinanceChecklistItem = {
  id: string;
  severity: FinanceValidationSeverity;
  title: string;
  description: string;
  targetSection?: FinanceSectionId;
  actionLabel?: string;
};

export type OvrCoverageGap = {
  min: number;
  max: number;
};

export type PoolOvrGapSummary = {
  uncoveredPlayerCount: number;
  uncoveredRanges: OvrCoverageGap[];
};

export type BudgetMetrics = {
  mode: BudgetMode;
  averagePerClub: number;
  minPerClub: number;
  maxPerClub: number;
  totalInjected: number;
};

export type DivisionPositionPrizeValidation = {
  divisionId: string;
  divisionName: string;
  clubsCount: number;
  totalDivisionPrizes: number;
  invalidRowIds: Set<string>;
  outOfBoundsRowIds: Set<string>;
  overlappingRowIds: Set<string>;
  maxConfiguredPosition: number;
};

export type CupPrizeValidation = {
  cupId: string;
  cupName: string;
  enabled: boolean;
  totalCupPrizes: number;
  hasChampionZeroError: boolean;
  hasRunnerUpAboveChampionWarning: boolean;
  hasSemifinalistAboveRunnerUpWarning: boolean;
};

export type ClubEconomicProjection = {
  seasonRounds: number;
  squadSize: number;
  estimatedClubRoundSalary: number;
  estimatedClubSeasonSalary: number;
  /** Cobertura conservadora (unidade mais exposta frente à meta de rodadas). */
  payrollCoverageRounds: number | null;
  minPayrollCoverageRounds: number | null;
  maxPayrollCoverageRounds: number | null;
  averagePayrollCoverageRounds: number | null;
  worstCoverageRounds: number | null;
  uncoveredClubsCount: number;
  uncoveredDivisionsCount: number;
  lowestCoverageLabel: string | null;
  lowestCoverageBudget: number | null;
  lowestCoverageRequiredRounds: number;
  expectedMatchBonusesPerSeason: number;
  expectedFixedRevenuePerSeason: number;
  expectedAveragePrizePerClub: number;
  totalExpectedBonusesAndIncome: number;
  projectedEndBalance: number;
  totalSeasonPrizesPool: number;
  prizesToCirculationRatio: number;
};

export type FinancesValidationSummary = {
  budgetMetrics: BudgetMetrics;
  projection: ClubEconomicProjection;
  invalidOvrTierIds: Set<string>;
  overlappingOvrTierIds: Set<string>;
  ovrCoverageGaps: OvrCoverageGap[];
  poolOvrGapSummary: PoolOvrGapSummary;
  invalidReferenceTierIds: Set<string>;
  overlappingReferenceTierIds: Set<string>;
  divisionPrizeValidations: Record<string, DivisionPositionPrizeValidation>;
  cupPrizeValidations: Record<string, CupPrizeValidation>;
  errorCount: number;
  warningCount: number;
  isValid: boolean;
  items: FinanceChecklistItem[];
};

// Premissas simétricas para um clube médio em uma temporada de liga
const AVG_WIN_RATE = 0.37;
const AVG_DRAW_RATE = 0.26;
const AVG_LOSS_RATE = 0.37;
const AVG_GOALS_PER_MATCH = 1.3;
const AVG_CLEAN_SHEET_RATE = 0.28;
const HIGH_PRIZES_TO_BUDGET_RATIO = 0.5;

type OvrRangeItem = {
  id: string;
  minOverall: number;
  maxOverall: number;
};

export function doOverallRangesOverlap(
  a: { minOverall: number; maxOverall: number },
  b: { minOverall: number; maxOverall: number },
): boolean {
  return a.minOverall <= b.maxOverall && b.minOverall <= a.maxOverall;
}

export function isOvrTierRangeValid(tier: OvrSalaryTier): boolean {
  return (
    Number.isInteger(tier.minOverall) &&
    Number.isInteger(tier.maxOverall) &&
    tier.minOverall >= MIN_PES_OVERALL &&
    tier.maxOverall <= MAX_PES_OVERALL &&
    tier.minOverall <= tier.maxOverall &&
    Number.isInteger(tier.salaryPerRound) &&
    tier.salaryPerRound >= 0
  );
}

export function isOvrReferenceTierValid(tier: OvrReferenceValueTier): boolean {
  return (
    Number.isInteger(tier.minOverall) &&
    Number.isInteger(tier.maxOverall) &&
    tier.minOverall >= MIN_PES_OVERALL &&
    tier.maxOverall <= MAX_PES_OVERALL &&
    tier.minOverall <= tier.maxOverall &&
    Number.isInteger(tier.referenceValue) &&
    tier.referenceValue >= 0
  );
}

export function findInvalidOvrTierIds(
  tiers: readonly OvrSalaryTier[],
): Set<string> {
  const invalidIds = new Set<string>();
  for (const tier of tiers) {
    if (!isOvrTierRangeValid(tier)) {
      invalidIds.add(tier.id);
    }
  }
  return invalidIds;
}

export function findInvalidReferenceTierIds(
  tiers: readonly OvrReferenceValueTier[],
): Set<string> {
  const invalidIds = new Set<string>();
  for (const tier of tiers) {
    if (!isOvrReferenceTierValid(tier)) {
      invalidIds.add(tier.id);
    }
  }
  return invalidIds;
}

function findOverlappingRangeIds(
  validItems: readonly OvrRangeItem[],
): Set<string> {
  const overlappingIds = new Set<string>();

  for (let i = 0; i < validItems.length; i++) {
    const a = validItems[i];
    if (!a) continue;
    for (let j = i + 1; j < validItems.length; j++) {
      const b = validItems[j];
      if (!b) continue;
      if (doOverallRangesOverlap(a, b)) {
        overlappingIds.add(a.id);
        overlappingIds.add(b.id);
      }
    }
  }

  return overlappingIds;
}

export function findOverlappingOvrTierIds(
  tiers: readonly OvrSalaryTier[],
): Set<string> {
  return findOverlappingRangeIds(tiers.filter(isOvrTierRangeValid));
}

export function findOverlappingReferenceTierIds(
  tiers: readonly OvrReferenceValueTier[],
): Set<string> {
  return findOverlappingRangeIds(tiers.filter(isOvrReferenceTierValid));
}

function groupSortedIntegersIntoRanges(values: number[]): OvrCoverageGap[] {
  if (values.length === 0) return [];
  const sorted = Array.from(new Set(values)).sort((a, b) => a - b);
  const ranges: OvrCoverageGap[] = [];

  let start = sorted[0] ?? 0;
  let prev = start;

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    if (current === undefined) continue;
    if (current === prev + 1) {
      prev = current;
    } else {
      ranges.push({ min: start, max: prev });
      start = current;
      prev = current;
    }
  }

  ranges.push({ min: start, max: prev });
  return ranges;
}

export function findOvrCoverageGaps(
  tiers: readonly OvrSalaryTier[],
): OvrCoverageGap[] {
  const validTiers = tiers.filter(isOvrTierRangeValid);
  const uncovered: number[] = [];

  for (let ovr = MIN_PES_OVERALL; ovr <= MAX_PES_OVERALL; ovr++) {
    const covered = validTiers.some(
      (tier) => ovr >= tier.minOverall && ovr <= tier.maxOverall,
    );
    if (!covered) {
      uncovered.push(ovr);
    }
  }

  return groupSortedIntegersIntoRanges(uncovered);
}

export function findPoolOvrGaps(
  tiers: readonly OvrSalaryTier[],
  poolOveralls: readonly number[],
): PoolOvrGapSummary {
  if (poolOveralls.length === 0) {
    return { uncoveredPlayerCount: 0, uncoveredRanges: [] };
  }

  const validTiers = tiers.filter(isOvrTierRangeValid);
  const uncoveredOveralls: number[] = [];

  for (const ovr of poolOveralls) {
    const covered = validTiers.some(
      (tier) => ovr >= tier.minOverall && ovr <= tier.maxOverall,
    );
    if (!covered) {
      uncoveredOveralls.push(ovr);
    }
  }

  return {
    uncoveredPlayerCount: uncoveredOveralls.length,
    uncoveredRanges: groupSortedIntegersIntoRanges(uncoveredOveralls),
  };
}

export function suggestNextOvrTierRange(
  tiers: readonly OvrRangeItem[],
): { minOverall: number; maxOverall: number } {
  const valid = tiers.filter(
    (item) =>
      Number.isInteger(item.minOverall) &&
      Number.isInteger(item.maxOverall) &&
      item.minOverall >= MIN_PES_OVERALL &&
      item.maxOverall <= MAX_PES_OVERALL &&
      item.minOverall <= item.maxOverall,
  );

  const uncovered: number[] = [];
  for (let ovr = MIN_PES_OVERALL; ovr <= MAX_PES_OVERALL; ovr++) {
    const covered = valid.some(
      (tier) => ovr >= tier.minOverall && ovr <= tier.maxOverall,
    );
    if (!covered) uncovered.push(ovr);
  }

  const firstGap = groupSortedIntegersIntoRanges(uncovered)[0];
  if (firstGap) {
    return { minOverall: firstGap.min, maxOverall: firstGap.max };
  }
  return { minOverall: 60, maxOverall: 69 };
}

export function suggestNextPositionPrizeRange(
  rows: readonly DivisionPositionPrizeTier[],
  clubsCount: number,
): { positionFrom: number; positionTo: number } {
  const covered = new Set<number>();
  for (const row of rows) {
    if (row.positionFrom >= 1 && row.positionTo >= row.positionFrom) {
      for (
        let pos = row.positionFrom;
        pos <= Math.min(row.positionTo, clubsCount);
        pos++
      ) {
        covered.add(pos);
      }
    }
  }

  for (let pos = 1; pos <= clubsCount; pos++) {
    if (!covered.has(pos)) {
      return { positionFrom: pos, positionTo: pos };
    }
  }

  const clamped = Math.max(1, clubsCount);
  return { positionFrom: clamped, positionTo: clamped };
}

export function formatOvrRange(min: number, max: number): string {
  return min === max ? `OVR ${min}` : `OVR ${min}–${max}`;
}

export function formatPositionPrizeRange(from: number, to: number): string {
  if (from === to) return `${from}º lugar`;
  return `${from}º ao ${to}º`;
}

export function computeCupPrizeTotal(
  cup: Pick<WizardCupContext, "totalSlots">,
  prize: CupPrizeConfig,
): number {
  if (!prize.enabled) return 0;
  const semifinalTotal =
    cup.totalSlots >= 4 && prize.semifinalistAmount !== null
      ? prize.semifinalistAmount * 2
      : 0;
  return prize.championAmount + (prize.runnerUpAmount ?? 0) + semifinalTotal;
}

export function computeExpectedNetPerMatch(values: MatchBonusValues): number {
  return (
    (values.winBonusEnabled ? values.winBonusAmount * AVG_WIN_RATE : 0) +
    (values.drawBonusEnabled ? values.drawBonusAmount * AVG_DRAW_RATE : 0) +
    (values.goalScoredBonusEnabled
      ? values.goalScoredBonusAmount * AVG_GOALS_PER_MATCH
      : 0) +
    (values.cleanSheetBonusEnabled
      ? values.cleanSheetBonusAmount * AVG_CLEAN_SHEET_RATE
      : 0) -
    (values.lossPenaltyEnabled ? values.lossPenaltyAmount * AVG_LOSS_RATE : 0)
  );
}

function collectZeroMatchBonusLabels(values: MatchBonusValues): string[] {
  const zeroLabels: string[] = [];
  if (values.winBonusEnabled && values.winBonusAmount <= 0) {
    zeroLabels.push("vitória");
  }
  if (values.drawBonusEnabled && values.drawBonusAmount <= 0) {
    zeroLabels.push("empate");
  }
  if (values.goalScoredBonusEnabled && values.goalScoredBonusAmount <= 0) {
    zeroLabels.push("gol marcado");
  }
  if (values.cleanSheetBonusEnabled && values.cleanSheetBonusAmount <= 0) {
    zeroLabels.push("clean sheet");
  }
  if (values.lossPenaltyEnabled && values.lossPenaltyAmount <= 0) {
    zeroLabels.push("penalidade por derrota");
  }
  return zeroLabels;
}

export function computeBudgetMetrics(
  config: FinancesConfig,
  divisions: readonly WizardDivisionContext[],
  clubs: readonly WizardClubContext[],
): BudgetMetrics {
  const mode = config.budgetMode;
  const clubsCount = Math.max(1, clubs.length);

  if (mode === "platform_default") {
    return {
      mode,
      averagePerClub: DEFAULT_PLATFORM_BUDGET,
      minPerClub: DEFAULT_PLATFORM_BUDGET,
      maxPerClub: DEFAULT_PLATFORM_BUDGET,
      totalInjected: DEFAULT_PLATFORM_BUDGET * clubsCount,
    };
  }

  if (mode === "single_value") {
    const amount = Math.max(0, Math.trunc(config.singleBudget));
    return {
      mode,
      averagePerClub: amount,
      minPerClub: amount,
      maxPerClub: amount,
      totalInjected: amount * clubsCount,
    };
  }

  if (mode === "by_division") {
    if (divisions.length === 0) {
      return {
        mode,
        averagePerClub: DEFAULT_PLATFORM_BUDGET,
        minPerClub: DEFAULT_PLATFORM_BUDGET,
        maxPerClub: DEFAULT_PLATFORM_BUDGET,
        totalInjected: DEFAULT_PLATFORM_BUDGET * clubsCount,
      };
    }

    let totalClubsInDivisions = 0;
    let totalInjected = 0;
    let minPerClub = Number.POSITIVE_INFINITY;
    let maxPerClub = 0;

    for (const division of divisions) {
      const value = Math.max(
        0,
        Math.trunc(config.divisionBudgets[division.id] ?? 0),
      );
      totalClubsInDivisions += division.clubsCount;
      totalInjected += value * division.clubsCount;
      minPerClub = Math.min(minPerClub, value);
      maxPerClub = Math.max(maxPerClub, value);
    }

    const averagePerClub =
      totalClubsInDivisions > 0
        ? Math.round(totalInjected / totalClubsInDivisions)
        : 0;

    return {
      mode,
      averagePerClub,
      minPerClub: Number.isFinite(minPerClub) ? minPerClub : 0,
      maxPerClub,
      totalInjected,
    };
  }

  // by_club
  if (clubs.length === 0) {
    return {
      mode,
      averagePerClub: 0,
      minPerClub: 0,
      maxPerClub: 0,
      totalInjected: 0,
    };
  }

  let totalInjected = 0;
  let minPerClub = Number.POSITIVE_INFINITY;
  let maxPerClub = 0;

  for (const club of clubs) {
    const value = Math.max(0, Math.trunc(config.clubBudgets[club.id] ?? 0));
    totalInjected += value;
    minPerClub = Math.min(minPerClub, value);
    maxPerClub = Math.max(maxPerClub, value);
  }

  return {
    mode,
    averagePerClub: Math.round(totalInjected / clubs.length),
    minPerClub: Number.isFinite(minPerClub) ? minPerClub : 0,
    maxPerClub,
    totalInjected,
  };
}

function validateDivisionPositionPrizes(
  division: WizardDivisionContext,
  rows: readonly DivisionPositionPrizeTier[],
): DivisionPositionPrizeValidation {
  const invalidRowIds = new Set<string>();
  const outOfBoundsRowIds = new Set<string>();
  const overlappingRowIds = new Set<string>();
  const validRows: DivisionPositionPrizeTier[] = [];
  let maxConfiguredPosition = 0;
  let totalDivisionPrizes = 0;

  for (const row of rows) {
    const hasInvalidOrder =
      !Number.isInteger(row.positionFrom) ||
      !Number.isInteger(row.positionTo) ||
      row.positionFrom < 1 ||
      row.positionTo < 1 ||
      row.positionFrom > row.positionTo ||
      row.amount < 0;

    if (hasInvalidOrder) {
      invalidRowIds.add(row.id);
      continue;
    }

    maxConfiguredPosition = Math.max(maxConfiguredPosition, row.positionTo);

    if (
      row.positionFrom > division.clubsCount ||
      row.positionTo > division.clubsCount
    ) {
      outOfBoundsRowIds.add(row.id);
    }

    validRows.push(row);

    const effectiveTo = Math.min(row.positionTo, division.clubsCount);
    const effectiveSlots = Math.max(0, effectiveTo - row.positionFrom + 1);
    totalDivisionPrizes += effectiveSlots * row.amount;
  }

  for (let i = 0; i < validRows.length; i++) {
    const a = validRows[i];
    if (!a) continue;
    for (let j = i + 1; j < validRows.length; j++) {
      const b = validRows[j];
      if (!b) continue;
      if (a.positionFrom <= b.positionTo && b.positionFrom <= a.positionTo) {
        overlappingRowIds.add(a.id);
        overlappingRowIds.add(b.id);
      }
    }
  }

  return {
    divisionId: division.id,
    divisionName: division.name,
    clubsCount: division.clubsCount,
    totalDivisionPrizes,
    invalidRowIds,
    outOfBoundsRowIds,
    overlappingRowIds,
    maxConfiguredPosition,
  };
}

function estimateAveragePlayerRoundSalary(
  tiers: readonly OvrSalaryTier[],
  poolOveralls: readonly number[],
): number {
  const validTiers = tiers.filter(isOvrTierRangeValid);
  if (validTiers.length === 0) return 0;

  if (poolOveralls.length > 0) {
    let total = 0;
    for (const ovr of poolOveralls) {
      const tier = validTiers.find(
        (item) => ovr >= item.minOverall && ovr <= item.maxOverall,
      );
      total += tier?.salaryPerRound ?? 0;
    }
    return Math.round(total / poolOveralls.length);
  }

  const avgTierSalary =
    validTiers.reduce((sum, tier) => sum + tier.salaryPerRound, 0) /
    validTiers.length;
  return Math.round(avgTierSalary);
}

export function validateFinancesConfig(params: {
  config: FinancesConfig;
  divisions: readonly WizardDivisionContext[];
  clubs: readonly WizardClubContext[];
  cups?: readonly WizardCupContext[];
  loansEnabled: boolean;
  poolOveralls?: readonly number[];
  squadSize?: number;
}): FinancesValidationSummary {
  const {
    config,
    divisions,
    clubs,
    cups = [],
    loansEnabled,
    poolOveralls = [],
    squadSize = 20,
  } = params;

  const budgetMetrics = computeBudgetMetrics(config, divisions, clubs);

  // Salários & OVR do pool
  const invalidOvrTierIds = config.salariesEnabled
    ? findInvalidOvrTierIds(config.ovrSalaryTiers)
    : new Set<string>();
  const overlappingOvrTierIds = config.salariesEnabled
    ? findOverlappingOvrTierIds(config.ovrSalaryTiers)
    : new Set<string>();
  const ovrCoverageGaps = config.salariesEnabled
    ? findOvrCoverageGaps(config.ovrSalaryTiers)
    : [];
  const poolOvrGapSummary = config.salariesEnabled
    ? findPoolOvrGaps(config.ovrSalaryTiers, poolOveralls)
    : { uncoveredPlayerCount: 0, uncoveredRanges: [] };

  // Tabela de valor de referência por OVR (Seção 7)
  const invalidReferenceTierIds = config.ovrReferenceValueEnabled
    ? findInvalidReferenceTierIds(config.ovrReferenceValueTiers)
    : new Set<string>();
  const overlappingReferenceTierIds = config.ovrReferenceValueEnabled
    ? findOverlappingReferenceTierIds(config.ovrReferenceValueTiers)
    : new Set<string>();

  // Premiações por posição por divisão (Seção 5)
  const divisionPrizeValidations: Record<
    string,
    DivisionPositionPrizeValidation
  > = {};
  let totalPositionPrizes = 0;

  for (const division of divisions) {
    const rows = config.positionPrizesByDivision[division.id] ?? [];
    const divValidation = validateDivisionPositionPrizes(division, rows);
    divisionPrizeValidations[division.id] = divValidation;
    if (config.positionPrizesEnabled) {
      totalPositionPrizes += divValidation.totalDivisionPrizes;
    }
  }

  // Premiações por copa (Seção 5)
  const cupPrizeValidations: Record<string, CupPrizeValidation> = {};
  let totalCupPrizes = 0;

  for (const cup of cups) {
    const prize =
      config.cupPrizesByCup[cup.id] ?? createDefaultCupPrizeConfig(cup);
    const active = config.cupPrizesEnabled && prize.enabled;
    const cupTotal = active ? computeCupPrizeTotal(cup, prize) : 0;

    const hasChampionZeroError = active && prize.championAmount <= 0;
    const hasRunnerUpAboveChampionWarning =
      active &&
      prize.runnerUpAmount !== null &&
      prize.runnerUpAmount > prize.championAmount;
    const hasSemifinalistAboveRunnerUpWarning =
      active &&
      cup.totalSlots >= 4 &&
      prize.semifinalistAmount !== null &&
      ((prize.runnerUpAmount !== null &&
        prize.semifinalistAmount > prize.runnerUpAmount) ||
        prize.semifinalistAmount > prize.championAmount);

    cupPrizeValidations[cup.id] = {
      cupId: cup.id,
      cupName: cup.name,
      enabled: active,
      totalCupPrizes: cupTotal,
      hasChampionZeroError,
      hasRunnerUpAboveChampionWarning,
      hasSemifinalistAboveRunnerUpWarning,
    };

    totalCupPrizes += cupTotal;
  }

  const totalIndividualPrizes =
    (config.topScorerPrizeEnabled ? config.topScorerPrizeAmount : 0) +
    (config.bestGoalkeeperPrizeEnabled
      ? config.bestGoalkeeperPrizeAmount
      : 0) +
    (config.fairPlayPrizeEnabled ? config.fairPlayPrizeAmount : 0);

  const totalSeasonPrizesPool =
    totalPositionPrizes + totalCupPrizes + totalIndividualPrizes;

  // Projeção econômica de um clube médio
  const seasonRounds =
    divisions.length > 0
      ? Math.round(
          divisions.reduce((sum, div) => sum + Math.max(1, div.roundsCount), 0) /
            divisions.length,
        )
      : 38;

  const avgPlayerRoundSalary = config.salariesEnabled
    ? estimateAveragePlayerRoundSalary(config.ovrSalaryTiers, poolOveralls)
    : 0;
  const estimatedClubRoundSalary = config.salariesEnabled
    ? avgPlayerRoundSalary * Math.max(1, squadSize)
    : 0;
  const estimatedClubSeasonSalary = estimatedClubRoundSalary * seasonRounds;

  const maxRequiredRounds =
    divisions.length > 0
      ? Math.max(...divisions.map((div) => Math.max(1, div.roundsCount)))
      : seasonRounds;

  // Cobertura real da folha: avalia cada clube ou divisão individualmente para evitar que
  // um caixa alto (ex.: 200M) mascare um caixa baixo (ex.: 20M) via média simples,
  // e seleciona a unidade crítica pelo pior índice relativo (rounds / requiredRounds).
  const averagePayrollCoverageRounds =
    config.salariesEnabled && estimatedClubRoundSalary > 0
      ? Math.floor(budgetMetrics.averagePerClub / estimatedClubRoundSalary)
      : null;

  let minPayrollCoverageRounds: number | null = averagePayrollCoverageRounds;
  let maxPayrollCoverageRounds: number | null = averagePayrollCoverageRounds;
  let worstCoverageRounds: number | null = averagePayrollCoverageRounds;
  let uncoveredClubsCount = 0;
  let uncoveredDivisionsCount = 0;
  let lowestCoverageLabel: string | null = null;
  let lowestCoverageBudget: number | null = null;
  let lowestCoverageRequiredRounds = maxRequiredRounds;
  const uncoveredEntityNames: string[] = [];

  if (config.salariesEnabled && estimatedClubRoundSalary > 0) {
    if (config.budgetMode === "by_division" && divisions.length > 0) {
      let minRounds = Number.POSITIVE_INFINITY;
      let maxRounds = 0;
      let worstIsUncovered = false;
      let worstRatio = Number.POSITIVE_INFINITY;
      let worstDeficit = Number.NEGATIVE_INFINITY;
      let worstRounds = Number.POSITIVE_INFINITY;

      for (const division of divisions) {
        const budget = Math.max(
          0,
          Math.trunc(config.divisionBudgets[division.id] ?? 0),
        );
        const rounds = Math.floor(budget / estimatedClubRoundSalary);
        const requiredRounds = Math.max(1, division.roundsCount);
        const isUncovered = rounds < requiredRounds;
        const ratio = rounds / requiredRounds;
        const deficit = requiredRounds - rounds;

        minRounds = Math.min(minRounds, rounds);
        maxRounds = Math.max(maxRounds, rounds);

        const isWorse =
          (isUncovered && !worstIsUncovered) ||
          (isUncovered === worstIsUncovered &&
            (ratio < worstRatio ||
              (ratio === worstRatio && deficit > worstDeficit) ||
              (ratio === worstRatio &&
                deficit === worstDeficit &&
                rounds < worstRounds)));

        if (isWorse) {
          worstIsUncovered = isUncovered;
          worstRatio = ratio;
          worstDeficit = deficit;
          worstRounds = rounds;
          lowestCoverageLabel = division.name;
          lowestCoverageBudget = budget;
          lowestCoverageRequiredRounds = requiredRounds;
        }

        if (isUncovered) {
          uncoveredDivisionsCount += 1;
          uncoveredClubsCount += division.clubsCount;
          uncoveredEntityNames.push(division.name);
        }
      }

      minPayrollCoverageRounds = Number.isFinite(minRounds) ? minRounds : 0;
      maxPayrollCoverageRounds = maxRounds;
      worstCoverageRounds = Number.isFinite(worstRounds) ? worstRounds : 0;
    } else if (config.budgetMode === "by_club" && clubs.length > 0) {
      let minRounds = Number.POSITIVE_INFINITY;
      let maxRounds = 0;

      for (const club of clubs) {
        const budget = Math.max(0, Math.trunc(config.clubBudgets[club.id] ?? 0));
        const rounds = Math.floor(budget / estimatedClubRoundSalary);

        if (rounds < minRounds) {
          minRounds = rounds;
          lowestCoverageLabel = club.name;
          lowestCoverageBudget = budget;
          lowestCoverageRequiredRounds = maxRequiredRounds;
        }
        maxRounds = Math.max(maxRounds, rounds);

        if (rounds < maxRequiredRounds) {
          uncoveredClubsCount += 1;
          uncoveredEntityNames.push(club.name);
        }
      }

      minPayrollCoverageRounds = Number.isFinite(minRounds) ? minRounds : 0;
      maxPayrollCoverageRounds = maxRounds;
      worstCoverageRounds = minPayrollCoverageRounds;
    } else {
      // platform_default ou single_value: mesmo caixa para todos, comparado contra a divisão mais longa
      const uniformBudget = budgetMetrics.minPerClub;
      const rounds = Math.floor(uniformBudget / estimatedClubRoundSalary);
      minPayrollCoverageRounds = rounds;
      maxPayrollCoverageRounds = rounds;
      worstCoverageRounds = rounds;
      lowestCoverageBudget = uniformBudget;
      lowestCoverageRequiredRounds = maxRequiredRounds;

      if (divisions.length > 0) {
        for (const division of divisions) {
          const requiredRounds = Math.max(1, division.roundsCount);
          if (rounds < requiredRounds) {
            uncoveredDivisionsCount += 1;
            uncoveredClubsCount += division.clubsCount;
            uncoveredEntityNames.push(division.name);
          }
        }
      } else if (rounds < seasonRounds) {
        uncoveredClubsCount = Math.max(1, clubs.length);
      }
    }
  }

  const payrollCoverageRounds = worstCoverageRounds;

  // Bônus por partida esperado (considerando sobrescritas por divisão)
  const globalLeagueExpectedPerMatch = config.matchBonusAppliesTo.leagues
    ? computeExpectedNetPerMatch(config)
    : 0;

  let expectedMatchBonusesPerSeason = 0;
  if (divisions.length > 0) {
    let weightedSum = 0;
    let totalWeight = 0;
    for (const division of divisions) {
      const override = config.matchBonusOverridesByCompetition[division.id];
      let divisionPerMatch = globalLeagueExpectedPerMatch;
      if (override?.mode === "disabled") {
        divisionPerMatch = 0;
      } else if (override?.mode === "custom") {
        divisionPerMatch = computeExpectedNetPerMatch(override);
      }
      weightedSum +=
        divisionPerMatch * Math.max(1, division.roundsCount) * division.clubsCount;
      totalWeight += division.clubsCount;
    }
    expectedMatchBonusesPerSeason =
      totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
  } else {
    expectedMatchBonusesPerSeason = Math.round(
      globalLeagueExpectedPerMatch * seasonRounds,
    );
  }

  const expectedFixedRevenuePerSeason = config.fixedRoundRevenueEnabled
    ? config.fixedRoundRevenueAmount * seasonRounds
    : 0;

  const activeClubsForPrizes =
    config.budgetMode === "by_division"
      ? Math.max(
          1,
          divisions.reduce((sum, div) => sum + div.clubsCount, 0),
        )
      : Math.max(1, clubs.length);

  const expectedAveragePrizePerClub = Math.round(
    totalSeasonPrizesPool / activeClubsForPrizes,
  );

  const totalExpectedBonusesAndIncome =
    expectedMatchBonusesPerSeason +
    expectedFixedRevenuePerSeason +
    expectedAveragePrizePerClub;

  const projectedEndBalance =
    budgetMetrics.averagePerClub -
    estimatedClubSeasonSalary +
    totalExpectedBonusesAndIncome;

  const prizesToCirculationRatio =
    budgetMetrics.totalInjected > 0
      ? totalSeasonPrizesPool / budgetMetrics.totalInjected
      : 0;

  const projection: ClubEconomicProjection = {
    seasonRounds,
    squadSize,
    estimatedClubRoundSalary,
    estimatedClubSeasonSalary,
    payrollCoverageRounds,
    minPayrollCoverageRounds,
    maxPayrollCoverageRounds,
    averagePayrollCoverageRounds,
    worstCoverageRounds,
    uncoveredClubsCount,
    uncoveredDivisionsCount,
    lowestCoverageLabel,
    lowestCoverageBudget,
    lowestCoverageRequiredRounds,
    expectedMatchBonusesPerSeason,
    expectedFixedRevenuePerSeason,
    expectedAveragePrizePerClub,
    totalExpectedBonusesAndIncome,
    projectedEndBalance,
    totalSeasonPrizesPool,
    prizesToCirculationRatio,
  };

  // --- Checklist de Regras (Bloqueantes + Avisos + Informativos) ---
  const items: FinanceChecklistItem[] = [];
  const symbol = config.currencySymbol.trim() || "€";

  // 1. Orçamento
  if (config.budgetMode === "single_value" && config.singleBudget <= 0) {
    items.push({
      id: "budget-single-zero",
      severity: "error",
      title: "Orçamento Único Zerado",
      description:
        "Informe um valor inicial maior que zero para o orçamento único dos clubes.",
      targetSection: "step3-budget-mode",
      actionLabel: "Ajustar Orçamento",
    });
  }

  if (config.budgetMode === "by_division") {
    const zeroDivisions = divisions.filter(
      (division) => (config.divisionBudgets[division.id] ?? 0) <= 0,
    );
    if (zeroDivisions.length > 0) {
      const names = zeroDivisions.map((d) => d.name).join(", ");
      items.push({
        id: "budget-division-zero",
        severity: "error",
        title: "Divisão sem Orçamento Definido",
        description: `Defina um valor inicial maior que zero para: ${names}.`,
        targetSection: "step3-budget-mode",
        actionLabel: "Preencher Divisões",
      });
    }
  }

  if (config.budgetMode === "by_club") {
    const zeroClubs = clubs.filter(
      (club) => (config.clubBudgets[club.id] ?? 0) <= 0,
    );
    if (zeroClubs.length > 0) {
      const sample = zeroClubs
        .slice(0, 3)
        .map((club) => club.name)
        .join(", ");
      const extra =
        zeroClubs.length > 3 ? ` e mais ${zeroClubs.length - 3}` : "";
      items.push({
        id: "budget-club-zero",
        severity: "error",
        title: `${zeroClubs.length} ${zeroClubs.length === 1 ? "Clube" : "Clubes"} com Orçamento Zerado`,
        description: `Informe um orçamento inicial para ${sample}${extra} ou use a ação "Aplicar a todos".`,
        targetSection: "step3-budget-mode",
        actionLabel: "Revisar Clubes",
      });
    }
  }

  if (config.currencySymbol.trim().length === 0) {
    items.push({
      id: "currency-symbol-empty",
      severity: "error",
      title: "Símbolo da Moeda Vazio",
      description:
        "Informe ao menos 1 caractere para exibir a moeda na interface da federação.",
      targetSection: "step3-currency",
      actionLabel: "Definir Moeda",
    });
  }

  // Regra: FIN-ROL-01 (ADR 0006) — saldo entre temporadas é sempre contínuo/acumulativo
  if (config.balanceCap !== null && config.balanceCap <= 0) {
    items.push({
      id: "rollover-cap-zero",
      severity: "error",
      title: "Teto de Saldo Inválido",
      description:
        "O teto de saldo ao virar a temporada deve ser maior que zero ou ficar em branco (sem teto).",
      targetSection: "step3-rollover",
      actionLabel: "Ajustar Teto",
    });
  } else if (
    config.balanceCap !== null &&
    config.seasonInjection !== null &&
    config.seasonInjection > config.balanceCap
  ) {
    items.push({
      id: "rollover-injection-above-cap",
      severity: "warning",
      title: "Aporte Acima do Teto de Saldo",
      description: `O aporte por temporada (${formatCurrencyAmount(config.seasonInjection, symbol)}) supera o teto de saldo (${formatCurrencyAmount(config.balanceCap, symbol)}) e será limitado automaticamente na virada.`,
      targetSection: "step3-rollover",
      actionLabel: "Revisar Virada",
    });
  } else if (
    config.balanceCap !== null &&
    budgetMetrics.maxPerClub > config.balanceCap
  ) {
    items.push({
      id: "rollover-cap-below-initial",
      severity: "warning",
      title: "Teto Menor que o Orçamento Inicial",
      description: `O teto de acúmulo (${formatCurrencyAmount(config.balanceCap, symbol)}) é menor que o maior orçamento inicial (${formatCurrencyAmount(budgetMetrics.maxPerClub, symbol)}).`,
      targetSection: "step3-rollover",
      actionLabel: "Ajustar Teto",
    });
  }

  if (config.divisionMovementAdjustmentEnabled) {
    if (config.promotionBonus <= 0 && config.relegationPenalty <= 0) {
      items.push({
        id: "division-movement-zero",
        severity: "warning",
        title: "Ajuste de Divisão sem Valores",
        description:
          "O ajuste por movimento de divisão está ligado, mas o bônus por subir e a penalidade por cair estão zerados.",
        targetSection: "step3-division-movement",
        actionLabel: "Definir Valores",
      });
    }
    if (divisions.length < 2) {
      items.push({
        id: "division-movement-single-div",
        severity: "info",
        title: "Apenas 1 Divisão Configurada",
        description:
          "No Passo 02 há apenas 1 divisão. O bônus por acesso e a penalidade por rebaixamento entram em vigor quando houver 2 ou mais divisões.",
        targetSection: "step3-division-movement",
      });
    }
  }

  // 2. Gastos e saldo
  if (
    config.negativeBalanceMode === "allow_up_to_limit" &&
    config.negativeBalanceLimit <= 0
  ) {
    items.push({
      id: "negative-balance-limit-zero",
      severity: "error",
      title: "Limite de Saldo Negativo Inválido",
      description:
        "Informe um limite positivo de saldo negativo permitido ou altere o modo para Bloquear.",
      targetSection: "step3-spending",
      actionLabel: "Ajustar Limite",
    });
  }

  if (!config.reserveBalanceOnBid) {
    items.push({
      id: "bid-escrow-disabled",
      severity: "warning",
      title: "Reserva de Saldo em Lances Desligada",
      description:
        "Sem reserva (escrow), clubes podem dar múltiplos lances simultâneos acima do caixa disponível.",
      targetSection: "step3-spending",
      actionLabel: "Revisar Escrow",
    });
  }

  // 3. Salários (Bloqueantes frente ao pool + aviso de cobertura da folha)
  if (config.salariesEnabled) {
    if (config.ovrSalaryTiers.length === 0) {
      items.push({
        id: "ovr-table-empty",
        severity: "error",
        title: "Tabela de Salários por OVR Vazia",
        description:
          "Adicione ao menos uma faixa de OVR ou restaure a tabela padrão para calcular os salários.",
        targetSection: "step3-ovr-table",
        actionLabel: "Configurar Faixas",
      });
    } else {
      if (invalidOvrTierIds.size > 0) {
        items.push({
          id: "ovr-table-invalid",
          severity: "error",
          title: "Faixa de OVR com Intervalo Inválido",
          description: `Verifique ${invalidOvrTierIds.size} ${invalidOvrTierIds.size === 1 ? "linha" : "linhas"} onde o OVR mínimo é maior que o máximo ou está fora de ${MIN_PES_OVERALL}–${MAX_PES_OVERALL}.`,
          targetSection: "step3-ovr-table",
          actionLabel: "Corrigir Tabela",
        });
      }

      if (overlappingOvrTierIds.size > 0) {
        items.push({
          id: "ovr-table-overlap",
          severity: "error",
          title: "Faixas de Salário Sobrepostas",
          description:
            "Existem faixas de OVR que se cruzam na tabela salarial. Cada OVR do pool deve pertencer a uma única faixa.",
          targetSection: "step3-ovr-table",
          actionLabel: "Resolver Sobreposição",
        });
      }

      if (poolOvrGapSummary.uncoveredPlayerCount > 0) {
        const rangesText = poolOvrGapSummary.uncoveredRanges
          .map((gap) => formatOvrRange(gap.min, gap.max))
          .join(", ");
        items.push({
          id: "ovr-pool-gap-blocking",
          severity: "error",
          title: "Buraco de Salário frente ao Pool",
          description: `${poolOvrGapSummary.uncoveredPlayerCount} ${poolOvrGapSummary.uncoveredPlayerCount === 1 ? "jogador" : "jogadores"} da pool do Passo 01 (${rangesText}) estão fora de qualquer faixa salarial.`,
          targetSection: "step3-ovr-table",
          actionLabel: "Cobrir Faixas do Pool",
        });
      } else if (ovrCoverageGaps.length > 0 && invalidOvrTierIds.size === 0) {
        const gapsText = ovrCoverageGaps
          .map((gap) => formatOvrRange(gap.min, gap.max))
          .join(", ");
        items.push({
          id: "ovr-table-gaps",
          severity: "warning",
          title: "Lacunas Fora do Pool Atual",
          description: `Todos os atletas do pool atual estão cobertos, mas ${gapsText} não têm faixa cadastrada caso novos atletas sejam importados.`,
          targetSection: "step3-ovr-table",
          actionLabel: "Completar Faixas",
        });
      }
    }

    if (
      estimatedClubRoundSalary > 0 &&
      worstCoverageRounds !== null &&
      minPayrollCoverageRounds !== null &&
      (uncoveredClubsCount > 0 || uncoveredDivisionsCount > 0)
    ) {
      const hasRange =
        maxPayrollCoverageRounds !== null &&
        minPayrollCoverageRounds !== maxPayrollCoverageRounds;
      const sampleNames = uncoveredEntityNames.slice(0, 3).join(", ");
      const extraNames =
        uncoveredEntityNames.length > 3
          ? ` e mais ${uncoveredEntityNames.length - 3}`
          : "";
      const worstBudgetText = formatCompactCurrencyAmount(
        lowestCoverageBudget ?? budgetMetrics.minPerClub,
        symbol,
      );
      const requiredSeasonPayroll =
        estimatedClubRoundSalary * lowestCoverageRequiredRounds;
      const requiredRoundsUnit =
        lowestCoverageRequiredRounds === 1 ? "rodada" : "rodadas";

      let description: string;
      if (config.budgetMode === "by_club" && clubs.length > 0) {
        const clubVerb = uncoveredClubsCount === 1 ? "não cobre" : "não cobrem";
        description = `${uncoveredClubsCount} de ${clubs.length} ${clubs.length === 1 ? "clube" : "clubes"} ${clubVerb} 1 temporada de folha (${sampleNames}${extraNames}). Menor cobertura: ${lowestCoverageLabel ?? "clube"} (${worstBudgetText}), cobrindo ~${worstCoverageRounds} de ${lowestCoverageRequiredRounds} ${requiredRoundsUnit}${hasRange ? ` (faixa geral: ~${minPayrollCoverageRounds}–${maxPayrollCoverageRounds} rodadas)` : ""}.`;
      } else if (config.budgetMode === "by_division" && divisions.length > 0) {
        const divVerb =
          uncoveredDivisionsCount === 1 ? "não cobre" : "não cobrem";
        description = `${uncoveredDivisionsCount} de ${divisions.length} ${divisions.length === 1 ? "divisão" : "divisões"} ${divVerb} 1 temporada de folha (${sampleNames}${extraNames}). Menor cobertura: ${lowestCoverageLabel ?? "divisão"} (${worstBudgetText}), cobrindo ~${worstCoverageRounds} de ${lowestCoverageRequiredRounds} ${requiredRoundsUnit}${hasRange ? ` (faixa geral: ~${minPayrollCoverageRounds}–${maxPayrollCoverageRounds} rodadas)` : ""}.`;
      } else {
        description = `O caixa inicial (${worstBudgetText}) cobre ~${worstCoverageRounds} de ${lowestCoverageRequiredRounds} ${requiredRoundsUnit} estimadas de folha (${formatCompactCurrencyAmount(requiredSeasonPayroll, symbol)}/temporada).`;
      }

      items.push({
        id: "budget-below-season-payroll",
        severity: "warning",
        title: "Orçamento Não Cobre 1 Temporada de Folha",
        description,
        targetSection: "step3-budget-mode",
        actionLabel: "Revisar Orçamento",
      });
    }

    if (config.salaryCapEnabled) {
      if (config.salaryCapAmount <= 0) {
        items.push({
          id: "salary-cap-zero",
          severity: "error",
          title: "Valor do Teto Salarial Zerado",
          description:
            "Informe um valor maior que zero para o teto salarial da folha por rodada.",
          targetSection: "step3-salary-cap",
          actionLabel: "Definir Teto",
        });
      }

      if (
        config.salaryCapExceedAction === "fine" &&
        config.salaryCapFineAmount <= 0
      ) {
        items.push({
          id: "salary-cap-fine-zero",
          severity: "error",
          title: "Valor da Multa de Teto Zerado",
          description:
            "Informe o valor da multa aplicada aos clubes que ultrapassarem o teto salarial.",
          targetSection: "step3-salary-cap",
          actionLabel: "Definir Multa",
        });
      }

      if (
        config.salaryCapExceedAction === "points_deduction" &&
        config.salaryCapPointsDeduction < 1
      ) {
        items.push({
          id: "salary-cap-points-zero",
          severity: "error",
          title: "Perda de Pontos Inválida",
          description:
            "Informe pelo menos 1 ponto a ser descontado ao ultrapassar o teto salarial.",
          targetSection: "step3-salary-cap",
          actionLabel: "Definir Pontos",
        });
      }
    }
  } else {
    items.push({
      id: "salaries-disabled-info",
      severity: "info",
      title: "Folha Salarial Desativada",
      description:
        "Os clubes não pagarão salários recorrentes pelos jogadores do elenco durante a temporada.",
      targetSection: "step3-salaries",
    });
  }

  // 4. Bônus por partida (global + sobrescritas por competição)
  const anyGlobalMatchBonusActive =
    config.winBonusEnabled ||
    config.drawBonusEnabled ||
    config.goalScoredBonusEnabled ||
    config.cleanSheetBonusEnabled ||
    config.lossPenaltyEnabled;

  if (
    anyGlobalMatchBonusActive &&
    !config.matchBonusAppliesTo.leagues &&
    !config.matchBonusAppliesTo.cups
  ) {
    items.push({
      id: "match-bonus-no-scope",
      severity: "error",
      title: "Bônus por Partida sem Escopo",
      description:
        "Selecione ao menos Ligas ou Copas para definir onde o padrão global de bônus por partida vale.",
      targetSection: "step3-match-bonuses",
      actionLabel: "Escolher Escopo",
    });
  }

  const zeroGlobalMatchBonuses = collectZeroMatchBonusLabels(config);
  if (zeroGlobalMatchBonuses.length > 0) {
    items.push({
      id: "match-bonus-zero-values",
      severity: "error",
      title: "Bônus por Partida com Valor Zerado",
      description: `Defina um valor maior que zero no padrão global para: ${zeroGlobalMatchBonuses.join(", ")}.`,
      targetSection: "step3-match-bonuses",
      actionLabel: "Ajustar Bônus",
    });
  }

  const allCompetitionsForOverrides = [
    ...divisions.map((div) => ({ id: div.id, name: div.name })),
    ...cups.map((cup) => ({ id: cup.id, name: cup.name })),
  ];

  for (const comp of allCompetitionsForOverrides) {
    const override = config.matchBonusOverridesByCompetition[comp.id];
    if (!override || override.mode !== "custom") continue;

    const zeroOverrideLabels = collectZeroMatchBonusLabels(override);
    if (zeroOverrideLabels.length > 0) {
      items.push({
        id: `match-bonus-override-zero-${comp.id}`,
        severity: "error",
        title: `Bônus Zerado em ${comp.name}`,
        description: `Na sobrescrita de ${comp.name}, defina um valor maior que zero para: ${zeroOverrideLabels.join(", ")}.`,
        targetSection: "step3-match-bonus-overrides",
        actionLabel: "Ajustar Sobrescrita",
      });
    }
  }

  // 5. Premiações de fim de temporada
  if (config.positionPrizesEnabled) {
    for (const division of divisions) {
      const divVal = divisionPrizeValidations[division.id];
      if (!divVal) continue;

      if (divVal.outOfBoundsRowIds.size > 0) {
        items.push({
          id: `position-prize-overflow-${division.id}`,
          severity: "error",
          title: `Posição Acima do Limite em ${division.name}`,
          description: `${division.name} tem ${division.clubsCount} times, mas há prêmio configurado até a ${divVal.maxConfiguredPosition}ª posição.`,
          targetSection: "step3-position-prizes",
          actionLabel: "Corrigir Posições",
        });
      }

      if (divVal.invalidRowIds.size > 0) {
        items.push({
          id: `position-prize-invalid-${division.id}`,
          severity: "error",
          title: `Faixa de Posição Inválida em ${division.name}`,
          description:
            "Há linhas onde a posição inicial é maior que a final ou menor que 1º.",
          targetSection: "step3-position-prizes",
          actionLabel: "Ajustar Tabela",
        });
      }

      if (divVal.overlappingRowIds.size > 0) {
        items.push({
          id: `position-prize-overlap-${division.id}`,
          severity: "error",
          title: `Posições Sobrepostas em ${division.name}`,
          description:
            "Duas ou mais faixas de premiação cobrem a mesma posição final na tabela.",
          targetSection: "step3-position-prizes",
          actionLabel: "Resolver Conflito",
        });
      }
    }
  }

  if (config.cupPrizesEnabled) {
    for (const cup of cups) {
      const cupVal = cupPrizeValidations[cup.id];
      if (!cupVal || !cupVal.enabled) continue;

      if (cupVal.hasChampionZeroError) {
        items.push({
          id: `cup-prize-champion-zero-${cup.id}`,
          severity: "error",
          title: `Prêmio de Campeão Zerado em ${cup.name}`,
          description: `Informe um valor maior que zero para o campeão de ${cup.name} ou desative a premiação dessa copa.`,
          targetSection: "step3-cup-prizes",
          actionLabel: "Ajustar Copa",
        });
      }

      if (cupVal.hasRunnerUpAboveChampionWarning) {
        items.push({
          id: `cup-prize-runnerup-high-${cup.id}`,
          severity: "warning",
          title: `Vice Recebe Mais que Campeão em ${cup.name}`,
          description: `O prêmio do vice-campeão está maior que o do campeão em ${cup.name}.`,
          targetSection: "step3-cup-prizes",
          actionLabel: "Revisar Copa",
        });
      }

      if (cupVal.hasSemifinalistAboveRunnerUpWarning) {
        items.push({
          id: `cup-prize-semi-high-${cup.id}`,
          severity: "warning",
          title: `Semifinalista Acima do Vice/Campeão em ${cup.name}`,
          description: `O prêmio por semifinal está maior que o prêmio das fases finais em ${cup.name}.`,
          targetSection: "step3-cup-prizes",
          actionLabel: "Revisar Copa",
        });
      }
    }
  }

  const zeroIndividualPrizes: string[] = [];
  if (config.topScorerPrizeEnabled && config.topScorerPrizeAmount <= 0) {
    zeroIndividualPrizes.push("artilheiro");
  }
  if (
    config.bestGoalkeeperPrizeEnabled &&
    config.bestGoalkeeperPrizeAmount <= 0
  ) {
    zeroIndividualPrizes.push("melhor goleiro");
  }
  if (config.fairPlayPrizeEnabled && config.fairPlayPrizeAmount <= 0) {
    zeroIndividualPrizes.push("fair play");
  }
  if (zeroIndividualPrizes.length > 0) {
    items.push({
      id: "individual-prizes-zero",
      severity: "error",
      title: "Premiação Individual Zerada",
      description: `Defina um valor positivo para: ${zeroIndividualPrizes.join(", ")}.`,
      targetSection: "step3-season-prizes",
      actionLabel: "Ajustar Individuais",
    });
  }

  // Aviso: soma de prêmios muito alta perto do orçamento total
  if (
    budgetMetrics.totalInjected > 0 &&
    prizesToCirculationRatio >= HIGH_PRIZES_TO_BUDGET_RATIO
  ) {
    const pct = Math.round(prizesToCirculationRatio * 100);
    items.push({
      id: "prizes-high-vs-budget",
      severity: "warning",
      title: "Soma de Prêmios Muito Alta",
      description: `As premiações somam ${formatCompactCurrencyAmount(totalSeasonPrizesPool, symbol)} (${pct}% do orçamento em circulação de ${formatCompactCurrencyAmount(budgetMetrics.totalInjected, symbol)}), podendo inflacionar a economia da liga.`,
      targetSection: "step3-season-prizes",
      actionLabel: "Revisar Prêmios",
    });
  }

  // 7. Regras adicionais de economia
  if (config.ovrReferenceValueEnabled) {
    if (
      invalidReferenceTierIds.size > 0 ||
      overlappingReferenceTierIds.size > 0
    ) {
      items.push({
        id: "ovr-reference-table-invalid",
        severity: "error",
        title: "Tabela de Valor de Referência Inválida",
        description:
          "Corrija faixas de OVR com intervalo inválido ou sobreposto na tabela de valor de referência.",
        targetSection: "step3-ovr-reference-table",
        actionLabel: "Corrigir Referência",
      });
    }
  }

  if (
    config.fixedRoundRevenueEnabled &&
    config.fixedRoundRevenueAmount <= 0
  ) {
    items.push({
      id: "fixed-round-revenue-zero",
      severity: "warning",
      title: "Receita Fixa por Rodada Zerada",
      description:
        "A receita fixa está ativa com valor zerado. Informe um valor ou desative o recurso.",
      targetSection: "step3-extra-economy",
      actionLabel: "Ajustar Receita",
    });
  }

  if (
    config.negativeBalanceRoundFineEnabled &&
    config.negativeBalanceRoundFineAmount <= 0
  ) {
    items.push({
      id: "negative-round-fine-zero",
      severity: "warning",
      title: "Multa por Saldo Negativo Zerada",
      description:
        "Informe o valor da multa por rodada em saldo negativo ou desative a cobrança.",
      targetSection: "step3-extra-economy",
      actionLabel: "Ajustar Multa",
    });
  }

  const errorCount = items.filter((item) => item.severity === "error").length;
  const warningCount = items.filter(
    (item) => item.severity === "warning",
  ).length;

  if (errorCount === 0) {
    items.unshift({
      id: "finances-ready",
      severity: "success",
      title: "Economia & Premiações Validadas",
      description: loansEnabled
        ? "Orçamento, salários, bônus, premiações e regras de controle prontos para a temporada."
        : "Orçamento, salários, bônus e premiações configurados sem pendências críticas.",
    });
  }

  return {
    budgetMetrics,
    projection,
    invalidOvrTierIds,
    overlappingOvrTierIds,
    ovrCoverageGaps,
    poolOvrGapSummary,
    invalidReferenceTierIds,
    overlappingReferenceTierIds,
    divisionPrizeValidations,
    cupPrizeValidations,
    errorCount,
    warningCount,
    isValid: errorCount === 0,
    items,
  };
}
