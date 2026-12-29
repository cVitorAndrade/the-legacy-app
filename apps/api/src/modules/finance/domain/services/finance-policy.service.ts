import {
  MAX_CLUBS_PER_LEAGUE,
  MAX_MARKET_PURCHASE_TAX_PERCENT,
  MAX_PLAYER_RELEASE_REFUND_PERCENT,
  MAX_SALARY_CAP_POINTS_DEDUCTION,
  MIN_CLUBS_PER_LEAGUE,
  MIN_MARKET_PURCHASE_TAX_PERCENT,
  MIN_PLAYER_RELEASE_REFUND_PERCENT,
  MIN_SALARY_CAP_POINTS_DEDUCTION,
  calculateLeagueTotalRounds,
  hasCupSemifinals,
  type LeagueMatchFormat,
} from '@repo/contracts';
import { createHash } from 'crypto';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  Pes6PositionCategory,
  getPes6PositionCategory,
  normalizePes6Position,
} from 'src/shared/domain/pes6/pes6-player.constants';
import {
  DEFAULT_SHARED_OVR_SALARY_TIERS,
  SharedOvrReferenceValueTier,
  SharedOvrSalaryTier,
  parseSharedOvrReferenceValueTiers,
  parseSharedOvrSalaryTiers,
  resolveContractSalaryAndRenewalProjection,
  resolveSharedReferenceValueByOverall,
  resolveSharedSalaryPerRoundByOverall,
} from 'src/shared/domain/pes6/pes6-salary.policy';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { ClubFinancialAccount } from '../entities/club-financial-account.entity';
import { FinancialLedgerEntry } from '../entities/financial-ledger-entry.entity';
import {
  BALANCE_VISIBILITIES,
  BUDGET_MODES,
  BalanceVisibility,
  BudgetMode,
  ClubMarketValueBasis,
  INDIVIDUAL_PRIZE_OVERRIDE_MODES,
  IndividualPrizeOverrideMode,
  LEDGER_CATEGORY_GROUP_BY_CATEGORY,
  LEDGER_CATEGORY_GROUP_LABELS,
  LOAN_SALARY_PAYERS,
  LedgerCategoryGroup,
  LedgerDirection,
  LedgerEntryCategory,
  LoanSalaryPayer,
  MATCH_BONUS_OVERRIDE_MODES,
  MatchBonusOverrideMode,
  NEGATIVE_BALANCE_MODES,
  NegativeBalanceMode,
  PLAYER_RELEASE_REFUND_MODES,
  PRIZE_PAYOUT_TIMINGS,
  PlayerReleaseRefundMode,
  PrizePayoutTiming,
  SALARY_CAP_EXCEED_ACTIONS,
  SalaryBillingCycle,
  SalaryCapExceedAction,
  UnassignedClubBehavior,
  WO_FINE_LEDGER_CATEGORY,
} from '../enums/finance.enum';
import { Money, bigIntToSafeMonetaryNumber } from '../value-objects/money.vo';

export type OvrSalaryTierPolicy = SharedOvrSalaryTier;
export type OvrReferenceValueTierPolicy = SharedOvrReferenceValueTier;

export interface DivisionPositionPrizeTierPolicy {
  id: string;
  positionFrom: number;
  positionTo: number;
  amount: bigint;
}

export interface CupPrizeConfigPolicy {
  enabled: boolean;
  championAmount: bigint;
  runnerUpAmount: bigint | null;
  semifinalistAmount: bigint | null;
}

export interface CupPrizePolicyItem {
  cupId: string;
  cupName: string;
  acronym: string;
  hasSemifinals: boolean;
  config: CupPrizeConfigPolicy;
}

export interface MatchBonusAppliesToPolicy {
  leagues: boolean;
  cups: boolean;
}

export interface MatchBonusValuesPolicy {
  winBonusEnabled: boolean;
  winBonusAmount: bigint;
  drawBonusEnabled: boolean;
  drawBonusAmount: bigint;
  goalScoredBonusEnabled: boolean;
  goalScoredBonusAmount: bigint;
  cleanSheetBonusEnabled: boolean;
  cleanSheetBonusAmount: bigint;
  lossPenaltyEnabled: boolean;
  lossPenaltyAmount: bigint;
}

export interface CompetitionMatchBonusOverridePolicy
  extends MatchBonusValuesPolicy {
  mode: MatchBonusOverrideMode;
}

export interface IndividualPrizeValuesPolicy {
  topScorerPrizeEnabled: boolean;
  topScorerPrizeAmount: bigint;
  bestGoalkeeperPrizeEnabled: boolean;
  bestGoalkeeperPrizeAmount: bigint;
  fairPlayPrizeEnabled: boolean;
  fairPlayPrizeAmount: bigint;
  topAssisterPrizeEnabled: boolean;
  topAssisterPrizeAmount: bigint;
  mostMotmsPrizeEnabled: boolean;
  mostMotmsPrizeAmount: bigint;
  highestAvgRatingPrizeEnabled: boolean;
  highestAvgRatingPrizeAmount: bigint;
}

export interface CompetitionIndividualPrizeOverridePolicy
  extends IndividualPrizeValuesPolicy {
  mode: IndividualPrizeOverrideMode;
}

export interface FederationFinancePolicy {
  federationId: string;
  economyEnabled: boolean;
  disabledReason: string | null;
  economyModelLabel: string;
  currencySymbol: string;
  budgetMode: BudgetMode;
  initialClubBudget: bigint;
  seasonRolloverMode: 'accumulate';
  seasonInjection: bigint | null;
  balanceCap: bigint | null;
  divisionMovementAdjustmentEnabled: boolean;
  promotionBonus: bigint;
  relegationPenalty: bigint;
  reserveBalanceOnBid: boolean;
  negativeBalanceMode: NegativeBalanceMode;
  negativeBalanceLimit: bigint;
  negativeBalanceRoundFineEnabled: boolean;
  negativeBalanceRoundFineAmount: bigint;
  salariesEnabled: boolean;
  salaryBillingCycle: SalaryBillingCycle;
  loanSalaryPayer: LoanSalaryPayer;
  ovrSalaryTiers: OvrSalaryTierPolicy[];
  salaryCapEnabled: boolean;
  salaryCapAmount: bigint | null;
  salaryCapExceedAction: SalaryCapExceedAction;
  salaryCapFineAmount: bigint;
  salaryCapPointsDeduction: number;
  winBonusEnabled: boolean;
  winBonusAmount: bigint;
  drawBonusEnabled: boolean;
  drawBonusAmount: bigint;
  goalScoredBonusEnabled: boolean;
  goalScoredBonusAmount: bigint;
  cleanSheetBonusEnabled: boolean;
  cleanSheetBonusAmount: bigint;
  lossPenaltyEnabled: boolean;
  lossPenaltyAmount: bigint;
  matchBonusAppliesTo: MatchBonusAppliesToPolicy;
  matchBonusOverridesByCompetition: Record<
    string,
    CompetitionMatchBonusOverridePolicy
  >;
  woFineEnabled: boolean;
  woFineAmount: bigint;
  woFineLedgerCategory: typeof WO_FINE_LEDGER_CATEGORY;
  /** Regra: MKT-LOA-01 (A15-10) — espelha `operationsConfig.loansEnabled` (exige `directProposalsEnabled`). */
  loansEnabled: boolean;
  fixedRoundRevenueEnabled: boolean;
  fixedRoundRevenueAmount: bigint;
  marketPurchaseTaxEnabled: boolean;
  marketPurchaseTaxPercent: number;
  marketPurchaseTaxPct: number;
  playerReleaseRefundMode: PlayerReleaseRefundMode;
  playerReleaseRefundPercent: number;
  playerReleaseRefundPct: number;
  ovrReferenceValueEnabled: boolean;
  ovrReferenceValueTiers: OvrReferenceValueTierPolicy[];
  positionPrizesEnabled: boolean;
  divisionPositionPrizes: DivisionPositionPrizeTierPolicy[];
  cupPrizesEnabled: boolean;
  cupPrizes: CupPrizePolicyItem[];
  topScorerPrizeEnabled: boolean;
  topScorerPrizeAmount: bigint;
  bestGoalkeeperPrizeEnabled: boolean;
  bestGoalkeeperPrizeAmount: bigint;
  fairPlayPrizeEnabled: boolean;
  fairPlayPrizeAmount: bigint;
  topAssisterPrizeEnabled: boolean;
  topAssisterPrizeAmount: bigint;
  mostMotmsPrizeEnabled: boolean;
  mostMotmsPrizeAmount: bigint;
  highestAvgRatingPrizeEnabled: boolean;
  highestAvgRatingPrizeAmount: bigint;
  individualPrizeOverridesByCompetition: Record<
    string,
    CompetitionIndividualPrizeOverridePolicy
  >;
  prizePayoutTiming: PrizePayoutTiming;
  balanceVisibility: BalanceVisibility;
  manualAdminAdjustmentEnabled: boolean;
  unassignedClubBehavior: UnassignedClubBehavior;
  totalSeasonRounds: number;
}

export interface ParseFederationFinancePolicyInput {
  federationId: string;
  currencySymbol: string;
  economyModel: string | null;
  financesConfig: JsonObject | null;
  operationsConfig?: JsonObject | null;
  clubInitialBudget?: bigint;
  targetDivision?: {
    id: string;
    divisionLevel: number;
    clubsCount: number;
    format?: string;
    matchFormat?: LeagueMatchFormat | null;
    totalRounds?: number | null;
  } | null;
  cups?: ReadonlyArray<{
    id: string;
    name: string;
    acronym: string;
    category: string | null;
    clubsCount: number;
    format?: string;
    knockoutSlots?: number | null;
    groupsCount?: number;
    advancePerGroup?: number;
    leagueStageQualifiers?: number;
    byeSlots?: number;
  }>;
}

export interface ClubPayrollPlayerInput {
  playerId: string;
  shirtNumber: number;
  name: string;
  registeredPosition: string;
  overall: number;
  age: number;
  salary: bigint;
  acquiredPrice: bigint | null;
  isOnLoan: boolean;
  loanFromClubId: string | null;
  isPreAllocated: boolean;
  /**
   * Regra: FIN-SAL-01 (A15-04) — verdadeiro quando o atleta pertence ao clube de origem,
   * mas está cedido por empréstimo a outro clube (cobrado na origem sob `loanSalaryPayer = 'origin_club'`).
   */
  isLoanedOutByClub?: boolean;
}

