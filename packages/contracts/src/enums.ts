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

// Regra: FED-CAD-01 / T05-09 — deriva status canônico diretamente da visibilidade da federação
export function deriveFederationStatus(
  visibility: FederationVisibility,
): FederationStatus {
  if (visibility === "private") {
    return "closed";
  }
  if (visibility === "request") {
    return "request";
  }
  return "open";
}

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

export const DEFAULT_CLASSIFICATION_TIEBREAKERS: readonly TiebreakerId[] = [
  "wins",
  "goal_diff",
  "goals_for",
  "head_to_head",
  "draw",
];

// Regra: CMP-QLF-01
export const QUALIFICATION_SOURCE_TYPES = [
  "league_positions",
  "league_all",
  "cup_champion",
  "all_federation",
  "manual_invite",
] as const;
export type QualificationSourceType =
  (typeof QUALIFICATION_SOURCE_TYPES)[number];

export const QUALIFICATION_ENTRY_STAGES = ["initial", "knockout_bye"] as const;
export type QualificationEntryStage =
  (typeof QUALIFICATION_ENTRY_STAGES)[number];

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

// Regra: CMP-FMT-01, CMP-CAL-02, CMP-QLF-02
export const LEAGUE_FORMATS = ["points", "points_knockout"] as const;
export type LeagueFormat = (typeof LEAGUE_FORMATS)[number];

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

export const KNOCKOUT_LEGS_FORMATS = ["single_leg", "two_legs"] as const;
export type KnockoutLegsFormat = (typeof KNOCKOUT_LEGS_FORMATS)[number];

export const KNOCKOUT_TIEBREAK_MODES = [
  "extra_time_penalties",
  "penalties_direct",
] as const;
export type KnockoutTiebreakMode = (typeof KNOCKOUT_TIEBREAK_MODES)[number];

export const CUP_SEEDING_MODES = [
  "random",
  "seeded_ranking",
  "fixed_bracket",
] as const;
export type CupSeedingMode = (typeof CUP_SEEDING_MODES)[number];

export const START_TRIGGERS = [
  "manual",
  "date",
  "after_round",
  "after_competition",
] as const;
export type StartTrigger = (typeof START_TRIGGERS)[number];

export const ROUND_DATE_MODELS = [
  "fixed",
  "recurrent",
  "manual",
  "none",
] as const;
export type RoundDateModel = (typeof ROUND_DATE_MODELS)[number];

export const MISSING_ORIGIN_CONTINGENCIES = [
  "SKIP",
  "MANUAL",
  "RANDOM",
] as const;
export type MissingOriginContingency =
  (typeof MISSING_ORIGIN_CONTINGENCIES)[number];

// Regra: MAT-RPT-01, MAT-PRZ-01, MAT-DIS-01, MAT-AUT-01
export const RESULT_REGISTER_MODES = ["any", "winner", "admin"] as const;
export type ResultRegisterMode = (typeof RESULT_REGISTER_MODES)[number];

export const CONFLICT_RESOLVER_ROLES = [
  "admin",
  "admin_or_commissioner",
] as const;
export type ConflictResolverRole = (typeof CONFLICT_RESOLVER_ROLES)[number];

export const DEADLINE_EXPIRE_ACTIONS = [
  "notify_admin",
  "auto_wo",
  "extend_once",
  "mark_not_played",
] as const;
export type DeadlineExpireAction = (typeof DEADLINE_EXPIRE_ACTIONS)[number];

export const CARD_COUNT_SCOPES = [
  "per_competition",
  "federation_wide",
] as const;
export type CardCountScope = (typeof CARD_COUNT_SCOPES)[number];

export const YELLOW_CARD_RESET_MODES = [
  "never",
  "each_knockout_phase",
  "every_x_rounds",
] as const;
export type YellowCardResetMode = (typeof YELLOW_CARD_RESET_MODES)[number];

// Regra: TRN-EVO-01
export const TRAINING_PROGRESS_MODES = ["closed_round"] as const;
export type TrainingProgressMode = (typeof TRAINING_PROGRESS_MODES)[number];

