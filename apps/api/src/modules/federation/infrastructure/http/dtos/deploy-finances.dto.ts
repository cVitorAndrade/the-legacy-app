import {
  BALANCE_VISIBILITIES,
  BUDGET_MODES,
  CANONICAL_SALARY_BILLING_CYCLES,
  CURRENCY_PRESETS,
  CURRENCY_SYMBOL_MAX_LENGTH,
  INDIVIDUAL_PRIZE_OVERRIDE_MODES,
  LOAN_SALARY_PAYERS,
  MATCH_BONUS_OVERRIDE_MODES,
  MAX_CLUBS_PER_LEAGUE,
  MAX_MARKET_PURCHASE_TAX_PERCENT,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_OVR,
  MAX_PLAYER_RELEASE_REFUND_PERCENT,
  MAX_SALARY_CAP_POINTS_DEDUCTION,
  MIN_MARKET_PURCHASE_TAX_PERCENT,
  MIN_OVR,
  MIN_PLAYER_RELEASE_REFUND_PERCENT,
  MIN_SALARY_CAP_POINTS_DEDUCTION,
  NEGATIVE_BALANCE_MODES,
  PLAYER_RELEASE_REFUND_MODES,
  PRIZE_PAYOUT_TIMINGS,
  SALARY_CAP_EXCEED_ACTIONS,
  SEASON_ROLLOVER_MODES,
  type BalanceVisibility,
  type BudgetMode,
  type CanonicalSalaryBillingCycle,
  type CurrencyPresetId,
  type IndividualPrizeOverrideMode,
  type LoanSalaryPayer,
  type MatchBonusOverrideMode,
  type NegativeBalanceMode,
  type PlayerReleaseRefundMode,
  type PrizePayoutTiming,
  type SalaryCapExceedAction,
  type SeasonRolloverMode,
} from '@repo/contracts';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  IsContinuousOverallTiers,
  IsMonetaryIntRecord,
  IsOptionalNonNull,
  IsTrimmedNotEmpty,
  IsValidatedRecordOf,
  IsValidatedRecordOfArray,
  MinWhen,
  SatisfiesConstraint,
} from './deploy-validation.decorators';

export class DeployOvrSalaryTierDto {
  @IsTrimmedNotEmpty()
  @MaxLength(64)
  id!: string;

  @IsInt()
  @Min(MIN_OVR)
  @Max(MAX_OVR)
  minOverall!: number;

  @IsInt()
  @Min(MIN_OVR)
  @Max(MAX_OVR)
  @SatisfiesConstraint<DeployOvrSalaryTierDto>(
    'validOvrSalaryTierBounds',
    (value, obj) => typeof value === 'number' && value >= obj.minOverall,
    'maxOverall deve ser maior ou igual a minOverall.',
  )
  maxOverall!: number;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  salaryPerRound!: number;
}

export class DeployOvrReferenceValueTierDto {
  @IsTrimmedNotEmpty()
  @MaxLength(64)
  id!: string;

  @IsInt()
  @Min(MIN_OVR)
  @Max(MAX_OVR)
  minOverall!: number;

  @IsInt()
  @Min(MIN_OVR)
  @Max(MAX_OVR)
  @SatisfiesConstraint<DeployOvrReferenceValueTierDto>(
    'validOvrRefTierBounds',
    (value, obj) => typeof value === 'number' && value >= obj.minOverall,
    'maxOverall deve ser maior ou igual a minOverall.',
  )
  maxOverall!: number;

  // Regra: FIN-VAL-01 (A08-02) — valor de referência estritamente > 0
  @IsInt()
  @Min(1)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  referenceValue!: number;
}

export class DeployMatchBonusAppliesToDto {
  @IsBoolean()
  leagues!: boolean;

  @IsBoolean()
  cups!: boolean;
}

export class DeployCompetitionMatchBonusOverrideDto {
  @IsIn(MATCH_BONUS_OVERRIDE_MODES)
  mode!: MatchBonusOverrideMode;