export interface ComputedPayrollPlayerRow {
  playerId: string;
  shirtNumber: number;
  name: string;
  position: string;
  positionCategory: Pes6PositionCategory;
  overall: number;
  age: number;
  roundSalary: bigint;
  seasonSalary: bigint;
  remainingSeasonSalary: bigint;
  payrollSharePercent: number;
  /** Regra: FIN-VAL-01 (A15-05) — null quando tabela OVR desligada e acquiredPrice === 0. */
  marketValue: bigint | null;
  contractOrigin: 'draft' | 'pre_allocated' | 'loan';
  isOnLoan: boolean;
  isLoanedOut: boolean;
  loanFromClubId: string | null;
  /** Alias coerente de `contractTierLabel` (faixa do contrato vigente). */
  tierLabel: string;
  /** Regra: FIN-SAL-01 (T03-02) — faixa correspondente ao salário vigente da temporada. */
  contractTierLabel: string;
  /** Regra: FIN-SAL-01 (T03-02) — projeção salarial da próxima temporada pelo OVR atual. */
  projectedNextSeasonSalary: bigint;
  /** Regra: FIN-SAL-01 (T03-02) — faixa salarial projetada pelo OVR atual. */
  projectedTierLabel: string;
  /** Indica se o OVR atual já se encontra em faixa distinta do contrato vigente. */
  hasRenewalSalaryChange: boolean;
}

export interface ComputedPayrollSectorBreakdown {
  category: Pes6PositionCategory;
  label: string;
  playersCount: number;
  roundSalary: bigint;
  sharePercent: number;
  averageOverall: number;
}

export type { ClubMarketValueBasis };

export interface ComputedClubPayrollSummary {
  players: ComputedPayrollPlayerRow[];
  totalPlayersCount: number;
  totalRoundSalary: bigint;
  totalSeasonSalary: bigint;
  remainingSeasonSalary: bigint;
  salaryCapAmount: bigint | null;
  salaryCapUsagePercent: number;
  salaryCapHeadroom: bigint | null;
  isOverSalaryCap: boolean;
  payrollCoverageRounds: number | null;
  /** Regra: FIN-VAL-01 (A15-05) — abordagem híbrida: null quando tabela OVR desligada e nenhum atleta tem acquiredPrice > 0. */
  totalMarketValue: bigint | null;
  marketValueBasis: ClubMarketValueBasis;
  sectorBreakdown: ComputedPayrollSectorBreakdown[];
  topEarners: ComputedPayrollPlayerRow[];
}

export interface LedgerAggregateTotals {
  availableBalance: bigint;
  escrowReserved: bigint;
  lastSequence: number;
  entriesCount: number;
}

export interface ReconciliationDiffResult {
  isConsistent: boolean;
  expectedAvailableBalance: bigint;
  expectedEscrowReserved: bigint;
  expectedAccountingBalance: bigint;
  expectedLastSequence: number;
  actualAvailableBalance: bigint;
  actualEscrowReserved: bigint;
  actualAccountingBalance: bigint;
  actualLastSequence: number;
  availableBalanceDiff: bigint;
  escrowReservedDiff: bigint;
  accountingBalanceDiff: bigint;
  sequenceDiff: number;
}

export const DEFAULT_OVR_SALARY_TIERS: readonly OvrSalaryTierPolicy[] =
  DEFAULT_SHARED_OVR_SALARY_TIERS;

const SECTOR_LABELS: Record<Pes6PositionCategory, string> = {
  GK: 'Goleiros',
  DEF: 'Defensores',
  MID: 'Meio-Campistas',
  FWD: 'Atacantes',
};

const FORBIDDEN_RECORD_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSafeRecordKey(key: string): boolean {
  return key.trim().length > 0 && !FORBIDDEN_RECORD_KEYS.has(key);
}

function readBoolean(
  source: Record<string, unknown>,
  key: string,
  fallback: boolean,
): boolean {
  return typeof source[key] === 'boolean' ? source[key] : fallback;
}

function readNonNegativeBigInt(
  source: Record<string, unknown>,
  key: string,
  fallback: bigint,
): bigint {
  const raw = source[key];
  if (typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= 0) {
    return BigInt(raw);
  }
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    return BigInt(raw.trim());
  }
  return fallback;
}

function readNullableNonNegativeBigInt(
  source: Record<string, unknown>,
  key: string,
  fallback: bigint | null,
): bigint | null {
  const raw = source[key];
  if (raw === null) return null;
  if (typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= 0) {
    return BigInt(raw);
  }
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    return BigInt(raw.trim());
  }
  return fallback;
}

function readNullablePositiveBigInt(
  source: Record<string, unknown>,
  key: string,
): bigint | null {
  const value = readNullableNonNegativeBigInt(source, key, null);
  return value !== null && value > 0n ? value : null;
}

function readSafeInt(
  source: Record<string, unknown>,
  key: string,
  fallback: number,
  min = 0,
  max = 100,
): number {
  const raw = source[key];
  if (
    typeof raw === 'number' &&
    Number.isSafeInteger(raw) &&
    raw >= min &&
    raw <= max
  ) {
    return raw;
  }
  return fallback;
}

function readSafeIntWithLegacyKey(
  source: Record<string, unknown>,
  canonicalKey: string,
  legacyKey: string,
  fallback: number,
  min: number,
  max: number,
): number {
  if (source[canonicalKey] !== undefined) {
    return readSafeInt(source, canonicalKey, fallback, min, max);
  }
  if (source[legacyKey] !== undefined) {
    return readSafeInt(source, legacyKey, fallback, min, max);
  }
  return fallback;
}

function readEnumValue<T extends string>(
  source: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const raw = source[key];
  if (typeof raw === 'string' && (allowed as readonly string[]).includes(raw)) {
    return raw as T;
  }
  return fallback;
}

export function parseOvrSalaryTiers(
  rawConfig: JsonObject | null | undefined,
): OvrSalaryTierPolicy[] {
  return parseSharedOvrSalaryTiers(rawConfig);
}

export function parseOvrReferenceValueTiers(
  rawConfig: JsonObject | null | undefined,
): OvrReferenceValueTierPolicy[] {
  return parseSharedOvrReferenceValueTiers(rawConfig);
}

/**
 * Regra: FIN-VAL-01 (A15-05) — resolve o valor de referência por OVR apenas quando habilitado.
 * Retorna `null` quando a tabela OVR estiver desligada (zero valores hardcoded ocultos).
 */
export function resolvePlayerReferenceValueByOverall(
  overall: number,
  ovrReferenceValueEnabled: boolean,
  ovrReferenceValueTiers: readonly OvrReferenceValueTierPolicy[],
): bigint | null {
  return resolveSharedReferenceValueByOverall(
    overall,
    ovrReferenceValueEnabled,
    ovrReferenceValueTiers,
  );
}

function createDefaultDivisionPositionPrizes(
  divisionId: string,
  divisionLevel: number,
  clubsCount: number,
): DivisionPositionPrizeTierPolicy[] {
  const scaleBps = Math.max(3_500, 10_000 - (divisionLevel - 1) * 3_000);
  const candidates = [
    { from: 1, to: 1, base: 15_000_000n },
    { from: 2, to: 2, base: 10_000_000n },
    { from: 3, to: 4, base: 6_000_000n },
    { from: 5, to: 8, base: 3_000_000n },
  ];

  const rows: DivisionPositionPrizeTierPolicy[] = [];
  for (let idx = 0; idx < candidates.length; idx += 1) {
    const item = candidates[idx];
    if (item.from > clubsCount) continue;
    const scaled = Money.fromBigInt(item.base).applyBasisPoints(
      scaleBps,
      'half_up',
    ).amount;
    const roundedTo500k = ((scaled + 250_000n) / 500_000n) * 500_000n;
    rows.push({
      id: `pos-prize-${divisionId}-${idx + 1}`,
      positionFrom: item.from,
      positionTo: Math.min(item.to, clubsCount),
      amount: roundedTo500k,
    });
  }
  return rows;
}

function createDefaultCupPrizeConfig(
  category: string | null,
  cupHasSemifinals: boolean,
): CupPrizeConfigPolicy {
  switch (category) {
    case 'main':
      return {
        enabled: true,
        championAmount: 12_000_000n,
        runnerUpAmount: 6_000_000n,
        semifinalistAmount: cupHasSemifinals ? 2_500_000n : null,
      };
    case 'supercup':
      return {
        enabled: true,
        championAmount: 5_000_000n,
        runnerUpAmount: 2_000_000n,
        semifinalistAmount: null,
      };
    case 'special':
      return {
        enabled: true,
        championAmount: 6_000_000n,
        runnerUpAmount: null,
        semifinalistAmount: null,
      };
    default:
      return {
        enabled: true,
        championAmount: 8_000_000n,
        runnerUpAmount: 4_000_000n,
        semifinalistAmount: null,
      };
  }
}

function resolveCupHasSemifinals(
  cup: NonNullable<ParseFederationFinancePolicyInput['cups']>[number],
): boolean {
  // Regra: FIN-PRZ-01, T02-06 — semifinalistas existem somente quando a stage KNOCKOUT efetiva tem >= 4 clubes
  if (
    typeof cup.knockoutSlots === 'number' &&
    Number.isInteger(cup.knockoutSlots)
  ) {
    return cup.knockoutSlots >= 4;
  }

  if (
    cup.format === 'knockout' ||
    cup.format === 'groups_knockout' ||
    cup.format === 'league_knockout'
  ) {
    return hasCupSemifinals({
      cupFormat: cup.format,
      totalSlots: cup.clubsCount,
      groupsCount: cup.groupsCount,
      advancePerGroup: cup.advancePerGroup,
      leagueStageQualifiers: cup.leagueStageQualifiers,
      byeSlots: cup.byeSlots,
    });
  }

  return false;
}

