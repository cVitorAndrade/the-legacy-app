import type { RoundDateModel } from "../../competitions/_components/types";

export type ResultRegisterMode = "any" | "winner" | "admin";

export type ResultDetailLevel =
  | "score_only"
  | "score_goals_assists"
  | "full_with_cards";

export type ResultApprovalMode = "manual" | "auto_timed" | "auto_immediate";

export type ConflictResolverRole = "admin" | "admin_or_moderator";

export type DeadlineExpireAction =
  | "notify_admin"
  | "auto_wo"
  | "extend_once"
  | "mark_not_played";

export type CardCountScope = "per_competition" | "federation_wide";

export type YellowCardResetMode =
  | "never"
  | "each_knockout_phase"
  | "every_x_rounds";

// 4. Treinos
export type TrainingProgressBy = "closed_round" | "calendar_week";

export type TrainingDurationMultiplier = "0.5" | "1" | "2";

// 5. Propostas e Listagem
export type AuctionOpenerRole =
  | "admin_only"
  | "members_with_approval"
  | "members_without_approval";

export type DirectProposalApprovalMode =
  | "admin_or_moderator_after_accept"
  | "auto_on_accept";

export type MinTransferPriceMode =
  | "none"
  | "fixed_amount"
  | "ovr_reference_pct";

// 5. Janelas
export type TransferWindowRegime = "always_open" | "fixed_windows" | "closed";

export type WindowBoundaryType = "date" | "competition_round" | "manual";

export type TransferWindowItem = {
  id: string;
  name: string;
  openType: WindowBoundaryType;
  openDateTime: string;
  openCompetitionId: string;
  openRound: number;
  closeType: WindowBoundaryType;
  closeDateTime: string;
  closeCompetitionId: string;
  closeRound: number;
};

// 6. Leilões (padrões)
export type BidIncrementMode = "fixed_amount" | "percentage";

export type OperationsConfig = {
  // 1. Registro de Resultados
  registerMode: ResultRegisterMode;
  autoConfirmMatchingScore: boolean;
  resultDetailLevel: ResultDetailLevel;
  requireScoreScreenshot: boolean;
  approvalMode: ResultApprovalMode;
  autoApprovalHours: number;
  conflictResolver: ConflictResolverRole;

  // 2. Prazos e W.O.
  postRoundGraceHours: number;
  expireAction: DeadlineExpireAction;
  expireExtendHours: number;
  earlyWarningEnabled: boolean;
  earlyWarningHours: number;
  woDefaultWinnerGoals: number;
  woFineEnabled: boolean;
  woFineAmount: number;
  woSeasonLimitEnabled: boolean;
  woSeasonLimitCount: number;

  // 3. Disciplina
  cardCountScope: CardCountScope;
  yellowCardSuspensionEnabled: boolean;
  yellowCardsThreshold: number;
  yellowCardResetMode: YellowCardResetMode;
  yellowCardResetRounds: number;
  redCardSuspensionEnabled: boolean;
  redCardSuspensionMatches: number;

  // 4. Treinos
  trainingEnabled: boolean;
  trainingProgressBy: TrainingProgressBy;
  trainingAllowStats: boolean;
  trainingAllowSpecialSkills: boolean;
  trainingDurationMultiplier: TrainingDurationMultiplier;
  trainingClubSlotLimit: number | null;

  // 5. Propostas e Listagem
  auctionOpenerRole: AuctionOpenerRole;
  directProposalsEnabled: boolean;
  directProposalApprovalMode: DirectProposalApprovalMode;
  directProposalResponseHours: number;
  allowCounterProposals: boolean;
  allowPlayerSwaps: boolean;
  minTransferPriceMode: MinTransferPriceMode;
  minTransferPriceFixedAmount: number;
  minTransferPriceOvrPct: number;

  // 5. Janelas
  windowRegime: TransferWindowRegime;
  transferWindows: TransferWindowItem[];
  windowAppliesToDirectProposals: boolean;
  windowAppliesToAuctions: boolean;
  emergencyWindowEnabled: boolean;
  windowTransferLimitsEnabled: boolean;
  maxIncomingPerWindow: number;
  maxOutgoingPerWindow: number;

  // 6. Leilões (padrões)
  auctionDefaultDurationHours: number;
  auctionMinIncrementMode: BidIncrementMode;
  auctionMinIncrementFixedAmount: number;
  auctionMinIncrementPct: number;
  auctionHiddenReserveEnabled: boolean;
  auctionAntiSnipingEnabled: boolean;
  auctionAntiSnipingWindowMinutes: number;
  auctionAntiSnipingExtensionMinutes: number;

  // 7. Empréstimos e Cláusula
  loansEnabled: boolean;
  loanMaxDurationRounds: number;
  loanOriginCanRecall: boolean;
  releaseClauseEnabled: boolean;
  releaseClauseMandatory: boolean;
};