  @IsBoolean()
  winBonusEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployCompetitionMatchBonusOverrideDto>(
    1,
    (o) => o.mode === 'custom' && o.winBonusEnabled,
  )
  winBonusAmount!: number;

  @IsBoolean()
  drawBonusEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployCompetitionMatchBonusOverrideDto>(
    1,
    (o) => o.mode === 'custom' && o.drawBonusEnabled,
  )
  drawBonusAmount!: number;

  @IsBoolean()
  goalScoredBonusEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployCompetitionMatchBonusOverrideDto>(
    1,
    (o) => o.mode === 'custom' && o.goalScoredBonusEnabled,
  )
  goalScoredBonusAmount!: number;

  @IsBoolean()
  cleanSheetBonusEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployCompetitionMatchBonusOverrideDto>(
    1,
    (o) => o.mode === 'custom' && o.cleanSheetBonusEnabled,
  )
  cleanSheetBonusAmount!: number;

  @IsBoolean()
  lossPenaltyEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployCompetitionMatchBonusOverrideDto>(
    1,
    (o) => o.mode === 'custom' && o.lossPenaltyEnabled,
  )
  lossPenaltyAmount!: number;
}

export class DeployDivisionPositionPrizeTierDto {
  @IsTrimmedNotEmpty()
  @MaxLength(64)
  id!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_CLUBS_PER_LEAGUE)
  positionFrom!: number;

  @IsInt()
  @Min(1)
  @Max(MAX_CLUBS_PER_LEAGUE)
  @SatisfiesConstraint<DeployDivisionPositionPrizeTierDto>(
    'validPositionPrizeRange',
    (value, obj) => typeof value === 'number' && value >= obj.positionFrom,
    'positionTo deve ser maior ou igual a positionFrom.',
  )
  positionTo!: number;

  // Regra: FIN-PRZ-01 (A08-08) — prêmio por posição deve ser > 0
  @IsInt()
  @Min(1)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  amount!: number;
}

function validateDivisionPositionPrizeTiersList(
  tiers: readonly DeployDivisionPositionPrizeTierDto[],
): string | null {
  if (tiers.length > MAX_CLUBS_PER_LEAGUE) {
    return `quantidade máxima de ${MAX_CLUBS_PER_LEAGUE} faixas excedida.`;
  }
  const seenIds = new Set<string>();
  const usedPositions = new Set<number>();
  for (const tier of tiers) {
    const normalizedId = tier.id.trim();
    if (seenIds.has(normalizedId)) {
      return `identificador de faixa duplicado "${normalizedId}".`;
    }
    seenIds.add(normalizedId);
    for (let pos = tier.positionFrom; pos <= tier.positionTo; pos++) {
      if (usedPositions.has(pos)) {
        return `sobreposição de premiação detectada na posição ${pos}º.`;
      }
      usedPositions.add(pos);
    }
  }
  return null;
}

export class DeployCupPrizeConfigDto {
  @IsBoolean()
  enabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployCupPrizeConfigDto>(1, (o) => o.enabled)
  championAmount!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  runnerUpAmount?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  semifinalistAmount?: number | null;
}

export class DeployCompetitionIndividualPrizeOverrideDto {
  @IsIn(INDIVIDUAL_PRIZE_OVERRIDE_MODES)
  mode!: IndividualPrizeOverrideMode;

  @IsBoolean()
  topScorerPrizeEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployCompetitionIndividualPrizeOverrideDto>(
    1,
    (o) => o.mode === 'custom' && o.topScorerPrizeEnabled,
  )
  topScorerPrizeAmount!: number;

  @IsBoolean()
  bestGoalkeeperPrizeEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployCompetitionIndividualPrizeOverrideDto>(
    1,
    (o) => o.mode === 'custom' && o.bestGoalkeeperPrizeEnabled,
  )
  bestGoalkeeperPrizeAmount!: number;

  @IsBoolean()
  fairPlayPrizeEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployCompetitionIndividualPrizeOverrideDto>(
    1,
    (o) => o.mode === 'custom' && o.fairPlayPrizeEnabled,
  )
  fairPlayPrizeAmount!: number;

