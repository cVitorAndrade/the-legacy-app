import {
  MAX_MAX_ATTRIBUTE_CAP,
  MAX_TRAINING_CLUB_SLOTS,
  type AuctionOpenerRole,
  type BidIncrementMode,
  type CardCountScope,
  type CompetitionIndividualPrizeOverride,
  type ConflictResolverRole,
  type DeadlineExpireAction,
  type DirectProposalApprovalMode,
  type IndividualPrizeValues,
  type MinTransferPriceMode,
  type PlayerRatingsMode,
  type ResultApprovalMode,
  type ResultDetailLevel,
  type ResultRegisterMode,
  type RoundDateModel,
  type StartTrigger,
  type TrainingDurationMultiplier,
  type TrainingProgressMode,
  type TransferWindowRegime,
  type Weekday,
  type WindowBoundaryType,
  type YellowCardResetMode,
} from "@repo/contracts";

export type {
  AuctionOpenerRole,
  BidIncrementMode,
  CardCountScope,
  ConflictResolverRole,
  DeadlineExpireAction,
  DirectProposalApprovalMode,
  MinTransferPriceMode,
  PlayerRatingsMode,
  ResultApprovalMode,
  ResultDetailLevel,
  ResultRegisterMode,
  TrainingDurationMultiplier,
  TrainingProgressMode,
  TransferWindowRegime,
  WindowBoundaryType,
  YellowCardResetMode,
};

// 4. Treinos & Evolução (alias preservado para compatibilidade de imports)
export type TrainingProgressBy = TrainingProgressMode;

// 6. Janelas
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

export type OperationsConfig = {
  // 1. Registro de Resultados, Notas & Conflitos
  registerMode: ResultRegisterMode;
  autoConfirmMatchingScore: boolean;
  resultDetailLevel: ResultDetailLevel;
  playerRatingsMode: PlayerRatingsMode;
  technicalStatsEnabled: boolean;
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

  // 4. Treinos & Evolução
  trainingEnabled: boolean;
  trainingProgressBy: TrainingProgressMode;
  trainingAllowStats: boolean;
  trainingAllowSpecialSkills: boolean;
  trainingAllowPositions: boolean;
  trainingDurationMultiplier: TrainingDurationMultiplier;
  trainingClubSlotLimit: number;
  maxAttributeCap: number;

  // 5. Propostas e Listagem
  auctionOpenerRole: AuctionOpenerRole;
  directProposalsEnabled: boolean;
  directProposalApprovalMode: DirectProposalApprovalMode;
  directProposalResponseHours: number;
  allowCounterProposals: boolean;
  allowPlayerSwaps: boolean;
  minTransferPriceMode: MinTransferPriceMode;
  minTransferPriceFixedAmount: number;
  minTransferPriceOvrPercent: number;

  // 6. Janelas
  windowRegime: TransferWindowRegime;
  transferWindows: TransferWindowItem[];
  windowTransferLimitsEnabled: boolean;
  maxIncomingPerWindow: number;
  maxOutgoingPerWindow: number;

  // 7. Leilões (Padrões do Mercado da Temporada)
  auctionDefaultDurationHours: number;
  auctionMinIncrementMode: BidIncrementMode;
  auctionMinIncrementFixedAmount: number;
  auctionMinIncrementPercent: number;
  auctionHiddenReserveEnabled: boolean;
  auctionAntiSnipingEnabled: boolean;
  auctionAntiSnipingWindowMinutes: number;
  auctionAntiSnipingExtensionMinutes: number;

  // 8. Empréstimos entre Clubes
  loansEnabled: boolean;
  loanMaxDurationRounds: number;
  loanOriginCanRecall: boolean;
};

export type OperationCompetitionContext = {
  id: string;
  name: string;
  kind: "league" | "cup";
  color: string;
  hasKnockout: boolean;
  startTrigger: StartTrigger;
  startDateTime: string;
  startReferenceCompetitionId: string;
  startReferenceCompetitionIds: string[];
  startAfterRound: number;
  roundDateModel: RoundDateModel;
  roundDurationDays: number;
  roundOpeningWeekdays: Weekday[];
  autoOpenNextRound: boolean;
  /** Total de rodadas da fase classificatória (1ª fase); `null` para copas `knockout` direto. */
  roundsCount: number | null;
  hasYellowCardTiebreaker: boolean;
  hasRedCardTiebreaker: boolean;
};