export type OperationCompetitionContext = {
  id: string;
  name: string;
  kind: "league" | "cup";
  color: string;
  hasKnockout: boolean;
  roundDateModel: RoundDateModel;
  roundDurationDays: number;
  roundsCount: number | null;
  hasYellowCardTiebreaker: boolean;
  hasRedCardTiebreaker: boolean;
};

export type OperationFinancesContext = {
  currencySymbol: string;
  topScorerPrizeEnabled: boolean;
  fairPlayPrizeEnabled: boolean;
  ovrReferenceValueEnabled: boolean;
};

export type OperationSectionId =
  | "step4-registration"
  | "step4-detail-level"
  | "step4-approval"
  | "step4-deadlines-wo"
  | "step4-wo-fine"
  | "step4-discipline"
  | "step4-yellow-cards"
  | "step4-red-cards"
  | "step4-training"
  | "step4-proposals-listing"
  | "step4-min-transfer-price"
  | "step4-transfer-windows"
  | "step4-auctions-defaults"
  | "step4-loans-clause";

export type OperationQuickFixAction =
  | "upgrade_detail_to_full"
  | "upgrade_detail_to_goals"
  | "disable_card_suspensions"
  | "set_expire_notify_admin"
  | "add_default_transfer_window"
  | "enable_window_proposals_scope"
  | "enable_training_special_skills";

export const REGISTER_MODE_LABELS: Record<ResultRegisterMode, string> = {
  any: "Qualquer um dos dois",
  winner: "Só o vencedor",
  admin: "Só o admin",
};

export const RESULT_DETAIL_LABELS: Record<ResultDetailLevel, string> = {
  score_only: "Só placar",
  score_goals_assists: "Placar, gols e assistências",
  full_with_cards: "Completo, com cartões",
};

export const APPROVAL_MODE_LABELS: Record<ResultApprovalMode, string> = {
  manual: "Sempre manual",
  auto_timed: "Automática após X horas",
  auto_immediate: "Automática imediata",
};

export const CONFLICT_RESOLVER_LABELS: Record<ConflictResolverRole, string> = {
  admin: "Admin",
  admin_or_moderator: "Admin ou moderador",
};

export const EXPIRE_ACTION_LABELS: Record<DeadlineExpireAction, string> = {
  notify_admin: "Avisar o admin",
  auto_wo: "W.O. duplo automático",
  extend_once: "Prorrogar uma vez",
  mark_not_played: "Não realizada",
};

export const CARD_COUNT_SCOPE_LABELS: Record<CardCountScope, string> = {
  per_competition: "Por competição",
  federation_wide: "Única na federação",
};

export const YELLOW_RESET_MODE_LABELS: Record<YellowCardResetMode, string> = {
  never: "Nunca",
  each_knockout_phase: "A cada fase de mata-mata",
  every_x_rounds: "A cada X rodadas",
};

export const TRAINING_PROGRESS_LABELS: Record<TrainingProgressBy, string> = {
  closed_round: "Rodada fechada",
  calendar_week: "Semana de calendário",
};

export const TRAINING_MULTIPLIER_LABELS: Record<
  TrainingDurationMultiplier,
  string
> = {
  "0.5": "×0,5",
  "1": "×1",
  "2": "×2",
};

export const AUCTION_OPENER_LABELS: Record<AuctionOpenerRole, string> = {
  admin_only: "Só admin",
  members_with_approval: "Membros (com aprovação)",
  members_without_approval: "Membros (sem aprovação)",
};

export const DIRECT_PROPOSAL_APPROVAL_LABELS: Record<
  DirectProposalApprovalMode,
  string
> = {
  admin_or_moderator_after_accept: "Admin/moderador após aceite",
  auto_on_accept: "Automática ao aceitar",
};

export const MIN_TRANSFER_PRICE_LABELS: Record<MinTransferPriceMode, string> = {
  none: "Sem piso mínimo",
  fixed_amount: "Valor fixo",
  ovr_reference_pct: "% do valor de referência (OVR)",
};

export const WINDOW_REGIME_LABELS: Record<TransferWindowRegime, string> = {
  always_open: "Sempre aberto",
  fixed_windows: "Janelas fixas",
  closed: "Fechado",
};