function parseMatchBonusOverrides(
  rawValue: unknown,
): Record<string, CompetitionMatchBonusOverridePolicy> {
  const result: Record<string, CompetitionMatchBonusOverridePolicy> = {};
  if (!isRecord(rawValue)) {
    return result;
  }

  for (const [compId, rawOverride] of Object.entries(rawValue)) {
    if (!isSafeRecordKey(compId) || !isRecord(rawOverride)) {
      continue;
    }
    const mode = readEnumValue(
      rawOverride,
      'mode',
      MATCH_BONUS_OVERRIDE_MODES,
      'inherit',
    );
    const winBonusEnabled = readBoolean(rawOverride, 'winBonusEnabled', false);
    const drawBonusEnabled = readBoolean(
      rawOverride,
      'drawBonusEnabled',
      false,
    );
    const goalScoredBonusEnabled = readBoolean(
      rawOverride,
      'goalScoredBonusEnabled',
      false,
    );
    const cleanSheetBonusEnabled = readBoolean(
      rawOverride,
      'cleanSheetBonusEnabled',
      false,
    );
    const lossPenaltyEnabled = readBoolean(
      rawOverride,
      'lossPenaltyEnabled',
      false,
    );

    result[compId] = {
      mode,
      winBonusEnabled,
      winBonusAmount: winBonusEnabled
        ? readNonNegativeBigInt(rawOverride, 'winBonusAmount', 0n)
        : 0n,
      drawBonusEnabled,
      drawBonusAmount: drawBonusEnabled
        ? readNonNegativeBigInt(rawOverride, 'drawBonusAmount', 0n)
        : 0n,
      goalScoredBonusEnabled,
      goalScoredBonusAmount: goalScoredBonusEnabled
        ? readNonNegativeBigInt(rawOverride, 'goalScoredBonusAmount', 0n)
        : 0n,
      cleanSheetBonusEnabled,
      cleanSheetBonusAmount: cleanSheetBonusEnabled
        ? readNonNegativeBigInt(rawOverride, 'cleanSheetBonusAmount', 0n)
        : 0n,
      lossPenaltyEnabled,
      lossPenaltyAmount: lossPenaltyEnabled
        ? readNonNegativeBigInt(rawOverride, 'lossPenaltyAmount', 0n)
        : 0n,
    };
  }

  return result;
}

function parseIndividualPrizeOverrides(
  rawValue: unknown,
): Record<string, CompetitionIndividualPrizeOverridePolicy> {
  const result: Record<string, CompetitionIndividualPrizeOverridePolicy> = {};
  if (!isRecord(rawValue)) {
    return result;
  }

  for (const [compId, rawOverride] of Object.entries(rawValue)) {
    if (!isSafeRecordKey(compId) || !isRecord(rawOverride)) {
      continue;
    }
    const mode = readEnumValue(
      rawOverride,
      'mode',
      INDIVIDUAL_PRIZE_OVERRIDE_MODES,
      'inherit',
    );
    const topScorerPrizeEnabled = readBoolean(
      rawOverride,
      'topScorerPrizeEnabled',
      false,
    );
    const bestGoalkeeperPrizeEnabled = readBoolean(
      rawOverride,
      'bestGoalkeeperPrizeEnabled',
      false,
    );
    const fairPlayPrizeEnabled = readBoolean(
      rawOverride,
      'fairPlayPrizeEnabled',
      false,
    );
    const topAssisterPrizeEnabled = readBoolean(
      rawOverride,
      'topAssisterPrizeEnabled',
      false,
    );
    const mostMotmsPrizeEnabled = readBoolean(
      rawOverride,
      'mostMotmsPrizeEnabled',
      false,
    );
    const highestAvgRatingPrizeEnabled = readBoolean(
      rawOverride,
      'highestAvgRatingPrizeEnabled',
      false,
    );

    result[compId] = {
      mode,
      topScorerPrizeEnabled,
      topScorerPrizeAmount: topScorerPrizeEnabled
        ? readNonNegativeBigInt(rawOverride, 'topScorerPrizeAmount', 0n)
        : 0n,
      bestGoalkeeperPrizeEnabled,
      bestGoalkeeperPrizeAmount: bestGoalkeeperPrizeEnabled
        ? readNonNegativeBigInt(rawOverride, 'bestGoalkeeperPrizeAmount', 0n)
        : 0n,
      fairPlayPrizeEnabled,
      fairPlayPrizeAmount: fairPlayPrizeEnabled
        ? readNonNegativeBigInt(rawOverride, 'fairPlayPrizeAmount', 0n)
        : 0n,
      topAssisterPrizeEnabled,
      topAssisterPrizeAmount: topAssisterPrizeEnabled
        ? readNonNegativeBigInt(rawOverride, 'topAssisterPrizeAmount', 0n)
        : 0n,
      mostMotmsPrizeEnabled,
      mostMotmsPrizeAmount: mostMotmsPrizeEnabled
        ? readNonNegativeBigInt(rawOverride, 'mostMotmsPrizeAmount', 0n)
        : 0n,
      highestAvgRatingPrizeEnabled,
      highestAvgRatingPrizeAmount: highestAvgRatingPrizeEnabled
        ? readNonNegativeBigInt(rawOverride, 'highestAvgRatingPrizeAmount', 0n)
        : 0n,
    };
  }

  return result;
}

/**
 * Regra: T04-02, FIN-LED-01 — resolve os bônus/penalidades efetivos por partida de uma competição,
 * respeitando `matchBonusOverridesByCompetition` (`disabled | custom | inherit`) e `matchBonusAppliesTo`.
 */
export function resolveCompetitionMatchBonuses(
  policy: Pick<
    FederationFinancePolicy,
    | 'winBonusEnabled'
    | 'winBonusAmount'
    | 'drawBonusEnabled'
    | 'drawBonusAmount'
    | 'goalScoredBonusEnabled'
    | 'goalScoredBonusAmount'
    | 'cleanSheetBonusEnabled'
    | 'cleanSheetBonusAmount'
    | 'lossPenaltyEnabled'
    | 'lossPenaltyAmount'
    | 'matchBonusAppliesTo'
    | 'matchBonusOverridesByCompetition'
  >,
  competitionId: string,
  competitionKind: 'league' | 'cup',
): MatchBonusValuesPolicy {
  const zero: MatchBonusValuesPolicy = {
    winBonusEnabled: false,
    winBonusAmount: 0n,
    drawBonusEnabled: false,
    drawBonusAmount: 0n,
    goalScoredBonusEnabled: false,
    goalScoredBonusAmount: 0n,
    cleanSheetBonusEnabled: false,
    cleanSheetBonusAmount: 0n,
    lossPenaltyEnabled: false,
    lossPenaltyAmount: 0n,
  };

  const override = Object.prototype.hasOwnProperty.call(
    policy.matchBonusOverridesByCompetition,
    competitionId,
  )
    ? policy.matchBonusOverridesByCompetition[competitionId]
    : undefined;

  if (override?.mode === 'disabled') {
    return zero;
  }

  if (override?.mode === 'custom') {
    return {
      winBonusEnabled: override.winBonusEnabled,
      winBonusAmount: override.winBonusEnabled ? override.winBonusAmount : 0n,
      drawBonusEnabled: override.drawBonusEnabled,
      drawBonusAmount: override.drawBonusEnabled
        ? override.drawBonusAmount
        : 0n,
      goalScoredBonusEnabled: override.goalScoredBonusEnabled,
      goalScoredBonusAmount: override.goalScoredBonusEnabled
        ? override.goalScoredBonusAmount
        : 0n,
      cleanSheetBonusEnabled: override.cleanSheetBonusEnabled,
      cleanSheetBonusAmount: override.cleanSheetBonusEnabled
        ? override.cleanSheetBonusAmount
        : 0n,
      lossPenaltyEnabled: override.lossPenaltyEnabled,
      lossPenaltyAmount: override.lossPenaltyEnabled
        ? override.lossPenaltyAmount
        : 0n,
    };
  }

  const appliesToKind =
    competitionKind === 'league'
      ? policy.matchBonusAppliesTo.leagues
      : policy.matchBonusAppliesTo.cups;
  if (!appliesToKind) {
    return zero;
  }

  return {
    winBonusEnabled: policy.winBonusEnabled,
    winBonusAmount: policy.winBonusEnabled ? policy.winBonusAmount : 0n,
    drawBonusEnabled: policy.drawBonusEnabled,
    drawBonusAmount: policy.drawBonusEnabled ? policy.drawBonusAmount : 0n,
    goalScoredBonusEnabled: policy.goalScoredBonusEnabled,
    goalScoredBonusAmount: policy.goalScoredBonusEnabled
      ? policy.goalScoredBonusAmount
      : 0n,
    cleanSheetBonusEnabled: policy.cleanSheetBonusEnabled,
    cleanSheetBonusAmount: policy.cleanSheetBonusEnabled
      ? policy.cleanSheetBonusAmount
      : 0n,
    lossPenaltyEnabled: policy.lossPenaltyEnabled,
    lossPenaltyAmount: policy.lossPenaltyEnabled
      ? policy.lossPenaltyAmount
      : 0n,
  };
}

/**
 * Regra: FIN-PRZ-01 (T04-02) — resolve as 6 premiações individuais efetivas de uma competição.
 * Sem sobrescrita explícita, ligas herdam o padrão global e copas iniciam desativadas.
 */
