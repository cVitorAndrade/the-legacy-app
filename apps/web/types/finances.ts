import type {
  AllowedAdminAdjustmentCategory,
  BalanceVisibility,
  BudgetMode,
  CanonicalSalaryBillingCycle,
  CanonicalUnassignedClubBehavior,
  ClubMarketValueBasis,
  CompetitionIndividualPrizeOverride,
  CompetitionMatchBonusOverride,
  CupPrizeConfig,
  DivisionPositionPrizeTier,
  IndividualPrizeOverrideMode,
  LedgerCategory,
  LedgerCategoryGroup,
  LedgerDirection,
  LoanSalaryPayer,
  ManuallyReversibleLedgerCategory,
  MatchBonusOverrideMode,
  NegativeBalanceMode,
  OvrReferenceValueTier,
  OvrSalaryTier,
  PlayerReleaseRefundMode,
  PrizePayoutTiming,
  SalaryCapExceedAction,
  SeasonRolloverMode,
} from "@repo/contracts";
import {
  DEFAULT_FEDERATION_TIMEZONE,
  FINANCE_DEFAULT_LEDGER_PAGE_LIMIT,
  FINANCE_MAX_CAUSE_REF_LENGTH,
  FINANCE_MAX_DESCRIPTION_LENGTH,
  FINANCE_MAX_LEDGER_SEARCH_LENGTH,
  FINANCE_MAX_ROUND_NUMBER,
  FINANCE_MIN_DESCRIPTION_LENGTH,
  FINANCE_MIN_ROUND_NUMBER,
  MANUALLY_REVERSIBLE_LEDGER_CATEGORIES,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  WO_FINE_LEDGER_CATEGORY,
} from "@repo/contracts";
import type { PositionCategory } from "./players";

// Regra: FIN-SAL-01 / FED-MEM-07 (A15-04) — tipos canônicos sem season_upfront nem unassigned 'normal'
export type SalaryBillingCycle = CanonicalSalaryBillingCycle;
export type UnassignedClubBehavior = CanonicalUnassignedClubBehavior;

export type FinanceRole = "owner" | "admin" | "commissioner" | "member";

export type FinanceViewTab =
  | "overview"
  | "ledger"
  | "payroll"
  | "simulator"
  | "league";

export type LedgerEntryCategory = LedgerCategory;
export type {
  AllowedAdminAdjustmentCategory,
  ClubMarketValueBasis,
  CompetitionIndividualPrizeOverride,
  CompetitionMatchBonusOverride,
  IndividualPrizeOverrideMode,
  LedgerCategoryGroup,
  LedgerDirection,
  ManuallyReversibleLedgerCategory,
  MatchBonusOverrideMode,
  OvrReferenceValueTier,
};

export type CupProjectionStage =
  | "none"
  | "semifinalist"
  | "runner_up"
  | "champion";

export interface FinancialLedgerEntry {
  id: string;
  federationId: string;
  clubId: string;
  seasonId?: string;
  sequence: number;
  direction: LedgerDirection;
  /** Valor inteiro positivo na menor unidade exibida da moeda da federação */
  amount: number;
  /** +amount para crédito, -amount para débito (derivado e imutável) */
  signedAmount: number;
  /** Impacto na reserva de escrow (+amount ao reter, -amount ao liberar ou estornar retenção) */
  escrowDelta: number;
  category: LedgerEntryCategory;
  description: string;
  causeRef: string;
  counterpartyLabel: string;
  actorName: string;
  actorRole: FinanceRole | "system";
  idempotencyKey: string;
  reversedEntryId: string | null;
  isReversed?: boolean;
  runningBalance?: number;
  roundNumber: number | null;
  createdAtIso: string;
  metadata: Record<string, unknown>;
}

export interface CupPrizePolicyItem {
  cupId: string;
  cupName: string;
  acronym: string;
  hasSemifinals: boolean;
  config: CupPrizeConfig;
}

export interface FederationFinancePolicy {
  federationId: string;
  economyEnabled: boolean;
  disabledReason: string | null;
  economyModelLabel: string;
  currencySymbol: string;
  budgetMode: BudgetMode;
  initialClubBudget: number;
  seasonRolloverMode: SeasonRolloverMode;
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
  ovrSalaryTiers: OvrSalaryTier[];
  salaryCapEnabled: boolean;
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
    CompetitionMatchBonusOverride
  >;
  woFineEnabled: boolean;
  woFineAmount: number;
  woFineLedgerCategory: LedgerCategory;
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
  ovrReferenceValueTiers: OvrReferenceValueTier[];
  positionPrizesEnabled: boolean;
  divisionPositionPrizes: DivisionPositionPrizeTier[];
  cupPrizesEnabled: boolean;
  cupPrizes: CupPrizePolicyItem[];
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
    CompetitionIndividualPrizeOverride
  >;
  prizePayoutTiming: PrizePayoutTiming;
  balanceVisibility: BalanceVisibility;
  manualAdminAdjustmentEnabled: boolean;
  unassignedClubBehavior: UnassignedClubBehavior;
  totalSeasonRounds: number;
}

export interface FinanceAuditEntry {
  id: string;
  action: string;
  actorName: string;
  summary: string;
  timestampIso: string;
}

export interface ClubFinanceState {
  federationId: string;
  clubId: string;
  clubName: string;
  currencySymbol: string;
  currentRoundNumber: number;
  entries: FinancialLedgerEntry[];
  auditLog: FinanceAuditEntry[];
  version: number;
}

