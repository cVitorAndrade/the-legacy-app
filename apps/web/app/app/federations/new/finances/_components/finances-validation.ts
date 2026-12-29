import {
  CURRENCY_SYMBOL_MAX_LENGTH,
  MAX_CLUBS_PER_LEAGUE,
  MAX_MARKET_PURCHASE_TAX_PERCENT,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_OPENING_BID_OVR_PERCENT,
  MAX_OVR,
  MAX_PLAYER_RELEASE_REFUND_PERCENT,
  MAX_SALARY_CAP_POINTS_DEDUCTION,
  MIN_MARKET_PURCHASE_TAX_PERCENT,
  MIN_OPENING_BID_OVR_PERCENT,
  MIN_PLAYER_RELEASE_REFUND_PERCENT,
  MIN_SALARY_CAP_POINTS_DEDUCTION,
  applyBasisPointsHalfUp,
  calculateCupStage1TotalRounds,
  calculateLeagueMatchesPerClub,
  getEffectiveCupKnockoutSlots,
  hasCupSemifinals,
  validateContinuousOverallTiers,
  type ContractDraftMode,
  type IndividualPrizeValues,
  type PlayerRatingsMode,
  type ResultDetailLevel,
} from "@repo/contracts";
import {
  DEFAULT_FIXED_OPENING_BID,
  DEFAULT_OPENING_BID_OVR_PERCENT,
  checkOpeningAuctionFinancialFeasibility,
  resolveDraftPositionCategory,
  type FeasibilityClubDemand,
  type FeasibilityOverallRule,
  type FeasibilityPlayerInput,
  type OpeningAuctionClubDeficit,
  type OpeningAuctionFinancialBlockingReason,
  type OpeningAuctionPricingPolicy,
  type OpeningBidMode,
  type PositionCategory,
} from "@repo/draft-core";
import {
  DEFAULT_PLATFORM_BUDGET,
  MAX_PES_OVERALL,
  MIN_PES_OVERALL,
  createDefaultCupPrizeConfig,
  extractIndividualPrizeValues,
  formatCompactCurrencyAmount,
  formatCurrencyAmount,
  getDefaultIndividualPrizeModeForKind,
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

export type FinanceChecklistQuickFix = {
  type: "clamp_position_prizes";
  divisionId: string;
  clubsCount: number;
  label: string;
};

export type FinanceChecklistItem = {
  id: string;
  severity: FinanceValidationSeverity;
  title: string;
  description: string;
  targetSection?: FinanceSectionId;
  actionLabel?: string;
  quickFix?: FinanceChecklistQuickFix;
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
  duplicateRowIds: Set<string>;
  zeroAmountRowIds: Set<string>;
  outOfBoundsRowIds: Set<string>;
  overlappingRowIds: Set<string>;
  exceedsMaxTiers: boolean;
  maxConfiguredPosition: number;
};

export type CupPrizeValidation = {
  cupId: string;
  cupName: string;
  enabled: boolean;
  hasSemifinals: boolean;
  totalCupPrizes: number;
  hasChampionZeroError: boolean;
  hasRunnerUpZeroError: boolean;
  hasSemifinalistZeroError: boolean;
  hasRunnerUpAboveChampionWarning: boolean;
  hasSemifinalistAboveRunnerUpWarning: boolean;
};

export type FinanceOperationsContext = {
  resultDetailLevel?: ResultDetailLevel;
  playerRatingsMode?: PlayerRatingsMode;
};

export type FinanceOpeningAuctionContext = {
  /** Modo de draft atualmente salvo no Passo 05 (`null` se não salvo). */
  draftMode: ContractDraftMode | null;
  openingBidMode?: OpeningBidMode;
  fixedOpeningBid?: number;
  openingBidOvrPercent?: number;
  positionCounts?: {
    goalkeepers: number;
    defenders: number;
    midfielders: number;
    forwards: number;
  };
  overallRules?: readonly FeasibilityOverallRule[];
  preAllocatedPlayers?: ReadonlyArray<{
    playerId: string;
    allocatedClubId: string;
    positions: readonly string[];
    overall: number;
  }>;
  poolPlayers?: ReadonlyArray<{
    id: string;
    position: string;
    overall: number;
  }>;
};

export type OpeningAuctionClubDeficitWithName = OpeningAuctionClubDeficit & {
  clubName: string;
};

export type OpeningAuctionFeasibilitySummary = {
  draftMode: ContractDraftMode | null;
  isBlockingMode: boolean;
  pricingMode: OpeningBidMode;
  effectiveFloorPerSlot: number;
  feasible: boolean;
  blockingReason:
    | OpeningAuctionFinancialBlockingReason
    | "OVR_TABLE_DISABLED_FOR_PCT"
    | null;
  clubDeficits: OpeningAuctionClubDeficitWithName[];
  minRequiredBudgetByClubId: Record<string, number>;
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
  totalIndividualPrizesPool: number;
  excludedIncompatibleIndividualPrizesCount: number;
  /** Percentual inteiro de prêmios sobre o caixa total em circulação (BigInt half_up, zero float). */
  prizesToCirculationPercent: number;
  /** Verdadeiro quando o total de prêmios equivale a >= 50% do caixa total em circulação. */
  isHighPrizesToBudget: boolean;
};

export type FinancesValidationSummary = {
  budgetMetrics: BudgetMetrics;
  projection: ClubEconomicProjection;
  openingAuctionFeasibility: OpeningAuctionFeasibilitySummary | null;
  invalidOvrTierIds: Set<string>;
  overlappingOvrTierIds: Set<string>;
  ovrCoverageGaps: OvrCoverageGap[];
  poolOvrGapSummary: PoolOvrGapSummary;
  invalidReferenceTierIds: Set<string>;
  overlappingReferenceTierIds: Set<string>;
  referenceCoverageGaps: OvrCoverageGap[];
  poolReferenceGapSummary: PoolOvrGapSummary;
  divisionPrizeValidations: Record<string, DivisionPositionPrizeValidation>;
  cupPrizeValidations: Record<string, CupPrizeValidation>;
  errorCount: number;
  warningCount: number;
  isValid: boolean;
  items: FinanceChecklistItem[];
};

// Premissas simétricas em basis points inteiros (zero float — FIN-LED-03, ADR 0008)
const AVG_WIN_RATE_BPS = 3_700; // 37%
const AVG_DRAW_RATE_BPS = 2_600; // 26%
const AVG_LOSS_RATE_BPS = 3_700; // 37%
const AVG_GOALS_PER_MATCH_BPS = 13_000; // 1,30 gol/jogo
const AVG_CLEAN_SHEET_RATE_BPS = 2_800; // 28%
const HIGH_PRIZES_TO_BUDGET_PERCENT = 50n; // 50%

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);

function toNonNegativeBigInt(value: number): bigint {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return 0n;
  }
  return BigInt(Math.trunc(value));
}

function clampBigIntToSafeNumber(value: bigint): number {
  if (value > MAX_SAFE_BIGINT) return Number.MAX_SAFE_INTEGER;
  if (value < MIN_SAFE_BIGINT) return Number.MIN_SAFE_INTEGER;
  return Number(value);
}

function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n || numerator === 0n) return 0n;
  if (numerator > 0n) {
    return (numerator * 2n + denominator) / (denominator * 2n);
  }
  return -((-numerator * 2n + denominator) / (denominator * 2n));
}

function isWithinMonetaryLimit(value: number): boolean {
  return (
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= MAX_MONETARY_ENTRY_AMOUNT_NUMBER
  );
}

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
    isWithinMonetaryLimit(tier.salaryPerRound)
  );
}

/**
 * Regra: FIN-VAL-01 (A08-02) — Faixa de valor de referência OVR exige bounds em 1..99 e referenceValue em 1..1T.
 */