export function resolveCompetitionIndividualPrizes(
  policy: Pick<
    FederationFinancePolicy,
    | 'topScorerPrizeEnabled'
    | 'topScorerPrizeAmount'
    | 'bestGoalkeeperPrizeEnabled'
    | 'bestGoalkeeperPrizeAmount'
    | 'fairPlayPrizeEnabled'
    | 'fairPlayPrizeAmount'
    | 'topAssisterPrizeEnabled'
    | 'topAssisterPrizeAmount'
    | 'mostMotmsPrizeEnabled'
    | 'mostMotmsPrizeAmount'
    | 'highestAvgRatingPrizeEnabled'
    | 'highestAvgRatingPrizeAmount'
    | 'individualPrizeOverridesByCompetition'
  >,
  competitionId: string,
  competitionKind: 'league' | 'cup',
): IndividualPrizeValuesPolicy {
  const zero: IndividualPrizeValuesPolicy = {
    topScorerPrizeEnabled: false,
    topScorerPrizeAmount: 0n,
    bestGoalkeeperPrizeEnabled: false,
    bestGoalkeeperPrizeAmount: 0n,
    fairPlayPrizeEnabled: false,
    fairPlayPrizeAmount: 0n,
    topAssisterPrizeEnabled: false,
    topAssisterPrizeAmount: 0n,
    mostMotmsPrizeEnabled: false,
    mostMotmsPrizeAmount: 0n,
    highestAvgRatingPrizeEnabled: false,
    highestAvgRatingPrizeAmount: 0n,
  };

  const override = Object.prototype.hasOwnProperty.call(
    policy.individualPrizeOverridesByCompetition,
    competitionId,
  )
    ? policy.individualPrizeOverridesByCompetition[competitionId]
    : undefined;

  const effectiveMode: IndividualPrizeOverrideMode =
    override?.mode ?? (competitionKind === 'league' ? 'inherit' : 'disabled');

  if (effectiveMode === 'disabled') {
    return zero;
  }

  if (effectiveMode === 'custom' && override) {
    return {
      topScorerPrizeEnabled: override.topScorerPrizeEnabled,
      topScorerPrizeAmount: override.topScorerPrizeEnabled
        ? override.topScorerPrizeAmount
        : 0n,
      bestGoalkeeperPrizeEnabled: override.bestGoalkeeperPrizeEnabled,
      bestGoalkeeperPrizeAmount: override.bestGoalkeeperPrizeEnabled
        ? override.bestGoalkeeperPrizeAmount
        : 0n,
      fairPlayPrizeEnabled: override.fairPlayPrizeEnabled,
      fairPlayPrizeAmount: override.fairPlayPrizeEnabled
        ? override.fairPlayPrizeAmount
        : 0n,
      topAssisterPrizeEnabled: override.topAssisterPrizeEnabled,
      topAssisterPrizeAmount: override.topAssisterPrizeEnabled
        ? override.topAssisterPrizeAmount
        : 0n,
      mostMotmsPrizeEnabled: override.mostMotmsPrizeEnabled,
      mostMotmsPrizeAmount: override.mostMotmsPrizeEnabled
        ? override.mostMotmsPrizeAmount
        : 0n,
      highestAvgRatingPrizeEnabled: override.highestAvgRatingPrizeEnabled,
      highestAvgRatingPrizeAmount: override.highestAvgRatingPrizeEnabled
        ? override.highestAvgRatingPrizeAmount
        : 0n,
    };
  }

  return {
    topScorerPrizeEnabled: policy.topScorerPrizeEnabled,
    topScorerPrizeAmount: policy.topScorerPrizeEnabled
      ? policy.topScorerPrizeAmount
      : 0n,
    bestGoalkeeperPrizeEnabled: policy.bestGoalkeeperPrizeEnabled,
    bestGoalkeeperPrizeAmount: policy.bestGoalkeeperPrizeEnabled
      ? policy.bestGoalkeeperPrizeAmount
      : 0n,
    fairPlayPrizeEnabled: policy.fairPlayPrizeEnabled,
    fairPlayPrizeAmount: policy.fairPlayPrizeEnabled
      ? policy.fairPlayPrizeAmount
      : 0n,
    topAssisterPrizeEnabled: policy.topAssisterPrizeEnabled,
    topAssisterPrizeAmount: policy.topAssisterPrizeEnabled
      ? policy.topAssisterPrizeAmount
      : 0n,
    mostMotmsPrizeEnabled: policy.mostMotmsPrizeEnabled,
    mostMotmsPrizeAmount: policy.mostMotmsPrizeEnabled
      ? policy.mostMotmsPrizeAmount
      : 0n,
    highestAvgRatingPrizeEnabled: policy.highestAvgRatingPrizeEnabled,
    highestAvgRatingPrizeAmount: policy.highestAvgRatingPrizeEnabled
      ? policy.highestAvgRatingPrizeAmount
      : 0n,
  };
}

/**
 * Regra: FIN-SAL-01 — resolve salário base por rodada pela faixa de Overall configurada.
 */
export function resolveSalaryPerRoundByOverall(
  overall: number,
  tiers: readonly OvrSalaryTierPolicy[],
): { salaryPerRound: bigint; tierLabel: string } {
  return resolveSharedSalaryPerRoundByOverall(overall, tiers);
}

/**
 * Regra: FIN-AUT-01 — apenas owner e admin têm permissão de escrita na tesouraria.
 */
export function isTreasuryWriterRole(role: FederationMemberRole): boolean {
  return (
    role === FederationMemberRole.OWNER || role === FederationMemberRole.ADMIN
  );
}

/**
 * Regra: FIN-AUT-01, PLT-TEN-02 (A15-01) — indica se o papel pode inspecionar a tesouraria de todos os clubes.
 * Sob `club_and_admins`, apenas `OWNER` e `ADMIN` têm acesso irrestrito (nunca `COMMISSIONER`).
 */
export function canViewerInspectAllClubs(params: {
  balanceVisibility: BalanceVisibility;
  viewerRole: FederationMemberRole;
}): boolean {
  return (
    params.balanceVisibility === 'public' ||
    isTreasuryWriterRole(params.viewerRole)
  );
}

/**
 * Regra: FIN-AUT-01, PLT-TEN-02 (A15-01) — controla visibilidade de saldo/extrato entre clubes.
 * Sob `club_and_admins`, `COMMISSIONER` e `MEMBER` só visualizam o próprio clube vinculado.
 */
export function canViewerSeeClubFinance(params: {
  balanceVisibility: BalanceVisibility;
  viewerRole: FederationMemberRole;
  viewerClubId: string | null;
  targetClubId: string;
}): boolean {
  if (params.balanceVisibility === 'public') {
    return true;
  }
  if (isTreasuryWriterRole(params.viewerRole)) {
    return true;
  }
  return (
    params.viewerClubId !== null && params.viewerClubId === params.targetClubId
  );
}

/**
 * Regra: FIN-AUT-01, PLT-TEN-02 (A15-01) — impede vazamento de logs `FINANCE_*` de clubes rivais
 * quando a federação opera com privacidade restrita (`club_and_admins`), inclusive para `COMMISSIONER`.
 */
export function canViewerSeeFinanceAuditLog(params: {
  action: string;
  entityType: string;
  entityId: string;
  metadata: JsonObject | null;
  balanceVisibility: BalanceVisibility;
  viewerRole: FederationMemberRole;
  viewerClubId: string | null;
}): boolean {
  if (!params.action.startsWith('FINANCE_')) {
    return true;
  }
  if (
    params.balanceVisibility === 'public' ||
    isTreasuryWriterRole(params.viewerRole)
  ) {
    return true;
  }

  // Cobrança em lote da rodada da temporada não expõe valores nem saldos individuais
  if (
    params.action === 'FINANCE_PAYROLL_ROUND_BILLED' &&
    params.entityType === 'season'
  ) {
    return true;
  }

  if (!params.viewerClubId) {
    return false;
  }

  const metadata = params.metadata ?? {};
  const relatedClubIds = new Set<string>();
  if (params.entityType === 'club_financial_account') {
    relatedClubIds.add(params.entityId);
  }
  const metaClubId = metadata['clubId'];
  if (typeof metaClubId === 'string' && metaClubId.trim().length > 0) {
    relatedClubIds.add(metaClubId);
  }
  const fromClubId = metadata['fromClubId'];
  if (typeof fromClubId === 'string' && fromClubId.trim().length > 0) {
    relatedClubIds.add(fromClubId);
  }
  const toClubId = metadata['toClubId'];
  if (typeof toClubId === 'string' && toClubId.trim().length > 0) {
    relatedClubIds.add(toClubId);
  }

  return relatedClubIds.has(params.viewerClubId);
}

/**
 * Regra: PLT-TEN-02 — verifica se um log de auditoria pertence ao contexto de um clube específico
 * (ou é um evento global de temporada/deploy aplicável a todos os clubes).
 */
export function doesFinanceAuditLogBelongToClub(params: {
  action: string;
  entityType: string;
  entityId: string;
  metadata: JsonObject | null;
  clubId: string;
}): boolean {
  if (
    !params.action.startsWith('FINANCE_') &&
    params.action !== 'FEDERATION_DEPLOYED'
  ) {
    return false;
  }
  if (params.action === 'FEDERATION_DEPLOYED') {
    return true;
  }
  if (
    params.action === 'FINANCE_PAYROLL_ROUND_BILLED' &&
    params.entityType === 'season'
  ) {
    return true;
  }
  if (
    params.entityType === 'club_financial_account' &&
    params.entityId === params.clubId
  ) {
    return true;
  }

  const metadata = params.metadata ?? {};
  return (
    metadata['clubId'] === params.clubId ||
    metadata['fromClubId'] === params.clubId ||
    metadata['toClubId'] === params.clubId
  );
}

export function computeMinimumAllowedAvailableBalance(
  policy: Pick<
    FederationFinancePolicy,
    'negativeBalanceMode' | 'negativeBalanceLimit'
  >,
): bigint {
  if (policy.negativeBalanceMode === 'allow_up_to_limit') {
    return -policy.negativeBalanceLimit;
  }
  return 0n;
}