export const WINDOW_BOUNDARY_LABELS: Record<WindowBoundaryType, string> = {
  date: "Data",
  competition_round: "Rodada",
  manual: "Manual",
};

export const DEFAULT_WO_FINE_AMOUNT = 1_000_000;
export const DEFAULT_MIN_TRANSFER_PRICE = 500_000;
export const DEFAULT_AUCTION_INCREMENT_AMOUNT = 500_000;

export function createDefaultTransferWindow(
  id: string,
  options?: {
    name?: string;
    competitionId?: string;
    openRound?: number;
    closeRound?: number;
  },
): TransferWindowItem {
  const hasComp =
    Boolean(options?.competitionId) && options?.competitionId !== "none";
  return {
    id,
    name: options?.name ?? "Janela de Meio de Temporada",
    openType: hasComp ? "competition_round" : "manual",
    openDateTime: "",
    openCompetitionId: options?.competitionId ?? "none",
    openRound: options?.openRound ?? 10,
    closeType: hasComp ? "competition_round" : "manual",
    closeDateTime: "",
    closeCompetitionId: options?.competitionId ?? "none",
    closeRound: options?.closeRound ?? 15,
  };
}

export function createInitialOperationsConfig(
  defaultCompetitionId?: string,
): OperationsConfig {
  return {
    // 1. Registro de Resultados
    registerMode: "any",
    autoConfirmMatchingScore: true,
    resultDetailLevel: "full_with_cards",
    requireScoreScreenshot: false,
    approvalMode: "auto_timed",
    autoApprovalHours: 24,
    conflictResolver: "admin",

    // 2. Prazos e W.O.
    postRoundGraceHours: 0,
    expireAction: "notify_admin",
    expireExtendHours: 24,
    earlyWarningEnabled: true,
    earlyWarningHours: 12,
    woDefaultWinnerGoals: 3,
    woFineEnabled: false,
    woFineAmount: DEFAULT_WO_FINE_AMOUNT,
    woSeasonLimitEnabled: false,
    woSeasonLimitCount: 3,

    // 3. Disciplina
    cardCountScope: "per_competition",
    yellowCardSuspensionEnabled: true,
    yellowCardsThreshold: 3,
    yellowCardResetMode: "never",
    yellowCardResetRounds: 10,
    redCardSuspensionEnabled: true,
    redCardSuspensionMatches: 1,

    // 4. Treinos
    trainingEnabled: true,
    trainingProgressBy: "closed_round",
    trainingAllowStats: true,
    trainingAllowSpecialSkills: true,
    trainingDurationMultiplier: "1",
    trainingClubSlotLimit: null,

    // 5. Propostas e Listagem
    auctionOpenerRole: "members_with_approval",
    directProposalsEnabled: true,
    directProposalApprovalMode: "admin_or_moderator_after_accept",
    directProposalResponseHours: 24,
    allowCounterProposals: true,
    allowPlayerSwaps: true,
    minTransferPriceMode: "fixed_amount",
    minTransferPriceFixedAmount: DEFAULT_MIN_TRANSFER_PRICE,
    minTransferPriceOvrPct: 70,

    // 5. Janelas
    windowRegime: "fixed_windows",
    transferWindows: [
      createDefaultTransferWindow("window-1", {
        name: "Janela de Meio de Temporada",
        competitionId: defaultCompetitionId,
        openRound: 10,
        closeRound: 15,
      }),
    ],
    windowAppliesToDirectProposals: true,
    windowAppliesToAuctions: true,
    emergencyWindowEnabled: true,
    windowTransferLimitsEnabled: false,
    maxIncomingPerWindow: 5,
    maxOutgoingPerWindow: 5,

    // 6. Leilões (padrões)
    auctionDefaultDurationHours: 24,
    auctionMinIncrementMode: "fixed_amount",
    auctionMinIncrementFixedAmount: DEFAULT_AUCTION_INCREMENT_AMOUNT,
    auctionMinIncrementPct: 5,
    auctionHiddenReserveEnabled: true,
    auctionAntiSnipingEnabled: true,
    auctionAntiSnipingWindowMinutes: 5,
    auctionAntiSnipingExtensionMinutes: 5,

    // 8. Empréstimos (Regra: MKT-TRF-02 / ADR 0006 — multa rescisória desabilitada por ora)
    loansEnabled: true,
    loanMaxDurationRounds: 10,
    loanOriginCanRecall: false,
    releaseClauseEnabled: false,
    releaseClauseMandatory: false,
  };
}
