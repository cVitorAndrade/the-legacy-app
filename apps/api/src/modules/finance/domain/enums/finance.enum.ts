import {
  BALANCE_VISIBILITIES,
  BUDGET_MODES,
  CANONICAL_SALARY_BILLING_CYCLES,
  CANONICAL_UNASSIGNED_CLUB_BEHAVIORS,
  FINANCE_DEFAULT_LEDGER_PAGE_LIMIT,
  FINANCE_MAX_CAUSE_REF_LENGTH,
  FINANCE_MAX_COUNTERPARTY_LABEL_LENGTH,
  FINANCE_MAX_DESCRIPTION_LENGTH,
  FINANCE_MAX_IDEMPOTENCY_KEY_LENGTH,
  FINANCE_MAX_LEDGER_PAGE_LIMIT,
  FINANCE_MAX_LEDGER_SEARCH_LENGTH,
  FINANCE_MAX_ROUND_NUMBER,
  FINANCE_MIN_DESCRIPTION_LENGTH,
  FINANCE_MIN_IDEMPOTENCY_KEY_LENGTH,
  FINANCE_MIN_LEDGER_PAGE_LIMIT,
  FINANCE_MIN_POSITIVE_LEDGER_AMOUNT,
  FINANCE_MIN_ROUND_NUMBER,
  INDIVIDUAL_PRIZE_OVERRIDE_MODES,
  LEDGER_CATEGORIES,
  LEDGER_CATEGORY_GROUPS,
  LEDGER_CATEGORY_GROUP_BY_CATEGORY,
  LEDGER_DIRECTIONS,
  LOAN_SALARY_PAYERS,
  MANUALLY_REVERSIBLE_LEDGER_CATEGORIES,
  MATCH_BONUS_OVERRIDE_MODES,
  MAX_MONETARY_ENTRY_AMOUNT,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  NEGATIVE_BALANCE_MODES,
  PAYROLL_BILLING_SOURCES,
  PLAYER_RELEASE_REFUND_MODES,
  PRIZE_PAYOUT_TIMINGS,
  SALARY_CAP_EXCEED_ACTIONS,
  WO_FINE_LEDGER_CATEGORY,
  type BalanceVisibility,
  type BudgetMode,
  type CanonicalSalaryBillingCycle,
  type CanonicalUnassignedClubBehavior,
  type IndividualPrizeOverrideMode,
  type LedgerCategory,
  type LedgerCategoryGroup,
  type LedgerDirection,
  type LoanSalaryPayer,
  type ManuallyReversibleLedgerCategory,
  type MatchBonusOverrideMode,
  type NegativeBalanceMode,
  type PayrollBillingSource,
  type PlayerReleaseRefundMode,
  type PrizePayoutTiming,
  type SalaryCapExceedAction,
} from '@repo/contracts';

export {
  BALANCE_VISIBILITIES,
  BUDGET_MODES,
  INDIVIDUAL_PRIZE_OVERRIDE_MODES,
  LEDGER_CATEGORY_GROUPS,
  LEDGER_CATEGORY_GROUP_BY_CATEGORY,
  LEDGER_DIRECTIONS,
  LOAN_SALARY_PAYERS,
  MANUALLY_REVERSIBLE_LEDGER_CATEGORIES,
  MATCH_BONUS_OVERRIDE_MODES,
  MAX_MONETARY_ENTRY_AMOUNT,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  NEGATIVE_BALANCE_MODES,
  PAYROLL_BILLING_SOURCES,
  PLAYER_RELEASE_REFUND_MODES,
  PRIZE_PAYOUT_TIMINGS,
  SALARY_CAP_EXCEED_ACTIONS,
  WO_FINE_LEDGER_CATEGORY,
};
export type {
  BalanceVisibility,
  BudgetMode,
  IndividualPrizeOverrideMode,
  LedgerCategoryGroup,
  LedgerDirection,
  LoanSalaryPayer,
  ManuallyReversibleLedgerCategory,
  MatchBonusOverrideMode,
  NegativeBalanceMode,
  PayrollBillingSource,
  PlayerReleaseRefundMode,
  PrizePayoutTiming,
  SalaryCapExceedAction,
};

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

// Regra: FIN-LED-03 / A15-06 — direções estritamente coerentes por categoria em lançamentos manuais
export const ALLOWED_DIRECTIONS_BY_ADMIN_ADJUSTMENT_CATEGORY: Readonly<
  Record<AllowedAdminAdjustmentCategory, readonly LedgerDirection[]>
> = {
  admin_adjustment: ['credit', 'debit'],
  fine: ['debit'],
  match_bonus: ['credit'],
  season_prize: ['credit'],
  cup_prize: ['credit'],
};

