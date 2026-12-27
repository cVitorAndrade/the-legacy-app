/**
 * Enums e tipos canônicos de domínio compartilhados entre API e Web (ADR 0008).
 */

// Regra: PLT-TEN-01
export const FEDERATION_MEMBER_ROLES = [
  "owner",
  "admin",
  "commissioner",
  "member",
] as const;
export type FederationMemberRoleCode = (typeof FEDERATION_MEMBER_ROLES)[number];

export const FEDERATION_VISIBILITIES = [
  "public",
  "request",
  "private",
] as const;
export type FederationVisibility = (typeof FEDERATION_VISIBILITIES)[number];

// Regra: FED-CAD-01 (sem 'pending' órfão pós-remoção de draft_only)
export const FEDERATION_STATUSES = ["open", "request", "closed"] as const;
export type FederationStatus = (typeof FEDERATION_STATUSES)[number];

export const FEDERATION_PLAN_TIERS = ["free", "pro", "club"] as const;
export type FederationPlanTier = (typeof FEDERATION_PLAN_TIERS)[number];

// Regra: FED-MEM-09 (com 'spectator', sem 'pending_request' morto)
export const FEDERATION_MEMBER_STATUSES = [
  "bound",
  "staff",
  "waitlist",
  "unassigned",
  "spectator",
] as const;
export type FederationMemberStatus =
  (typeof FEDERATION_MEMBER_STATUSES)[number];

// Regra: FED-CAD-01 (apenas open_registrations | active_season)
export const LAUNCH_MODES = ["open_registrations", "active_season"] as const;
export type LaunchMode = (typeof LAUNCH_MODES)[number];

export const SEASON_STATUSES = ["draft", "active", "finished"] as const;
export type SeasonStatus = (typeof SEASON_STATUSES)[number];

// Regra: FED-MEM-02
export const CLUB_ASSIGNMENT_MODES = [
  "self_pick",
  "admin_assign",
  "club_draw",
] as const;
export type ClubAssignmentMode = (typeof CLUB_ASSIGNMENT_MODES)[number];

// Regra: FED-MEM-05
export const CLUB_DRAW_MODES = [
  "random_all",
  "top_down_divisions",
  "division_pots",
] as const;
export type ClubDrawMode = (typeof CLUB_DRAW_MODES)[number];

// Regra: FED-MEM-11
export const CLUB_BINDING_ORIGINS = [
  "self_pick",
  "admin_assign",
  "club_draw",
  "club_invite",
] as const;
export type ClubBindingOrigin = (typeof CLUB_BINDING_ORIGINS)[number];

export const FEDERATION_INVITE_KINDS = [
  "general",
  "club_locked",
  "staff",
] as const;
export type FederationInviteKind = (typeof FEDERATION_INVITE_KINDS)[number];

export const CLUB_PLAYER_TRANSFER_LISTINGS = [
  "none",
  "for_sale",
  "for_loan",
] as const;
export type ClubPlayerTransferListing =
  (typeof CLUB_PLAYER_TRANSFER_LISTINGS)[number];

// Regra: MAT-RPT-01
export const RESULT_DETAIL_LEVELS = [
  "full_with_cards",
  "score_and_scorers",
  "score_only",
] as const;
export type ResultDetailLevel = (typeof RESULT_DETAIL_LEVELS)[number];

export const PLAYER_RATINGS_MODES = ["off", "optional", "required"] as const;
export type PlayerRatingsMode = (typeof PLAYER_RATINGS_MODES)[number];

export const RESULT_APPROVAL_MODES = ["manual", "auto_timed"] as const;
export type ResultApprovalMode = (typeof RESULT_APPROVAL_MODES)[number];

// Regra: DRF-CFG-01, MKT-TRF-02
export const SURPLUS_POLICIES = ["free_agents", "admin_pool"] as const;
export type SurplusPolicy = (typeof SURPLUS_POLICIES)[number];

// Regra: CMP-PTS-01 (goals_for canônico, 'draw' obrigatoriamente último)
export const TIEBREAKER_IDS = [
  "wins",
  "goal_diff",
  "goals_for",
  "head_to_head",
  "goals_against",
  "yellow_cards",
  "red_cards",
  "draw",
] as const;
export type TiebreakerId = (typeof TIEBREAKER_IDS)[number];

// Regra: CMP-CAL-02
export const WEEKDAYS = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
] as const;
export type Weekday = (typeof WEEKDAYS)[number];

// Regra: CMP-FMT-01
export const LEAGUE_MATCH_FORMATS = ["single", "round_trip"] as const;
export type LeagueMatchFormat = (typeof LEAGUE_MATCH_FORMATS)[number];

export const CUP_FORMATS = [
  "knockout",
  "groups_knockout",
  "league_knockout",
] as const;
export type CupFormat = (typeof CUP_FORMATS)[number];

export const CUP_CATEGORIES = [
  "main",
  "secondary",
  "supercup",
  "special",
] as const;
export type CupCategory = (typeof CUP_CATEGORIES)[number];

// Regra: FIN-LED-01, FIN-LED-02, FIN-ROL-01
export const LEDGER_DIRECTIONS = ["credit", "debit"] as const;
export type LedgerDirection = (typeof LEDGER_DIRECTIONS)[number];

