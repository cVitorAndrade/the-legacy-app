import { ClubFinancialAccount } from 'src/modules/finance/domain/entities/club-financial-account.entity';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import {
  BalanceVisibility,
  BudgetMode,
  LedgerActorRole,
  LedgerDirection,
  LedgerEntryCategory,
  LoanSalaryPayer,
  NegativeBalanceMode,
  PlayerReleaseRefundMode,
  PrizePayoutTiming,
  SalaryBillingCycle,
  SalaryCapExceedAction,
  UnassignedClubBehavior,
} from 'src/modules/finance/domain/enums/finance.enum';
import {
  ComputedClubPayrollSummary,
  FederationFinancePolicy,
  ReconciliationDiffResult,
  computeMinimumAllowedAvailableBalance,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { bigIntToSafeMonetaryNumber } from 'src/modules/finance/domain/value-objects/money.vo';
import { Pes6PositionCategory } from 'src/shared/domain/pes6/pes6-player.constants';
import { JsonObject } from 'src/shared/domain/types/json.type';

export interface SerializedFederationFinancePolicyDto {
  federationId: string;
  economyEnabled: boolean;
  disabledReason: string | null;
  economyModelLabel: string;
  currencySymbol: string;
  budgetMode: BudgetMode;
  initialClubBudget: number;
  seasonRolloverMode: 'accumulate';
  balanceCap: number | null;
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
  salaryCapAmount: number;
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
  fixedRoundRevenueEnabled: boolean;
  fixedRoundRevenueAmount: number;
  marketPurchaseTaxEnabled: boolean;
  marketPurchaseTaxPct: number;
  playerReleaseRefundMode: PlayerReleaseRefundMode;
  playerReleaseRefundPct: number;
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
  marketValue: number;
  contractOrigin: 'draft' | 'pre_allocated' | 'loan';
  isOnLoan: boolean;
  loanFromClubId: string | null;
  tierLabel: string;
}

export interface SerializedClubPayrollSummaryDto {
  players: SerializedPayrollPlayerRowDto[];
  totalPlayersCount: number;
  totalRoundSalary: number;
  totalSeasonSalary: number;
  remainingSeasonSalary: number;
  salaryCapAmount: number;
  salaryCapUsagePercent: number;
  salaryCapHeadroom: number;
  isOverSalaryCap: boolean;
  payrollCoverageRounds: number | null;
  totalMarketValue: number;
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
  return {
    federationId: policy.federationId,
    economyEnabled: policy.economyEnabled,
    disabledReason: policy.disabledReason,
    economyModelLabel: policy.economyModelLabel,
    currencySymbol: policy.currencySymbol,
    budgetMode: policy.budgetMode,
    initialClubBudget: bigIntToSafeMonetaryNumber(policy.initialClubBudget),
    seasonRolloverMode: policy.seasonRolloverMode,
    balanceCap:
      policy.balanceCap !== null
        ? bigIntToSafeMonetaryNumber(policy.balanceCap)
        : null,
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
    salaryCapAmount: bigIntToSafeMonetaryNumber(policy.salaryCapAmount),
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
    fixedRoundRevenueEnabled: policy.fixedRoundRevenueEnabled,
    fixedRoundRevenueAmount: bigIntToSafeMonetaryNumber(
      policy.fixedRoundRevenueAmount,
    ),
    marketPurchaseTaxEnabled: policy.marketPurchaseTaxEnabled,
    marketPurchaseTaxPct: policy.marketPurchaseTaxPct,
    playerReleaseRefundMode: policy.playerReleaseRefundMode,
    playerReleaseRefundPct: policy.playerReleaseRefundPct,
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
    marketValue: bigIntToSafeMonetaryNumber(row.marketValue),
    contractOrigin: row.contractOrigin,
    isOnLoan: row.isOnLoan,
    loanFromClubId: row.loanFromClubId,
    tierLabel: row.tierLabel,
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
    salaryCapAmount: bigIntToSafeMonetaryNumber(summary.salaryCapAmount),
    salaryCapUsagePercent: summary.salaryCapUsagePercent,
    salaryCapHeadroom: bigIntToSafeMonetaryNumber(summary.salaryCapHeadroom),
    isOverSalaryCap: summary.isOverSalaryCap,
    payrollCoverageRounds: summary.payrollCoverageRounds,
    totalMarketValue: bigIntToSafeMonetaryNumber(summary.totalMarketValue),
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
