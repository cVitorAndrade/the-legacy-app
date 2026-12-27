import {
  LEDGER_CATEGORIES,
  LEDGER_CATEGORY_GROUPS,
  LEDGER_CATEGORY_GROUP_BY_CATEGORY,
  LEDGER_DIRECTIONS,
  type LedgerCategory,
  type LedgerCategoryGroup,
  type LedgerDirection,
} from '@repo/contracts';

export {
  LEDGER_CATEGORY_GROUPS,
  LEDGER_CATEGORY_GROUP_BY_CATEGORY,
  LEDGER_DIRECTIONS,
};
export type { LedgerCategoryGroup, LedgerDirection };

// Regra: fonte-unica-de-regras — re-exporta categorias canônicas de @repo/contracts (incl. balance_cap_adjustment)
export const LEDGER_ENTRY_CATEGORIES = LEDGER_CATEGORIES;
export type LedgerEntryCategory = LedgerCategory;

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