export type OperationIndividualPrizeKey =
  | "topScorer"
  | "bestGoalkeeper"
  | "fairPlay"
  | "topAssister"
  | "mostMotms"
  | "highestAvgRating";

export type ActivePrizeCompetitionRef = {
  competitionId: string;
  competitionName: string;
};

export type ActiveIndividualPrizesMap = Record<
  OperationIndividualPrizeKey,
  ActivePrizeCompetitionRef[]
>;

export type OperationFinancesContext = {
  currencySymbol: string;
  ovrReferenceValueEnabled: boolean;
  activeIndividualPrizes: ActiveIndividualPrizesMap;
};

export type OperationSectionId =
  | "step4-registration"
  | "step4-detail-level"
  | "step4-player-ratings"
  | "step4-approval"
  | "step4-auto-approval-hours-block"
  | "step4-deadlines-wo"
  | "step4-grace-hours"
  | "step4-expire-extend"
  | "step4-early-warning"
  | "step4-wo-score"
  | "step4-wo-fine"
  | "step4-wo-limit"
  | "step4-discipline"
  | "step4-yellow-cards"
  | "step4-yellow-threshold-block"
  | "step4-yellow-reset-block"
  | "step4-red-cards"
  | "step4-red-matches-block"
  | "step4-training"
  | "step4-training-slots"
  | "step4-training-cap"
  | "step4-proposals-listing"
  | "step4-min-transfer-price"
  | "step4-transfer-windows"
  | "step4-auctions-defaults"
  | "step4-loans";

export type OperationQuickFixAction =
  | "upgrade_detail_to_full"
  | "upgrade_detail_to_scorers"
  | "set_player_ratings_required"
  | "disable_incompatible_prizes"
  | "disable_card_suspensions"
  | "set_expire_notify_admin"
  | "set_yellow_reset_never"
  | "add_default_transfer_window"
  | "set_min_price_fixed"
  | "set_min_price_none"
  | "enable_direct_proposals"
  | "disable_loans"
  | "enable_training_special_skills";

export const REGISTER_MODE_LABELS: Record<ResultRegisterMode, string> = {
  any: "Qualquer um dos dois",
  winner: "Só o vencedor",
  admin: "Só o admin",
};

export const RESULT_DETAIL_LABELS: Record<ResultDetailLevel, string> = {
  score_only: "Só placar",
  score_and_scorers: "Placar + Marcadores",
  full_with_cards: "Completo, com cartões",
};

export const PLAYER_RATINGS_MODE_LABELS: Record<PlayerRatingsMode, string> = {
  off: "Desligado",
  optional: "Opcional",
  required: "Obrigatório",
};

export const APPROVAL_MODE_LABELS: Record<ResultApprovalMode, string> = {
  manual: "Sempre manual",
  auto_timed: "Automática por prazo",
};

