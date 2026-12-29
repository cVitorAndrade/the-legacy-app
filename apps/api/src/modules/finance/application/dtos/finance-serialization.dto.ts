import { ClubFinancialAccount } from 'src/modules/finance/domain/entities/club-financial-account.entity';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import {
  BalanceVisibility,
  BudgetMode,
  IndividualPrizeOverrideMode,
  LedgerActorRole,
  LedgerCategoryGroup,
  LedgerDirection,
  LedgerEntryCategory,
  LoanSalaryPayer,
  MatchBonusOverrideMode,
  NegativeBalanceMode,
  PlayerReleaseRefundMode,
  PrizePayoutTiming,
  SalaryBillingCycle,
  SalaryCapExceedAction,
  UnassignedClubBehavior,
  WO_FINE_LEDGER_CATEGORY,
} from 'src/modules/finance/domain/enums/finance.enum';
import {
  ClubMarketValueBasis,
  ComputedCashflowTimelinePoint,
  ComputedCategoryBreakdownItem,
  ComputedClubPayrollSummary,
  FederationFinancePolicy,
  ReconciliationDiffResult,
  computeMinimumAllowedAvailableBalance,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { bigIntToSafeMonetaryNumber } from 'src/modules/finance/domain/value-objects/money.vo';
import { Pes6PositionCategory } from 'src/shared/domain/pes6/pes6-player.constants';
import { JsonObject } from 'src/shared/domain/types/json.type';

export interface SerializedCompetitionMatchBonusOverrideDto {
  mode: MatchBonusOverrideMode;
  winBonusEnabled: boolean;
  winBonusAmount: number;
  drawBonusEnabled: boolean;
  drawBonusAmount: number;
  goalScoredBonusEnabled: boolean;
  goalScoredBonusAmount: number;
  cleanSheetBonusEnabled: boolean;
  cleanSheetBonusAmount: number;
  lossPenaltyEnabled: boolean;
  lossPenaltyAmount: number;
}

export interface SerializedCompetitionIndividualPrizeOverrideDto {
  mode: IndividualPrizeOverrideMode;
  topScorerPrizeEnabled: boolean;
  topScorerPrizeAmount: number;
  bestGoalkeeperPrizeEnabled: boolean;
  bestGoalkeeperPrizeAmount: number;
  fairPlayPrizeEnabled: boolean;
  fairPlayPrizeAmount: number;
  topAssisterPrizeEnabled: boolean;
  topAssisterPrizeAmount: number;
  mostMotmsPrizeEnabled: boolean;
  mostMotmsPrizeAmount: number;
  highestAvgRatingPrizeEnabled: boolean;
  highestAvgRatingPrizeAmount: number;
}

export interface SerializedFederationFinancePolicyDto {
  federationId: string;
  economyEnabled: boolean;
  disabledReason: string | null;
  economyModelLabel: string;
  currencySymbol: string;
  budgetMode: BudgetMode;
  initialClubBudget: number;
  seasonRolloverMode: 'accumulate';
  seasonInjection: number | null;
  balanceCap: number | null;
  divisionMovementAdjustmentEnabled: boolean;
  promotionBonus: number;
  relegationPenalty: number;
  reserveBalanceOnBid: boolean;
  negativeBalanceMode: NegativeBalanceMode;
  negativeBalanceLimit: number;
  negativeBalanceRoundFineEnabled: boolean;
  negativeBalanceRoundFineAmount: number;
  salariesEnabled: boolean;
  salaryBillingCycle: SalaryBillingCycle;
  loanSalaryPayer: LoanSalaryPayer;
  ovrSalaryTiers: Array<{
    id: string;
    minOverall: number;
    maxOverall: number;
    salaryPerRound: number;
  }>;
  salaryCapEnabled: boolean;
  /** Mantido numérico (`0` quando desativado) por retrocompatibilidade aditiva até o Bloco 5C; use `resolvedSalaryCapAmount` para semântica `number | null`. */
  salaryCapAmount: number;
  resolvedSalaryCapAmount: number | null;
  salaryCapExceedAction: SalaryCapExceedAction;
  salaryCapFineAmount: number;
  salaryCapPointsDeduction: number;
  winBonusEnabled: boolean;
  winBonusAmount: number;
  drawBonusEnabled: boolean;
  drawBonusAmount: number;
  goalScoredBonusEnabled: boolean;
  goalScoredBonusAmount: number;
  cleanSheetBonusEnabled: boolean;
  cleanSheetBonusAmount: number;
  lossPenaltyEnabled: boolean;
  lossPenaltyAmount: number;
  matchBonusAppliesTo: {
    leagues: boolean;
    cups: boolean;
  };
  matchBonusOverridesByCompetition: Record<
    string,
    SerializedCompetitionMatchBonusOverrideDto
  >;
  woFineEnabled: boolean;
  woFineAmount: number;
  woFineLedgerCategory: typeof WO_FINE_LEDGER_CATEGORY;
  loansEnabled: boolean;
  fixedRoundRevenueEnabled: boolean;
  fixedRoundRevenueAmount: number;
  marketPurchaseTaxEnabled: boolean;
  marketPurchaseTaxPercent: number;
  marketPurchaseTaxPct: number;
  playerReleaseRefundMode: PlayerReleaseRefundMode;
  playerReleaseRefundPercent: number;
  playerReleaseRefundPct: number;
  ovrReferenceValueEnabled: boolean;
  ovrReferenceValueTiers: Array<{
    id: string;
    minOverall: number;
    maxOverall: number;
    referenceValue: number;
  }>;
  positionPrizesEnabled: boolean;
  divisionPositionPrizes: Array<{
    id: string;
    positionFrom: number;
    positionTo: number;
    amount: number;
  }>;
  cupPrizesEnabled: boolean;
  cupPrizes: Array<{
    cupId: string;
    cupName: string;
    acronym: string;
    hasSemifinals: boolean;
    config: {
      enabled: boolean;
      championAmount: number;
      runnerUpAmount: number | null;
      semifinalistAmount: number | null;
    };
  }>;
  topScorerPrizeEnabled: boolean;
  topScorerPrizeAmount: number;
  bestGoalkeeperPrizeEnabled: boolean;
  bestGoalkeeperPrizeAmount: number;
  fairPlayPrizeEnabled: boolean;
  fairPlayPrizeAmount: number;
  topAssisterPrizeEnabled: boolean;
  topAssisterPrizeAmount: number;
  mostMotmsPrizeEnabled: boolean;
  mostMotmsPrizeAmount: number;
  highestAvgRatingPrizeEnabled: boolean;
  highestAvgRatingPrizeAmount: number;
  individualPrizeOverridesByCompetition: Record<
    string,
    SerializedCompetitionIndividualPrizeOverrideDto
  >;
  prizePayoutTiming: PrizePayoutTiming;
  balanceVisibility: BalanceVisibility;
  manualAdminAdjustmentEnabled: boolean;
  unassignedClubBehavior: UnassignedClubBehavior;
  totalSeasonRounds: number;
}

export interface ClubFinancialAccountDto {
  id: string;
  federationId: string;
  clubId: string;
  accountingBalance: number;
  availableBalance: number;
  escrowReserved: number;
  maxBidPower: number;
  lastSequence: number;
  currentRoundNumber: number;
  version: number;
  updatedAtIso: string;
}

export interface FinancialLedgerEntryDto {
  id: string;
  federationId: string;
  clubId: string;
  seasonId: string;
  sequence: number;
  direction: LedgerDirection;
  amount: number;
  signedAmount: number;
  escrowDelta: number;
  runningBalance: number;
  category: LedgerEntryCategory;
  description: string;
  causeRef: string;
  counterpartyLabel: string;
  actorUserId: string | null;
  actorName: string;
  actorRole: LedgerActorRole;
  idempotencyKey: string;
  reversedEntryId: string | null;
  isReversed: boolean;
  roundNumber: number | null;
  createdAtIso: string;
  metadata: JsonObject;
}

export interface SerializedPayrollPlayerRowDto {
  playerId: string;
  shirtNumber: number;
  name: string;
  position: string;
  positionCategory: Pes6PositionCategory;
  overall: number;
  age: number;
  roundSalary: number;
  seasonSalary: number;
  remainingSeasonSalary: number;
  payrollSharePercent: number;
  /** Mantido numérico (`0` quando sem tabela/custo) por retrocompatibilidade aditiva até o Bloco 5C; use `resolvedMarketValue` para `number | null` (FIN-VAL-01). */
  marketValue: number;
  resolvedMarketValue: number | null;
  contractOrigin: 'draft' | 'pre_allocated' | 'loan';
  isOnLoan: boolean;
  isLoanedOut: boolean;
  loanFromClubId: string | null;
  tierLabel: string;
  contractTierLabel: string;
  projectedNextSeasonSalary: number;
  projectedTierLabel: string;
  hasRenewalSalaryChange: boolean;
}

export interface SerializedClubPayrollSummaryDto {
  players: SerializedPayrollPlayerRowDto[];
  totalPlayersCount: number;
  totalRoundSalary: number;
  totalSeasonSalary: number;
  remainingSeasonSalary: number;
  salaryCapAmount: number;
  resolvedSalaryCapAmount: number | null;
  salaryCapUsagePercent: number;
  salaryCapHeadroom: number;
  resolvedSalaryCapHeadroom: number | null;
  isOverSalaryCap: boolean;
  payrollCoverageRounds: number | null;
  totalMarketValue: number;
  resolvedTotalMarketValue: number | null;
  marketValueBasis: ClubMarketValueBasis;
  sectorBreakdown: Array<{
    category: Pes6PositionCategory;
    label: string;
    playersCount: number;
    roundSalary: number;
    sharePercent: number;
    averageOverall: number;
  }>;
  topEarners: SerializedPayrollPlayerRowDto[];
}

export interface SerializedCategoryBreakdownItemDto {
  group: LedgerCategoryGroup;
  label: string;
  credits: number;
  debits: number;
  net: number;
  entriesCount: number;
}

export interface SerializedCashflowTimelinePointDto {
  roundNumber: number;
  label: string;
  accountingBalance: number;
  availableBalance: number;
  runningEscrow: number;
  credits: number;
  debits: number;
  netDelta: number;
  isOffRound: boolean;
}

export interface SerializedReconciliationDiffDto {
  isConsistent: boolean;
  expectedAvailableBalance: number;
  expectedEscrowReserved: number;
  expectedAccountingBalance: number;
  expectedLastSequence: number;
  actualAvailableBalance: number;
  actualEscrowReserved: number;
  actualAccountingBalance: number;
  actualLastSequence: number;
  availableBalanceDiff: number;
  escrowReservedDiff: number;
  accountingBalanceDiff: number;
  sequenceDiff: number;
}

export function serializeFinancePolicy(
  policy: FederationFinancePolicy,
): SerializedFederationFinancePolicyDto {
  const matchBonusOverridesByCompetition: Record<
    string,
    SerializedCompetitionMatchBonusOverrideDto
  > = {};
  for (const [compId, ov] of Object.entries(
    policy.matchBonusOverridesByCompetition,
  )) {
    matchBonusOverridesByCompetition[compId] = {
      mode: ov.mode,
      winBonusEnabled: ov.winBonusEnabled,
      winBonusAmount: bigIntToSafeMonetaryNumber(ov.winBonusAmount),
      drawBonusEnabled: ov.drawBonusEnabled,
      drawBonusAmount: bigIntToSafeMonetaryNumber(ov.drawBonusAmount),
      goalScoredBonusEnabled: ov.goalScoredBonusEnabled,
      goalScoredBonusAmount: bigIntToSafeMonetaryNumber(
        ov.goalScoredBonusAmount,
      ),
      cleanSheetBonusEnabled: ov.cleanSheetBonusEnabled,
      cleanSheetBonusAmount: bigIntToSafeMonetaryNumber(
        ov.cleanSheetBonusAmount,
      ),
      lossPenaltyEnabled: ov.lossPenaltyEnabled,
      lossPenaltyAmount: bigIntToSafeMonetaryNumber(ov.lossPenaltyAmount),
    };
  }

  const individualPrizeOverridesByCompetition: Record<
    string,
    SerializedCompetitionIndividualPrizeOverrideDto
  > = {};
  for (const [compId, ov] of Object.entries(
    policy.individualPrizeOverridesByCompetition,
  )) {
    individualPrizeOverridesByCompetition[compId] = {
      mode: ov.mode,
      topScorerPrizeEnabled: ov.topScorerPrizeEnabled,
      topScorerPrizeAmount: bigIntToSafeMonetaryNumber(ov.topScorerPrizeAmount),
      bestGoalkeeperPrizeEnabled: ov.bestGoalkeeperPrizeEnabled,
      bestGoalkeeperPrizeAmount: bigIntToSafeMonetaryNumber(
        ov.bestGoalkeeperPrizeAmount,
      ),
      fairPlayPrizeEnabled: ov.fairPlayPrizeEnabled,
      fairPlayPrizeAmount: bigIntToSafeMonetaryNumber(ov.fairPlayPrizeAmount),
      topAssisterPrizeEnabled: ov.topAssisterPrizeEnabled,
      topAssisterPrizeAmount: bigIntToSafeMonetaryNumber(
        ov.topAssisterPrizeAmount,
      ),
      mostMotmsPrizeEnabled: ov.mostMotmsPrizeEnabled,
      mostMotmsPrizeAmount: bigIntToSafeMonetaryNumber(ov.mostMotmsPrizeAmount),
      highestAvgRatingPrizeEnabled: ov.highestAvgRatingPrizeEnabled,
      highestAvgRatingPrizeAmount: bigIntToSafeMonetaryNumber(
        ov.highestAvgRatingPrizeAmount,
      ),
    };
  }

  return {
    federationId: policy.federationId,
    economyEnabled: policy.economyEnabled,
    disabledReason: policy.disabledReason,
    economyModelLabel: policy.economyModelLabel,
    currencySymbol: policy.currencySymbol,
    budgetMode: policy.budgetMode,
    initialClubBudget: bigIntToSafeMonetaryNumber(policy.initialClubBudget),
    seasonRolloverMode: policy.seasonRolloverMode,
    seasonInjection:
      policy.seasonInjection !== null
        ? bigIntToSafeMonetaryNumber(policy.seasonInjection)
        : null,
    balanceCap:
      policy.balanceCap !== null
        ? bigIntToSafeMonetaryNumber(policy.balanceCap)
        : null,
    divisionMovementAdjustmentEnabled: policy.divisionMovementAdjustmentEnabled,
    promotionBonus: bigIntToSafeMonetaryNumber(policy.promotionBonus),
    relegationPenalty: bigIntToSafeMonetaryNumber(policy.relegationPenalty),
    reserveBalanceOnBid: policy.reserveBalanceOnBid,
    negativeBalanceMode: policy.negativeBalanceMode,
    negativeBalanceLimit: bigIntToSafeMonetaryNumber(
      policy.negativeBalanceLimit,
    ),
    negativeBalanceRoundFineEnabled: policy.negativeBalanceRoundFineEnabled,
    negativeBalanceRoundFineAmount: bigIntToSafeMonetaryNumber(
      policy.negativeBalanceRoundFineAmount,
    ),
    salariesEnabled: policy.salariesEnabled,
    salaryBillingCycle: policy.salaryBillingCycle,
    loanSalaryPayer: policy.loanSalaryPayer,
    ovrSalaryTiers: policy.ovrSalaryTiers.map((tier) => ({
      id: tier.id,
      minOverall: tier.minOverall,
      maxOverall: tier.maxOverall,
      salaryPerRound: bigIntToSafeMonetaryNumber(tier.salaryPerRound),
    })),
    salaryCapEnabled: policy.salaryCapEnabled,
    salaryCapAmount:
      policy.salaryCapAmount !== null
        ? bigIntToSafeMonetaryNumber(policy.salaryCapAmount)
        : 0,
    resolvedSalaryCapAmount:
      policy.salaryCapAmount !== null
        ? bigIntToSafeMonetaryNumber(policy.salaryCapAmount)
        : null,
    salaryCapExceedAction: policy.salaryCapExceedAction,
    salaryCapFineAmount: bigIntToSafeMonetaryNumber(policy.salaryCapFineAmount),
    salaryCapPointsDeduction: policy.salaryCapPointsDeduction,
    winBonusEnabled: policy.winBonusEnabled,
    winBonusAmount: bigIntToSafeMonetaryNumber(policy.winBonusAmount),
    drawBonusEnabled: policy.drawBonusEnabled,
    drawBonusAmount: bigIntToSafeMonetaryNumber(policy.drawBonusAmount),
    goalScoredBonusEnabled: policy.goalScoredBonusEnabled,
    goalScoredBonusAmount: bigIntToSafeMonetaryNumber(
      policy.goalScoredBonusAmount,
    ),
    cleanSheetBonusEnabled: policy.cleanSheetBonusEnabled,
    cleanSheetBonusAmount: bigIntToSafeMonetaryNumber(
      policy.cleanSheetBonusAmount,
    ),
    lossPenaltyEnabled: policy.lossPenaltyEnabled,
    lossPenaltyAmount: bigIntToSafeMonetaryNumber(policy.lossPenaltyAmount),
    matchBonusAppliesTo: {
      leagues: policy.matchBonusAppliesTo.leagues,
      cups: policy.matchBonusAppliesTo.cups,
    },
    matchBonusOverridesByCompetition,
    woFineEnabled: policy.woFineEnabled,
    woFineAmount: bigIntToSafeMonetaryNumber(policy.woFineAmount),
    woFineLedgerCategory: policy.woFineLedgerCategory,
    loansEnabled: policy.loansEnabled,
    fixedRoundRevenueEnabled: policy.fixedRoundRevenueEnabled,
    fixedRoundRevenueAmount: bigIntToSafeMonetaryNumber(
      policy.fixedRoundRevenueAmount,
    ),
    marketPurchaseTaxEnabled: policy.marketPurchaseTaxEnabled,
    marketPurchaseTaxPercent: policy.marketPurchaseTaxPercent,
    marketPurchaseTaxPct: policy.marketPurchaseTaxPct,
    playerReleaseRefundMode: policy.playerReleaseRefundMode,
    playerReleaseRefundPercent: policy.playerReleaseRefundPercent,
    playerReleaseRefundPct: policy.playerReleaseRefundPct,
    ovrReferenceValueEnabled: policy.ovrReferenceValueEnabled,
    ovrReferenceValueTiers: policy.ovrReferenceValueTiers.map((tier) => ({
      id: tier.id,
      minOverall: tier.minOverall,
      maxOverall: tier.maxOverall,
      referenceValue: bigIntToSafeMonetaryNumber(tier.referenceValue),
    })),
    positionPrizesEnabled: policy.positionPrizesEnabled,
    divisionPositionPrizes: policy.divisionPositionPrizes.map((tier) => ({
      id: tier.id,
      positionFrom: tier.positionFrom,
      positionTo: tier.positionTo,
      amount: bigIntToSafeMonetaryNumber(tier.amount),
    })),
    cupPrizesEnabled: policy.cupPrizesEnabled,
    cupPrizes: policy.cupPrizes.map((cup) => ({
      cupId: cup.cupId,
      cupName: cup.cupName,
      acronym: cup.acronym,
      hasSemifinals: cup.hasSemifinals,
      config: {
        enabled: cup.config.enabled,
        championAmount: bigIntToSafeMonetaryNumber(cup.config.championAmount),
        runnerUpAmount:
          cup.config.runnerUpAmount !== null
            ? bigIntToSafeMonetaryNumber(cup.config.runnerUpAmount)
            : null,
        semifinalistAmount:
          cup.config.semifinalistAmount !== null
            ? bigIntToSafeMonetaryNumber(cup.config.semifinalistAmount)
            : null,
      },
    })),
    topScorerPrizeEnabled: policy.topScorerPrizeEnabled,
    topScorerPrizeAmount: bigIntToSafeMonetaryNumber(
      policy.topScorerPrizeAmount,
    ),
    bestGoalkeeperPrizeEnabled: policy.bestGoalkeeperPrizeEnabled,
    bestGoalkeeperPrizeAmount: bigIntToSafeMonetaryNumber(
      policy.bestGoalkeeperPrizeAmount,
    ),
    fairPlayPrizeEnabled: policy.fairPlayPrizeEnabled,
    fairPlayPrizeAmount: bigIntToSafeMonetaryNumber(policy.fairPlayPrizeAmount),
    topAssisterPrizeEnabled: policy.topAssisterPrizeEnabled,
    topAssisterPrizeAmount: bigIntToSafeMonetaryNumber(
      policy.topAssisterPrizeAmount,
    ),
    mostMotmsPrizeEnabled: policy.mostMotmsPrizeEnabled,
    mostMotmsPrizeAmount: bigIntToSafeMonetaryNumber(
      policy.mostMotmsPrizeAmount,
    ),
    highestAvgRatingPrizeEnabled: policy.highestAvgRatingPrizeEnabled,
    highestAvgRatingPrizeAmount: bigIntToSafeMonetaryNumber(
      policy.highestAvgRatingPrizeAmount,
    ),
    individualPrizeOverridesByCompetition,
    prizePayoutTiming: policy.prizePayoutTiming,
    balanceVisibility: policy.balanceVisibility,
    manualAdminAdjustmentEnabled: policy.manualAdminAdjustmentEnabled,
    unassignedClubBehavior: policy.unassignedClubBehavior,
    totalSeasonRounds: policy.totalSeasonRounds,
  };
}

export function serializeClubFinancialAccount(
  account: ClubFinancialAccount,
  policy: Pick<
    FederationFinancePolicy,
    'negativeBalanceMode' | 'negativeBalanceLimit'
  >,
): ClubFinancialAccountDto {
  const minAllowed = computeMinimumAllowedAvailableBalance(policy);
  const rawMaxBid = account.availableBalance - minAllowed;
  const maxBidPower = rawMaxBid > 0n ? rawMaxBid : 0n;

  return {
    id: account.id,
    federationId: account.federationId,
    clubId: account.clubId,
    accountingBalance: bigIntToSafeMonetaryNumber(account.accountingBalance),
    availableBalance: bigIntToSafeMonetaryNumber(account.availableBalance),
    escrowReserved: bigIntToSafeMonetaryNumber(account.escrowReserved),
    maxBidPower: bigIntToSafeMonetaryNumber(maxBidPower),
    lastSequence: account.lastSequence,
    currentRoundNumber: account.currentRoundNumber,
    version: account.version,
    updatedAtIso: account.updatedAt.toISOString(),
  };
}

export function serializeLedgerEntry(params: {
  entry: FinancialLedgerEntry;
  runningBalance: bigint;
  isReversed: boolean;
  actorName: string;
}): FinancialLedgerEntryDto {
  const { entry, runningBalance, isReversed, actorName } = params;
  return {
    id: entry.id,
    federationId: entry.federationId,
    clubId: entry.clubId,
    seasonId: entry.seasonId,
    sequence: entry.sequence,
    direction: entry.direction,
    amount: bigIntToSafeMonetaryNumber(entry.amount),
    signedAmount: bigIntToSafeMonetaryNumber(entry.signedAmount),
    escrowDelta: bigIntToSafeMonetaryNumber(entry.escrowDelta),
    runningBalance: bigIntToSafeMonetaryNumber(runningBalance),
    category: entry.category,
    description: entry.description,
    causeRef: entry.causeRef,
    counterpartyLabel: entry.counterpartyLabel,
    actorUserId: entry.actorUserId,
    actorName,
    actorRole: entry.actorRole,
    idempotencyKey: entry.idempotencyKey,
    reversedEntryId: entry.reversedEntryId,
    isReversed,
    roundNumber: entry.roundNumber,
    createdAtIso: entry.createdAt.toISOString(),
    metadata: entry.metadata,
  };
}

export function serializePayrollSummary(
  summary: ComputedClubPayrollSummary,
): SerializedClubPayrollSummaryDto {
  const mapRow = (
    row: ComputedClubPayrollSummary['players'][number],
  ): SerializedPayrollPlayerRowDto => ({
    playerId: row.playerId,
    shirtNumber: row.shirtNumber,
    name: row.name,
    position: row.position,
    positionCategory: row.positionCategory,
    overall: row.overall,
    age: row.age,
    roundSalary: bigIntToSafeMonetaryNumber(row.roundSalary),
    seasonSalary: bigIntToSafeMonetaryNumber(row.seasonSalary),
    remainingSeasonSalary: bigIntToSafeMonetaryNumber(
      row.remainingSeasonSalary,
    ),
    payrollSharePercent: row.payrollSharePercent,
    marketValue:
      row.marketValue !== null
        ? bigIntToSafeMonetaryNumber(row.marketValue)
        : 0,
    resolvedMarketValue:
      row.marketValue !== null
        ? bigIntToSafeMonetaryNumber(row.marketValue)
        : null,
    contractOrigin: row.contractOrigin,
    isOnLoan: row.isOnLoan,
    isLoanedOut: row.isLoanedOut,
    loanFromClubId: row.loanFromClubId,
    tierLabel: row.tierLabel,
    contractTierLabel: row.contractTierLabel,
    projectedNextSeasonSalary: bigIntToSafeMonetaryNumber(
      row.projectedNextSeasonSalary,
    ),
    projectedTierLabel: row.projectedTierLabel,
    hasRenewalSalaryChange: row.hasRenewalSalaryChange,
  });

  const players = summary.players.map(mapRow);
  return {
    players,
    totalPlayersCount: summary.totalPlayersCount,
    totalRoundSalary: bigIntToSafeMonetaryNumber(summary.totalRoundSalary),
    totalSeasonSalary: bigIntToSafeMonetaryNumber(summary.totalSeasonSalary),
    remainingSeasonSalary: bigIntToSafeMonetaryNumber(
      summary.remainingSeasonSalary,
    ),
    salaryCapAmount:
      summary.salaryCapAmount !== null
        ? bigIntToSafeMonetaryNumber(summary.salaryCapAmount)
        : 0,
    resolvedSalaryCapAmount:
      summary.salaryCapAmount !== null
        ? bigIntToSafeMonetaryNumber(summary.salaryCapAmount)
        : null,
    salaryCapUsagePercent: summary.salaryCapUsagePercent,
    salaryCapHeadroom:
      summary.salaryCapHeadroom !== null
        ? bigIntToSafeMonetaryNumber(summary.salaryCapHeadroom)
        : 0,
    resolvedSalaryCapHeadroom:
      summary.salaryCapHeadroom !== null
        ? bigIntToSafeMonetaryNumber(summary.salaryCapHeadroom)
        : null,
    isOverSalaryCap: summary.isOverSalaryCap,
    payrollCoverageRounds: summary.payrollCoverageRounds,
    totalMarketValue:
      summary.totalMarketValue !== null
        ? bigIntToSafeMonetaryNumber(summary.totalMarketValue)
        : 0,
    resolvedTotalMarketValue:
      summary.totalMarketValue !== null
        ? bigIntToSafeMonetaryNumber(summary.totalMarketValue)
        : null,
    marketValueBasis: summary.marketValueBasis,
    sectorBreakdown: summary.sectorBreakdown.map((sector) => ({
      category: sector.category,
      label: sector.label,
      playersCount: sector.playersCount,
      roundSalary: bigIntToSafeMonetaryNumber(sector.roundSalary),
      sharePercent: sector.sharePercent,
      averageOverall: sector.averageOverall,
    })),
    topEarners: players.slice(0, 5),
  };
}

export function serializeCategoryBreakdown(
  items: readonly ComputedCategoryBreakdownItem[],
): SerializedCategoryBreakdownItemDto[] {
  return items.map((item) => ({
    group: item.group,
    label: item.label,
    credits: bigIntToSafeMonetaryNumber(item.credits),
    debits: bigIntToSafeMonetaryNumber(item.debits),
    net: bigIntToSafeMonetaryNumber(item.net),
    entriesCount: item.entriesCount,
  }));
}

export function serializeCashflowTimeline(
  points: readonly ComputedCashflowTimelinePoint[],
): SerializedCashflowTimelinePointDto[] {
  return points.map((point) => ({
    roundNumber: point.roundNumber,
    label: point.label,
    accountingBalance: bigIntToSafeMonetaryNumber(point.accountingBalance),
    availableBalance: bigIntToSafeMonetaryNumber(point.availableBalance),
    runningEscrow: bigIntToSafeMonetaryNumber(point.runningEscrow),
    credits: bigIntToSafeMonetaryNumber(point.credits),
    debits: bigIntToSafeMonetaryNumber(point.debits),
    netDelta: bigIntToSafeMonetaryNumber(point.netDelta),
    isOffRound: point.isOffRound,
  }));
}

export function buildEmptySerializedPayrollSummary(
  policy: Pick<FederationFinancePolicy, 'salaryCapEnabled' | 'salaryCapAmount'>,
): SerializedClubPayrollSummaryDto {
  const cap =
    policy.salaryCapEnabled &&
    policy.salaryCapAmount !== null &&
    policy.salaryCapAmount > 0n
      ? bigIntToSafeMonetaryNumber(policy.salaryCapAmount)
      : null;

  return {
    players: [],
    totalPlayersCount: 0,
    totalRoundSalary: 0,
    totalSeasonSalary: 0,
    remainingSeasonSalary: 0,
    salaryCapAmount: cap ?? 0,
    resolvedSalaryCapAmount: cap,
    salaryCapUsagePercent: 0,
    salaryCapHeadroom: cap ?? 0,
    resolvedSalaryCapHeadroom: cap,
    isOverSalaryCap: false,
    payrollCoverageRounds: null,
    totalMarketValue: 0,
    resolvedTotalMarketValue: null,
    marketValueBasis: 'disabled',
    sectorBreakdown: [
      {
        category: 'GK',
        label: 'Goleiros',
        playersCount: 0,
        roundSalary: 0,
        sharePercent: 0,
        averageOverall: 0,
      },
      {
        category: 'DEF',
        label: 'Defensores',
        playersCount: 0,
        roundSalary: 0,
        sharePercent: 0,
        averageOverall: 0,
      },
      {
        category: 'MID',
        label: 'Meio-Campistas',
        playersCount: 0,
        roundSalary: 0,
        sharePercent: 0,
        averageOverall: 0,
      },
      {
        category: 'FWD',
        label: 'Atacantes',
        playersCount: 0,
        roundSalary: 0,
        sharePercent: 0,
        averageOverall: 0,
      },
    ],
    topEarners: [],
  };
}

export function serializeReconciliationDiff(
  diff: ReconciliationDiffResult,
): SerializedReconciliationDiffDto {
  return {
    isConsistent: diff.isConsistent,
    expectedAvailableBalance: bigIntToSafeMonetaryNumber(
      diff.expectedAvailableBalance,
    ),
    expectedEscrowReserved: bigIntToSafeMonetaryNumber(
      diff.expectedEscrowReserved,
    ),
    expectedAccountingBalance: bigIntToSafeMonetaryNumber(
      diff.expectedAccountingBalance,
    ),
    expectedLastSequence: diff.expectedLastSequence,
    actualAvailableBalance: bigIntToSafeMonetaryNumber(
      diff.actualAvailableBalance,
    ),
    actualEscrowReserved: bigIntToSafeMonetaryNumber(diff.actualEscrowReserved),
    actualAccountingBalance: bigIntToSafeMonetaryNumber(
      diff.actualAccountingBalance,
    ),
    actualLastSequence: diff.actualLastSequence,
    availableBalanceDiff: bigIntToSafeMonetaryNumber(diff.availableBalanceDiff),
    escrowReservedDiff: bigIntToSafeMonetaryNumber(diff.escrowReservedDiff),
    accountingBalanceDiff: bigIntToSafeMonetaryNumber(
      diff.accountingBalanceDiff,
    ),
    sequenceDiff: diff.sequenceDiff,
  };
}