export function parseFederationFinancePolicy(
  input: ParseFederationFinancePolicyInput,
): FederationFinancePolicy {
  const raw = isRecord(input.financesConfig) ? input.financesConfig : {};
  const rawOps = isRecord(input.operationsConfig) ? input.operationsConfig : {};
  const economyModelLabel = input.economyModel?.trim() || 'Ledger + Salários';

  // Regra: A15-17 — prioriza booleano explícito `economyEnabled` antes do fallback legado por texto
  const economyEnabled =
    typeof raw['economyEnabled'] === 'boolean'
      ? raw['economyEnabled']
      : !economyModelLabel.toLowerCase().includes('sem economia');

  const divisionLevel = input.targetDivision?.divisionLevel ?? 1;
  const clubsInDivision = Math.max(
    MIN_CLUBS_PER_LEAGUE,
    input.targetDivision?.clubsCount ?? 8,
  );

  // Regra: CMP-FMT-01, FIN-SAL-01 (T02-01, A15-04) — usa totalRounds/matchFormat reais sem teto 38 nem piso 2
  let totalSeasonRounds: number;
  if (
    typeof input.targetDivision?.totalRounds === 'number' &&
    Number.isSafeInteger(input.targetDivision.totalRounds) &&
    input.targetDivision.totalRounds >= 1
  ) {
    totalSeasonRounds = input.targetDivision.totalRounds;
  } else {
    const resolvedMatchFormat: LeagueMatchFormat =
      input.targetDivision?.matchFormat === 'single' ? 'single' : 'round_trip';
    totalSeasonRounds = calculateLeagueTotalRounds(
      clubsInDivision,
      resolvedMatchFormat,
    );
  }

  const ovrSalaryTiers = parseOvrSalaryTiers(input.financesConfig);
  const ovrReferenceValueEnabled = readBoolean(
    raw,
    'ovrReferenceValueEnabled',
    false,
  );
  const ovrReferenceValueTiers = ovrReferenceValueEnabled
    ? parseOvrReferenceValueTiers(input.financesConfig)
    : [];

  // Regra: FIN-PRZ-01 (T02-02, A15-05, T02-08) — lookup estrito por UUID sem clonar Série A
  const positionPrizesEnabled = readBoolean(raw, 'positionPrizesEnabled', true);
  let divisionPositionPrizes: DivisionPositionPrizeTierPolicy[] = [];
  if (positionPrizesEnabled) {
    const rawPositionPrizesByDiv = raw['positionPrizesByDivision'];
    if (isRecord(rawPositionPrizesByDiv)) {
      const rawList =
        input.targetDivision &&
        Object.prototype.hasOwnProperty.call(
          rawPositionPrizesByDiv,
          input.targetDivision.id,
        )
          ? rawPositionPrizesByDiv[input.targetDivision.id]
          : undefined;
      if (Array.isArray(rawList)) {
        const maxPosition = Math.min(MAX_CLUBS_PER_LEAGUE, clubsInDivision);
        for (let idx = 0; idx < rawList.length; idx += 1) {
          const tier = rawList[idx];
          if (!isRecord(tier)) continue;
          const rawFrom = tier['positionFrom'];
          const rawTo = tier['positionTo'];
          if (
            typeof rawFrom !== 'number' ||
            !Number.isSafeInteger(rawFrom) ||
            rawFrom < 1 ||
            rawFrom > maxPosition ||
            typeof rawTo !== 'number' ||
            !Number.isSafeInteger(rawTo) ||
            rawTo < rawFrom
          ) {
            continue;
          }
          divisionPositionPrizes.push({
            id:
              typeof tier['id'] === 'string' && tier['id'].trim().length > 0
                ? tier['id'].trim()
                : `pos-prize-${idx + 1}`,
            positionFrom: rawFrom,
            positionTo: Math.min(rawTo, maxPosition),
            amount: readNonNegativeBigInt(tier, 'amount', 0n),
          });
        }
      }
    } else {
      divisionPositionPrizes = createDefaultDivisionPositionPrizes(
        input.targetDivision?.id ?? 'div-1',
        divisionLevel,
        clubsInDivision,
      );
    }
  }

  // Regra: FIN-PRZ-01 (T02-02, T02-06) — lookup estrito por UUID sem reativar copas e semifinalistas só com knockoutSlots >= 4
  const cupPrizesEnabled = readBoolean(raw, 'cupPrizesEnabled', true);
  const hasExplicitCupPrizesMap = isRecord(raw['cupPrizesByCup']);
  const rawCupPrizesByCup = hasExplicitCupPrizesMap
    ? (raw['cupPrizesByCup'] as Record<string, unknown>)
    : null;
  const cupPrizes: CupPrizePolicyItem[] = (input.cups ?? []).map((cup) => {
    const cupHasSemis = resolveCupHasSemifinals(cup);
    if (!cupPrizesEnabled) {
      return {
        cupId: cup.id,
        cupName: cup.name,
        acronym: cup.acronym,
        hasSemifinals: cupHasSemis,
        config: {
          enabled: false,
          championAmount: 0n,
          runnerUpAmount: null,
          semifinalistAmount: null,
        },
      };
    }

    if (rawCupPrizesByCup) {
      const rawCup = Object.prototype.hasOwnProperty.call(
        rawCupPrizesByCup,
        cup.id,
      )
        ? rawCupPrizesByCup[cup.id]
        : undefined;
      if (isRecord(rawCup)) {
        const enabled = readBoolean(rawCup, 'enabled', false);
        return {
          cupId: cup.id,
          cupName: cup.name,
          acronym: cup.acronym,
          hasSemifinals: cupHasSemis,
          config: {
            enabled,
            championAmount: enabled
              ? readNonNegativeBigInt(rawCup, 'championAmount', 0n)
              : 0n,
            runnerUpAmount: enabled
              ? readNullableNonNegativeBigInt(rawCup, 'runnerUpAmount', null)
              : null,
            semifinalistAmount:
              enabled && cupHasSemis
                ? readNullableNonNegativeBigInt(
                    rawCup,
                    'semifinalistAmount',
                    null,
                  )
                : null,
          },
        };
      }

      return {
        cupId: cup.id,
        cupName: cup.name,
        acronym: cup.acronym,
        hasSemifinals: cupHasSemis,
        config: {
          enabled: false,
          championAmount: 0n,
          runnerUpAmount: null,
          semifinalistAmount: null,
        },
      };
    }

    return {
      cupId: cup.id,
      cupName: cup.name,
      acronym: cup.acronym,
      hasSemifinals: cupHasSemis,
      config: createDefaultCupPrizeConfig(cup.category, cupHasSemis),
    };
  });

  // Regra: FIN-CAP-01 (T03-08, A15 Decisão #6) — teto salarial global opcional (null default; desativa se valor ausente/<=0)
  const rawSalaryCapEnabled = readBoolean(raw, 'salaryCapEnabled', false);
  const salaryCapAmount = rawSalaryCapEnabled
    ? readNullablePositiveBigInt(raw, 'salaryCapAmount')
    : null;
  const salaryCapEnabled = rawSalaryCapEnabled && salaryCapAmount !== null;

  const divisionMovementAdjustmentEnabled = readBoolean(
    raw,
    'divisionMovementAdjustmentEnabled',
    false,
  );
  const rawMatchBonusAppliesTo = raw['matchBonusAppliesTo'];
  const matchBonusAppliesTo: MatchBonusAppliesToPolicy = isRecord(
    rawMatchBonusAppliesTo,
  )
    ? {
        leagues: readBoolean(rawMatchBonusAppliesTo, 'leagues', true),
        cups: readBoolean(rawMatchBonusAppliesTo, 'cups', false),
      }
    : { leagues: true, cups: false };

  const matchBonusOverridesByCompetition = parseMatchBonusOverrides(
    raw['matchBonusOverridesByCompetition'],
  );

  // Regra: MAT-WO-01 (T04-02) — multa de W.O. sempre lançada na categoria 'fine'
  const woFineEnabled = readBoolean(rawOps, 'woFineEnabled', false);
  const woFineAmount = woFineEnabled
    ? readNonNegativeBigInt(rawOps, 'woFineAmount', 0n)
    : 0n;
  // Regra: MKT-LOA-01 (A15-10) — empréstimos dependem de propostas diretas ativas
  const directProposalsEnabled = readBoolean(
    rawOps,
    'directProposalsEnabled',
    true,
  );
  const loansEnabled =
    directProposalsEnabled && readBoolean(rawOps, 'loansEnabled', true);

  const marketPurchaseTaxEnabled = readBoolean(
    raw,
    'marketPurchaseTaxEnabled',
    false,
  );
  const marketPurchaseTaxPercent = marketPurchaseTaxEnabled
    ? readSafeIntWithLegacyKey(
        raw,
        'marketPurchaseTaxPercent',
        'marketPurchaseTaxPct',
        5,
        MIN_MARKET_PURCHASE_TAX_PERCENT,
        MAX_MARKET_PURCHASE_TAX_PERCENT,
      )
    : 0;

  const playerReleaseRefundMode = readEnumValue(
    raw,
    'playerReleaseRefundMode',
    PLAYER_RELEASE_REFUND_MODES,
    'none',
  );
  const playerReleaseRefundPercent =
    playerReleaseRefundMode === 'percentage'
      ? readSafeIntWithLegacyKey(
          raw,
          'playerReleaseRefundPercent',
          'playerReleaseRefundPct',
          50,
          MIN_PLAYER_RELEASE_REFUND_PERCENT,
          MAX_PLAYER_RELEASE_REFUND_PERCENT,
        )
      : 0;

  const topScorerPrizeEnabled = readBoolean(
    raw,
    'topScorerPrizeEnabled',
    false,
  );
  const bestGoalkeeperPrizeEnabled = readBoolean(
    raw,
    'bestGoalkeeperPrizeEnabled',
    false,
  );
  const fairPlayPrizeEnabled = readBoolean(raw, 'fairPlayPrizeEnabled', false);
  const topAssisterPrizeEnabled = readBoolean(
    raw,
    'topAssisterPrizeEnabled',
    false,
  );
  const mostMotmsPrizeEnabled = readBoolean(
    raw,
    'mostMotmsPrizeEnabled',
    false,
  );
  const highestAvgRatingPrizeEnabled = readBoolean(
    raw,
    'highestAvgRatingPrizeEnabled',
    false,
  );
  const individualPrizeOverridesByCompetition = parseIndividualPrizeOverrides(
    raw['individualPrizeOverridesByCompetition'],
  );

  return {
    federationId: input.federationId,
    economyEnabled,
    disabledReason: economyEnabled
      ? null
      : 'Esta federação opera em modo livre (sem economia ativa).',
    economyModelLabel,
    currencySymbol: input.currencySymbol.trim() || '€',
    budgetMode: readEnumValue(
      raw,
      'budgetMode',
      BUDGET_MODES,
      'platform_default',
    ),
    initialClubBudget:
      input.clubInitialBudget ??
      readNonNegativeBigInt(raw, 'singleBudget', 100_000_000n),
    // Regra: FIN-ROL-01 — saldo contínuo/acumulativo entre temporadas
    seasonRolloverMode: 'accumulate',
    seasonInjection: readNullablePositiveBigInt(raw, 'seasonInjection'),
    balanceCap: readNullablePositiveBigInt(raw, 'balanceCap'),
    divisionMovementAdjustmentEnabled,
    promotionBonus: divisionMovementAdjustmentEnabled
      ? readNonNegativeBigInt(raw, 'promotionBonus', 0n)
      : 0n,
    relegationPenalty: divisionMovementAdjustmentEnabled
      ? readNonNegativeBigInt(raw, 'relegationPenalty', 0n)
      : 0n,
    reserveBalanceOnBid: readBoolean(raw, 'reserveBalanceOnBid', true),
    negativeBalanceMode: readEnumValue(
      raw,
      'negativeBalanceMode',
      NEGATIVE_BALANCE_MODES,
      'block',
    ),
    negativeBalanceLimit: readNonNegativeBigInt(
      raw,
      'negativeBalanceLimit',
      15_000_000n,
    ),
    negativeBalanceRoundFineEnabled: readBoolean(
      raw,
      'negativeBalanceRoundFineEnabled',
      false,
    ),
    negativeBalanceRoundFineAmount: readNonNegativeBigInt(
      raw,
      'negativeBalanceRoundFineAmount',
      1_000_000n,
    ),
    salariesEnabled: readBoolean(raw, 'salariesEnabled', true),
    // Regra: FIN-SAL-01 (A15-04) — cobrança exclusivamente por rodada fechada da liga/divisão
    salaryBillingCycle: 'per_closed_round',
    loanSalaryPayer: readEnumValue(
      raw,
      'loanSalaryPayer',
      LOAN_SALARY_PAYERS,
      'receiving_club',
    ),
    ovrSalaryTiers,
    salaryCapEnabled,
    salaryCapAmount,
    salaryCapExceedAction: readEnumValue(
      raw,
      'salaryCapExceedAction',
      SALARY_CAP_EXCEED_ACTIONS,
      'block_signings',
    ),
    salaryCapFineAmount: readNonNegativeBigInt(
      raw,
      'salaryCapFineAmount',
      5_000_000n,
    ),
    // Regra: FIN-CAP-01 (T03-08) — dedução mínima de pontos sempre >= 1
    salaryCapPointsDeduction: readSafeInt(
      raw,
      'salaryCapPointsDeduction',
      3,
      MIN_SALARY_CAP_POINTS_DEDUCTION,
      MAX_SALARY_CAP_POINTS_DEDUCTION,
    ),
    winBonusEnabled: readBoolean(raw, 'winBonusEnabled', true),
    winBonusAmount: readNonNegativeBigInt(raw, 'winBonusAmount', 500_000n),
    drawBonusEnabled: readBoolean(raw, 'drawBonusEnabled', true),
    drawBonusAmount: readNonNegativeBigInt(raw, 'drawBonusAmount', 200_000n),
    goalScoredBonusEnabled: readBoolean(raw, 'goalScoredBonusEnabled', false),
    goalScoredBonusAmount: readNonNegativeBigInt(
      raw,
      'goalScoredBonusAmount',
      100_000n,
    ),
    cleanSheetBonusEnabled: readBoolean(raw, 'cleanSheetBonusEnabled', false),
    cleanSheetBonusAmount: readNonNegativeBigInt(
      raw,
      'cleanSheetBonusAmount',
      250_000n,
    ),
    lossPenaltyEnabled: readBoolean(raw, 'lossPenaltyEnabled', false),
    lossPenaltyAmount: readNonNegativeBigInt(
      raw,
      'lossPenaltyAmount',
      150_000n,
    ),
    matchBonusAppliesTo,
    matchBonusOverridesByCompetition,
    woFineEnabled,
    woFineAmount,
    woFineLedgerCategory: WO_FINE_LEDGER_CATEGORY,
    loansEnabled,
    fixedRoundRevenueEnabled: readBoolean(
      raw,
      'fixedRoundRevenueEnabled',
      false,
    ),
    fixedRoundRevenueAmount: readNonNegativeBigInt(
      raw,
      'fixedRoundRevenueAmount',
      500_000n,
    ),
    marketPurchaseTaxEnabled,
    marketPurchaseTaxPercent,
    marketPurchaseTaxPct: marketPurchaseTaxPercent,
    playerReleaseRefundMode,
    playerReleaseRefundPercent,
    playerReleaseRefundPct: playerReleaseRefundPercent,
    ovrReferenceValueEnabled,
    ovrReferenceValueTiers,
    positionPrizesEnabled,
    divisionPositionPrizes,
    cupPrizesEnabled,
    cupPrizes,
    topScorerPrizeEnabled,
    topScorerPrizeAmount: topScorerPrizeEnabled
      ? readNonNegativeBigInt(raw, 'topScorerPrizeAmount', 3_000_000n)
      : 0n,
    bestGoalkeeperPrizeEnabled,
    bestGoalkeeperPrizeAmount: bestGoalkeeperPrizeEnabled
      ? readNonNegativeBigInt(raw, 'bestGoalkeeperPrizeAmount', 2_500_000n)
      : 0n,
    fairPlayPrizeEnabled,
    fairPlayPrizeAmount: fairPlayPrizeEnabled
      ? readNonNegativeBigInt(raw, 'fairPlayPrizeAmount', 2_000_000n)
      : 0n,
    topAssisterPrizeEnabled,
    topAssisterPrizeAmount: topAssisterPrizeEnabled
      ? readNonNegativeBigInt(raw, 'topAssisterPrizeAmount', 0n)
      : 0n,
    mostMotmsPrizeEnabled,
    mostMotmsPrizeAmount: mostMotmsPrizeEnabled
      ? readNonNegativeBigInt(raw, 'mostMotmsPrizeAmount', 0n)
      : 0n,
    highestAvgRatingPrizeEnabled,
    highestAvgRatingPrizeAmount: highestAvgRatingPrizeEnabled
      ? readNonNegativeBigInt(raw, 'highestAvgRatingPrizeAmount', 0n)
      : 0n,
    individualPrizeOverridesByCompetition,
    prizePayoutTiming: readEnumValue(
      raw,
      'prizePayoutTiming',
      PRIZE_PAYOUT_TIMINGS,
      'on_competition_end',
    ),
    balanceVisibility: readEnumValue(
      raw,
      'balanceVisibility',
      BALANCE_VISIBILITIES,
      'public',
    ),
    manualAdminAdjustmentEnabled: readBoolean(
      raw,
      'manualAdminAdjustmentEnabled',
      true,
    ),
    // Regra: FED-MEM-07 (A15-04) — clube vago sempre tem economia congelada
    unassignedClubBehavior: 'frozen_economy',
    totalSeasonRounds,
  };
}