export const CONFLICT_RESOLVER_LABELS: Record<ConflictResolverRole, string> = {
  admin: "Dono e administradores",
  admin_or_commissioner: "Admins e comissários",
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

export const TRAINING_PROGRESS_LABELS: Record<TrainingProgressMode, string> = {
  closed_round: "Rodada fechada da divisão",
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
  admin_after_accept: "Admin aprova após aceite",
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

export const INDIVIDUAL_PRIZE_LABELS: Record<
  OperationIndividualPrizeKey,
  string
> = {
  topScorer: "Artilheiro",
  bestGoalkeeper: "Melhor Goleiro",
  fairPlay: "Fair Play",
  topAssister: "Líder de Assistências",
  mostMotms: "Mais MOTMs",
  highestAvgRating: "Maior Nota Média",
};

export const DEFAULT_POST_ROUND_GRACE_HOURS = 6;
export const DEFAULT_EXPIRE_EXTEND_HOURS = 24;
export const DEFAULT_WO_FINE_AMOUNT = 1_000_000;
export const DEFAULT_MIN_TRANSFER_PRICE = 500_000;
export const DEFAULT_AUCTION_INCREMENT_AMOUNT = 500_000;

export function createEmptyActiveIndividualPrizes(): ActiveIndividualPrizesMap {
  return {
    topScorer: [],
    bestGoalkeeper: [],
    fairPlay: [],
    topAssister: [],
    mostMotms: [],
    highestAvgRating: [],
  };
}

/**
 * Regra: FIN-PRZ-01 (A09-08, T04-01) — Resolve efetivamente quais competições têm cada
 * prêmio individual ativo após aplicar `HERDAR PADRÃO | PERSONALIZAR | DESATIVAR`
 * (Ligas herdam por padrão; Copas nascem desativadas por padrão).
 */
export function resolveOperationFinancesContext(
  step3Config:
    | (Partial<IndividualPrizeValues> & {
        currencySymbol?: string;
        ovrReferenceValueEnabled?: boolean;
        individualPrizeOverridesByCompetition?: Record<
          string,
          CompetitionIndividualPrizeOverride
        >;
      })
    | undefined,
  competitions: ReadonlyArray<
    Pick<OperationCompetitionContext, "id" | "name" | "kind">
  >,
): OperationFinancesContext {
  const activeIndividualPrizes = createEmptyActiveIndividualPrizes();
  const currencySymbol = step3Config?.currencySymbol?.trim() || "€";
  const ovrReferenceValueEnabled =
    step3Config?.ovrReferenceValueEnabled ?? false;

  if (!step3Config) {
    return {
      currencySymbol,
      ovrReferenceValueEnabled,
      activeIndividualPrizes,
    };
  }

  const overrides = step3Config.individualPrizeOverridesByCompetition ?? {};

  for (const comp of competitions) {
    const ov = overrides[comp.id];
    const effectiveMode =
      ov?.mode ?? (comp.kind === "league" ? "inherit" : "disabled");
    if (effectiveMode === "disabled") {
      continue;
    }

    const source = effectiveMode === "custom" && ov ? ov : step3Config;
    const ref: ActivePrizeCompetitionRef = {
      competitionId: comp.id,
      competitionName: comp.name,
    };

    if (source.topScorerPrizeEnabled) {
      activeIndividualPrizes.topScorer.push(ref);
    }
    if (source.bestGoalkeeperPrizeEnabled) {
      activeIndividualPrizes.bestGoalkeeper.push(ref);
    }
    if (source.fairPlayPrizeEnabled) {
      activeIndividualPrizes.fairPlay.push(ref);
    }
    if (source.topAssisterPrizeEnabled) {
      activeIndividualPrizes.topAssister.push(ref);
    }
    if (source.mostMotmsPrizeEnabled) {
      activeIndividualPrizes.mostMotms.push(ref);
    }
    if (source.highestAvgRatingPrizeEnabled) {
      activeIndividualPrizes.highestAvgRating.push(ref);
    }
  }

  return {
    currencySymbol,
    ovrReferenceValueEnabled,
    activeIndividualPrizes,
  };
}

/**
 * Regra: MKT-TRF-02 (A10-07) — Calcula um intervalo proporcional válido em `1..roundsCount`
 * para a criação padrão de janela fixa, evitando `10..15` inválido em ligas curtas.
 */
export function computeProportionalWindowRounds(roundsCount: number): {
  openRound: number;
  closeRound: number;
} {
  const safeTotal = Math.max(1, Math.trunc(roundsCount));
  if (safeTotal === 1) {
    return { openRound: 1, closeRound: 1 };
  }
  if (safeTotal <= 3) {
    return { openRound: 1, closeRound: safeTotal };
  }
  const openRound = Math.max(1, Math.floor(safeTotal / 2));
  const span = Math.max(1, Math.min(5, Math.floor(safeTotal / 4)));
  const closeRound = Math.min(safeTotal, openRound + span);
  return { openRound, closeRound };
}

export function createDefaultTransferWindow(
  id: string,
  options?: {
    name?: string;
    competitionId?: string;
    roundsCount?: number | null;
    openRound?: number;
    closeRound?: number;
  },
): TransferWindowItem {
  const hasRoundBasedComp =
    Boolean(options?.competitionId) &&
    options?.competitionId !== "none" &&
    (options?.roundsCount === undefined ||
      (options.roundsCount !== null && options.roundsCount >= 1));

  const proportional =
    typeof options?.roundsCount === "number" && options.roundsCount >= 1
      ? computeProportionalWindowRounds(options.roundsCount)
      : { openRound: 10, closeRound: 15 };

  const openRound = options?.openRound ?? proportional.openRound;
  const closeRound = options?.closeRound ?? proportional.closeRound;

  return {
    id,
    name: options?.name ?? "Janela de Meio de Temporada",
    openType: hasRoundBasedComp ? "competition_round" : "manual",
    openDateTime: "",
    openCompetitionId: hasRoundBasedComp
      ? (options?.competitionId ?? "none")
      : "none",
    openRound,
    closeType: hasRoundBasedComp ? "competition_round" : "manual",
    closeDateTime: "",
    closeCompetitionId: hasRoundBasedComp
      ? (options?.competitionId ?? "none")
      : "none",
    closeRound,
  };
}

export function createInitialOperationsConfig(
  defaultCompetition?:
    | string
    | { id: string; roundsCount?: number | null }
    | undefined,
  defaultRoundsCount?: number | null,
): OperationsConfig {
  const competitionId =
    typeof defaultCompetition === "string"
      ? defaultCompetition
      : defaultCompetition?.id;
  const roundsCount =
    typeof defaultCompetition === "object" && defaultCompetition !== null
      ? defaultCompetition.roundsCount
      : defaultRoundsCount;

  return {
    // 1. Registro de Resultados, Notas & Conflitos
    registerMode: "any",
    autoConfirmMatchingScore: true,
    resultDetailLevel: "full_with_cards",
    playerRatingsMode: "optional",
    technicalStatsEnabled: false,
    requireScoreScreenshot: false,
    approvalMode: "auto_timed",
    autoApprovalHours: 24,
    conflictResolver: "admin",

    // 2. Prazos e W.O.
    postRoundGraceHours: DEFAULT_POST_ROUND_GRACE_HOURS,
    expireAction: "notify_admin",
    expireExtendHours: DEFAULT_EXPIRE_EXTEND_HOURS,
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

    // 4. Treinos & Evolução
    trainingEnabled: true,
    trainingProgressBy: "closed_round",
    trainingAllowStats: true,
    trainingAllowSpecialSkills: true,
    trainingAllowPositions: true,
    trainingDurationMultiplier: "1",
    trainingClubSlotLimit: MAX_TRAINING_CLUB_SLOTS,
    maxAttributeCap: MAX_MAX_ATTRIBUTE_CAP,

    // 5. Propostas e Listagem
    auctionOpenerRole: "members_with_approval",
    directProposalsEnabled: true,
    directProposalApprovalMode: "admin_after_accept",
    directProposalResponseHours: 24,
    allowCounterProposals: true,
    allowPlayerSwaps: true,
    minTransferPriceMode: "fixed_amount",
    minTransferPriceFixedAmount: DEFAULT_MIN_TRANSFER_PRICE,
    minTransferPriceOvrPercent: 70,

    // 6. Janelas
    windowRegime: "fixed_windows",
    transferWindows: [
      createDefaultTransferWindow("window-1", {
        name: "Janela de Meio de Temporada",
        competitionId,
        roundsCount,
      }),
    ],
    windowTransferLimitsEnabled: false,
    maxIncomingPerWindow: 5,
    maxOutgoingPerWindow: 5,

    // 7. Leilões (Padrões do Mercado da Temporada)
    auctionDefaultDurationHours: 24,
    auctionMinIncrementMode: "fixed_amount",
    auctionMinIncrementFixedAmount: DEFAULT_AUCTION_INCREMENT_AMOUNT,
    auctionMinIncrementPercent: 5,
    auctionHiddenReserveEnabled: true,
    auctionAntiSnipingEnabled: true,
    auctionAntiSnipingWindowMinutes: 5,
    auctionAntiSnipingExtensionMinutes: 5,

    // 8. Empréstimos entre Clubes
    loansEnabled: true,
    loanMaxDurationRounds: 10,
    loanOriginCanRecall: false,
  };
}
