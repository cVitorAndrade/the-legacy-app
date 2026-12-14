import type { PositionCategory } from "./players";
import type {
  BalanceVisibility,
  BudgetMode,
  CupPrizeConfig,
  DivisionPositionPrizeTier,
  LoanSalaryPayer,
  NegativeBalanceMode,
  OvrSalaryTier,
  PlayerReleaseRefundMode,
  PrizePayoutTiming,
  SalaryBillingCycle,
  SalaryCapExceedAction,
  SeasonRolloverMode,
  UnassignedClubBehavior,
} from "../app/app/federations/new/finances/_components/finances-types";

export type FinanceRole = "owner" | "admin" | "commissioner" | "member";

export type FinanceViewTab =
  | "overview"
  | "ledger"
  | "payroll"
  | "simulator"
  | "league";

export type LedgerDirection = "credit" | "debit";

export type LedgerEntryCategory =
  | "opening_balance"
  | "auction_win"
  | "transfer_in"
  | "transfer_out"
  | "salary_payroll"
  | "match_bonus"
  | "match_penalty"
  | "season_prize"
  | "cup_prize"
  | "fixed_revenue"
  | "market_tax"
  | "release_refund"
  | "escrow_hold"
  | "escrow_release"
  | "admin_adjustment"
  | "fine"
  | "reversal"
  | "season_rollover_injection"
  | "division_movement_adjustment";

export type LedgerCategoryGroup =
  | "opening"
  | "transfers_auctions"
  | "salaries"
  | "matches"
  | "prizes_revenue"
  | "taxes_fines"
  | "escrow"
  | "adjustments_reversals";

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
  balanceCap: number | null;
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
  divisionPositionPrizes: DivisionPositionPrizeTier[];
  cupPrizesEnabled: boolean;
  cupPrizes: CupPrizePolicyItem[];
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
  contractOrigin: PayrollContractOrigin;
  isOnLoan: boolean;
  loanFromClubId: string | null;
  tierLabel: string;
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
  salaryCapUsagePercent: number;
  salaryCapHeadroom: number;
  isOverSalaryCap: boolean;
  payrollCoverageRounds: number | null;
  totalMarketValue: number;
  sectorBreakdown: PayrollSectorBreakdown[];
  topEarners: PayrollPlayerRow[];
}

export interface RoundCashflowPoint {
  roundNumber: number;
  label: string;
  accountingBalance: number;
  availableBalance: number;
  credits: number;
  debits: number;
  netDelta: number;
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
  projectedNegativeFines: number;
  projectedEndBalance: number;
  projectedNetDelta: number;
  expectedWinRatePct: number;
  projectedFinalPosition: number;
}

export type TransferAcquisitionType = "buy" | "loan_in";
export type DepartureActionType = "sell" | "release";

export interface TransferSimulationInput {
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
  canInspect: boolean;
  accountingBalance: number | null;
  availableBalance: number | null;
  escrowReserved: number | null;
  estimatedRoundPayroll: number | null;
  transferMargin: number | null;
  salaryCapUsagePercent: number | null;
  averageOvr: number | null;
  standingPosition: number | null;
}

// TODO(fonte-unica): mover para pacote compartilhado @repo/finance-contracts quando extraído.
// Espelham exatamente apps/api/src/modules/finance/domain/enums/finance.enum.ts.
export const FINANCE_MIN_DESCRIPTION_LENGTH = 4;
export const FINANCE_MAX_DESCRIPTION_LENGTH = 240;
export const FINANCE_MAX_CAUSE_REF_LENGTH = 120;
export const FINANCE_MIN_ROUND_NUMBER = 1;
export const FINANCE_MAX_ROUND_NUMBER = 100;