export const TRAINING_DURATION_MULTIPLIERS = ["0.5", "1", "2"] as const;
export type TrainingDurationMultiplier =
  (typeof TRAINING_DURATION_MULTIPLIERS)[number];

// Regra: MKT-TRF-02, MKT-AUT-01, AUC-BID-02
export const AUCTION_OPENER_ROLES = [
  "admin_only",
  "members_with_approval",
  "members_without_approval",
] as const;
export type AuctionOpenerRole = (typeof AUCTION_OPENER_ROLES)[number];

export const DIRECT_PROPOSAL_APPROVAL_MODES = [
  "admin_after_accept",
  "auto_on_accept",
] as const;
export type DirectProposalApprovalMode =
  (typeof DIRECT_PROPOSAL_APPROVAL_MODES)[number];

export const MIN_TRANSFER_PRICE_MODES = [
  "none",
  "fixed_amount",
  "ovr_reference_pct",
] as const;
export type MinTransferPriceMode = (typeof MIN_TRANSFER_PRICE_MODES)[number];

export const TRANSFER_WINDOW_REGIMES = [
  "always_open",
  "fixed_windows",
  "closed",
] as const;
export type TransferWindowRegime = (typeof TRANSFER_WINDOW_REGIMES)[number];

export const WINDOW_BOUNDARY_TYPES = [
  "date",
  "competition_round",
  "manual",
] as const;
export type WindowBoundaryType = (typeof WINDOW_BOUNDARY_TYPES)[number];

export const BID_INCREMENT_MODES = ["fixed_amount", "percentage"] as const;
export type BidIncrementMode = (typeof BID_INCREMENT_MODES)[number];

// Regra: DRF-CFG-01, DRF-TMO-01
export const CONTRACT_DRAFT_MODES = [
  "balanced_auto",
  "snake",
  "position_snake",
  "opening_auction",
] as const;
export type ContractDraftMode = (typeof CONTRACT_DRAFT_MODES)[number];

export const CONTRACT_DRAFT_EXECUTION_TIMINGS = [
  "pre_deploy",
  "post_deploy",
] as const;
export type ContractDraftExecutionTiming =
  (typeof CONTRACT_DRAFT_EXECUTION_TIMINGS)[number];

export const CONTRACT_DRAFT_CLUB_ORDER_MODES = [
  "random_seed",
  "manual",
  "by_division",
] as const;
export type ContractDraftClubOrderMode =
  (typeof CONTRACT_DRAFT_CLUB_ORDER_MODES)[number];

export const CONTRACT_DRAFT_DIVISION_PRIORITIES = [
  "lower_first",
  "top_first",
] as const;
export type ContractDraftDivisionPriority =
  (typeof CONTRACT_DRAFT_DIVISION_PRIORITIES)[number];

export const CONTRACT_DRAFT_TIMEOUT_POLICIES = [
  "auto_pick_best_fit",
  "auto_pick_random_fit",
] as const;
export type ContractDraftTimeoutPolicy =
  (typeof CONTRACT_DRAFT_TIMEOUT_POLICIES)[number];

export const CONTRACT_OPENING_BID_MODES = [
  "fixed",
  "ovr_reference_pct",
] as const;
export type ContractOpeningBidMode =
  (typeof CONTRACT_OPENING_BID_MODES)[number];

export const INDIVIDUAL_PRIZE_OVERRIDE_MODES = [
  "inherit",
  "custom",
  "disabled",
] as const;
export type IndividualPrizeOverrideMode =
  (typeof INDIVIDUAL_PRIZE_OVERRIDE_MODES)[number];