export const LEDGER_CATEGORIES = [
  "opening_balance",
  "auction_win",
  "transfer_in",
  "transfer_out",
  "salary_payroll",
  "match_bonus",
  "match_penalty",
  "season_prize",
  "cup_prize",
  "fixed_revenue",
  "market_tax",
  "release_refund",
  "escrow_hold",
  "escrow_release",
  "admin_adjustment",
  "fine",
  "reversal",
  "season_rollover_injection",
  "division_movement_adjustment",
  "balance_cap_adjustment",
] as const;
export type LedgerCategory = (typeof LEDGER_CATEGORIES)[number];

export const LEDGER_CATEGORY_GROUPS = [
  "opening",
  "transfers_auctions",
  "salaries",
  "matches",
  "prizes_revenue",
  "taxes_fines",
  "escrow",
  "adjustments_reversals",
] as const;
export type LedgerCategoryGroup = (typeof LEDGER_CATEGORY_GROUPS)[number];

export const LEDGER_CATEGORY_GROUP_BY_CATEGORY: Readonly<
  Record<LedgerCategory, LedgerCategoryGroup>
> = {
  opening_balance: "opening",
  season_rollover_injection: "opening",
  auction_win: "transfers_auctions",
  transfer_in: "transfers_auctions",
  transfer_out: "transfers_auctions",
  release_refund: "transfers_auctions",
  salary_payroll: "salaries",
  match_bonus: "matches",
  match_penalty: "matches",
  season_prize: "prizes_revenue",
  cup_prize: "prizes_revenue",
  fixed_revenue: "prizes_revenue",
  division_movement_adjustment: "prizes_revenue",
  market_tax: "taxes_fines",
  fine: "taxes_fines",
  escrow_hold: "escrow",
  escrow_release: "escrow",
  admin_adjustment: "adjustments_reversals",
  balance_cap_adjustment: "adjustments_reversals",
  reversal: "adjustments_reversals",
};

// Contratos financeiros compartilhados (A15-17 — elimina inversão types/ -> app/)
export const CURRENCY_PRESETS = [
  "EUR",
  "BRL",
  "USD",
  "GBP",
  "LC",
  "CUSTOM",
] as const;
export type CurrencyPresetId = (typeof CURRENCY_PRESETS)[number];

export const BUDGET_MODES = [
  "platform_default",
  "single_value",
  "by_division",
  "by_club",
] as const;
export type BudgetMode = (typeof BUDGET_MODES)[number];

// Regra: FIN-ROL-01 — saldo entre temporadas é sempre contínuo/acumulativo
export const SEASON_ROLLOVER_MODES = ["accumulate"] as const;
export type SeasonRolloverMode = (typeof SEASON_ROLLOVER_MODES)[number];

export const NEGATIVE_BALANCE_MODES = ["block", "allow_up_to_limit"] as const;
export type NegativeBalanceMode = (typeof NEGATIVE_BALANCE_MODES)[number];

// Regra: FIN-SAL-01 — cobrança exclusivamente por rodada fechada da liga/divisão
export const CANONICAL_SALARY_BILLING_CYCLES = ["per_closed_round"] as const;
export type CanonicalSalaryBillingCycle =
  (typeof CANONICAL_SALARY_BILLING_CYCLES)[number];

export const LOAN_SALARY_PAYERS = ["receiving_club", "origin_club"] as const;
export type LoanSalaryPayer = (typeof LOAN_SALARY_PAYERS)[number];

export const SALARY_CAP_EXCEED_ACTIONS = [
  "block_signings",
  "fine",
  "points_deduction",
] as const;
export type SalaryCapExceedAction = (typeof SALARY_CAP_EXCEED_ACTIONS)[number];

export const PRIZE_PAYOUT_TIMINGS = [
  "on_competition_end",
  "on_season_close",
] as const;
export type PrizePayoutTiming = (typeof PRIZE_PAYOUT_TIMINGS)[number];

export const BALANCE_VISIBILITIES = ["public", "club_and_admins"] as const;
export type BalanceVisibility = (typeof BALANCE_VISIBILITIES)[number];

// Regra: FED-MEM-07 — clube vago permanece sempre com economia congelada
export const CANONICAL_UNASSIGNED_CLUB_BEHAVIORS = ["frozen_economy"] as const;
export type CanonicalUnassignedClubBehavior =
  (typeof CANONICAL_UNASSIGNED_CLUB_BEHAVIORS)[number];

export const PLAYER_RELEASE_REFUND_MODES = ["none", "percentage"] as const;
export type PlayerReleaseRefundMode =
  (typeof PLAYER_RELEASE_REFUND_MODES)[number];

export const MATCH_BONUS_OVERRIDE_MODES = [
  "inherit",
  "custom",
  "disabled",
] as const;
export type MatchBonusOverrideMode =
  (typeof MATCH_BONUS_OVERRIDE_MODES)[number];

export interface MatchBonusValues {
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

export interface CompetitionMatchBonusOverride extends MatchBonusValues {
  mode: MatchBonusOverrideMode;
}

export interface CupPrizeConfig {
  enabled: boolean;
  championAmount: number;
  runnerUpAmount: number | null;
  semifinalistAmount: number | null;
}

export interface OvrSalaryTier {
  id: string;
  minOverall: number;
  maxOverall: number;
  salaryPerRound: number;
}

export interface DivisionPositionPrizeTier {
  id: string;
  positionFrom: number;
  positionTo: number;
  amount: number;
}

export interface OvrReferenceValueTier {
  id: string;
  minOverall: number;
  maxOverall: number;
  referenceValue: number;
}