const MAX_DISPLAY_PERCENT_TENTHS = 9_999_999n;

/**
 * Calcula percentual com 1 casa decimal via aritmética inteira BigInt e arredondamento `half_up`.
 * Regra: FIN-LED-03, tempo-dinheiro-e-unidades.md.
 */
function computeHalfUpPercentTenths(
  numerator: bigint,
  denominator: bigint,
): number {
  if (numerator <= 0n || denominator <= 0n) {
    return 0;
  }
  const tenths = (numerator * 1000n + denominator / 2n) / denominator;
  const clamped =
    tenths > MAX_DISPLAY_PERCENT_TENTHS ? MAX_DISPLAY_PERCENT_TENTHS : tenths;
  return Number(clamped) / 10;
}

export function computeClubPayrollSummary(params: {
  players: readonly ClubPayrollPlayerInput[];
  policy: FederationFinancePolicy;
  currentRoundNumber: number;
  availableBalance: bigint;
}): ComputedClubPayrollSummary {
  const { players, policy, currentRoundNumber, availableBalance } = params;
  const totalRoundsBig = BigInt(Math.max(1, policy.totalSeasonRounds));
  const remainingRounds = Math.max(
    0,
    policy.totalSeasonRounds - Math.max(0, currentRoundNumber),
  );
  const remainingRoundsBig = BigInt(remainingRounds);

  let hasAnyPositiveAcquiredPrice = false;
  let hasAnyResolvedMarketValue = false;
  let ownedPlayersCount = 0;

  const preliminary = players.map((player) => {
    const isLoanedOut = player.isLoanedOutByClub === true;
    const isBorrowedIn = player.isOnLoan && !isLoanedOut;
    const isExcludedByLoanPayer = isLoanedOut
      ? policy.loanSalaryPayer !== 'origin_club'
      : isBorrowedIn && policy.loanSalaryPayer === 'origin_club';

    // Regra: FIN-SAL-01 (T03-02) — cobra o salário vigente do contrato e projeta separadamente a renovação
    const salaryResolution = resolveContractSalaryAndRenewalProjection({
      overall: player.overall,
      currentContractSalary: player.salary,
      tiers: policy.ovrSalaryTiers,
    });

    const roundSalary =
      !policy.salariesEnabled || isExcludedByLoanPayer
        ? 0n
        : salaryResolution.contractSalaryPerRound;
    const projectedNextSeasonSalary =
      !policy.salariesEnabled || isExcludedByLoanPayer
        ? 0n
        : salaryResolution.projectedNextSeasonSalary;
    const contractTierLabel = !policy.salariesEnabled
      ? 'Sem salários'
      : salaryResolution.contractTierLabel;
    const projectedTierLabel = !policy.salariesEnabled
      ? 'Sem salários'
      : salaryResolution.projectedTierLabel;
    const hasRenewalSalaryChange =
      policy.salariesEnabled &&
      !isExcludedByLoanPayer &&
      salaryResolution.hasRenewalSalaryChange;

    const seasonSalary = roundSalary * totalRoundsBig;
    const remainingSeasonSalary = roundSalary * remainingRoundsBig;

    // Regra: FIN-VAL-01 (A15-05) — atletas emprestados recebidos não entram no patrimônio do receptor (evita dupla contagem)
    let marketValue: bigint | null = null;
    if (!isBorrowedIn) {
      ownedPlayersCount += 1;
      if (player.acquiredPrice !== null && player.acquiredPrice > 0n) {
        marketValue = player.acquiredPrice;
        hasAnyPositiveAcquiredPrice = true;
        hasAnyResolvedMarketValue = true;
      } else if (
        policy.ovrReferenceValueEnabled &&
        policy.ovrReferenceValueTiers.length > 0
      ) {
        marketValue = resolvePlayerReferenceValueByOverall(
          player.overall,
          true,
          policy.ovrReferenceValueTiers,
        );
        if (marketValue !== null) {
          hasAnyResolvedMarketValue = true;
        }
      }
    }

    const contractOrigin: ComputedPayrollPlayerRow['contractOrigin'] =
      player.isOnLoan || isLoanedOut
        ? 'loan'
        : player.isPreAllocated
          ? 'pre_allocated'
          : 'draft';

    return {
      playerId: player.playerId,
      shirtNumber: player.shirtNumber,
      name: player.name,
      position: player.registeredPosition,
      positionCategory: getPes6PositionCategory(
        normalizePes6Position(player.registeredPosition) ?? 'CM',
      ),
      overall: player.overall,
      age: player.age,
      roundSalary,
      seasonSalary,
      remainingSeasonSalary,
      marketValue,
      contractOrigin,
      isOnLoan: player.isOnLoan,
      isLoanedOut,
      loanFromClubId: player.loanFromClubId,
      tierLabel: contractTierLabel,
      contractTierLabel,
      projectedNextSeasonSalary,
      projectedTierLabel,
      hasRenewalSalaryChange,
    };
  });

  let totalRoundSalary = 0n;
  let totalSeasonSalary = 0n;
  let remainingSeasonSalary = 0n;
  let accumulatedMarketValue = 0n;
  let activeSquadCount = 0;

  for (const row of preliminary) {
    totalRoundSalary += row.roundSalary;
    totalSeasonSalary += row.seasonSalary;
    remainingSeasonSalary += row.remainingSeasonSalary;
    if (!row.isLoanedOut) {
      activeSquadCount += 1;
    }
    if (row.marketValue !== null) {
      accumulatedMarketValue += row.marketValue;
    }
  }

  let marketValueBasis: ClubMarketValueBasis;
  let totalMarketValue: bigint | null;
  if (
    policy.ovrReferenceValueEnabled &&
    policy.ovrReferenceValueTiers.length > 0 &&
    (ownedPlayersCount === 0 || hasAnyResolvedMarketValue)
  ) {
    marketValueBasis = 'ovr_reference';
    totalMarketValue = accumulatedMarketValue;
  } else if (hasAnyPositiveAcquiredPrice) {
    marketValueBasis = 'acquisition_cost';
    totalMarketValue = accumulatedMarketValue;
  } else {
    marketValueBasis = 'disabled';
    totalMarketValue = null;
  }

  const rows: ComputedPayrollPlayerRow[] = preliminary
    .map((row) => ({
      ...row,
      payrollSharePercent: computeHalfUpPercentTenths(
        row.roundSalary,
        totalRoundSalary,
      ),
    }))
    .sort((a, b) => {
      if (b.roundSalary !== a.roundSalary) {
        return b.roundSalary > a.roundSalary ? 1 : -1;
      }
      if (b.overall !== a.overall) return b.overall - a.overall;
      return a.name.localeCompare(b.name);
    });

  const categories: Pes6PositionCategory[] = ['GK', 'DEF', 'MID', 'FWD'];
  const sectorBreakdown: ComputedPayrollSectorBreakdown[] = categories.map(
    (category) => {
      const inSector = rows.filter((row) => row.positionCategory === category);
      let sectorSalary = 0n;
      let activeInSectorCount = 0;
      let ovrSum = 0;
      for (const item of inSector) {
        sectorSalary += item.roundSalary;
        // Contagem esportiva e OVR médio consideram apenas o elenco ativo no clube (exclui cedidos)
        if (!item.isLoanedOut) {
          activeInSectorCount += 1;
          ovrSum += item.overall;
        }
      }
      const avgOvrTenths =
        activeInSectorCount > 0
          ? Math.round((ovrSum * 10) / activeInSectorCount)
          : 0;
      return {
        category,
        label: SECTOR_LABELS[category],
        playersCount: activeInSectorCount,
        roundSalary: sectorSalary,
        sharePercent: computeHalfUpPercentTenths(
          sectorSalary,
          totalRoundSalary,
        ),
        averageOverall: avgOvrTenths / 10,
      };
    },
  );

  // Regra: FIN-CAP-01 (T03-08) — teto salarial global opcional (null quando desligado ou não configurado)
  const salaryCapAmount =
    policy.salaryCapEnabled &&
    policy.salaryCapAmount !== null &&
    policy.salaryCapAmount > 0n
      ? policy.salaryCapAmount
      : null;
  const salaryCapUsagePercent =
    salaryCapAmount !== null
      ? computeHalfUpPercentTenths(totalRoundSalary, salaryCapAmount)
      : 0;
  const salaryCapHeadroom =
    salaryCapAmount !== null ? salaryCapAmount - totalRoundSalary : null;
  const isOverSalaryCap =
    salaryCapAmount !== null && totalRoundSalary > salaryCapAmount;

  let payrollCoverageRounds: number | null = null;
  if (totalRoundSalary > 0n) {
    if (availableBalance <= 0n) {
      payrollCoverageRounds = 0;
    } else {
      const coverage = availableBalance / totalRoundSalary;
      payrollCoverageRounds =
        coverage > 999n ? 999 : bigIntToSafeMonetaryNumber(coverage);
    }
  }

  return {
    players: rows,
    totalPlayersCount: activeSquadCount,
    totalRoundSalary,
    totalSeasonSalary,
    remainingSeasonSalary,
    salaryCapAmount,
    salaryCapUsagePercent,
    salaryCapHeadroom,
    isOverSalaryCap,
    payrollCoverageRounds,
    totalMarketValue,
    marketValueBasis,
    sectorBreakdown,
    topEarners: rows.slice(0, 5),
  };
}