export interface IndividualPrizeValues {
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

export interface CompetitionIndividualPrizeOverride
  extends IndividualPrizeValues {
  mode: IndividualPrizeOverrideMode;
}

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

// Regra: FIN-LED-02 (A15-02) — exatamente as 10 categorias unilaterais permitidas para estorno manual na Tesouraria
export const MANUALLY_REVERSIBLE_LEDGER_CATEGORIES = [
  "admin_adjustment",
  "fine",
  "match_bonus",
  "match_penalty",
  "season_prize",
  "cup_prize",
  "fixed_revenue",
  "division_movement_adjustment",
  "season_rollover_injection",
  "balance_cap_adjustment",
] as const satisfies readonly LedgerCategory[];
export type ManuallyReversibleLedgerCategory =
  (typeof MANUALLY_REVERSIBLE_LEDGER_CATEGORIES)[number];

// Regra: MAT-WO-01 (T04-02) — multa de W.O. sempre registrada como débito compulsório na categoria 'fine'
export const WO_FINE_LEDGER_CATEGORY: LedgerCategory = "fine";

// Regra: FIN-SAL-01 (A15-04) — origem do disparo da cobrança de folha salarial por divisão
export const PAYROLL_BILLING_SOURCES = [
  "auto_round_close",
  "manual_admin",
] as const;
export type PayrollBillingSource = (typeof PAYROLL_BILLING_SOURCES)[number];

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

// Regra: FIN-VAL-01 (A15-05, fonte-unica-de-regras) — base de cálculo híbrida do Valor do Elenco
export const CLUB_MARKET_VALUE_BASES = [
  "ovr_reference",
  "acquisition_cost",
  "disabled",
] as const;
export type ClubMarketValueBasis = (typeof CLUB_MARKET_VALUE_BASES)[number];

// Regra: FIN-LED-03 (A15-06, fonte-unica-de-regras) — categorias e direções permitidas em lançamentos manuais
export const ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES = [
  "admin_adjustment",
  "fine",
  "match_bonus",
  "season_prize",
  "cup_prize",
] as const satisfies readonly LedgerCategory[];
export type AllowedAdminAdjustmentCategory =
  (typeof ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES)[number];

export const ALLOWED_DIRECTIONS_BY_ADMIN_ADJUSTMENT_CATEGORY: Readonly<
  Record<AllowedAdminAdjustmentCategory, readonly LedgerDirection[]>
> = {
  admin_adjustment: ["credit", "debit"],
  fine: ["debit"],
  match_bonus: ["credit"],
  season_prize: ["credit"],
  cup_prize: ["credit"],
};

export function isAllowedAdminAdjustmentDirection(
  category: AllowedAdminAdjustmentCategory,
  direction: LedgerDirection,
): boolean {
  return ALLOWED_DIRECTIONS_BY_ADMIN_ADJUSTMENT_CATEGORY[category].includes(
    direction,
  );
}

// =============================================================================
// Fase 5 — Competições Vivas, Copas, Rodadas, Partidas, Provas, Conflitos,
// Disciplina, Telemetria IA e Sala de Troféus (ADR 0005, A17-12, A18-12, A06-07, A07-11, A09-06)
// =============================================================================

// Regra: CMP-FMT-01, A17-12
export const KNOCKOUT_ROUND_TYPES = [
  "preliminary",
  "regular",
  "third_place",
  "final",
] as const;
export type KnockoutRoundType = (typeof KNOCKOUT_ROUND_TYPES)[number];

export const KNOCKOUT_TIE_STATUSES = [
  "tbd",
  "scheduled",
  "in_progress",
  "finished",
] as const;
export type KnockoutTieStatus = (typeof KNOCKOUT_TIE_STATUSES)[number];

export const KNOCKOUT_TIE_SLOTS = ["home", "away"] as const;
export type KnockoutTieSlot = (typeof KNOCKOUT_TIE_SLOTS)[number];

// Regra: CMP-FMT-01, MAT-WO-01, A17-12
export const KNOCKOUT_DECIDED_BY_VALUES = [
  "regular",
  "extra_time",
  "penalties",
  "away_goals",
  "walkover",
  "admin_decision",
  "bye",
] as const;
export type KnockoutDecidedBy = (typeof KNOCKOUT_DECIDED_BY_VALUES)[number];

// Regra: CMP-QLF-01, CMP-QLF-02, CMP-QLF-03, A06-07, A17-12
export const COMPETITION_PARTICIPANT_ORIGIN_TYPES = [
  "division_member",
  "qualification_rule",
  "manual_invite",
  "contingency_manual",
  "contingency_random",
  "duplicate_fallback",
] as const;
export type CompetitionParticipantOriginType =
  (typeof COMPETITION_PARTICIPANT_ORIGIN_TYPES)[number];

// Regra: GAM-TRF-01, ADR 0005, A17-12
export const TROPHY_CATEGORIES = [
  "champion",
  "runner_up",
  "top_scorer",
  "top_assister",
  "best_goalkeeper",
  "mvp",
  "highest_avg_rating",
  "fair_play",
  "mission",
  "custom",
] as const;
export type TrophyCategory = (typeof TROPHY_CATEGORIES)[number];

// Regra: MAT-PRZ-01, A07-11, A18-12
export const COMPETITION_ROUND_STATUSES = [
  "pending",
  "open",
  "grace",
  "extended",
  "closed",
] as const;
export type CompetitionRoundStatus =
  (typeof COMPETITION_ROUND_STATUSES)[number];

// Regra: MAT-RPT-01, MAT-WO-01, A18-12
export const MATCH_STATUSES = [
  "scheduled",
  "pending_approval",
  "confirmed",
  "conflict",
] as const;
export type ContractMatchStatus = (typeof MATCH_STATUSES)[number];

export const MATCH_OUTCOME_KINDS = [
  "normal",
  "extra_time",
  "penalties",
  "wo_home",
  "wo_away",
  "wo_double",
  "not_played",
] as const;
export type ContractMatchOutcomeKind = (typeof MATCH_OUTCOME_KINDS)[number];

export const MATCH_REGISTRATION_METHODS = [
  "ai_image",
  "ai_text",
  "manual",
] as const;
export type ContractMatchRegistrationMethod =
  (typeof MATCH_REGISTRATION_METHODS)[number];

export const MATCH_SCHEDULE_STATUSES = [
  "unscheduled",
  "proposed",
  "agreed",
] as const;
export type ContractMatchScheduleStatus =
  (typeof MATCH_SCHEDULE_STATUSES)[number];

export const MATCH_REPORT_ROLES = ["primary", "counter", "complement"] as const;
export type MatchReportRole = (typeof MATCH_REPORT_ROLES)[number];

export const MATCH_WALKOVER_SIDES = ["home", "away"] as const;
export type MatchWalkoverSide = (typeof MATCH_WALKOVER_SIDES)[number];

// Regra: MAT-RPT-01, 8A, 8C-2
export const MATCH_ATTACHMENT_STATUSES = ["pending", "linked"] as const;
export type MatchAttachmentStatus = (typeof MATCH_ATTACHMENT_STATUSES)[number];

export const MATCH_PROOF_SCREEN_TYPES = [
  "match_details",
  "assists",
  "individual_ratings_home",
  "individual_ratings_away",
  "match_stats",
  "own_goal_events",
  "motm_highlight",
] as const;
export type MatchProofScreenType = (typeof MATCH_PROOF_SCREEN_TYPES)[number];

export const MATCH_CLASSIFICATION_SOURCES = ["ai", "manual"] as const;
export type MatchClassificationSource =
  (typeof MATCH_CLASSIFICATION_SOURCES)[number];

export const MATCH_PROOF_MIME_TYPES = [
  "image/webp",
  "image/jpeg",
  "image/png",
] as const;
export type MatchProofMimeType = (typeof MATCH_PROOF_MIME_TYPES)[number];

// Regra: MAT-EVT-01, A09-06, A18-12
export const MATCH_EVENT_TYPES = [
  "goal",
  "assist",
  "yellow",
  "second_yellow",
  "red",
  "own_goal",
] as const;
export type ContractMatchEventType = (typeof MATCH_EVENT_TYPES)[number];

export const MATCH_GOAL_STYLES = ["normal", "penalty", "free_kick"] as const;
export type ContractMatchGoalStyle = (typeof MATCH_GOAL_STYLES)[number];

// Regra: MAT-RPT-01, MAT-AUT-01, ADR 0005, A18-12
export const MATCH_CONFLICT_SCOPES = ["layer1", "layer2"] as const;
export type MatchConflictScope = (typeof MATCH_CONFLICT_SCOPES)[number];

export const MATCH_CONFLICT_STATUSES = [
  "open",
  "resolved",
  "dismissed",
] as const;
export type MatchConflictStatus = (typeof MATCH_CONFLICT_STATUSES)[number];

export const MATCH_CONFLICT_VERDICTS = [
  "accept_home",
  "accept_away",
  "custom_score",
  "wo_home",
  "wo_away",
  "wo_double",
  "homologate_without_complement",
] as const;
export type MatchConflictVerdict = (typeof MATCH_CONFLICT_VERDICTS)[number];

export const MATCH_CONFLICT_EVIDENCE_TARGET_SIDES = [
  "home",
  "away",
  "both",
] as const;
export type MatchConflictEvidenceTargetSide =
  (typeof MATCH_CONFLICT_EVIDENCE_TARGET_SIDES)[number];

export const MATCH_CONFLICT_EVIDENCE_REQUEST_STATUSES = [
  "pending",
  "fulfilled",
  "cancelled",
] as const;
export type MatchConflictEvidenceRequestStatus =
  (typeof MATCH_CONFLICT_EVIDENCE_REQUEST_STATUSES)[number];

// Regra: MAT-DIS-01, A09-06, A18-12
export const PLAYER_SUSPENSION_REASONS = [
  "yellow_accumulation",
  "second_yellow",
  "direct_red",
  "admin_discipline",
] as const;
export type PlayerSuspensionReason = (typeof PLAYER_SUSPENSION_REASONS)[number];

export const PLAYER_SUSPENSION_STATUSES = [
  "active",
  "served",
  "reset",
  "revoked",
] as const;
export type PlayerSuspensionStatus = (typeof PLAYER_SUSPENSION_STATUSES)[number];

export const PLAYER_SUSPENSION_RESET_RULES = [
  "season_rollover",
  "admin_override",
] as const;
export type PlayerSuspensionResetRule =
  (typeof PLAYER_SUSPENSION_RESET_RULES)[number];

// Regra: CMP-ZON-01, FIN-PRZ-01, MAT-DIS-01, MAT-WO-01 (Fase 5 — 8B / A17)
export const STANDING_RANKING_SLUGS = [
  "scorers",
  "assists",
  "goalkeepers",
  "mvp",
  "discipline",
] as const;
export type ContractStandingRankingSlug =
  (typeof STANDING_RANKING_SLUGS)[number];

export const TABLE_SCOPE_FILTERS = ["overall", "home", "away"] as const;
export type ContractTableScopeFilter = (typeof TABLE_SCOPE_FILTERS)[number];

export const MVP_RANKING_MODES = ["motm", "rating"] as const;
export type MvpRankingMode = (typeof MVP_RANKING_MODES)[number];

export const DISCIPLINE_RANKING_MODES = ["players", "clubs"] as const;
export type DisciplineRankingMode = (typeof DISCIPLINE_RANKING_MODES)[number];

// Regra: CMP-ZON-01 (A17-02, A17-D3) — zero playoffs; precedência oficial de zonas múltiplas
export const COMPETITION_ZONE_KINDS = [
  "promotion",
  "knockout",
  "cup_bye",
  "cup_initial",
  "cup_advance",
  "relegation",
] as const;
export type ContractCompetitionZoneKind =
  (typeof COMPETITION_ZONE_KINDS)[number];

// Regra: MAT-WO-01, FIN-PRZ-01 (T04-04) — desfechos excluídos de estatísticas individuais e Luva de Ouro
export const NON_PLAYED_MATCH_OUTCOME_KINDS = [
  "wo_home",
  "wo_away",
  "wo_double",
  "not_played",
] as const satisfies readonly ContractMatchOutcomeKind[];