export function isAllowedAdminAdjustmentDirection(
  category: AllowedAdminAdjustmentCategory,
  direction: LedgerDirection,
): boolean {
  return ALLOWED_DIRECTIONS_BY_ADMIN_ADJUSTMENT_CATEGORY[category].includes(
    direction,
  );
}

export const LEDGER_CATEGORY_GROUP_LABELS: Readonly<
  Record<LedgerCategoryGroup, string>
> = {
  opening: 'Orçamento Inicial',
  transfers_auctions: 'Mercado & Leilões',
  salaries: 'Folha Salarial',
  matches: 'Bônus de Partidas',
  prizes_revenue: 'Cotas & Premiações',
  taxes_fines: 'Taxas & Multas',
  escrow: 'Reservas de Escrow',
  adjustments_reversals: 'Ajustes & Estornos',
};

export function getCategoriesForLedgerGroup(
  group: LedgerCategoryGroup,
): LedgerEntryCategory[] {
  return LEDGER_ENTRY_CATEGORIES.filter(
    (category) => LEDGER_CATEGORY_GROUP_BY_CATEGORY[category] === group,
  );
}

export const MAX_LEDGER_ENTRY_AMOUNT = MAX_MONETARY_ENTRY_AMOUNT;
export const MAX_LEDGER_ENTRY_AMOUNT_NUMBER = MAX_MONETARY_ENTRY_AMOUNT_NUMBER;

export const NON_REVERSIBLE_CATEGORIES: ReadonlySet<LedgerEntryCategory> =
  new Set<LedgerEntryCategory>(['opening_balance', 'reversal']);

// Regra: FIN-LED-02 (A15-02) — conjunto canônico das 10 categorias unilaterais permitidas para estorno manual
export const MANUALLY_REVERSIBLE_CATEGORIES: ReadonlySet<LedgerEntryCategory> =
  new Set<LedgerEntryCategory>(MANUALLY_REVERSIBLE_LEDGER_CATEGORIES);

export function isManuallyReversibleCategory(
  category: LedgerEntryCategory,
): boolean {
  return MANUALLY_REVERSIBLE_CATEGORIES.has(category);
}

export const LEDGER_ACTOR_ROLES = [
  'owner',
  'admin',
  'commissioner',
  'member',
  'system',
] as const;
export type LedgerActorRole = (typeof LEDGER_ACTOR_ROLES)[number];

// Regra: FIN-SAL-01 (A15-04) — cobrança exclusivamente por rodada fechada da liga/divisão (sem season_upfront)
export const SALARY_BILLING_CYCLES = CANONICAL_SALARY_BILLING_CYCLES;
export type SalaryBillingCycle = CanonicalSalaryBillingCycle;

// Regra: FED-MEM-07 (A15-04) — clube vago permanece sempre com economia congelada (sem 'normal')
export const UNASSIGNED_CLUB_BEHAVIORS = CANONICAL_UNASSIGNED_CLUB_BEHAVIORS;
export type UnassignedClubBehavior = CanonicalUnassignedClubBehavior;

// Constantes canônicas de validação (fonte única de verdade via @repo/contracts)
export const MIN_LEDGER_DESCRIPTION_LENGTH = FINANCE_MIN_DESCRIPTION_LENGTH;
export const MAX_LEDGER_DESCRIPTION_LENGTH = FINANCE_MAX_DESCRIPTION_LENGTH;
export const MAX_CAUSE_REF_LENGTH = FINANCE_MAX_CAUSE_REF_LENGTH;
export const MAX_COUNTERPARTY_LABEL_LENGTH =
  FINANCE_MAX_COUNTERPARTY_LABEL_LENGTH;
export const MIN_IDEMPOTENCY_KEY_LENGTH = FINANCE_MIN_IDEMPOTENCY_KEY_LENGTH;
export const MAX_IDEMPOTENCY_KEY_LENGTH = FINANCE_MAX_IDEMPOTENCY_KEY_LENGTH;
export const MIN_ROUND_NUMBER = FINANCE_MIN_ROUND_NUMBER;
export const MAX_ROUND_NUMBER = FINANCE_MAX_ROUND_NUMBER;
export const MIN_LEDGER_PAGE_LIMIT = FINANCE_MIN_LEDGER_PAGE_LIMIT;
export const MAX_LEDGER_PAGE_LIMIT = FINANCE_MAX_LEDGER_PAGE_LIMIT;
export const DEFAULT_LEDGER_PAGE_LIMIT = FINANCE_DEFAULT_LEDGER_PAGE_LIMIT;
export const MAX_LEDGER_SEARCH_LENGTH = FINANCE_MAX_LEDGER_SEARCH_LENGTH;
export const MIN_POSITIVE_LEDGER_AMOUNT = FINANCE_MIN_POSITIVE_LEDGER_AMOUNT;