/**
 * Regra: FIN-LED-05 (A15-14) — checksum criptográfico SHA-256 (prefixo 16 hex chars)
 * sobre todos os campos contábeis imutáveis ordenados por `sequence ASC`.
 */
export function computeLedgerChecksum(
  entries: readonly Pick<
    FinancialLedgerEntry,
    | 'sequence'
    | 'id'
    | 'seasonId'
    | 'direction'
    | 'signedAmount'
    | 'escrowDelta'
    | 'category'
    | 'description'
    | 'causeRef'
    | 'reversedEntryId'
  >[],
): string {
  const ordered = [...entries].sort((a, b) => a.sequence - b.sequence);
  const canonicalPayload = ordered.map((entry) => [
    entry.sequence,
    entry.id,
    entry.seasonId,
    entry.direction,
    entry.signedAmount.toString(),
    entry.escrowDelta.toString(),
    entry.category,
    entry.description,
    entry.causeRef,
    entry.reversedEntryId,
  ]);
  const digest = createHash('sha256')
    .update(JSON.stringify(canonicalPayload))
    .digest('hex');
  return `LGCY-${digest.slice(0, 16).toUpperCase()}`;
}

function canonicalizeForHash(value: unknown): unknown {
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeForHash(item));
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of entries) {
      normalized[k] = canonicalizeForHash(v);
    }
    return normalized;
  }
  return value;
}

/**
 * Regra: FIN-LED-04 — hash determinístico SHA-256 do payload para detectar reuso de idempotencyKey com parâmetros divergentes.
 */
export function computeRequestPayloadHash(payload: unknown): string {
  const canonicalJson = JSON.stringify(canonicalizeForHash(payload));
  return createHash('sha256').update(canonicalJson).digest('hex');
}

export interface PeriodLedgerEntryProjection {
  id: string;
  sequence: number;
  seasonId: string;
  direction: LedgerDirection;
  amount: bigint;
  signedAmount: bigint;
  escrowDelta: bigint;
  category: LedgerEntryCategory;
  description: string;
  causeRef: string;
  reversedEntryId: string | null;
  roundNumber: number | null;
}

export interface ComputedCategoryBreakdownItem {
  group: LedgerCategoryGroup;
  label: string;
  credits: bigint;
  debits: bigint;
  net: bigint;
  entriesCount: number;
}

export interface ComputedCashflowTimelinePoint {
  roundNumber: number;
  label: string;
  accountingBalance: bigint;
  availableBalance: bigint;
  runningEscrow: bigint;
  credits: bigint;
  debits: bigint;
  netDelta: bigint;
  isOffRound: boolean;
}

export interface ComputedPeriodLedgerAnalytics {
  carryOverAvailableBalance: bigint;
  carryOverEscrowReserved: bigint;
  carryOverAccountingBalance: bigint;
  openingBalance: bigint;
  totalOperationalCredits: bigint;
  totalOperationalDebits: bigint;
  periodEndAvailableBalance: bigint;
  periodEndEscrowReserved: bigint;
  periodEndAccountingBalance: bigint;
  netSeasonFlow: bigint;
  entriesCount: number;
  reversalsCount: number;
  ledgerChecksum: string;
  categoryBreakdown: ComputedCategoryBreakdownItem[];
  cashflowTimeline: ComputedCashflowTimelinePoint[];
}

const OPERATIONAL_BREAKDOWN_GROUP_ORDER: readonly LedgerCategoryGroup[] = [
  'matches',
  'prizes_revenue',
  'transfers_auctions',
  'salaries',
  'taxes_fines',
  'adjustments_reversals',
];

/**
 * Regra: FIN-LED-05, FIN-LED-08, FIN-ROL-01 (A15-07, A15-13, A15-14) —
 * Calcula agregações completas de um período (temporada filtrada ou histórico integral) sem truncamento de paginação,
 * preservando `runningEscrow` histórico real (sem contaminação de escrow futuro), separando lançamentos avulsos
 * (`roundNumber === null`) de rodadas fechadas e evitando inflação de pares estornados dentro do mesmo período.
 */