export interface LedgerBalanceSummary {
  availableBalance: number;
  escrowReserved: number;
  accountingBalance: number;
  maxBidPower: number;
  openingBalance: number;
  carryOverBalance: number;
  totalOperationalCredits: number;
  totalOperationalDebits: number;
  netSeasonFlow: number;
  entriesCount: number;
  reversalsCount: number;
  reversedEntryIds: Set<string>;
  runningBalanceById: Map<string, number>;
  integrityVerified: boolean;
  ledgerChecksum: string;
}

export type PayrollContractOrigin = "draft" | "pre_allocated" | "loan";

export interface PayrollPlayerRow {
  playerId: string;
  shirtNumber: number;
  name: string;
  position: string;
  positionCategory: PositionCategory;
  overall: number;
  age: number;
  roundSalary: number;
  seasonSalary: number;
  remainingSeasonSalary: number;
  payrollSharePercent: number;
  marketValue: number;
  resolvedMarketValue: number | null;
  contractOrigin: PayrollContractOrigin;
  isOnLoan: boolean;
  isLoanedOut: boolean;
  loanFromClubId: string | null;
  tierLabel: string;
  contractTierLabel: string;
  projectedNextSeasonSalary: number;
  projectedTierLabel: string;
  hasRenewalSalaryChange: boolean;
}

export interface PayrollSectorBreakdown {
  category: PositionCategory;
  label: string;
  playersCount: number;
  roundSalary: number;
  sharePercent: number;
  averageOverall: number;
}

export interface ClubPayrollSummary {
  players: PayrollPlayerRow[];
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
  sectorBreakdown: PayrollSectorBreakdown[];
  topEarners: PayrollPlayerRow[];
}

export interface RoundCashflowPoint {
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

export interface CategoryBreakdownItem {
  group: LedgerCategoryGroup;
  label: string;
  credits: number;
  debits: number;
  net: number;
  entriesCount: number;
}

export interface FinanceHealthAlert {
  id: string;
  severity: "error" | "warning" | "info" | "success";
  title: string;
  description: string;
}

export type ProjectionScenarioId =
  | "conservative"
  | "current_pace"
  | "title_contender";

export interface SeasonProjectionResult {
  scenarioId: ProjectionScenarioId;
  remainingRounds: number;
  currentAvailableBalance: number;
  currentAccountingBalance: number;
  projectedPayrollCost: number;
  projectedMatchBonuses: number;
  projectedFixedRevenue: number;
  projectedPositionPrize: number;
  projectedCupPrize: number;
  projectedSalaryCapFines: number;
  projectedNegativeFines: number;
  projectedEndBalance: number;
  projectedNetDelta: number;
  expectedWinRatePct: number;
  projectedFinalPosition: number;
}

export type TransferAcquisitionType = "buy" | "loan_in";
export type DepartureActionType = "sell" | "release";

export interface TransferSimulationInput {
  includeIncomingPlayer?: boolean;
  purchasePrice: number;
  targetOverall: number;
  acquisitionType: TransferAcquisitionType;
  departingPlayerIds: readonly string[];
  departureActionByPlayerId: Readonly<Record<string, DepartureActionType>>;
  customSalePriceByPlayerId: Readonly<Record<string, number>>;
}

export interface TransferSimulationResult {
  purchasePrice: number;
  marketTaxAmount: number;
  purchaseTotalCost: number;
  saleIncome: number;
  releaseRefundIncome: number;
  totalInflow: number;
  netCashDelta: number;
  projectedAvailableBalance: number;
  projectedMaxBidPower: number;
  targetPlayerRoundSalary: number;
  releasedRoundSalary: number;
  netRoundSalaryDelta: number;
  projectedRoundSalary: number;
  projectedSalaryCapUsagePercent: number;
  projectedPayrollCoverageRounds: number | null;
  projectedSquadCount: number;
  verdict: "viable" | "caution" | "blocked";
  reasons: string[];
}

export interface LeagueClubFinanceRow {
  clubId: string;
  clubName: string;
  abbreviation: string;
  logoUrl: string;
  divisionId: string;
  divisionName: string;
  divisionLevel: number;
  managerName: string | null;
  isCurrentUserClub: boolean;
  isEconomyFrozen: boolean;
  isMasked: boolean;
  isRosterMasked: boolean;
  canInspect: boolean;
  accountingBalance: number | null;
  availableBalance: number | null;
  escrowReserved: number | null;
  estimatedRoundPayroll: number | null;
  transferMargin: number | null;
  salaryCapUsagePercent: number | null;
  averageOvr: number | null;
  squadCount: number;
  standingPosition: number | null;
}

export {
  DEFAULT_FEDERATION_TIMEZONE,
  FINANCE_DEFAULT_LEDGER_PAGE_LIMIT,
  FINANCE_MIN_DESCRIPTION_LENGTH,
  FINANCE_MAX_DESCRIPTION_LENGTH,
  FINANCE_MAX_CAUSE_REF_LENGTH,
  FINANCE_MAX_LEDGER_SEARCH_LENGTH,
  FINANCE_MIN_ROUND_NUMBER,
  FINANCE_MAX_ROUND_NUMBER,
  MANUALLY_REVERSIBLE_LEDGER_CATEGORIES,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  WO_FINE_LEDGER_CATEGORY,
};