  @IsBoolean()
  topAssisterPrizeEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployCompetitionIndividualPrizeOverrideDto>(
    1,
    (o) => o.mode === 'custom' && o.topAssisterPrizeEnabled,
  )
  topAssisterPrizeAmount!: number;

  @IsBoolean()
  mostMotmsPrizeEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployCompetitionIndividualPrizeOverrideDto>(
    1,
    (o) => o.mode === 'custom' && o.mostMotmsPrizeEnabled,
  )
  mostMotmsPrizeAmount!: number;

  @IsBoolean()
  highestAvgRatingPrizeEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployCompetitionIndividualPrizeOverrideDto>(
    1,
    (o) => o.mode === 'custom' && o.highestAvgRatingPrizeEnabled,
  )
  highestAvgRatingPrizeAmount!: number;
}

/**
 * Regra: FIN-MOE-01, FIN-SAL-01, FIN-ROL-01, FIN-VAL-01, FIN-PRZ-01, FIN-CAP-01, FIN-LED-03 (A08-01..13)
 * Contrato estrito do Passo 03 (sem rawConfig opaco, sem float, sem season_upfront/unassignedClubBehavior/reset/dynamicMarketValue).
 */
export class DeployFinancesDto {
  // 1. Orçamento e Moeda
  @IsIn(BUDGET_MODES)
  @SatisfiesConstraint<DeployFinancesDto>(
    'validBudgetModeFields',
    (value, obj) => {
      if (value === 'single_value') {
        return (
          typeof obj.singleBudget === 'number' &&
          Number.isSafeInteger(obj.singleBudget) &&
          obj.singleBudget >= 1
        );
      }
      if (value === 'by_division') {
        return (
          typeof obj.divisionBudgets === 'object' &&
          obj.divisionBudgets !== null &&
          !Array.isArray(obj.divisionBudgets) &&
          Object.keys(obj.divisionBudgets).length > 0
        );
      }
      if (value === 'by_club') {
        return (
          typeof obj.clubBudgets === 'object' &&
          obj.clubBudgets !== null &&
          !Array.isArray(obj.clubBudgets) &&
          Object.keys(obj.clubBudgets).length > 0
        );
      }
      return true;
    },
    'Orçamento inicial obrigatório para o budgetMode selecionado (singleBudget, divisionBudgets ou clubBudgets).',
  )
  budgetMode!: BudgetMode;

  @IsOptionalNonNull()
  @IsInt()
  @Min(1)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  singleBudget?: number;

  @IsOptionalNonNull()
  @IsObject()
  @IsMonetaryIntRecord({ min: 1, max: MAX_MONETARY_ENTRY_AMOUNT_NUMBER })
  divisionBudgets?: Record<string, number>;

  @IsOptionalNonNull()
  @IsObject()
  @IsMonetaryIntRecord({ min: 1, max: MAX_MONETARY_ENTRY_AMOUNT_NUMBER })
  clubBudgets?: Record<string, number>;

  @IsIn(CURRENCY_PRESETS)
  currencyPreset!: CurrencyPresetId;

  @IsTrimmedNotEmpty()
  @MaxLength(CURRENCY_SYMBOL_MAX_LENGTH)
  currencySymbol!: string;

  @IsIn(SEASON_ROLLOVER_MODES)
  seasonRolloverMode!: SeasonRolloverMode;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  seasonInjection?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  balanceCap?: number | null;

  @IsBoolean()
  divisionMovementAdjustmentEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  promotionBonus!: number;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @SatisfiesConstraint<DeployFinancesDto>(
    'divisionMovementPositiveAmount',
    (value, obj) =>
      !obj.divisionMovementAdjustmentEnabled ||
      obj.promotionBonus > 0 ||
      (typeof value === 'number' && value > 0),
    'Ao ativar ajuste por acesso/rebaixamento, informe promotionBonus ou relegationPenalty maior que zero.',
  )
  relegationPenalty!: number;