export function computeClubPeriodAnalyticsFromEntries(params: {
  entries: readonly PeriodLedgerEntryProjection[];
  carryOverAvailableBalance: bigint;
  carryOverEscrowReserved: bigint;
}): ComputedPeriodLedgerAnalytics {
  const ordered = [...params.entries].sort((a, b) => a.sequence - b.sequence);
  const carryOverAvailable = params.carryOverAvailableBalance;
  const carryOverEscrow = params.carryOverEscrowReserved;
  const carryOverAccounting = carryOverAvailable + carryOverEscrow;

  // Identifica pares (original + estorno) que ocorrem ambos no período para não inflar totais brutos (A15-07)
  const entryIdsInPeriod = new Set(ordered.map((entry) => entry.id));
  const reversedOriginalIdsInPeriod = new Set<string>();
  const reversalIdsCancelingInPeriod = new Set<string>();

  for (const entry of ordered) {
    if (
      entry.category === 'reversal' &&
      entry.reversedEntryId &&
      entryIdsInPeriod.has(entry.reversedEntryId)
    ) {
      reversedOriginalIdsInPeriod.add(entry.reversedEntryId);
      reversalIdsCancelingInPeriod.add(entry.id);
    }
  }

  let runningAvailable = carryOverAvailable;
  let runningEscrow = carryOverEscrow;
  let openingEntriesSum = 0n;
  let hasOpeningBalanceEntry = false;
  let totalOperationalCredits = 0n;
  let totalOperationalDebits = 0n;
  let reversalsCount = 0;

  const breakdownMap = new Map<
    LedgerCategoryGroup,
    { credits: bigint; debits: bigint; entriesCount: number }
  >();

  interface TimelineAccumulator {
    key: string;
    roundNumber: number;
    label: string;
    isOffRound: boolean;
    availableBalance: bigint;
    runningEscrow: bigint;
    credits: bigint;
    debits: bigint;
  }

  const timelinePoints: TimelineAccumulator[] = [];
  const timelineByKey = new Map<string, TimelineAccumulator>();
  let lastSeenRound = 0;

  const getOrCreateTimelinePoint = (
    key: string,
    roundNumber: number,
    label: string,
    isOffRound: boolean,
  ): TimelineAccumulator => {
    const existing = timelineByKey.get(key);
    if (existing) {
      return existing;
    }
    const created: TimelineAccumulator = {
      key,
      roundNumber,
      label,
      isOffRound,
      availableBalance: runningAvailable,
      runningEscrow,
      credits: 0n,
      debits: 0n,
    };
    timelineByKey.set(key, created);
    timelinePoints.push(created);
    return created;
  };

  for (const entry of ordered) {
    runningAvailable += entry.signedAmount;
    runningEscrow += entry.escrowDelta;

    if (entry.category === 'reversal') {
      reversalsCount += 1;
    }

    const isOpening = entry.category === 'opening_balance';
    const isEscrow =
      entry.escrowDelta !== 0n ||
      entry.category === 'escrow_hold' ||
      entry.category === 'escrow_release';
    const isCanceledWithinPeriod =
      reversedOriginalIdsInPeriod.has(entry.id) ||
      reversalIdsCancelingInPeriod.has(entry.id);

    if (isOpening) {
      hasOpeningBalanceEntry = true;
      openingEntriesSum += entry.amount;
    } else if (!isEscrow && !isCanceledWithinPeriod) {
      if (entry.direction === 'credit') {
        totalOperationalCredits += entry.amount;
      } else {
        totalOperationalDebits += entry.amount;
      }

      const group = LEDGER_CATEGORY_GROUP_BY_CATEGORY[entry.category];
      if (group !== 'opening' && group !== 'escrow') {
        const current = breakdownMap.get(group) ?? {
          credits: 0n,
          debits: 0n,
          entriesCount: 0,
        };
        if (entry.direction === 'credit') {
          current.credits += entry.amount;
        } else {
          current.debits += entry.amount;
        }
        current.entriesCount += 1;
        breakdownMap.set(group, current);
      }
    }

    // Regra: A15-13 — lançamentos avulsos (`roundNumber === null`) não inflam o bucket da última rodada
    let point: TimelineAccumulator;
    if (entry.roundNumber !== null) {
      lastSeenRound = entry.roundNumber;
      const key = `round:${entry.roundNumber}`;
      const label =
        entry.roundNumber === 0
          ? 'Início'
          : `R${String(entry.roundNumber).padStart(2, '0')}`;
      point = getOrCreateTimelinePoint(key, entry.roundNumber, label, false);
    } else {
      const key = `off:${lastSeenRound}`;
      const label =
        lastSeenRound === 0
          ? 'Avulsos'
          : `Pós-R${String(lastSeenRound).padStart(2, '0')}`;
      point = getOrCreateTimelinePoint(key, lastSeenRound, label, true);
    }

    point.availableBalance = runningAvailable;
    point.runningEscrow = runningEscrow < 0n ? 0n : runningEscrow;
    if (!isOpening && !isEscrow && !isCanceledWithinPeriod) {
      if (entry.direction === 'credit') {
        point.credits += entry.amount;
      } else {
        point.debits += entry.amount;
      }
    }
  }

  const periodEndAvailable = runningAvailable;
  const periodEndEscrow = runningEscrow < 0n ? 0n : runningEscrow;
  const periodEndAccounting = periodEndAvailable + periodEndEscrow;
  const openingBalance = hasOpeningBalanceEntry
    ? carryOverAccounting + openingEntriesSum
    : carryOverAccounting;

  const categoryBreakdown: ComputedCategoryBreakdownItem[] =
    OPERATIONAL_BREAKDOWN_GROUP_ORDER.filter((group) =>
      breakdownMap.has(group),
    ).map((group) => {
      const item = breakdownMap.get(group)!;
      return {
        group,
        label: LEDGER_CATEGORY_GROUP_LABELS[group],
        credits: item.credits,
        debits: item.debits,
        net: item.credits - item.debits,
        entriesCount: item.entriesCount,
      };
    });

  const cashflowTimeline: ComputedCashflowTimelinePoint[] = timelinePoints.map(
    (point) => ({
      roundNumber: point.roundNumber,
      label: point.label,
      accountingBalance: point.availableBalance + point.runningEscrow,
      availableBalance: point.availableBalance,
      runningEscrow: point.runningEscrow,
      credits: point.credits,
      debits: point.debits,
      netDelta: point.credits - point.debits,
      isOffRound: point.isOffRound,
    }),
  );

  return {
    carryOverAvailableBalance: carryOverAvailable,
    carryOverEscrowReserved: carryOverEscrow,
    carryOverAccountingBalance: carryOverAccounting,
    openingBalance,
    totalOperationalCredits,
    totalOperationalDebits,
    periodEndAvailableBalance: periodEndAvailable,
    periodEndEscrowReserved: periodEndEscrow,
    periodEndAccountingBalance: periodEndAccounting,
    netSeasonFlow: periodEndAccounting - openingBalance,
    entriesCount: ordered.length,
    reversalsCount,
    ledgerChecksum: computeLedgerChecksum(ordered),
    categoryBreakdown,
    cashflowTimeline,
  };
}

/**
 * Regra: FIN-AUT-01, PLT-TEN-02 — resolve a visibilidade efetiva de autorização
 * considerando tanto a temporada consultada quanto a temporada vigente (`active`/`draft`),
 * impedindo bypass de `club_and_admins` via `?seasonId=<temporada_anterior_publica>`.
 */
export function resolveEffectiveAuthBalanceVisibility(
  selectedSeasonVisibility: BalanceVisibility,
  activeSeasonVisibility?: BalanceVisibility | null,
): BalanceVisibility {
  if (
    selectedSeasonVisibility === 'club_and_admins' ||
    activeSeasonVisibility === 'club_and_admins'
  ) {
    return 'club_and_admins';
  }
  return 'public';
}

/**
 * Neutraliza fórmulas de planilha (CSV Injection — OWASP) em células de texto,
 * incluindo células iniciadas por quebra de linha ou espaços antes de `=`, `+`, `-`, `@`.
 */
export function escapeCsvCell(value: string): string {
  const safe = /^[\t\r\n]|^\s*[=+\-@]/.test(value) ? `'${value}` : value;
  const escaped = safe.replaceAll('"', '""');
  return `"${escaped}"`;
}

/**
 * Regra: A15-07, A15-17 — gera CSV UTF-8 com BOM (`\uFEFF`) completo no servidor,
 * protegido contra CSV Injection e sem truncamento pela paginação do Extrato.
 */
export function buildFinanceLedgerCsv(
  rows: ReadonlyArray<{
    sequence: number;
    createdAtIso: string;
    seasonId: string;
    roundNumber: number | null;
    category: string;
    direction: LedgerDirection;
    signedAmount: bigint;
    escrowDelta: bigint;
    runningBalance: bigint;
    description: string;
    counterpartyLabel: string;
    actorName: string;
    causeRef: string;
    idempotencyKey: string;
    isReversed: boolean;
  }>,
): string {
  const header = [
    'Sequencia',
    'DataUTC',
    'Temporada',
    'Rodada',
    'Categoria',
    'Direcao',
    'ValorAssinado',
    'DeltaEscrow',
    'SaldoDisponivelApos',
    'Descricao',
    'Contraparte',
    'Responsavel',
    'Referencia',
    'ChaveIdempotencia',
    'Estornado',
  ].join(';');

  const lines = rows.map((row) =>
    [
      String(row.sequence),
      escapeCsvCell(row.createdAtIso),
      escapeCsvCell(row.seasonId),
      row.roundNumber !== null ? String(row.roundNumber) : '',
      escapeCsvCell(row.category),
      escapeCsvCell(row.direction === 'credit' ? 'Crédito' : 'Débito'),
      row.signedAmount.toString(),
      row.escrowDelta.toString(),
      row.runningBalance.toString(),
      escapeCsvCell(row.description),
      escapeCsvCell(row.counterpartyLabel),
      escapeCsvCell(row.actorName),
      escapeCsvCell(row.causeRef),
      escapeCsvCell(row.idempotencyKey),
      row.isReversed ? 'Sim' : 'Não',
    ].join(';'),
  );

  return `\uFEFF${[header, ...lines].join('\r\n')}\r\n`;
}

/**
 * Regra: FIN-LED-05 — compara projeção da conta com a soma real do ledger.
 */
export function computeReconciliationDiff(
  account: ClubFinancialAccount,
  aggregate: LedgerAggregateTotals,
): ReconciliationDiffResult {
  const expectedAccountingBalance =
    aggregate.availableBalance + aggregate.escrowReserved;
  const availableBalanceDiff =
    account.availableBalance - aggregate.availableBalance;
  const escrowReservedDiff = account.escrowReserved - aggregate.escrowReserved;
  const accountingBalanceDiff =
    account.accountingBalance - expectedAccountingBalance;
  const sequenceDiff = account.lastSequence - aggregate.lastSequence;

  const isConsistent =
    availableBalanceDiff === 0n &&
    escrowReservedDiff === 0n &&
    accountingBalanceDiff === 0n &&
    sequenceDiff === 0;

  return {
    isConsistent,
    expectedAvailableBalance: aggregate.availableBalance,
    expectedEscrowReserved: aggregate.escrowReserved,
    expectedAccountingBalance,
    expectedLastSequence: aggregate.lastSequence,
    actualAvailableBalance: account.availableBalance,
    actualEscrowReserved: account.escrowReserved,
    actualAccountingBalance: account.accountingBalance,
    actualLastSequence: account.lastSequence,
    availableBalanceDiff,
    escrowReservedDiff,
    accountingBalanceDiff,
    sequenceDiff,
  };
}
