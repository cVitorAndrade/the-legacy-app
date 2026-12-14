export const LEDGER_DIRECTIONS = ['credit', 'debit'] as const;
export type LedgerDirection = (typeof LEDGER_DIRECTIONS)[number];

export const LEDGER_ENTRY_CATEGORIES = [
  'opening_balance',
  'auction_win',
  'transfer_in',
  'transfer_out',
  'salary_payroll',
  'match_bonus',
  'match_penalty',
  'season_prize',
  'cup_prize',
  'fixed_revenue',
  'market_tax',
  'release_refund',
  'escrow_hold',
  'escrow_release',
  'admin_adjustment',
  'fine',
  'reversal',
  'season_rollover_injection',
  'division_movement_adjustment',
] as const;
export type LedgerEntryCategory = (typeof LEDGER_ENTRY_CATEGORIES)[number];

export const LEDGER_CATEGORY_GROUPS = [
  'opening',
  'transfers_auctions',
  'salaries',
  'matches',
  'prizes_revenue',
  'taxes_fines',
  'escrow',
  'adjustments_reversals',
] as const;
export type LedgerCategoryGroup = (typeof LEDGER_CATEGORY_GROUPS)[number];

export const LEDGER_CATEGORY_GROUP_BY_CATEGORY: Record<
  LedgerEntryCategory,
  LedgerCategoryGroup
> = {
  opening_balance: 'opening',
  season_rollover_injection: 'opening',
  auction_win: 'transfers_auctions',
  transfer_in: 'transfers_auctions',
  transfer_out: 'transfers_auctions',
  release_refund: 'transfers_auctions',
  salary_payroll: 'salaries',
  match_bonus: 'matches',
  match_penalty: 'matches',
  season_prize: 'prizes_revenue',
  cup_prize: 'prizes_revenue',
  fixed_revenue: 'prizes_revenue',
  division_movement_adjustment: 'prizes_revenue',
  market_tax: 'taxes_fines',
  fine: 'taxes_fines',
  escrow_hold: 'escrow',
  escrow_release: 'escrow',
  admin_adjustment: 'adjustments_reversals',
  reversal: 'adjustments_reversals',
};

export const ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES = [
  'admin_adjustment',
  'fine',
  'match_bonus',
  'season_prize',
  'cup_prize',
] as const;
export type AllowedAdminAdjustmentCategory =
  (typeof ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES)[number];

export const NON_REVERSIBLE_CATEGORIES: ReadonlySet<LedgerEntryCategory> =
  new Set<LedgerEntryCategory>(['opening_balance', 'reversal']);

export const LEDGER_ACTOR_ROLES = [
  'owner',
  'admin',
  'commissioner',
  'member',
  'system',
] as const;
export type LedgerActorRole = (typeof LEDGER_ACTOR_ROLES)[number];

export const BALANCE_VISIBILITIES = ['public', 'club_and_admins'] as const;
export type BalanceVisibility = (typeof BALANCE_VISIBILITIES)[number];

export const BUDGET_MODES = [
  'platform_default',
  'single_value',
  'by_division',
  'by_club',
] as const;
export type BudgetMode = (typeof BUDGET_MODES)[number];

export const NEGATIVE_BALANCE_MODES = ['block', 'allow_up_to_limit'] as const;
export type NegativeBalanceMode = (typeof NEGATIVE_BALANCE_MODES)[number];

export const SALARY_BILLING_CYCLES = [
  'per_closed_round',
  'season_upfront',
] as const;
export type SalaryBillingCycle = (typeof SALARY_BILLING_CYCLES)[number];

export const LOAN_SALARY_PAYERS = ['receiving_club', 'origin_club'] as const;
export type LoanSalaryPayer = (typeof LOAN_SALARY_PAYERS)[number];

export const SALARY_CAP_EXCEED_ACTIONS = [
  'block_signings',
  'fine',
  'points_deduction',
] as const;
export type SalaryCapExceedAction = (typeof SALARY_CAP_EXCEED_ACTIONS)[number];

export const PRIZE_PAYOUT_TIMINGS = [
  'on_competition_end',
  'on_season_close',
] as const;
export type PrizePayoutTiming = (typeof PRIZE_PAYOUT_TIMINGS)[number];

export const UNASSIGNED_CLUB_BEHAVIORS = ['frozen_economy', 'normal'] as const;
export type UnassignedClubBehavior = (typeof UNASSIGNED_CLUB_BEHAVIORS)[number];

export const PLAYER_RELEASE_REFUND_MODES = ['none', 'percentage'] as const;
export type PlayerReleaseRefundMode =
  (typeof PLAYER_RELEASE_REFUND_MODES)[number];

// Constantes canônicas de validação (fonte única de verdade entre domínio e DTOs HTTP)
export const MIN_LEDGER_DESCRIPTION_LENGTH = 4;
export const MAX_LEDGER_DESCRIPTION_LENGTH = 240;
export const MAX_CAUSE_REF_LENGTH = 120;
export const MAX_COUNTERPARTY_LABEL_LENGTH = 120;
export const MIN_IDEMPOTENCY_KEY_LENGTH = 4;
export const MAX_IDEMPOTENCY_KEY_LENGTH = 160;
export const MIN_ROUND_NUMBER = 1;
export const MAX_ROUND_NUMBER = 100;
export const MIN_LEDGER_PAGE_LIMIT = 1;
export const MAX_LEDGER_PAGE_LIMIT = 200;
export const DEFAULT_LEDGER_PAGE_LIMIT = 100;
export const MAX_LEDGER_SEARCH_LENGTH = 100;
export const MIN_POSITIVE_LEDGER_AMOUNT = 1;