  // 2. Gastos e Saldo
  @IsBoolean()
  reserveBalanceOnBid!: boolean;

  @IsIn(NEGATIVE_BALANCE_MODES)
  negativeBalanceMode!: NegativeBalanceMode;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(
    1,
    (o) => o.negativeBalanceMode === 'allow_up_to_limit',
  )
  negativeBalanceLimit!: number;

  // 3. Salários (exclusivamente per_closed_round, faixa contínua 1..99)
  @IsBoolean()
  salariesEnabled!: boolean;

  @IsArray()
  @ArrayMaxSize(MAX_OVR)
  @ValidateNested({ each: true })
  @Type(() => DeployOvrSalaryTierDto)
  @IsContinuousOverallTiers((obj) => obj['salariesEnabled'] === true)
  ovrSalaryTiers!: DeployOvrSalaryTierDto[];

  @IsIn(CANONICAL_SALARY_BILLING_CYCLES)
  salaryBillingCycle!: CanonicalSalaryBillingCycle;

  @IsIn(LOAN_SALARY_PAYERS)
  loanSalaryPayer!: LoanSalaryPayer;

  @IsBoolean()
  salaryCapEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.salaryCapEnabled)
  salaryCapAmount!: number;

  @IsIn(SALARY_CAP_EXCEED_ACTIONS)
  salaryCapExceedAction!: SalaryCapExceedAction;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(
    1,
    (o) => o.salaryCapEnabled && o.salaryCapExceedAction === 'fine',
  )
  salaryCapFineAmount!: number;

  @IsInt()
  @Min(0)
  @Max(MAX_SALARY_CAP_POINTS_DEDUCTION)
  @MinWhen<DeployFinancesDto>(
    MIN_SALARY_CAP_POINTS_DEDUCTION,
    (o) => o.salaryCapEnabled && o.salaryCapExceedAction === 'points_deduction',
  )
  salaryCapPointsDeduction!: number;

  // 4. Bônus por Partida
  @IsBoolean()
  winBonusEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.winBonusEnabled)
  winBonusAmount!: number;

  @IsBoolean()
  drawBonusEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.drawBonusEnabled)
  drawBonusAmount!: number;

  @IsBoolean()
  goalScoredBonusEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.goalScoredBonusEnabled)
  goalScoredBonusAmount!: number;

  @IsBoolean()
  cleanSheetBonusEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.cleanSheetBonusEnabled)
  cleanSheetBonusAmount!: number;

  @IsBoolean()
  lossPenaltyEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.lossPenaltyEnabled)
  lossPenaltyAmount!: number;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DeployMatchBonusAppliesToDto)
  @SatisfiesConstraint<DeployFinancesDto>(
    'matchBonusRequiresScopeWhenEnabled',
    (value, obj) => {
      const hasAnyGlobalBonus =
        obj.winBonusEnabled ||
        obj.drawBonusEnabled ||
        obj.goalScoredBonusEnabled ||
        obj.cleanSheetBonusEnabled ||
        obj.lossPenaltyEnabled;
      if (!hasAnyGlobalBonus) {
        return true;
      }
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return false;
      }
      const scope = value as { leagues?: unknown; cups?: unknown };
      return scope.leagues === true || scope.cups === true;
    },
    'Com bônus/penalidade por partida habilitado, selecione ao menos Ligas ou Copas em matchBonusAppliesTo.',
  )
  matchBonusAppliesTo!: DeployMatchBonusAppliesToDto;

  @IsOptionalNonNull()
  @IsObject()
  @IsValidatedRecordOf(DeployCompetitionMatchBonusOverrideDto)
  matchBonusOverridesByCompetition?: Record<
    string,
    DeployCompetitionMatchBonusOverrideDto
  >;

  // 5. Premiações de Fim de Temporada
  @IsBoolean()
  positionPrizesEnabled!: boolean;

  @IsOptionalNonNull()
  @IsObject()
  @IsValidatedRecordOfArray(
    DeployDivisionPositionPrizeTierDto,
    validateDivisionPositionPrizeTiersList,
  )
  positionPrizesByDivision?: Record<
    string,
    DeployDivisionPositionPrizeTierDto[]
  >;

  @IsBoolean()
  cupPrizesEnabled!: boolean;

  @IsOptionalNonNull()
  @IsObject()
  @IsValidatedRecordOf(DeployCupPrizeConfigDto)
  cupPrizesByCup?: Record<string, DeployCupPrizeConfigDto>;

  @IsBoolean()
  topScorerPrizeEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.topScorerPrizeEnabled)
  topScorerPrizeAmount!: number;

  @IsBoolean()
  bestGoalkeeperPrizeEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.bestGoalkeeperPrizeEnabled)
  bestGoalkeeperPrizeAmount!: number;

  @IsBoolean()
  fairPlayPrizeEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.fairPlayPrizeEnabled)
  fairPlayPrizeAmount!: number;

  @IsBoolean()
  topAssisterPrizeEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.topAssisterPrizeEnabled)
  topAssisterPrizeAmount!: number;

  @IsBoolean()
  mostMotmsPrizeEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.mostMotmsPrizeEnabled)
  mostMotmsPrizeAmount!: number;

  @IsBoolean()
  highestAvgRatingPrizeEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.highestAvgRatingPrizeEnabled)
  highestAvgRatingPrizeAmount!: number;

  @IsOptionalNonNull()
  @IsObject()
  @IsValidatedRecordOf(DeployCompetitionIndividualPrizeOverrideDto)
  individualPrizeOverridesByCompetition?: Record<
    string,
    DeployCompetitionIndividualPrizeOverrideDto
  >;

  @IsIn(PRIZE_PAYOUT_TIMINGS)
  prizePayoutTiming!: PrizePayoutTiming;

  // 6. Controle (sem unassignedClubBehavior — clubes vagos sempre congelados FED-MEM-07)
  @IsIn(BALANCE_VISIBILITIES)
  balanceVisibility!: BalanceVisibility;

  @IsBoolean()
  manualAdminAdjustmentEnabled!: boolean;

  // 7. Economia Adicional (percentuais inteiros *Percent, zero float, sem dynamicMarketValue*)
  @IsBoolean()
  marketPurchaseTaxEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MARKET_PURCHASE_TAX_PERCENT)
  @MinWhen<DeployFinancesDto>(
    MIN_MARKET_PURCHASE_TAX_PERCENT,
    (o) => o.marketPurchaseTaxEnabled,
  )
  marketPurchaseTaxPercent!: number;

  @IsIn(PLAYER_RELEASE_REFUND_MODES)
  playerReleaseRefundMode!: PlayerReleaseRefundMode;

  @IsInt()
  @Min(0)
  @Max(MAX_PLAYER_RELEASE_REFUND_PERCENT)
  @MinWhen<DeployFinancesDto>(
    MIN_PLAYER_RELEASE_REFUND_PERCENT,
    (o) => o.playerReleaseRefundMode === 'percentage',
  )
  playerReleaseRefundPercent!: number;

  @IsBoolean()
  ovrReferenceValueEnabled!: boolean;

  @IsArray()
  @ArrayMaxSize(MAX_OVR)
  @ValidateNested({ each: true })
  @Type(() => DeployOvrReferenceValueTierDto)
  @IsContinuousOverallTiers((obj) => obj['ovrReferenceValueEnabled'] === true)
  ovrReferenceValueTiers!: DeployOvrReferenceValueTierDto[];

  @IsBoolean()
  fixedRoundRevenueEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.fixedRoundRevenueEnabled)
  fixedRoundRevenueAmount!: number;

  @IsBoolean()
  negativeBalanceRoundFineEnabled!: boolean;

  @IsInt()
  @Min(0)
  @Max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  @MinWhen<DeployFinancesDto>(1, (o) => o.negativeBalanceRoundFineEnabled)
  negativeBalanceRoundFineAmount!: number;
}