export function isOvrReferenceTierValid(tier: OvrReferenceValueTier): boolean {
  return (
    Number.isInteger(tier.minOverall) &&
    Number.isInteger(tier.maxOverall) &&
    tier.minOverall >= MIN_PES_OVERALL &&
    tier.maxOverall <= MAX_PES_OVERALL &&
    tier.minOverall <= tier.maxOverall &&
    isWithinMonetaryLimit(tier.referenceValue) &&
    tier.referenceValue > 0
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

function findCoverageGapsForItems(
  validItems: readonly OvrRangeItem[],
): OvrCoverageGap[] {
  const uncovered: number[] = [];

  for (let ovr = MIN_PES_OVERALL; ovr <= MAX_PES_OVERALL; ovr++) {
    const covered = validItems.some(
      (tier) => ovr >= tier.minOverall && ovr <= tier.maxOverall,
    );
    if (!covered) {
      uncovered.push(ovr);
    }
  }

  return groupSortedIntegersIntoRanges(uncovered);
}

export function findOvrCoverageGaps(
  tiers: readonly OvrSalaryTier[],
): OvrCoverageGap[] {
  return findCoverageGapsForItems(tiers.filter(isOvrTierRangeValid));
}

export function findReferenceCoverageGaps(
  tiers: readonly OvrReferenceValueTier[],
): OvrCoverageGap[] {
  return findCoverageGapsForItems(tiers.filter(isOvrReferenceTierValid));
}

function findPoolGapsForItems(
  validItems: readonly OvrRangeItem[],
  poolOveralls: readonly number[],
): PoolOvrGapSummary {
  if (poolOveralls.length === 0) {
    return { uncoveredPlayerCount: 0, uncoveredRanges: [] };
  }

  const uncoveredOveralls: number[] = [];

  for (const ovr of poolOveralls) {
    const covered = validItems.some(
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

export function findPoolOvrGaps(
  tiers: readonly OvrSalaryTier[],
  poolOveralls: readonly number[],
): PoolOvrGapSummary {
  return findPoolGapsForItems(tiers.filter(isOvrTierRangeValid), poolOveralls);
}

export function findPoolReferenceGaps(
  tiers: readonly OvrReferenceValueTier[],
  poolOveralls: readonly number[],
): PoolOvrGapSummary {
  return findPoolGapsForItems(
    tiers.filter(isOvrReferenceTierValid),
    poolOveralls,
  );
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

  const firstGap = findCoverageGapsForItems(valid)[0];
  if (firstGap) {
    return { minOverall: firstGap.min, maxOverall: firstGap.max };
  }
  return { minOverall: MIN_PES_OVERALL, maxOverall: 74 };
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

/**
 * Regra: A08-08 — Ajusta automaticamente faixas de premiação por posição para caber em `clubsCount`
 * (remove faixas acima do limite e recorta `positionTo` para `clubsCount`).
 */
export function clampDivisionPositionPrizesToClubCount(
  rows: readonly DivisionPositionPrizeTier[],
  clubsCount: number,
): DivisionPositionPrizeTier[] {
  const safeLimit = Math.max(1, Math.trunc(clubsCount));
  const adjusted: DivisionPositionPrizeTier[] = [];
  for (const row of rows) {
    if (row.positionFrom > safeLimit) {
      continue;
    }
    adjusted.push({
      ...row,
      positionFrom: Math.max(1, row.positionFrom),
      positionTo: Math.min(safeLimit, Math.max(row.positionFrom, row.positionTo)),
    });
  }
  return adjusted;
}

export function formatOvrRange(min: number, max: number): string {
  return min === max ? `OVR ${min}` : `OVR ${min}–${max}`;
}

export function formatPositionPrizeRange(from: number, to: number): string {
  if (from === to) return `${from}º lugar`;
  return `${from}º ao ${to}º`;
}

/**
 * Regra: FIN-PRZ-01, A06-12, T02-06 — Calcula o pool de prêmios da copa usando `hasCupSemifinals`
 * (chave eliminatória efetiva >= 4 clubes) em vez de `totalSlots >= 4`.
 */
export function computeCupPrizeTotal(
  cup: Pick<
    WizardCupContext,
    | "cupFormat"
    | "totalSlots"
    | "groupsCount"
    | "advancePerGroup"
    | "leagueStageQualifiers"
    | "byeSlots"
    | "qualificationRules"
  >,
  prize: CupPrizeConfig,
): number {
  if (!prize.enabled) return 0;
  const semifinalTotal =
    hasCupSemifinals(cup) && prize.semifinalistAmount !== null
      ? toNonNegativeBigInt(prize.semifinalistAmount) * 2n
      : 0n;
  const total =
    toNonNegativeBigInt(prize.championAmount) +
    toNonNegativeBigInt(prize.runnerUpAmount ?? 0) +
    semifinalTotal;
  return clampBigIntToSafeNumber(total);
}

export function computeExpectedNetPerMatch(values: MatchBonusValues): number {
  const netBig =
    (values.winBonusEnabled
      ? applyBasisPointsHalfUp(
          toNonNegativeBigInt(values.winBonusAmount),
          AVG_WIN_RATE_BPS,
        )
      : 0n) +
    (values.drawBonusEnabled
      ? applyBasisPointsHalfUp(
          toNonNegativeBigInt(values.drawBonusAmount),
          AVG_DRAW_RATE_BPS,
        )
      : 0n) +
    (values.goalScoredBonusEnabled
      ? applyBasisPointsHalfUp(
          toNonNegativeBigInt(values.goalScoredBonusAmount),
          AVG_GOALS_PER_MATCH_BPS,
        )
      : 0n) +
    (values.cleanSheetBonusEnabled
      ? applyBasisPointsHalfUp(
          toNonNegativeBigInt(values.cleanSheetBonusAmount),
          AVG_CLEAN_SHEET_RATE_BPS,
        )
      : 0n) -
    (values.lossPenaltyEnabled
      ? applyBasisPointsHalfUp(
          toNonNegativeBigInt(values.lossPenaltyAmount),
          AVG_LOSS_RATE_BPS,
        )
      : 0n);
  return clampBigIntToSafeNumber(netBig);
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

function countEnabledMatchBonuses(values: MatchBonusValues): number {
  return [
    values.winBonusEnabled,
    values.drawBonusEnabled,
    values.goalScoredBonusEnabled,
    values.cleanSheetBonusEnabled,
    values.lossPenaltyEnabled,
  ].filter(Boolean).length;
}

type IndividualPrizeKey =
  | "topScorer"
  | "bestGoalkeeper"
  | "fairPlay"
  | "topAssister"
  | "mostMotms"
  | "highestAvgRating";

const INDIVIDUAL_PRIZE_META: ReadonlyArray<{
  key: IndividualPrizeKey;
  label: string;
  enabledField: keyof IndividualPrizeValues;
  amountField: keyof IndividualPrizeValues;
}> = [
  {
    key: "topScorer",
    label: "artilheiro",
    enabledField: "topScorerPrizeEnabled",
    amountField: "topScorerPrizeAmount",
  },
  {
    key: "bestGoalkeeper",
    label: "melhor goleiro",
    enabledField: "bestGoalkeeperPrizeEnabled",
    amountField: "bestGoalkeeperPrizeAmount",
  },
  {
    key: "fairPlay",
    label: "fair play",
    enabledField: "fairPlayPrizeEnabled",
    amountField: "fairPlayPrizeAmount",
  },
  {
    key: "topAssister",
    label: "líder de assistências",
    enabledField: "topAssisterPrizeEnabled",
    amountField: "topAssisterPrizeAmount",
  },
  {
    key: "mostMotms",
    label: "mais MOTMs",
    enabledField: "mostMotmsPrizeEnabled",
    amountField: "mostMotmsPrizeAmount",
  },
  {
    key: "highestAvgRating",
    label: "maior nota média",
    enabledField: "highestAvgRatingPrizeEnabled",
    amountField: "highestAvgRatingPrizeAmount",
  },
];

function collectZeroIndividualPrizeLabels(
  values: IndividualPrizeValues,
): string[] {
  const labels: string[] = [];
  for (const meta of INDIVIDUAL_PRIZE_META) {
    const enabled = Boolean(values[meta.enabledField]);
    const amount = Number(values[meta.amountField]);
    if (enabled && amount <= 0) {
      labels.push(meta.label);
    }
  }
  return labels;
}

function countEnabledIndividualPrizes(values: IndividualPrizeValues): number {
  let count = 0;
  for (const meta of INDIVIDUAL_PRIZE_META) {
    if (values[meta.enabledField]) {
      count += 1;
    }
  }
  return count;
}

/**
 * Regra: FIN-PRZ-01, MAT-RPT-01, T04-01 — Verifica se o prêmio individual é apurável sob o
 * `resultDetailLevel` e `playerRatingsMode` configurados no Passo 04.
 */
export function isIndividualPrizeCompatibleWithOperations(
  key: IndividualPrizeKey,
  operations?: FinanceOperationsContext,
): boolean {
  if (!operations) return true;
  const detail = operations.resultDetailLevel;
  const ratings = operations.playerRatingsMode;

  if (key === "bestGoalkeeper") {
    return true;
  }
  if (key === "topScorer") {
    return detail !== "score_only";
  }
  if (key === "fairPlay" || key === "topAssister" || key === "mostMotms") {
    return !detail || detail === "full_with_cards";
  }
  // highestAvgRating exige full_with_cards + playerRatingsMode === 'required'
  if (detail && detail !== "full_with_cards") {
    return false;
  }
  const effectiveRatings: PlayerRatingsMode = ratings ?? "off";
  return effectiveRatings === "required";
}

function getDivisionEffectiveClubCount(division: WizardDivisionContext): number {
  if (division.clubIds && division.clubIds.length > 0) {
    return division.clubIds.length;
  }
  return Math.max(0, division.clubsCount);
}

/**
 * Regra: CMP-FMT-01, T02-05 — Partidas efetivamente jogadas por clube na divisão
 * (exclui folgas `bye` em ligas ímpares).
 */
export function getDivisionMatchesPerClub(
  division: WizardDivisionContext,
): number {
  if (
    typeof division.matchesPerClub === "number" &&
    Number.isFinite(division.matchesPerClub) &&
    division.matchesPerClub > 0
  ) {
    return Math.trunc(division.matchesPerClub);
  }
  const effectiveClubs = getDivisionEffectiveClubCount(division);
  if (effectiveClubs >= 2 && effectiveClubs % 2 === 1) {
    if (division.roundsCount === effectiveClubs) {
      return calculateLeagueMatchesPerClub(effectiveClubs, "single");
    }
    if (division.roundsCount === effectiveClubs * 2) {
      return calculateLeagueMatchesPerClub(effectiveClubs, "round_trip");
    }
  }
  return Math.max(1, division.roundsCount);
}

/**
 * Estima a soma de partidas-clube disputadas numa copa (cada jogo gera 2 aparições de clube),
 * usada na projeção de bônus por partida quando copas têm bônus ativos (`A08-07`, `T02-05`).
 */
function estimateCupClubMatchAppearances(cup: WizardCupContext): number {
  const koSlots = getEffectiveCupKnockoutSlots(cup);
  const koMatches = Math.max(0, koSlots - 1);
  // Estimativa conservadora: 1 jogo por confronto de mata-mata (×2 clubes por jogo)
  const koAppearances = koMatches * 2;

  if (cup.cupFormat === "knockout") {
    return koAppearances;
  }

  const byeSlots =
    typeof cup.byeSlots === "number"
      ? Math.max(0, Math.trunc(cup.byeSlots))
      : (cup.qualificationRules ?? [])
          .filter((r) => r.entryStage === "knockout_bye")
          .reduce((sum, r) => sum + Math.max(0, Math.trunc(r.slotsCount)), 0);
  const initialSlots = Math.max(0, cup.totalSlots - byeSlots);

  const stage1Format = cup.groupStageMatchFormat ?? "round_trip";
  const stage1Rounds = calculateCupStage1TotalRounds({
    cupFormat: cup.cupFormat,
    initialStageSlots: initialSlots,
    groupsCount: cup.groupsCount,
    groupStageMatchFormat: stage1Format,
  });

  if (!stage1Rounds || initialSlots < 2) {
    return koAppearances;
  }

  if (
    cup.cupFormat === "groups_knockout" &&
    cup.groupsCount &&
    cup.groupsCount >= 2
  ) {
    const avgGroupSize = Math.max(2, Math.floor(initialSlots / cup.groupsCount));
    const matchesPerClubInGroup = calculateLeagueMatchesPerClub(
      avgGroupSize,
      stage1Format,
    );
    return initialSlots * matchesPerClubInGroup + koAppearances;
  }

  const matchesPerClubInLeagueStage = calculateLeagueMatchesPerClub(
    initialSlots,
    stage1Format,
  );
  return initialSlots * matchesPerClubInLeagueStage + koAppearances;
}

/**
 * Resolve o mapa `clubId -> WizardDivisionContext` respeitando `division.clubIds` (`CMP-DIV-01`, `T02-04`)
 * e `club.divisionId`, com ordenação por `divisionLevel ASC` e fallback determinístico por `clubsCount`
 * apenas para rascunhos legados com 2+ divisões sem `clubIds`.
 */
function buildClubDivisionMap(
  sortedDivisions: readonly WizardDivisionContext[],
  clubs: readonly WizardClubContext[],
): Map<string, WizardDivisionContext> {
  const divisionById = new Map<string, WizardDivisionContext>();
  const clubToDivision = new Map<string, WizardDivisionContext>();

  for (const division of sortedDivisions) {
    divisionById.set(division.id, division);
    if (division.clubIds && division.clubIds.length > 0) {
      for (const clubId of division.clubIds) {
        if (!clubToDivision.has(clubId)) {
          clubToDivision.set(clubId, division);
        }
      }
    }
  }

  for (const club of clubs) {
    if (clubToDivision.has(club.id)) continue;
    if (club.divisionId && divisionById.has(club.divisionId)) {
      clubToDivision.set(club.id, divisionById.get(club.divisionId)!);
    } else if (sortedDivisions.length === 1 && sortedDivisions[0]) {
      clubToDivision.set(club.id, sortedDivisions[0]);
    }
  }

  // Fallback legado (T05-06): quando 2+ divisões vierem sem `clubIds` e nenhum clube tiver `divisionId`,
  // particiona deterministicamente os clubes por `clubsCount` na ordem `divisionLevel ASC`.
  if (
    sortedDivisions.length >= 2 &&
    clubToDivision.size === 0 &&
    clubs.length > 0
  ) {
    let offset = 0;
    for (let i = 0; i < sortedDivisions.length; i++) {
      const division = sortedDivisions[i]!;
      const isLast = i === sortedDivisions.length - 1;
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

  return clubToDivision;
}

/**
 * Resolve o orçamento inicial efetivo de cada clube segundo `budgetMode` e `division.clubIds` (`T02-04`).
 */
export function resolveClubInitialBudgetsMap(
  config: FinancesConfig,
  divisions: readonly WizardDivisionContext[],
  clubs: readonly WizardClubContext[],
): Record<string, number> {
  const sortedDivisions = [...divisions].sort(
    (a, b) => a.divisionLevel - b.divisionLevel,
  );
  const clubToDivision = buildClubDivisionMap(sortedDivisions, clubs);
  const result: Record<string, number> = {};

  for (const club of clubs) {
    if (config.budgetMode === "platform_default") {
      result[club.id] = DEFAULT_PLATFORM_BUDGET;
    } else if (config.budgetMode === "single_value") {
      result[club.id] = Math.max(0, Math.trunc(config.singleBudget));
    } else if (config.budgetMode === "by_division") {
      const div = clubToDivision.get(club.id);
      result[club.id] = div
        ? Math.max(0, Math.trunc(config.divisionBudgets[div.id] ?? 0))
        : 0;
    } else {
      result[club.id] = Math.max(0, Math.trunc(config.clubBudgets[club.id] ?? 0));
    }
  }

  return result;
}

export function computeBudgetMetrics(
  config: FinancesConfig,
  divisions: readonly WizardDivisionContext[],
  clubs: readonly WizardClubContext[],
): BudgetMetrics {
  const mode = config.budgetMode;
  const clubsCount = BigInt(Math.max(1, clubs.length));

  if (mode === "platform_default") {
    return {
      mode,
      averagePerClub: DEFAULT_PLATFORM_BUDGET,
      minPerClub: DEFAULT_PLATFORM_BUDGET,
      maxPerClub: DEFAULT_PLATFORM_BUDGET,
      totalInjected: clampBigIntToSafeNumber(
        BigInt(DEFAULT_PLATFORM_BUDGET) * clubsCount,
      ),
    };
  }

  if (mode === "single_value") {
    const amountBig = toNonNegativeBigInt(config.singleBudget);
    const amount = clampBigIntToSafeNumber(amountBig);
    return {
      mode,
      averagePerClub: amount,
      minPerClub: amount,
      maxPerClub: amount,
      totalInjected: clampBigIntToSafeNumber(amountBig * clubsCount),
    };
  }

  if (mode === "by_division") {
    if (divisions.length === 0) {
      return {
        mode,
        averagePerClub: DEFAULT_PLATFORM_BUDGET,
        minPerClub: DEFAULT_PLATFORM_BUDGET,
        maxPerClub: DEFAULT_PLATFORM_BUDGET,
        totalInjected: clampBigIntToSafeNumber(
          BigInt(DEFAULT_PLATFORM_BUDGET) * clubsCount,
        ),
      };
    }

    let totalClubsInDivisions = 0n;
    let totalInjectedBig = 0n;
    let minPerClub = Number.POSITIVE_INFINITY;
    let maxPerClub = 0;

    for (const division of divisions) {
      const weight = BigInt(getDivisionEffectiveClubCount(division));
      const valueBig = toNonNegativeBigInt(
        config.divisionBudgets[division.id] ?? 0,
      );
      const value = clampBigIntToSafeNumber(valueBig);
      totalClubsInDivisions += weight;
      totalInjectedBig += valueBig * weight;
      minPerClub = Math.min(minPerClub, value);
      maxPerClub = Math.max(maxPerClub, value);
    }

    const averagePerClub =
      totalClubsInDivisions > 0n
        ? clampBigIntToSafeNumber(
            divRoundHalfUp(totalInjectedBig, totalClubsInDivisions),
          )
        : 0;

    return {
      mode,
      averagePerClub,
      minPerClub: Number.isFinite(minPerClub) ? minPerClub : 0,
      maxPerClub,
      totalInjected: clampBigIntToSafeNumber(totalInjectedBig),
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

  let totalInjectedBig = 0n;
  let minPerClub = Number.POSITIVE_INFINITY;
  let maxPerClub = 0;

  for (const club of clubs) {
    const valueBig = toNonNegativeBigInt(config.clubBudgets[club.id] ?? 0);
    const value = clampBigIntToSafeNumber(valueBig);
    totalInjectedBig += valueBig;
    minPerClub = Math.min(minPerClub, value);
    maxPerClub = Math.max(maxPerClub, value);
  }

  return {
    mode,
    averagePerClub: clampBigIntToSafeNumber(
      divRoundHalfUp(totalInjectedBig, BigInt(clubs.length)),
    ),
    minPerClub: Number.isFinite(minPerClub) ? minPerClub : 0,
    maxPerClub,
    totalInjected: clampBigIntToSafeNumber(totalInjectedBig),
  };
}

function validateDivisionPositionPrizes(
  division: WizardDivisionContext,
  rows: readonly DivisionPositionPrizeTier[],
): DivisionPositionPrizeValidation {
  const invalidRowIds = new Set<string>();
  const duplicateRowIds = new Set<string>();
  const zeroAmountRowIds = new Set<string>();
  const outOfBoundsRowIds = new Set<string>();
  const overlappingRowIds = new Set<string>();
  const seenIds = new Set<string>();
  const validRows: DivisionPositionPrizeTier[] = [];
  let maxConfiguredPosition = 0;
  let totalDivisionPrizesBig = 0n;

  for (const row of rows) {
    const normalizedId = row.id.trim();
    if (normalizedId.length === 0) {
      invalidRowIds.add(row.id);
    } else if (seenIds.has(normalizedId)) {
      duplicateRowIds.add(row.id);
    } else {
      seenIds.add(normalizedId);
    }

    const hasInvalidOrder =
      !Number.isInteger(row.positionFrom) ||
      !Number.isInteger(row.positionTo) ||
      row.positionFrom < 1 ||
      row.positionTo < 1 ||
      row.positionFrom > MAX_CLUBS_PER_LEAGUE ||
      row.positionTo > MAX_CLUBS_PER_LEAGUE ||
      row.positionFrom > row.positionTo ||
      !isWithinMonetaryLimit(row.amount);

    if (hasInvalidOrder) {
      invalidRowIds.add(row.id);
      continue;
    }

    // Regra: FIN-PRZ-01 (A08-08) — prêmio por posição deve ser estritamente > 0
    if (row.amount <= 0) {
      zeroAmountRowIds.add(row.id);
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
    const effectiveSlots = BigInt(
      Math.max(0, effectiveTo - row.positionFrom + 1),
    );
    totalDivisionPrizesBig += effectiveSlots * toNonNegativeBigInt(row.amount);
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
    totalDivisionPrizes: clampBigIntToSafeNumber(totalDivisionPrizesBig),
    invalidRowIds,
    duplicateRowIds,
    zeroAmountRowIds,
    outOfBoundsRowIds,
    overlappingRowIds,
    exceedsMaxTiers: rows.length > MAX_CLUBS_PER_LEAGUE,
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
    let totalBig = 0n;
    for (const ovr of poolOveralls) {
      const tier = validTiers.find(
        (item) => ovr >= item.minOverall && ovr <= item.maxOverall,
      );
      totalBig += toNonNegativeBigInt(tier?.salaryPerRound ?? 0);
    }
    return clampBigIntToSafeNumber(
      divRoundHalfUp(totalBig, BigInt(poolOveralls.length)),
    );
  }

  let totalTiersBig = 0n;
  for (const tier of validTiers) {
    totalTiersBig += toNonNegativeBigInt(tier.salaryPerRound);
  }
  return clampBigIntToSafeNumber(
    divRoundHalfUp(totalTiersBig, BigInt(validTiers.length)),
  );
}

/**
 * Regra: DRF-FIN-01, FIN-VAL-01 (A08-04) — Avalia viabilidade financeira clube a clube
 * para o Leilão de Abertura consumindo `checkOpeningAuctionFinancialFeasibility` de `@repo/draft-core`.
 */
function evaluateOpeningAuctionFeasibility(params: {
  config: FinancesConfig;
  sortedDivisions: readonly WizardDivisionContext[];
  clubs: readonly WizardClubContext[];
  squadSize: number;
  openingAuctionContext?: FinanceOpeningAuctionContext;
}): OpeningAuctionFeasibilitySummary | null {
  const { config, sortedDivisions, clubs, squadSize, openingAuctionContext } =
    params;

  if (!openingAuctionContext || clubs.length === 0) {
    return null;
  }

  const isBlockingMode = openingAuctionContext.draftMode === "opening_auction";
  const requestedPricingMode: OpeningBidMode =
    openingAuctionContext.openingBidMode ?? "fixed";
  const fixedFloor = Math.max(
    1,
    Math.trunc(
      openingAuctionContext.fixedOpeningBid ?? DEFAULT_FIXED_OPENING_BID,
    ),
  );
  const ovrPercent = Math.trunc(
    openingAuctionContext.openingBidOvrPercent ??
      DEFAULT_OPENING_BID_OVR_PERCENT,
  );

  // Regra: FIN-VAL-01 (A08-03/04) — modo % OVR no Leilão de Abertura exige Tabela OVR ativa no Passo 03
  if (
    requestedPricingMode === "ovr_reference_pct" &&
    !config.ovrReferenceValueEnabled
  ) {
    return {
      draftMode: openingAuctionContext.draftMode,
      isBlockingMode,
      pricingMode: "ovr_reference_pct",
      effectiveFloorPerSlot: 1,
      feasible: false,
      blockingReason: "OVR_TABLE_DISABLED_FOR_PCT",
      clubDeficits: [],
      minRequiredBudgetByClubId: {},
    };
  }

  const clubBudgetsById = resolveClubInitialBudgetsMap(
    config,
    sortedDivisions,
    clubs,
  );
  const clubNameById = new Map(clubs.map((c) => [c.id, c.name]));

  const pricingPolicy: OpeningAuctionPricingPolicy = {
    openingBidMode:
      requestedPricingMode === "ovr_reference_pct" &&
      config.ovrReferenceValueEnabled
        ? "ovr_reference_pct"
        : "fixed",
    fixedOpeningBid: fixedFloor,
    openingBidOvrPercent: ovrPercent,
    ovrReferenceValueEnabled: config.ovrReferenceValueEnabled,
    ovrReferenceValueTiers: config.ovrReferenceValueTiers,
  };

  const overallRules = openingAuctionContext.overallRules ?? [];
  const preAllocated = openingAuctionContext.preAllocatedPlayers ?? [];
  const rawPool = openingAuctionContext.poolPlayers;
  const posCounts = openingAuctionContext.positionCounts;

  // Caso possua pool + cotas detalhadas do Passo 01, executa o solver 2D exato de `@repo/draft-core`
  if (rawPool && rawPool.length > 0 && posCounts) {
    const activeClubIdSet = new Set(clubs.map((c) => c.id));
    const poolById = new Map(rawPool.map((p) => [p.id, p]));
    const preAllocatedPlayerIds = new Set<string>();
    const preAllocationsByClubId = new Map<
      string,
      Array<{ category: PositionCategory; overall: number }>
    >();

    for (const alloc of preAllocated) {
      if (
        !activeClubIdSet.has(alloc.allocatedClubId) ||
        !poolById.has(alloc.playerId) ||
        preAllocatedPlayerIds.has(alloc.playerId)
      ) {
        continue;
      }
      // Regra: T01-06 — prioriza a posição viva do catálogo OPT sobre snapshot do storage
      const primaryPos =
        poolById.get(alloc.playerId)!.position || alloc.positions[0] || "";
      const category = resolveDraftPositionCategory(primaryPos);
      if (!category) continue;

      preAllocatedPlayerIds.add(alloc.playerId);
      const list = preAllocationsByClubId.get(alloc.allocatedClubId) ?? [];
      list.push({
        category,
        overall: poolById.get(alloc.playerId)!.overall,
      });
      preAllocationsByClubId.set(alloc.allocatedClubId, list);
    }

    const availablePool: FeasibilityPlayerInput[] = [];
    for (const player of rawPool) {
      if (preAllocatedPlayerIds.has(player.id)) continue;
      const category = resolveDraftPositionCategory(player.position);
      if (!category) continue;
      availablePool.push({
        id: player.id,
        category,
        overall: player.overall,
      });
    }

    const clubDemands: Array<FeasibilityClubDemand & { initialBudget: number }> =
      clubs.map((club) => {
        const allocated = preAllocationsByClubId.get(club.id) ?? [];
        const remPos: Record<PositionCategory, number> = {
          GK: posCounts.goalkeepers,
          DEF: posCounts.defenders,
          MID: posCounts.midfielders,
          FWD: posCounts.forwards,
        };
        const remRules: Record<string, number> = {};
        for (const rule of overallRules) {
          remRules[rule.id] = rule.quantity;
        }

        for (const item of allocated) {
          remPos[item.category] = Math.max(0, remPos[item.category] - 1);
          for (const rule of overallRules) {
            if (
              item.overall >= rule.range.min &&
              item.overall <= rule.range.max
            ) {
              remRules[rule.id] = Math.max(0, (remRules[rule.id] ?? 0) - 1);
            }
          }
        }

        const remainingSlots =
          remPos.GK + remPos.DEF + remPos.MID + remPos.FWD;

        return {
          clubId: club.id,
          remainingPositions: remPos,
          remainingOverallRules: remRules,
          remainingSlots,
          initialBudget: clubBudgetsById[club.id] ?? 0,
        };
      });

    const result = checkOpeningAuctionFinancialFeasibility({
      availablePool,
      clubs: clubDemands,
      overallRules,
      pricingPolicy,
    });

    // Calcula o piso efetivo por vaga para fallback quando a pool do Passo 01 ainda está incompleta
    const computeFallbackEffectiveFloor = (): number | null => {
      if (pricingPolicy.openingBidMode === "fixed") {
        return fixedFloor;
      }
      if (
        ovrPercent < MIN_OPENING_BID_OVR_PERCENT ||
        ovrPercent > MAX_OPENING_BID_OVR_PERCENT
      ) {
        return null;
      }
      const validRefTiers = config.ovrReferenceValueTiers.filter(
        isOvrReferenceTierValid,
      );
      if (validRefTiers.length === 0) return null;
      const minRefValue = Math.min(
        ...validRefTiers.map((tier) => tier.referenceValue),
      );
      const scaled = applyBasisPointsHalfUp(
        BigInt(minRefValue),
        ovrPercent * 100,
      );
      return Math.max(1, clampBigIntToSafeNumber(scaled));
    };

    // Se a pool do Passo 01 ainda estiver incompleta (`SETUP_INFEASIBLE`), ainda sinaliza
    // déficits óbvios de piso por clube (fixo ou % OVR) para o organizador não ficar cego no Passo 03.
    if (result.blockingReason === "SETUP_INFEASIBLE") {
      const fallbackFloor = computeFallbackEffectiveFloor();
      if (fallbackFloor !== null) {
        const fallbackDeficits: OpeningAuctionClubDeficitWithName[] = [];
        const fallbackMinByClub: Record<string, number> = {};
        for (const demand of clubDemands) {
          const minReq = clampBigIntToSafeNumber(
            BigInt(demand.remainingSlots) * BigInt(fallbackFloor),
          );
          fallbackMinByClub[demand.clubId] = minReq;
          if (demand.initialBudget < minReq) {
            fallbackDeficits.push({
              clubId: demand.clubId,
              clubName: clubNameById.get(demand.clubId) ?? demand.clubId,
              initialBudget: demand.initialBudget,
              minRequiredBudget: minReq,
              deficit: minReq - demand.initialBudget,
              remainingSlots: demand.remainingSlots,
            });
          }
        }
        if (fallbackDeficits.length > 0) {
          return {
            draftMode: openingAuctionContext.draftMode,
            isBlockingMode,
            pricingMode: pricingPolicy.openingBidMode,
            effectiveFloorPerSlot: fallbackFloor,
            feasible: false,
            blockingReason: "INSUFFICIENT_CLUB_BUDGET",
            clubDeficits: fallbackDeficits,
            minRequiredBudgetByClubId: fallbackMinByClub,
          };
        }
      }
    }

    return {
      draftMode: openingAuctionContext.draftMode,
      isBlockingMode,
      pricingMode: pricingPolicy.openingBidMode,
      effectiveFloorPerSlot: result.effectiveFloorPerSlot,
      feasible: result.feasible,
      blockingReason: result.blockingReason,
      clubDeficits: result.clubDeficits.map((deficit) => ({
        ...deficit,
        clubName: clubNameById.get(deficit.clubId) ?? deficit.clubId,
      })),
      minRequiredBudgetByClubId: result.minRequiredBudgetByClubId,
    };
  }

  // Fallback determinístico clube a clube (piso fixo ou % OVR) quando chamado sem `poolPlayers`
  let fallbackFloor = fixedFloor;
  if (pricingPolicy.openingBidMode === "ovr_reference_pct") {
    const refContinuous = validateContinuousOverallTiers(
      config.ovrReferenceValueTiers,
      MIN_PES_OVERALL,
      MAX_PES_OVERALL,
    );
    const validRefTiers = config.ovrReferenceValueTiers.filter(
      isOvrReferenceTierValid,
    );
    if (
      ovrPercent < MIN_OPENING_BID_OVR_PERCENT ||
      ovrPercent > MAX_OPENING_BID_OVR_PERCENT ||
      !refContinuous.valid ||
      validRefTiers.length === 0
    ) {
      return {
        draftMode: openingAuctionContext.draftMode,
        isBlockingMode,
        pricingMode: "ovr_reference_pct",
        effectiveFloorPerSlot: 1,
        feasible: false,
        blockingReason: "INVALID_PRICING_POLICY",
        clubDeficits: [],
        minRequiredBudgetByClubId: {},
      };
    }
    const minRefValue = Math.min(
      ...validRefTiers.map((tier) => tier.referenceValue),
    );
    fallbackFloor = Math.max(
      1,
      clampBigIntToSafeNumber(
        applyBasisPointsHalfUp(BigInt(minRefValue), ovrPercent * 100),
      ),
    );
  }

  const safeSlots = Math.max(1, Math.trunc(squadSize));
  const minRequiredPerClub = clampBigIntToSafeNumber(
    BigInt(safeSlots) * BigInt(fallbackFloor),
  );
  const clubDeficits: OpeningAuctionClubDeficitWithName[] = [];
  const minRequiredBudgetByClubId: Record<string, number> = {};

  for (const club of clubs) {
    const initialBudget = clubBudgetsById[club.id] ?? 0;
    minRequiredBudgetByClubId[club.id] = minRequiredPerClub;
    if (initialBudget < minRequiredPerClub) {
      clubDeficits.push({
        clubId: club.id,
        clubName: club.name,
        initialBudget,
        minRequiredBudget: minRequiredPerClub,
        deficit: minRequiredPerClub - initialBudget,
        remainingSlots: safeSlots,
      });
    }
  }

  return {
    draftMode: openingAuctionContext.draftMode,
    isBlockingMode,
    pricingMode: pricingPolicy.openingBidMode,
    effectiveFloorPerSlot: fallbackFloor,
    feasible: clubDeficits.length === 0,
    blockingReason:
      clubDeficits.length > 0 ? "INSUFFICIENT_CLUB_BUDGET" : null,
    clubDeficits,
    minRequiredBudgetByClubId,
  };
}

export function validateFinancesConfig(params: {
  config: FinancesConfig;
  divisions: readonly WizardDivisionContext[];
  clubs: readonly WizardClubContext[];
  cups?: readonly WizardCupContext[];
  loansEnabled: boolean;
  poolOveralls?: readonly number[];
  squadSize?: number;
  operationsContext?: FinanceOperationsContext;
  openingAuctionContext?: FinanceOpeningAuctionContext;
}): FinancesValidationSummary {
  const {
    config,
    divisions,
    clubs,
    cups = [],
    loansEnabled,
    poolOveralls = [],
    squadSize = 20,
    operationsContext,
    openingAuctionContext,
  } = params;

  // Regra: T02-08 — sempre iterar divisões ordenadas por divisionLevel ASC
  const sortedDivisions = [...divisions].sort(
    (a, b) => a.divisionLevel - b.divisionLevel,
  );
  const clubToDivision = buildClubDivisionMap(sortedDivisions, clubs);
  const budgetMetrics = computeBudgetMetrics(config, sortedDivisions, clubs);

  // Salários & OVR do pool (escala contínua 1..99 — FIN-SAL-01, A08-02)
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

  // Tabela de valor de referência por OVR (Seção 7 — FIN-VAL-01, A08-02/03)
  const invalidReferenceTierIds = config.ovrReferenceValueEnabled
    ? findInvalidReferenceTierIds(config.ovrReferenceValueTiers)
    : new Set<string>();
  const overlappingReferenceTierIds = config.ovrReferenceValueEnabled
    ? findOverlappingReferenceTierIds(config.ovrReferenceValueTiers)
    : new Set<string>();
  const referenceCoverageGaps = config.ovrReferenceValueEnabled
    ? findReferenceCoverageGaps(config.ovrReferenceValueTiers)
    : [];
  const poolReferenceGapSummary = config.ovrReferenceValueEnabled
    ? findPoolReferenceGaps(config.ovrReferenceValueTiers, poolOveralls)
    : { uncoveredPlayerCount: 0, uncoveredRanges: [] };

  // Premiações por posição por divisão (Seção 5)
  const divisionPrizeValidations: Record<
    string,
    DivisionPositionPrizeValidation
  > = {};
  let totalPositionPrizesBig = 0n;

  for (const division of sortedDivisions) {
    const rows = config.positionPrizesByDivision[division.id] ?? [];
    const divValidation = validateDivisionPositionPrizes(division, rows);
    divisionPrizeValidations[division.id] = divValidation;
    if (config.positionPrizesEnabled) {
      totalPositionPrizesBig += toNonNegativeBigInt(
        divValidation.totalDivisionPrizes,
      );
    }
  }

  // Premiações por copa (Seção 5 — usando hasCupSemifinals, A06-12, T02-06)
  const cupPrizeValidations: Record<string, CupPrizeValidation> = {};
  let totalCupPrizesBig = 0n;
  let activeCupsWithPrizesCount = 0;

  for (const cup of cups) {
    const prize =
      config.cupPrizesByCup[cup.id] ?? createDefaultCupPrizeConfig(cup);
    const active = config.cupPrizesEnabled && prize.enabled;
    const cupHasSemifinals = hasCupSemifinals(cup);
    const cupTotal = active ? computeCupPrizeTotal(cup, prize) : 0;

    if (active) {
      activeCupsWithPrizesCount += 1;
    }

    const hasChampionZeroError = active && prize.championAmount <= 0;
    const hasRunnerUpZeroError =
      active && prize.runnerUpAmount !== null && prize.runnerUpAmount <= 0;
    const hasSemifinalistZeroError =
      active &&
      cupHasSemifinals &&
      prize.semifinalistAmount !== null &&
      prize.semifinalistAmount <= 0;
    const hasRunnerUpAboveChampionWarning =
      active &&
      prize.runnerUpAmount !== null &&
      prize.runnerUpAmount > 0 &&
      prize.runnerUpAmount > prize.championAmount;
    const hasSemifinalistAboveRunnerUpWarning =
      active &&
      cupHasSemifinals &&
      prize.semifinalistAmount !== null &&
      prize.semifinalistAmount > 0 &&
      ((prize.runnerUpAmount !== null &&
        prize.semifinalistAmount > prize.runnerUpAmount) ||
        prize.semifinalistAmount > prize.championAmount);

    cupPrizeValidations[cup.id] = {
      cupId: cup.id,
      cupName: cup.name,
      enabled: active,
      hasSemifinals: cupHasSemifinals,
      totalCupPrizes: cupTotal,
      hasChampionZeroError,
      hasRunnerUpZeroError,
      hasSemifinalistZeroError,
      hasRunnerUpAboveChampionWarning,
      hasSemifinalistAboveRunnerUpWarning,
    };

    totalCupPrizesBig += toNonNegativeBigInt(cupTotal);
  }

  // Prêmios Individuais por competição (FIN-PRZ-01, A08-07, T04-01)
  // Ligas herdam o padrão global; Copas nascem desativadas; prêmios incompatíveis com Passo 04 não entram na projeção.
  const allCompetitionsForIndividual: Array<{
    id: string;
    kind: "league" | "cup";
    name: string;
  }> = [
    ...sortedDivisions.map((div) => ({
      id: div.id,
      kind: "league" as const,
      name: div.name,
    })),
    ...cups.map((cup) => ({
      id: cup.id,
      kind: "cup" as const,
      name: cup.name,
    })),
  ];

  const globalIndividualValues = extractIndividualPrizeValues(config);
  let totalIndividualPrizesPoolBig = 0n;
  let excludedIncompatibleIndividualPrizesCount = 0;
  const incompatiblePrizeLabelSet = new Set<string>();

  if (allCompetitionsForIndividual.length === 0) {
    // Fallback para testes sem competições: avalia o conjunto global 1×
    for (const meta of INDIVIDUAL_PRIZE_META) {
      if (!globalIndividualValues[meta.enabledField]) continue;
      if (
        !isIndividualPrizeCompatibleWithOperations(meta.key, operationsContext)
      ) {
        excludedIncompatibleIndividualPrizesCount += 1;
        incompatiblePrizeLabelSet.add(meta.label);
        continue;
      }
      totalIndividualPrizesPoolBig += toNonNegativeBigInt(
        Number(globalIndividualValues[meta.amountField]),
      );
    }
  } else {
    for (const comp of allCompetitionsForIndividual) {
      const override = config.individualPrizeOverridesByCompetition[comp.id];
      const effectiveMode =
        override?.mode ?? getDefaultIndividualPrizeModeForKind(comp.kind);
      if (effectiveMode === "disabled") continue;

      const sourceValues =
        effectiveMode === "custom" && override
          ? extractIndividualPrizeValues(override)
          : globalIndividualValues;

      for (const meta of INDIVIDUAL_PRIZE_META) {
        if (!sourceValues[meta.enabledField]) continue;
        if (
          !isIndividualPrizeCompatibleWithOperations(
            meta.key,
            operationsContext,
          )
        ) {
          excludedIncompatibleIndividualPrizesCount += 1;
          incompatiblePrizeLabelSet.add(meta.label);
          continue;
        }
        totalIndividualPrizesPoolBig += toNonNegativeBigInt(
          Number(sourceValues[meta.amountField]),
        );
      }
    }
  }

  const totalSeasonPrizesPoolBig =
    totalPositionPrizesBig + totalCupPrizesBig + totalIndividualPrizesPoolBig;
  const totalIndividualPrizesPool = clampBigIntToSafeNumber(
    totalIndividualPrizesPoolBig,
  );
  const totalSeasonPrizesPool = clampBigIntToSafeNumber(
    totalSeasonPrizesPoolBig,
  );

  // Projeção econômica ponderada de forma coerente por clubsCount de cada divisão (BigInt, zero float — T02-05, FIN-LED-03)
  let totalDivisionWeightBig = 0n;
  let weightedRoundsSumBig = 0n;
  for (const div of sortedDivisions) {
    const weight = BigInt(Math.max(1, getDivisionEffectiveClubCount(div)));
    totalDivisionWeightBig += weight;
    weightedRoundsSumBig += BigInt(Math.max(1, div.roundsCount)) * weight;
  }

  const seasonRounds =
    sortedDivisions.length > 0 && totalDivisionWeightBig > 0n
      ? Number(divRoundHalfUp(weightedRoundsSumBig, totalDivisionWeightBig))
      : 38;

  const avgPlayerRoundSalaryBig = config.salariesEnabled
    ? toNonNegativeBigInt(
        estimateAveragePlayerRoundSalary(config.ovrSalaryTiers, poolOveralls),
      )
    : 0n;
  const estimatedClubRoundSalaryBig = config.salariesEnabled
    ? avgPlayerRoundSalaryBig * BigInt(Math.max(1, Math.trunc(squadSize)))
    : 0n;
  const estimatedClubRoundSalary = clampBigIntToSafeNumber(
    estimatedClubRoundSalaryBig,
  );

  let estimatedClubSeasonSalaryBig: bigint;
  if (sortedDivisions.length > 0 && totalDivisionWeightBig > 0n) {
    let weightedSalarySumBig = 0n;
    for (const div of sortedDivisions) {
      const weight = BigInt(Math.max(1, getDivisionEffectiveClubCount(div)));
      weightedSalarySumBig +=
        estimatedClubRoundSalaryBig *
        BigInt(Math.max(1, div.roundsCount)) *
        weight;
    }
    estimatedClubSeasonSalaryBig = divRoundHalfUp(
      weightedSalarySumBig,
      totalDivisionWeightBig,
    );
  } else {
    estimatedClubSeasonSalaryBig =
      estimatedClubRoundSalaryBig * BigInt(seasonRounds);
  }
  const estimatedClubSeasonSalary = clampBigIntToSafeNumber(
    estimatedClubSeasonSalaryBig,
  );

  const maxRequiredRounds =
    sortedDivisions.length > 0
      ? Math.max(...sortedDivisions.map((div) => Math.max(1, div.roundsCount)))
      : seasonRounds;

  // Cobertura real da folha: avalia cada clube ou divisão individualmente (usando a divisão real do clube em by_club — T02-04)
  const averagePayrollCoverageRounds =
    config.salariesEnabled && estimatedClubRoundSalaryBig > 0n
      ? clampBigIntToSafeNumber(
          toNonNegativeBigInt(budgetMetrics.averagePerClub) /
            estimatedClubRoundSalaryBig,
        )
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

  if (config.salariesEnabled && estimatedClubRoundSalaryBig > 0n) {
    if (config.budgetMode === "by_division" && sortedDivisions.length > 0) {
      let minRounds = Number.POSITIVE_INFINITY;
      let maxRounds = 0;
      let hasWorst = false;
      let worstIsUncovered = false;
      let worstRounds = 0;
      let worstRequired = 1;
      let worstDeficit = Number.NEGATIVE_INFINITY;

      for (const division of sortedDivisions) {
        const budgetBig = toNonNegativeBigInt(
          config.divisionBudgets[division.id] ?? 0,
        );
        const budget = clampBigIntToSafeNumber(budgetBig);
        const rounds = clampBigIntToSafeNumber(
          budgetBig / estimatedClubRoundSalaryBig,
        );
        const requiredRounds = Math.max(1, division.roundsCount);
        const isUncovered = rounds < requiredRounds;
        const deficit = requiredRounds - rounds;

        minRounds = Math.min(minRounds, rounds);
        maxRounds = Math.max(maxRounds, rounds);

        const lhsRatio = BigInt(rounds) * BigInt(worstRequired);
        const rhsRatio = BigInt(worstRounds) * BigInt(requiredRounds);
        const isWorse =
          !hasWorst ||
          (isUncovered && !worstIsUncovered) ||
          (isUncovered === worstIsUncovered &&
            (lhsRatio < rhsRatio ||
              (lhsRatio === rhsRatio && deficit > worstDeficit) ||
              (lhsRatio === rhsRatio &&
                deficit === worstDeficit &&
                rounds < worstRounds)));

        if (isWorse) {
          hasWorst = true;
          worstIsUncovered = isUncovered;
          worstRounds = rounds;
          worstRequired = requiredRounds;
          worstDeficit = deficit;
          lowestCoverageLabel = division.name;
          lowestCoverageBudget = budget;
          lowestCoverageRequiredRounds = requiredRounds;
        }

        if (isUncovered) {
          uncoveredDivisionsCount += 1;
          uncoveredClubsCount += getDivisionEffectiveClubCount(division);
          uncoveredEntityNames.push(division.name);
        }
      }

      minPayrollCoverageRounds = Number.isFinite(minRounds) ? minRounds : 0;
      maxPayrollCoverageRounds = maxRounds;
      worstCoverageRounds = hasWorst ? worstRounds : 0;
    } else if (config.budgetMode === "by_club" && clubs.length > 0) {
      let minRounds = Number.POSITIVE_INFINITY;
      let maxRounds = 0;
      let hasWorst = false;
      let worstIsUncovered = false;
      let worstRounds = 0;
      let worstRequired = 1;
      let worstDeficit = Number.NEGATIVE_INFINITY;

      for (const club of clubs) {
        const budgetBig = toNonNegativeBigInt(config.clubBudgets[club.id] ?? 0);
        const budget = clampBigIntToSafeNumber(budgetBig);
        const rounds = clampBigIntToSafeNumber(
          budgetBig / estimatedClubRoundSalaryBig,
        );
        const clubDivision = clubToDivision.get(club.id);
        const requiredRounds = clubDivision
          ? Math.max(1, clubDivision.roundsCount)
          : maxRequiredRounds;
        const isUncovered = rounds < requiredRounds;
        const deficit = requiredRounds - rounds;

        minRounds = Math.min(minRounds, rounds);
        maxRounds = Math.max(maxRounds, rounds);

        const lhsRatio = BigInt(rounds) * BigInt(worstRequired);
        const rhsRatio = BigInt(worstRounds) * BigInt(requiredRounds);
        const isWorse =
          !hasWorst ||
          (isUncovered && !worstIsUncovered) ||
          (isUncovered === worstIsUncovered &&
            (lhsRatio < rhsRatio ||
              (lhsRatio === rhsRatio && deficit > worstDeficit) ||
              (lhsRatio === rhsRatio &&
                deficit === worstDeficit &&
                rounds < worstRounds)));

        if (isWorse) {
          hasWorst = true;
          worstIsUncovered = isUncovered;
          worstRounds = rounds;
          worstRequired = requiredRounds;
          worstDeficit = deficit;
          lowestCoverageLabel = club.name;
          lowestCoverageBudget = budget;
          lowestCoverageRequiredRounds = requiredRounds;
        }

        if (isUncovered) {
          uncoveredClubsCount += 1;
          uncoveredEntityNames.push(club.name);
        }
      }

      minPayrollCoverageRounds = Number.isFinite(minRounds) ? minRounds : 0;
      maxPayrollCoverageRounds = maxRounds;
      worstCoverageRounds = hasWorst ? worstRounds : 0;
    } else {
      const uniformBudget = budgetMetrics.minPerClub;
      const rounds = clampBigIntToSafeNumber(
        toNonNegativeBigInt(uniformBudget) / estimatedClubRoundSalaryBig,
      );
      minPayrollCoverageRounds = rounds;
      maxPayrollCoverageRounds = rounds;
      worstCoverageRounds = rounds;
      lowestCoverageBudget = uniformBudget;
      lowestCoverageRequiredRounds = maxRequiredRounds;

      if (sortedDivisions.length > 0) {
        for (const division of sortedDivisions) {
          const requiredRounds = Math.max(1, division.roundsCount);
          if (rounds < requiredRounds) {
            uncoveredDivisionsCount += 1;
            uncoveredClubsCount += getDivisionEffectiveClubCount(division);
            uncoveredEntityNames.push(division.name);
          }
        }
      } else if (rounds < seasonRounds) {
        uncoveredClubsCount = Math.max(1, clubs.length);
      }
    }
  }

  const payrollCoverageRounds = worstCoverageRounds;

  // Bônus por partida esperado (usa matchesPerClub sem contar folgas `bye` + inclui copas com bônus ativo — T02-05, A08-07)
  const globalLeagueExpectedPerMatchBig = config.matchBonusAppliesTo.leagues
    ? BigInt(computeExpectedNetPerMatch(config))
    : 0n;
  const globalCupExpectedPerMatchBig = config.matchBonusAppliesTo.cups
    ? BigInt(computeExpectedNetPerMatch(config))
    : 0n;

  let expectedLeagueMatchBonusesBig = 0n;
  if (sortedDivisions.length > 0 && totalDivisionWeightBig > 0n) {
    let weightedSumBig = 0n;
    for (const division of sortedDivisions) {
      const weight = BigInt(Math.max(1, getDivisionEffectiveClubCount(division)));
      const override = config.matchBonusOverridesByCompetition[division.id];
      let divisionPerMatchBig = globalLeagueExpectedPerMatchBig;
      if (override?.mode === "disabled") {
        divisionPerMatchBig = 0n;
      } else if (override?.mode === "custom") {
        divisionPerMatchBig = BigInt(computeExpectedNetPerMatch(override));
      }
      weightedSumBig +=
        divisionPerMatchBig *
        BigInt(getDivisionMatchesPerClub(division)) *
        weight;
    }
    expectedLeagueMatchBonusesBig = divRoundHalfUp(
      weightedSumBig,
      totalDivisionWeightBig,
    );
  } else {
    expectedLeagueMatchBonusesBig =
      globalLeagueExpectedPerMatchBig * BigInt(seasonRounds);
  }

  const activeClubsForProjectionBig =
    config.budgetMode === "by_division"
      ? totalDivisionWeightBig > 0n
        ? totalDivisionWeightBig
        : 1n
      : BigInt(Math.max(1, clubs.length));

  let expectedCupMatchBonusesBig = 0n;
  if (cups.length > 0) {
    let totalCupBonusFlowBig = 0n;
    for (const cup of cups) {
      const override = config.matchBonusOverridesByCompetition[cup.id];
      let cupPerMatchBig = globalCupExpectedPerMatchBig;
      if (override?.mode === "disabled") {
        cupPerMatchBig = 0n;
      } else if (override?.mode === "custom") {
        cupPerMatchBig = BigInt(computeExpectedNetPerMatch(override));
      }
      if (cupPerMatchBig === 0n) continue;
      totalCupBonusFlowBig +=
        cupPerMatchBig * BigInt(estimateCupClubMatchAppearances(cup));
    }
    expectedCupMatchBonusesBig = divRoundHalfUp(
      totalCupBonusFlowBig,
      activeClubsForProjectionBig,
    );
  }

  const expectedMatchBonusesPerSeasonBig =
    expectedLeagueMatchBonusesBig + expectedCupMatchBonusesBig;
  const expectedMatchBonusesPerSeason = clampBigIntToSafeNumber(
    expectedMatchBonusesPerSeasonBig,
  );

  let expectedFixedRevenuePerSeasonBig = 0n;
  if (config.fixedRoundRevenueEnabled) {
    const fixedRevBig = toNonNegativeBigInt(config.fixedRoundRevenueAmount);
    if (sortedDivisions.length > 0 && totalDivisionWeightBig > 0n) {
      let weightedRevBig = 0n;
      for (const div of sortedDivisions) {
        const weight = BigInt(Math.max(1, getDivisionEffectiveClubCount(div)));
        weightedRevBig +=
          fixedRevBig * BigInt(Math.max(1, div.roundsCount)) * weight;
      }
      expectedFixedRevenuePerSeasonBig = divRoundHalfUp(
        weightedRevBig,
        totalDivisionWeightBig,
      );
    } else {
      expectedFixedRevenuePerSeasonBig = fixedRevBig * BigInt(seasonRounds);
    }
  }
  const expectedFixedRevenuePerSeason = clampBigIntToSafeNumber(
    expectedFixedRevenuePerSeasonBig,
  );

  const expectedAveragePrizePerClubBig = divRoundHalfUp(
    totalSeasonPrizesPoolBig,
    activeClubsForProjectionBig,
  );
  const expectedAveragePrizePerClub = clampBigIntToSafeNumber(
    expectedAveragePrizePerClubBig,
  );

  const totalExpectedBonusesAndIncomeBig =
    expectedMatchBonusesPerSeasonBig +
    expectedFixedRevenuePerSeasonBig +
    expectedAveragePrizePerClubBig;
  const totalExpectedBonusesAndIncome = clampBigIntToSafeNumber(
    totalExpectedBonusesAndIncomeBig,
  );

  const projectedEndBalanceBig =
    toNonNegativeBigInt(budgetMetrics.averagePerClub) -
    estimatedClubSeasonSalaryBig +
    totalExpectedBonusesAndIncomeBig;
  const projectedEndBalance = clampBigIntToSafeNumber(projectedEndBalanceBig);

  const totalInjectedBig = toNonNegativeBigInt(budgetMetrics.totalInjected);
  const prizesToCirculationPercent =
    totalInjectedBig > 0n
      ? clampBigIntToSafeNumber(
          divRoundHalfUp(totalSeasonPrizesPoolBig * 100n, totalInjectedBig),
        )
      : 0;
  const isHighPrizesToBudget =
    totalInjectedBig > 0n &&
    totalSeasonPrizesPoolBig * 100n >=
      totalInjectedBig * HIGH_PRIZES_TO_BUDGET_PERCENT;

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
    totalIndividualPrizesPool,
    excludedIncompatibleIndividualPrizesCount,
    prizesToCirculationPercent,
    isHighPrizesToBudget,
  };

  // Viabilidade financeira DRF-FIN-01 (clube a clube via @repo/draft-core)
  const openingAuctionFeasibility = evaluateOpeningAuctionFeasibility({
    config,
    sortedDivisions,
    clubs,
    squadSize,
    openingAuctionContext,
  });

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
    const zeroDivisions = sortedDivisions.filter(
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

  // Regra: DRF-FIN-01 (A08-04) — viabilidade clube a clube do Leilão de Abertura (switch exaustivo)
  if (
    openingAuctionFeasibility &&
    !openingAuctionFeasibility.feasible &&
    openingAuctionFeasibility.blockingReason !== null
  ) {
    const reason = openingAuctionFeasibility.blockingReason;
    const severity: FinanceValidationSeverity =
      openingAuctionFeasibility.isBlockingMode ? "error" : "warning";

    switch (reason) {
      case "OVR_TABLE_DISABLED_FOR_PCT": {
        items.push({
          id: "opening-auction-ovr-table-disabled",
          severity,
          title: "Leilão de Abertura Exige Tabela OVR Ativa",
          description:
            "O Passo 05 está configurado para calcular o lance inicial por % da Tabela de Referência OVR, mas a tabela está desligada na Seção 7. Ative a Tabela OVR ou troque o Passo 05 para piso fixo.",
          targetSection: "step3-ovr-reference-table",
          actionLabel: "Ativar Tabela OVR",
        });
        break;
      }
      case "INSUFFICIENT_CLUB_BUDGET": {
        const sampleDeficits = openingAuctionFeasibility.clubDeficits
          .slice(0, 3)
          .map(
            (item) =>
              `${item.clubName} (faltam ${formatCompactCurrencyAmount(item.deficit, symbol)} para o mínimo de ${formatCompactCurrencyAmount(item.minRequiredBudget, symbol)})`,
          )
          .join("; ");
        const extraCount = openingAuctionFeasibility.clubDeficits.length - 3;
        const extraText = extraCount > 0 ? ` e mais ${extraCount}` : "";

        items.push({
          id: openingAuctionFeasibility.isBlockingMode
            ? "opening-auction-budget-infeasible"
            : "opening-auction-budget-advisory",
          severity,
          title: openingAuctionFeasibility.isBlockingMode
            ? "Orçamento Inviável para o Leilão de Abertura"
            : "Caixa Abaixo do Piso para Leilão de Abertura",
          description: openingAuctionFeasibility.isBlockingMode
            ? `${openingAuctionFeasibility.clubDeficits.length} ${openingAuctionFeasibility.clubDeficits.length === 1 ? "clube não consegue" : "clubes não conseguem"} fechar o elenco mínimo no Leilão de Abertura: ${sampleDeficits}${extraText}.`
            : `Caso opte por Leilão de Abertura no Passo 05 ou no Lobby, ${openingAuctionFeasibility.clubDeficits.length} ${openingAuctionFeasibility.clubDeficits.length === 1 ? "clube ficaria" : "clubes ficariam"} abaixo do piso financeiro: ${sampleDeficits}${extraText}.`,
          targetSection: "step3-budget-mode",
          actionLabel: "Ajustar Orçamento",
        });
        break;
      }
      case "ROOM_BUDGET_CONGESTION": {
        items.push({
          id: openingAuctionFeasibility.isBlockingMode
            ? "opening-auction-budget-infeasible"
            : "opening-auction-budget-advisory",
          severity,
          title: openingAuctionFeasibility.isBlockingMode
            ? "Conflito de Orçamento Coletivo no Leilão de Abertura"
            : "Margem Financeira Apertada para Leilão de Abertura",
          description:
            "Individualmente os clubes cobrem suas cotas, mas não há combinações financeiramente acessíveis simultâneas na pool para todos completarem posições e faixas de OVR no Leilão de Abertura.",
          targetSection: "step3-budget-mode",
          actionLabel: "Revisar Orçamento",
        });
        break;
      }
      case "INVALID_PRICING_POLICY": {
        items.push({
          id: "opening-auction-invalid-pricing",
          severity,
          title: "Política de Piso Inválida para o Leilão de Abertura",
          description:
            "Não foi possível calcular o lance inicial do Leilão de Abertura. Verifique a cobertura contínua 1–99 da Tabela de Valor de Referência OVR (ou o percentual configurado no Passo 05).",
          targetSection: "step3-ovr-reference-table",
          actionLabel: "Revisar Tabela OVR",
        });
        break;
      }
      case "SETUP_INFEASIBLE": {
        items.push({
          id: "opening-auction-setup-infeasible",
          severity,
          title: "Pool Insuficiente para Validar Leilão de Abertura",
          description:
            "A combinação de clubes, posições e pool do Passo 01 está inviável para simular o orçamento do Leilão de Abertura. Revise o Passo 01 antes de publicar.",
          targetSection: "step3-budget-mode",
          actionLabel: "Revisar Orçamento",
        });
        break;
      }
      case "OVERLAPPING_OVERALL_RULES":
      case "DUPLICATE_OVERALL_RULE_ID":
      case "INVALID_OVERALL_RULES": {
        items.push({
          id: "opening-auction-overall-rules-invalid",
          severity,
          title: "Faixas de OVR do Passo 01 Inválidas para o Leilão",
          description:
            "Existem faixas de OVR sobrepostas ou inválidas no Passo 01 que impedem garantir a viabilidade financeira (DRF-FIN-01) do Leilão de Abertura.",
          targetSection: "step3-budget-mode",
          actionLabel: "Revisar Orçamento",
        });
        break;
      }
      default: {
        const exhaustiveCheck: never = reason;
        return exhaustiveCheck;
      }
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
  } else if (config.currencySymbol.length > CURRENCY_SYMBOL_MAX_LENGTH) {
    items.push({
      id: "currency-symbol-too-long",
      severity: "error",
      title: "Símbolo da Moeda Muito Longo",
      description: `O símbolo da moeda deve ter no máximo ${CURRENCY_SYMBOL_MAX_LENGTH} caracteres.`,
      targetSection: "step3-currency",
      actionLabel: "Ajustar Moeda",
    });
  }

  // Regra: FIN-LED-03 / DeployFinancesDto — teto monetário máximo (1_000_000_000_000) em campos configurados
  const excessiveMonetaryFields: string[] = [];
  const checkMonetaryCap = (value: number | null | undefined, label: string) => {
    if (value === null || value === undefined) return;
    if (!isWithinMonetaryLimit(value)) {
      excessiveMonetaryFields.push(label);
    }
  };
  checkMonetaryCap(config.singleBudget, "orçamento único");
  for (const div of sortedDivisions) {
    checkMonetaryCap(config.divisionBudgets[div.id], `orçamento de ${div.name}`);
  }
  for (const club of clubs) {
    checkMonetaryCap(config.clubBudgets[club.id], `orçamento de ${club.name}`);
  }
  checkMonetaryCap(config.seasonInjection, "aporte por temporada");
  checkMonetaryCap(config.balanceCap, "teto de saldo");
  checkMonetaryCap(config.promotionBonus, "bônus de acesso");
  checkMonetaryCap(config.relegationPenalty, "penalidade de rebaixamento");
  checkMonetaryCap(config.negativeBalanceLimit, "limite negativo");
  checkMonetaryCap(config.salaryCapAmount, "teto salarial");
  checkMonetaryCap(config.salaryCapFineAmount, "multa do teto salarial");
  checkMonetaryCap(config.winBonusAmount, "bônus por vitória");
  checkMonetaryCap(config.drawBonusAmount, "bônus por empate");
  checkMonetaryCap(config.goalScoredBonusAmount, "bônus por gol");
  checkMonetaryCap(config.cleanSheetBonusAmount, "bônus por clean sheet");
  checkMonetaryCap(config.lossPenaltyAmount, "penalidade por derrota");
  checkMonetaryCap(config.topScorerPrizeAmount, "prêmio de artilheiro");
  checkMonetaryCap(config.bestGoalkeeperPrizeAmount, "prêmio de melhor goleiro");
  checkMonetaryCap(config.fairPlayPrizeAmount, "prêmio de Fair Play");
  checkMonetaryCap(config.topAssisterPrizeAmount, "prêmio de assistências");
  checkMonetaryCap(config.mostMotmsPrizeAmount, "prêmio de MOTMs");
  checkMonetaryCap(config.highestAvgRatingPrizeAmount, "prêmio de maior nota média");
  checkMonetaryCap(config.fixedRoundRevenueAmount, "receita fixa por rodada");
  checkMonetaryCap(
    config.negativeBalanceRoundFineAmount,
    "multa por saldo negativo",
  );
  for (const cup of cups) {
    const prize = config.cupPrizesByCup[cup.id];
    if (!prize) continue;
    checkMonetaryCap(prize.championAmount, `prêmio de campeão (${cup.name})`);
    checkMonetaryCap(prize.runnerUpAmount, `prêmio de vice (${cup.name})`);
    checkMonetaryCap(
      prize.semifinalistAmount,
      `prêmio de semifinal (${cup.name})`,
    );
  }
  for (const [compId, override] of Object.entries(
    config.matchBonusOverridesByCompetition,
  )) {
    if (override.mode !== "custom") continue;
    checkMonetaryCap(
      override.winBonusAmount,
      `bônus por vitória (${compId})`,
    );
    checkMonetaryCap(
      override.drawBonusAmount,
      `bônus por empate (${compId})`,
    );
    checkMonetaryCap(
      override.goalScoredBonusAmount,
      `bônus por gol (${compId})`,
    );
    checkMonetaryCap(
      override.cleanSheetBonusAmount,
      `bônus clean sheet (${compId})`,
    );
    checkMonetaryCap(
      override.lossPenaltyAmount,
      `penalidade por derrota (${compId})`,
    );
  }
  for (const [compId, override] of Object.entries(
    config.individualPrizeOverridesByCompetition,
  )) {
    if (override.mode !== "custom") continue;
    checkMonetaryCap(
      override.topScorerPrizeAmount,
      `prêmio de artilheiro (${compId})`,
    );
    checkMonetaryCap(
      override.bestGoalkeeperPrizeAmount,
      `prêmio de melhor goleiro (${compId})`,
    );
    checkMonetaryCap(
      override.fairPlayPrizeAmount,
      `prêmio de Fair Play (${compId})`,
    );
    checkMonetaryCap(
      override.topAssisterPrizeAmount,
      `prêmio de assistências (${compId})`,
    );
    checkMonetaryCap(
      override.mostMotmsPrizeAmount,
      `prêmio de MOTMs (${compId})`,
    );
    checkMonetaryCap(
      override.highestAvgRatingPrizeAmount,
      `prêmio de maior nota média (${compId})`,
    );
  }
  if (excessiveMonetaryFields.length > 0) {
    const sample = excessiveMonetaryFields.slice(0, 3).join(", ");
    const extra =
      excessiveMonetaryFields.length > 3
        ? ` e mais ${excessiveMonetaryFields.length - 3}`
        : "";
    items.push({
      id: "monetary-amount-exceeds-limit",
      severity: "error",
      title: "Valor Monetário Acima do Teto Seguro",
      description: `Os campos (${sample}${extra}) ultrapassam o teto máximo permitido de ${formatCompactCurrencyAmount(MAX_MONETARY_ENTRY_AMOUNT_NUMBER, symbol)} ou não são inteiros válidos.`,
      targetSection: "step3-budget-mode",
      actionLabel: "Revisar Valores",
    });
  }

  // Regra: FIN-ROL-01 (ADR 0006, A08-10) — saldo contínuo + aporte/teto positivos ou nulos
  if (config.seasonInjection !== null && config.seasonInjection <= 0) {
    items.push({
      id: "rollover-injection-zero",
      severity: "error",
      title: "Aporte por Temporada Inválido",
      description:
        "O aporte por temporada deve ser maior que zero ou ficar em branco (sem aporte).",
      targetSection: "step3-rollover",
      actionLabel: "Ajustar Aporte",
    });
  }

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
    config.seasonInjection > 0 &&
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
    // Regra: A08-10 / DeployFinancesDto — erro bloqueante se ambos zerados
    if (config.promotionBonus <= 0 && config.relegationPenalty <= 0) {
      items.push({
        id: "division-movement-zero",
        severity: "error",
        title: "Ajuste de Divisão sem Valores",
        description:
          "Informe um bônus por subir ou uma penalidade por cair maior que zero, ou desative o ajuste por movimento de divisão.",
        targetSection: "step3-division-movement",
        actionLabel: "Definir Valores",
      });
    }
    if (sortedDivisions.length < 2) {
      items.push({
        id: "division-movement-single-div",
        severity: "info",
        title: "Apenas 1 Divisão Configurada",
        description:
          "No Passo 02 há apenas 1 divisão. O bônus por acesso e a penalidade por rebaixamento entram em vigor quando houver 2 ou mais divisões.",
        targetSection: "step3-division-movement",
      });
    } else {
      const hasZoneMetadata = sortedDivisions.some(
        (div) =>
          div.promotionSlots !== undefined || div.relegationSlots !== undefined,
      );
      const hasAnyMovementZone = sortedDivisions.some(
        (div) =>
          (div.promotionSlots ?? 0) > 0 || (div.relegationSlots ?? 0) > 0,
      );
      if (hasZoneMetadata && !hasAnyMovementZone) {
        items.push({
          id: "division-movement-no-zones",
          severity: "warning",
          title: "Sem Zonas de Acesso/Rebaixamento no Passo 02",
          description:
            "As divisões atuais estão com 0 vagas de acesso e 0 de rebaixamento no Passo 02. Configure zonas nas ligas para que este ajuste seja disparado na virada.",
          targetSection: "step3-division-movement",
        });
      }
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
        "Sem reserva (escrow) no mercado da temporada, clubes podem dar múltiplos lances simultâneos acima do caixa disponível. No Leilão de Abertura o escrow permanece obrigatório.",
      targetSection: "step3-spending",
      actionLabel: "Revisar Escrow",
    });
  }

  // 3. Salários (FIN-SAL-01, A08-02 — cobertura contínua obrigatória 1..99)
  if (config.salariesEnabled) {
    if (config.ovrSalaryTiers.length === 0) {
      items.push({
        id: "ovr-table-empty",
        severity: "error",
        title: "Tabela de Salários por OVR Vazia",
        description:
          "Adicione faixas contínuas de OVR 1–99 ou restaure a tabela padrão para calcular os salários.",
        targetSection: "step3-ovr-table",
        actionLabel: "Configurar Faixas",
      });
    } else {
      if (config.ovrSalaryTiers.length > MAX_OVR) {
        items.push({
          id: "ovr-table-max-tiers",
          severity: "error",
          title: "Excesso de Faixas na Tabela Salarial",
          description: `A tabela salarial aceita no máximo ${MAX_OVR} faixas de OVR.`,
          targetSection: "step3-ovr-table",
          actionLabel: "Reduzir Faixas",
        });
      }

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
            "Existem faixas de OVR que se cruzam na tabela salarial. Cada OVR de 1 a 99 deve pertencer a uma única faixa.",
          targetSection: "step3-ovr-table",
          actionLabel: "Resolver Sobreposição",
        });
      }

      const continuousCheck = validateContinuousOverallTiers(
        config.ovrSalaryTiers,
        MIN_PES_OVERALL,
        MAX_PES_OVERALL,
      );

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
      } else if (
        (ovrCoverageGaps.length > 0 ||
          (!continuousCheck.valid && continuousCheck.reason === "GAP")) &&
        invalidOvrTierIds.size === 0 &&
        overlappingOvrTierIds.size === 0
      ) {
        const gapsText = ovrCoverageGaps
          .map((gap) => formatOvrRange(gap.min, gap.max))
          .join(", ");
        items.push({
          id: "ovr-table-gaps",
          severity: "error",
          title: "Lacunas na Cobertura OVR 1–99",
          description: `A tabela salarial deve cobrir continuamente toda a escala OVR 1–99 sem buracos (faltando: ${gapsText}).`,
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
      const requiredSeasonPayroll = clampBigIntToSafeNumber(
        estimatedClubRoundSalaryBig * BigInt(lowestCoverageRequiredRounds),
      );
      const requiredRoundsUnit =
        lowestCoverageRequiredRounds === 1 ? "rodada" : "rodadas";

      let description: string;
      if (config.budgetMode === "by_club" && clubs.length > 0) {
        const clubVerb = uncoveredClubsCount === 1 ? "não cobre" : "não cobrem";
        description = `${uncoveredClubsCount} de ${clubs.length} ${clubs.length === 1 ? "clube" : "clubes"} ${clubVerb} 1 temporada de folha (${sampleNames}${extraNames}). Menor cobertura: ${lowestCoverageLabel ?? "clube"} (${worstBudgetText}), cobrindo ~${worstCoverageRounds} de ${lowestCoverageRequiredRounds} ${requiredRoundsUnit}${hasRange ? ` (faixa geral: ~${minPayrollCoverageRounds}–${maxPayrollCoverageRounds} rodadas)` : ""}.`;
      } else if (
        config.budgetMode === "by_division" &&
        sortedDivisions.length > 0
      ) {
        const divVerb =
          uncoveredDivisionsCount === 1 ? "não cobre" : "não cobrem";
        description = `${uncoveredDivisionsCount} de ${sortedDivisions.length} ${sortedDivisions.length === 1 ? "divisão" : "divisões"} ${divVerb} 1 temporada de folha (${sampleNames}${extraNames}). Menor cobertura: ${lowestCoverageLabel ?? "divisão"} (${worstBudgetText}), cobrindo ~${worstCoverageRounds} de ${lowestCoverageRequiredRounds} ${requiredRoundsUnit}${hasRange ? ` (faixa geral: ~${minPayrollCoverageRounds}–${maxPayrollCoverageRounds} rodadas)` : ""}.`;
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

  // Regra: FIN-CAP-01 / DeployFinancesDto — valida teto salarial sempre que ativo (paridade estrita com DTO)
  if (config.salaryCapEnabled) {
    if (!config.salariesEnabled) {
      items.push({
        id: "salary-cap-without-salaries",
        severity: "error",
        title: "Teto Salarial Ativo sem Folha Salarial",
        description:
          "O teto salarial global exige que a folha salarial esteja ativada. Ative os salários ou desative o teto salarial.",
        targetSection: "step3-salaries",
        actionLabel: "Revisar Salários",
      });
    }

    if (config.salaryCapAmount <= 0) {
      items.push({
        id: "salary-cap-zero",
        severity: "error",
        title: "Valor do Teto Salarial Zerado",
        description:
          "Informe um valor maior que zero para o teto salarial global da federação por rodada.",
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
      (!Number.isInteger(config.salaryCapPointsDeduction) ||
        config.salaryCapPointsDeduction < MIN_SALARY_CAP_POINTS_DEDUCTION ||
        config.salaryCapPointsDeduction > MAX_SALARY_CAP_POINTS_DEDUCTION)
    ) {
      items.push({
        id: "salary-cap-points-invalid",
        severity: "error",
        title: "Perda de Pontos Inválida",
        description: `Informe um número inteiro entre ${MIN_SALARY_CAP_POINTS_DEDUCTION} e ${MAX_SALARY_CAP_POINTS_DEDUCTION} pontos a descontar ao ultrapassar o teto salarial.`,
        targetSection: "step3-salary-cap",
        actionLabel: "Definir Pontos",
      });
    }
  }

  // 4. Bônus por partida (global + sobrescritas por competição — A08-09)
  const anyGlobalMatchBonusActive = countEnabledMatchBonuses(config) > 0;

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
  } else if (
    anyGlobalMatchBonusActive &&
    !config.matchBonusAppliesTo.leagues &&
    config.matchBonusAppliesTo.cups &&
    cups.length === 0
  ) {
    items.push({
      id: "match-bonus-cups-only-empty",
      severity: "error",
      title: "Escopo de Bônus Apenas em Copas (Sem Copas Criadas)",
      description:
        "O padrão global está marcado apenas para Copas, mas não há nenhuma copa cadastrada no Passo 02. Marque Ligas ou desative os bônus.",
      targetSection: "step3-match-bonuses",
      actionLabel: "Ajustar Escopo",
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
    ...sortedDivisions.map((div) => ({ id: div.id, name: div.name })),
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
    } else if (countEnabledMatchBonuses(override) === 0) {
      items.push({
        id: `match-bonus-override-empty-${comp.id}`,
        severity: "warning",
        title: `Sobrescrita Vazia em ${comp.name}`,
        description: `${comp.name} está marcada como "Personalizar" mas sem nenhuma regra ativa. Prefira selecionar "Desativar" para deixar o regulamento explícito.`,
        targetSection: "step3-match-bonus-overrides",
        actionLabel: "Revisar Competição",
      });
    }
  }

  // 5. Premiações de fim de temporada (A08-08, FIN-PRZ-01)
  if (config.positionPrizesEnabled) {
    for (const division of sortedDivisions) {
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
          quickFix: {
            type: "clamp_position_prizes",
            divisionId: division.id,
            clubsCount: division.clubsCount,
            label: `Ajustar faixas para ${division.clubsCount} clubes`,
          },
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

      if (divVal.zeroAmountRowIds.size > 0) {
        items.push({
          id: `position-prize-zero-${division.id}`,
          severity: "error",
          title: `Prêmio de Posição Zerado em ${division.name}`,
          description:
            "Toda faixa de premiação por posição deve ter valor maior que zero (ou ser removida).",
          targetSection: "step3-position-prizes",
          actionLabel: "Definir Valor",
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

      if (divVal.duplicateRowIds.size > 0) {
        items.push({
          id: `position-prize-duplicate-id-${division.id}`,
          severity: "error",
          title: `Identificador Duplicado em ${division.name}`,
          description:
            "Foram detectadas faixas de premiação com identificador interno repetido. Restaure o padrão ou remova a linha duplicada.",
          targetSection: "step3-position-prizes",
          actionLabel: "Revisar Tabela",
        });
      }

      if (divVal.exceedsMaxTiers) {
        items.push({
          id: `position-prize-max-tiers-${division.id}`,
          severity: "error",
          title: `Excesso de Faixas em ${division.name}`,
          description: `Cada divisão aceita no máximo ${MAX_CLUBS_PER_LEAGUE} faixas de premiação por posição.`,
          targetSection: "step3-position-prizes",
          actionLabel: "Reduzir Faixas",
        });
      }
    }
  }

  if (config.cupPrizesEnabled) {
    if (cups.length > 0 && activeCupsWithPrizesCount === 0) {
      items.push({
        id: "cup-prizes-all-disabled",
        severity: "warning",
        title: "Premiação por Copa Ativa sem Nenhuma Copa Premiada",
        description:
          "O bloco de premiação por copa está ligado, mas todas as copas estão individualmente desativadas.",
        targetSection: "step3-cup-prizes",
        actionLabel: "Revisar Copas",
      });
    }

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

      if (cupVal.hasRunnerUpZeroError) {
        items.push({
          id: `cup-prize-runnerup-zero-${cup.id}`,
          severity: "error",
          title: `Prêmio de Vice Zerado em ${cup.name}`,
          description: `Informe um valor maior que zero para o vice-campeão de ${cup.name} ou limpe o campo para deixar sem prêmio.`,
          targetSection: "step3-cup-prizes",
          actionLabel: "Ajustar Copa",
        });
      }

      if (cupVal.hasSemifinalistZeroError) {
        items.push({
          id: `cup-prize-semi-zero-${cup.id}`,
          severity: "error",
          title: `Prêmio de Semifinalista Zerado em ${cup.name}`,
          description: `Informe um valor maior que zero para os semifinalistas de ${cup.name} ou limpe o campo para deixar sem prêmio.`,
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

  // Prêmios Individuais (global + sobrescritas por competição — FIN-PRZ-01, T04-01)
  const zeroGlobalIndividualPrizes =
    collectZeroIndividualPrizeLabels(globalIndividualValues);
  if (zeroGlobalIndividualPrizes.length > 0) {
    items.push({
      id: "individual-prizes-zero",
      severity: "error",
      title: "Premiação Individual Zerada",
      description: `Defina um valor positivo no padrão global para: ${zeroGlobalIndividualPrizes.join(", ")}.`,
      targetSection: "step3-individual-prizes",
      actionLabel: "Ajustar Individuais",
    });
  }

  for (const comp of allCompetitionsForIndividual) {
    const override = config.individualPrizeOverridesByCompetition[comp.id];
    if (!override || override.mode !== "custom") continue;

    const overrideValues = extractIndividualPrizeValues(override);
    const zeroOverrideLabels = collectZeroIndividualPrizeLabels(overrideValues);
    if (zeroOverrideLabels.length > 0) {
      items.push({
        id: `individual-prize-override-zero-${comp.id}`,
        severity: "error",
        title: `Prêmio Individual Zerado em ${comp.name}`,
        description: `Na sobrescrita individual de ${comp.name}, informe valor positivo para: ${zeroOverrideLabels.join(", ")}.`,
        targetSection: "step3-individual-prize-overrides",
        actionLabel: "Ajustar Competição",
      });
    } else if (countEnabledIndividualPrizes(overrideValues) === 0) {
      items.push({
        id: `individual-prize-override-empty-${comp.id}`,
        severity: "warning",
        title: `Sobrescrita Individual Vazia em ${comp.name}`,
        description: `${comp.name} está marcada como "Personalizar" sem nenhum prêmio individual ativo. Prefira "Desativar".`,
        targetSection: "step3-individual-prize-overrides",
        actionLabel: "Revisar Competição",
      });
    }
  }

  if (excludedIncompatibleIndividualPrizesCount > 0) {
    const labelsText = Array.from(incompatiblePrizeLabelSet).join(", ");
    items.push({
      id: "individual-prizes-incompatible-step4",
      severity: "warning",
      title: "Prêmio Individual Incompatível com a Súmula (Passo 04)",
      description: `Os prêmios (${labelsText}) exigem nível de detalhe/notas superior ao salvo no Passo 04 e foram desconsiderados da projeção financeira até o alinhamento no Passo 04.`,
      targetSection: "step3-individual-prizes",
      actionLabel: "Revisar Individuais",
    });
  }

  // Aviso: soma de prêmios muito alta perto do orçamento total (>= 50%, BigInt zero float)
  if (isHighPrizesToBudget) {
    items.push({
      id: "prizes-high-vs-budget",
      severity: "warning",
      title: "Soma de Prêmios Muito Alta",
      description: `As premiações somam ${formatCompactCurrencyAmount(totalSeasonPrizesPool, symbol)} (${prizesToCirculationPercent}% do orçamento em circulação de ${formatCompactCurrencyAmount(budgetMetrics.totalInjected, symbol)}), podendo inflacionar a economia da liga.`,
      targetSection: "step3-season-prizes",
      actionLabel: "Revisar Prêmios",
    });
  }

  // 7. Regras adicionais de economia (A08-02, A08-03, A08-12 — erros bloqueantes para recursos ativos com valor inválido)
  if (
    config.marketPurchaseTaxEnabled &&
    (!Number.isInteger(config.marketPurchaseTaxPercent) ||
      config.marketPurchaseTaxPercent < MIN_MARKET_PURCHASE_TAX_PERCENT ||
      config.marketPurchaseTaxPercent > MAX_MARKET_PURCHASE_TAX_PERCENT)
  ) {
    items.push({
      id: "market-tax-invalid",
      severity: "error",
      title: "Taxa de Mercado Inválida",
      description: `Informe um percentual inteiro entre ${MIN_MARKET_PURCHASE_TAX_PERCENT}% e ${MAX_MARKET_PURCHASE_TAX_PERCENT}% ou desative a taxa sobre compras.`,
      targetSection: "step3-market-tax",
      actionLabel: "Ajustar Taxa",
    });
  }

  if (
    config.playerReleaseRefundMode === "percentage" &&
    (!Number.isInteger(config.playerReleaseRefundPercent) ||
      config.playerReleaseRefundPercent < MIN_PLAYER_RELEASE_REFUND_PERCENT ||
      config.playerReleaseRefundPercent > MAX_PLAYER_RELEASE_REFUND_PERCENT)
  ) {
    items.push({
      id: "release-refund-invalid",
      severity: "error",
      title: "Percentual de Reembolso Inválido",
      description: `Informe um percentual inteiro entre ${MIN_PLAYER_RELEASE_REFUND_PERCENT}% e ${MAX_PLAYER_RELEASE_REFUND_PERCENT}% ou selecione "Sem reembolso".`,
      targetSection: "step3-release-refund",
      actionLabel: "Ajustar Reembolso",
    });
  }

  if (config.ovrReferenceValueEnabled) {
    if (config.ovrReferenceValueTiers.length === 0) {
      items.push({
        id: "ovr-reference-table-empty",
        severity: "error",
        title: "Tabela de Valor de Referência Vazia",
        description:
          "Adicione faixas contínuas de OVR 1–99 com valores positivos ou restaure a tabela padrão.",
        targetSection: "step3-ovr-reference-table",
        actionLabel: "Configurar Referência",
      });
    } else {
      if (config.ovrReferenceValueTiers.length > MAX_OVR) {
        items.push({
          id: "ovr-reference-table-max-tiers",
          severity: "error",
          title: "Excesso de Faixas na Tabela de Referência",
          description: `A tabela de valor de referência aceita no máximo ${MAX_OVR} faixas de OVR.`,
          targetSection: "step3-ovr-reference-table",
          actionLabel: "Reduzir Faixas",
        });
      }

      if (invalidReferenceTierIds.size > 0) {
        items.push({
          id: "ovr-reference-table-invalid",
          severity: "error",
          title: "Faixa de Referência OVR Inválida",
          description: `Verifique ${invalidReferenceTierIds.size} ${invalidReferenceTierIds.size === 1 ? "linha" : "linhas"} com intervalo fora de ${MIN_PES_OVERALL}–${MAX_PES_OVERALL} ou valor de referência zerado.`,
          targetSection: "step3-ovr-reference-table",
          actionLabel: "Corrigir Referência",
        });
      }

      if (overlappingReferenceTierIds.size > 0) {
        items.push({
          id: "ovr-reference-table-overlap",
          severity: "error",
          title: "Faixas de Referência OVR Sobrepostas",
          description:
            "Existem faixas sobrepostas na tabela de valor de referência. Cada OVR de 1 a 99 deve ter uma única faixa.",
          targetSection: "step3-ovr-reference-table",
          actionLabel: "Resolver Sobreposição",
        });
      }

      const refContinuous = validateContinuousOverallTiers(
        config.ovrReferenceValueTiers,
        MIN_PES_OVERALL,
        MAX_PES_OVERALL,
      );

      if (
        (referenceCoverageGaps.length > 0 ||
          (!refContinuous.valid && refContinuous.reason === "GAP")) &&
        invalidReferenceTierIds.size === 0 &&
        overlappingReferenceTierIds.size === 0
      ) {
        const gapsText = referenceCoverageGaps
          .map((gap) => formatOvrRange(gap.min, gap.max))
          .join(", ");
        const poolNote =
          poolReferenceGapSummary.uncoveredPlayerCount > 0
            ? ` (${poolReferenceGapSummary.uncoveredPlayerCount} atletas da pool afetados)`
            : "";
        items.push({
          id: "ovr-reference-table-gaps",
          severity: "error",
          title: "Lacunas na Tabela de Referência OVR 1–99",
          description: `A tabela de valor de referência deve cobrir continuamente toda a escala OVR 1–99 sem buracos (faltando: ${gapsText}${poolNote}).`,
          targetSection: "step3-ovr-reference-table",
          actionLabel: "Completar Referência",
        });
      }
    }
  }

  if (
    config.fixedRoundRevenueEnabled &&
    config.fixedRoundRevenueAmount <= 0
  ) {
    items.push({
      id: "fixed-round-revenue-zero",
      severity: "error",
      title: "Receita Fixa por Rodada Zerada",
      description:
        "A receita fixa está ativa com valor zerado. Informe um valor maior que zero ou desative o recurso.",
      targetSection: "step3-fixed-round-revenue",
      actionLabel: "Ajustar Receita",
    });
  }

  if (
    config.negativeBalanceRoundFineEnabled &&
    config.negativeBalanceRoundFineAmount <= 0
  ) {
    items.push({
      id: "negative-round-fine-zero",
      severity: "error",
      title: "Multa por Saldo Negativo Zerada",
      description:
        "Informe um valor maior que zero para a multa por rodada em saldo negativo ou desative a cobrança.",
      targetSection: "step3-negative-round-fine",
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
    openingAuctionFeasibility,
    invalidOvrTierIds,
    overlappingOvrTierIds,
    ovrCoverageGaps,
    poolOvrGapSummary,
    invalidReferenceTierIds,
    overlappingReferenceTierIds,
    referenceCoverageGaps,
    poolReferenceGapSummary,
    divisionPrizeValidations,
    cupPrizeValidations,
    errorCount,
    warningCount,
    isValid: errorCount === 0,
    items,
  };
}
