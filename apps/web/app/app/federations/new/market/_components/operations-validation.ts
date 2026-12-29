import {
  MAX_AUCTION_ANTI_SNIPING_MINUTES,
  MAX_AUCTION_DURATION_HOURS,
  MAX_AUCTION_INCREMENT_PERCENT,
  MAX_AUTO_APPROVAL_HOURS,
  MAX_DIRECT_PROPOSAL_RESPONSE_HOURS,
  MAX_EARLY_WARNING_HOURS,
  MAX_EXPIRE_EXTEND_HOURS,
  MAX_LOAN_DURATION_ROUNDS,
  MAX_MAX_ATTRIBUTE_CAP,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_POST_ROUND_GRACE_HOURS,
  MAX_RED_CARD_SUSPENSION_MATCHES,
  MAX_TRAINING_CLUB_SLOTS,
  MAX_TRANSFER_PRICE_OVR_PERCENT,
  MAX_TRANSFER_WINDOWS,
  MAX_WINDOW_TRANSFER_LIMIT,
  MAX_WO_SEASON_LIMIT,
  MAX_WO_WINNER_GOALS,
  MAX_YELLOW_CARD_RESET_ROUNDS,
  MAX_YELLOW_CARDS_THRESHOLD,
  MIN_AUCTION_ANTI_SNIPING_MINUTES,
  MIN_AUCTION_DURATION_HOURS,
  MIN_AUCTION_INCREMENT_PERCENT,
  MIN_AUTO_APPROVAL_HOURS,
  MIN_DIRECT_PROPOSAL_RESPONSE_HOURS,
  MIN_EARLY_WARNING_HOURS,
  MIN_EXPIRE_EXTEND_HOURS,
  MIN_LOAN_DURATION_ROUNDS,
  MIN_MAX_ATTRIBUTE_CAP,
  MIN_POST_ROUND_GRACE_HOURS,
  MIN_RED_CARD_SUSPENSION_MATCHES,
  MIN_TRAINING_CLUB_SLOTS,
  MIN_TRANSFER_PRICE_OVR_PERCENT,
  MIN_WINDOW_TRANSFER_LIMIT,
  MIN_WO_SEASON_LIMIT,
  MIN_WO_WINNER_GOALS,
  MIN_YELLOW_CARD_RESET_ROUNDS,
  MIN_YELLOW_CARDS_THRESHOLD,
  isStrictUtcIsoDateTime,
  type Weekday,
} from "@repo/contracts";
import { formatCurrencyAmount } from "../../finances/_components/finances-types";
import {
  INDIVIDUAL_PRIZE_LABELS,
  type OperationCompetitionContext,
  type OperationFinancesContext,
  type OperationIndividualPrizeKey,
  type OperationQuickFixAction,
  type OperationSectionId,
  type OperationsConfig,
} from "./operations-types";

export type OperationValidationSeverity =
  | "success"
  | "warning"
  | "error"
  | "info";

export type OperationChecklistAction = {
  key: string;
  label: string;
  targetSection?: OperationSectionId;
  quickFix?: OperationQuickFixAction;
};

export type OperationChecklistItem = {
  id: string;
  severity: OperationValidationSeverity;
  title: string;
  description: string;
  actions?: OperationChecklistAction[];
};

export type IgnoredTiebreakerEntry = {
  competitionId: string;
  competitionName: string;
  criteria: Array<"yellow_cards" | "red_cards">;
};

export type IncompatibleIndividualPrizeEntry = {
  key: Exclude<OperationIndividualPrizeKey, "bestGoalkeeper">;
  label: string;
  competitionIds: string[];
  competitionNames: string[];
  requiresFullWithCards: boolean;
  requiresMandatoryRatings: boolean;
};

export type TransferWindowFieldIssues = {
  name?: string[];
  open?: string[];
  close?: string[];
  overlap?: string[];
};

export type OperationsValidationInput = {
  config: OperationsConfig;
  competitions: readonly OperationCompetitionContext[];
  finances: OperationFinancesContext;
  /** Instante atual em ms (injetável para testes determinísticos — `PLT-TIM-01`). */
  nowMs?: number;
};

export type OperationsValidationSummary = {
  hasActiveDisciplineSuspensions: boolean;
  includesGoals: boolean;
  includesCards: boolean;
  isMarketLocked: boolean;
  isMarketEffectivelyActive: boolean;
  hasMarketErrors: boolean;
  ignoredTiebreakers: IgnoredTiebreakerEntry[];
  incompatiblePrizes: IncompatibleIndividualPrizeEntry[];
  hasHighestAvgRatingPrizeActive: boolean;
  missingOvrReferenceTable: boolean;
  invalidWindowIds: Set<string>;
  windowRowIssues: Record<string, string[]>;
  windowFieldIssues: Record<string, TransferWindowFieldIssues>;
  windowRowWarnings: Record<string, string[]>;
  shortestRoundDurationHours: number | null;
  minLeagueRounds: number | null;
  maxLeagueRounds: number | null;
  roundBasedCompetitions: OperationCompetitionContext[];
  competitionsWithoutDates: OperationCompetitionContext[];
  competitionsWithManualDates: OperationCompetitionContext[];
  allCompetitionsWithoutDates: boolean;
  hasAnyKnockoutCompetition: boolean;
  hasAnyPurePointsLeague: boolean;
  hasAnyCup: boolean;
  errorCount: number;
  warningCount: number;
  isValid: boolean;
  items: OperationChecklistItem[];
};

const WEEKDAY_INDEX: Record<Weekday, number> = {
  mon: 0,
  tue: 1,
  wed: 2,
  thu: 3,
  fri: 4,
  sat: 5,
  sun: 6,
};

const PAST_DATE_TOLERANCE_MS = 60_000;

/**
 * Regra: CMP-CAL-02, MAT-PRZ-01 (A07-04, A09-13) — Calcula a menor duração (em horas)
 * entre rodadas de uma competição com datas (`fixed` ou `recurrent`).
 */
export function getCompetitionShortestCycleHours(
  comp: Pick<
    OperationCompetitionContext,
    "roundDateModel" | "roundDurationDays" | "roundOpeningWeekdays"
  >,
): number | null {
  if (comp.roundDateModel === "fixed") {
    return Math.max(1, comp.roundDurationDays) * 24;
  }
  if (comp.roundDateModel === "recurrent") {
    const indices = Array.from(
      new Set(
        comp.roundOpeningWeekdays
          .map((day) => WEEKDAY_INDEX[day])
          .filter((idx): idx is number => typeof idx === "number"),
      ),
    ).sort((a, b) => a - b);

    if (indices.length <= 1) {
      return 7 * 24;
    }

    let minGapDays = 7;
    for (let i = 0; i < indices.length; i += 1) {
      const current = indices[i]!;
      const next = indices[(i + 1) % indices.length]!;
      const gap = next > current ? next - current : 7 - current + next;
      if (gap < minGapDays) {
        minGapDays = gap;
      }
    }
    return Math.max(1, minGapDays) * 24;
  }
  return null;
}

function appendFieldIssue(
  map: Record<string, TransferWindowFieldIssues>,
  windowId: string,
  field: keyof TransferWindowFieldIssues,
  message: string,
): void {
  const existing = map[windowId] ?? {};
  const list = existing[field] ?? [];
  list.push(message);
  existing[field] = list;
  map[windowId] = existing;
}

function flattenFieldIssues(issues: TransferWindowFieldIssues): string[] {
  return [
    ...(issues.name ?? []),
    ...(issues.open ?? []),
    ...(issues.close ?? []),
    ...(issues.overlap ?? []),
  ];
}

export function validateOperationsConfig(
  input: OperationsValidationInput,
): OperationsValidationSummary {
  const { config, competitions, finances, nowMs = Date.now() } = input;
  const items: OperationChecklistItem[] = [];
  const symbol = finances.currencySymbol.trim() || "€";

  const includesGoals = config.resultDetailLevel !== "score_only";
  const includesCards = config.resultDetailLevel === "full_with_cards";
  const hasActiveDisciplineSuspensions =
    config.yellowCardSuspensionEnabled || config.redCardSuspensionEnabled;

  // Regra: MKT-TRF-02 (A10 Decisão #2) — Janela de Emergência é recurso nativo de owner/admin em /market
  const isMarketLocked = config.windowRegime === "closed";
  const isMarketEffectivelyActive = !isMarketLocked;

  const competitionMap = new Map(competitions.map((c) => [c.id, c]));

  const roundBasedCompetitions = competitions.filter(
    (comp) => comp.roundsCount !== null && comp.roundsCount > 0,
  );

  const competitionsWithoutDates = competitions.filter(
    (comp) => comp.roundDateModel === "none",
  );
  const competitionsWithManualDates = competitions.filter(
    (comp) => comp.roundDateModel === "manual",
  );
  const allCompetitionsWithoutDates =
    competitions.length > 0 &&
    competitionsWithoutDates.length === competitions.length;

  const timedRoundDurationsHours = competitions
    .map((comp) => getCompetitionShortestCycleHours(comp))
    .filter((hours): hours is number => hours !== null && hours > 0);

  const shortestRoundDurationHours =
    timedRoundDurationsHours.length > 0
      ? Math.min(...timedRoundDurationsHours)
      : null;

  const leagueRoundCounts = competitions
    .filter(
      (comp) =>
        comp.kind === "league" &&
        comp.roundsCount !== null &&
        comp.roundsCount > 0,
    )
    .map((comp) => comp.roundsCount!);

  const minLeagueRounds =
    leagueRoundCounts.length > 0 ? Math.min(...leagueRoundCounts) : null;
  const maxLeagueRounds =
    leagueRoundCounts.length > 0 ? Math.max(...leagueRoundCounts) : null;

  const hasAnyKnockoutCompetition = competitions.some(
    (comp) => comp.hasKnockout,
  );
  const hasAnyPurePointsLeague = competitions.some(
    (comp) => comp.kind === "league" && !comp.hasKnockout,
  );
  const hasAnyCup = competitions.some((comp) => comp.kind === "cup");

  // Regra: CMP-PTS-01, T04-08 (D3) — Critérios por cartões ignorados viram informativo (`info`)
  const ignoredTiebreakers: IgnoredTiebreakerEntry[] = !includesCards
    ? competitions
        .map((comp) => {
          const criteria: Array<"yellow_cards" | "red_cards"> = [];
          if (comp.hasYellowCardTiebreaker) criteria.push("yellow_cards");
          if (comp.hasRedCardTiebreaker) criteria.push("red_cards");
          return {
            competitionId: comp.id,
            competitionName: comp.name,
            criteria,
          };
        })
        .filter((entry) => entry.criteria.length > 0)
    : [];

  // Regra: FIN-PRZ-01, MAT-RPT-01, T04-01, A09-08 — Prêmios individuais incompatíveis são erro bloqueante
  const activePrizes = finances.activeIndividualPrizes;
  const hasHighestAvgRatingPrizeActive =
    activePrizes.highestAvgRating.length > 0;
  const incompatiblePrizes: IncompatibleIndividualPrizeEntry[] = [];

  if (activePrizes.topScorer.length > 0 && !includesGoals) {
    incompatiblePrizes.push({
      key: "topScorer",
      label: INDIVIDUAL_PRIZE_LABELS.topScorer,
      competitionIds: activePrizes.topScorer.map((c) => c.competitionId),
      competitionNames: activePrizes.topScorer.map((c) => c.competitionName),
      requiresFullWithCards: false,
      requiresMandatoryRatings: false,
    });
  }

  const fullDetailPrizeKeys: Array<"fairPlay" | "topAssister" | "mostMotms"> = [
    "fairPlay",
    "topAssister",
    "mostMotms",
  ];
  for (const key of fullDetailPrizeKeys) {
    if (activePrizes[key].length > 0 && !includesCards) {
      incompatiblePrizes.push({
        key,
        label: INDIVIDUAL_PRIZE_LABELS[key],
        competitionIds: activePrizes[key].map((c) => c.competitionId),
        competitionNames: activePrizes[key].map((c) => c.competitionName),
        requiresFullWithCards: true,
        requiresMandatoryRatings: false,
      });
    }
  }

  if (
    hasHighestAvgRatingPrizeActive &&
    (!includesCards || config.playerRatingsMode !== "required")
  ) {
    incompatiblePrizes.push({
      key: "highestAvgRating",
      label: INDIVIDUAL_PRIZE_LABELS.highestAvgRating,
      competitionIds: activePrizes.highestAvgRating.map((c) => c.competitionId),
      competitionNames: activePrizes.highestAvgRating.map(
        (c) => c.competitionName,
      ),
      requiresFullWithCards: true,
      requiresMandatoryRatings: true,
    });
  }

  // Regra: FIN-VAL-01 (A10-03) — Validado sempre (inclusive sob regime Fechado, alinhado a DeployOperationsDto)
  const missingOvrReferenceTable =
    config.minTransferPriceMode === "ovr_reference_pct" &&
    !finances.ovrReferenceValueEnabled;

  const invalidWindowIds = new Set<string>();
  const windowFieldIssues: Record<string, TransferWindowFieldIssues> = {};
  const windowRowIssues: Record<string, string[]> = {};
  const windowRowWarnings: Record<string, string[]> = {};
  const marketErrorIds = new Set<string>();

  const pushMarketError = (item: OperationChecklistItem) => {
    marketErrorIds.add(item.id);
    items.push(item);
  };

  // ===========================================================================
  // BLOQUEANTES (ERROR) — 04A (REGISTRO DE RESULTADOS, NOTAS & CONFLITOS)
  // ===========================================================================

  if (hasActiveDisciplineSuspensions && !includesCards) {
    items.push({
      id: "discipline-requires-full-detail",
      severity: "error",
      title: "Disciplina exige registro completo",
      description:
        "Há regras de suspensão por cartões ativas na seção Disciplina, mas o detalhe do registro não coleta cartões.",
      actions: [
        {
          key: "fix-upgrade-full",
          label: "Ativar Completo, com cartões",
          quickFix: "upgrade_detail_to_full",
        },
        {
          key: "fix-disable-discipline",
          label: "Desativar suspensões",
          quickFix: "disable_card_suspensions",
        },
      ],
    });
  }

  // Regra: FIN-PRZ-01, MAT-RPT-01 (T04-01, A09-08) — Prêmios individuais incompatíveis
  if (incompatiblePrizes.length > 0) {
    const needsFullUpgrade =
      incompatiblePrizes.some((entry) => entry.requiresFullWithCards) ||
      hasActiveDisciplineSuspensions ||
      ignoredTiebreakers.length > 0;
    const needsMandatoryRatings = incompatiblePrizes.some(
      (entry) => entry.requiresMandatoryRatings,
    );

    const summaryParts = incompatiblePrizes.map(
      (entry) =>
        `${entry.label} (${entry.competitionNames.join(", ")})`,
    );

    const upgradeAction: OperationChecklistAction = needsMandatoryRatings
      ? {
          key: "fix-prizes-ratings-required",
          label: includesCards
            ? "Tornar Notas Obrigatórias"
            : "Ativar Completo + Notas Obrigatórias",
          quickFix: "set_player_ratings_required",
        }
      : needsFullUpgrade
        ? {
            key: "fix-prizes-upgrade-full",
            label: "Ativar Completo, com cartões",
            quickFix: "upgrade_detail_to_full",
          }
        : {
            key: "fix-prizes-upgrade-scorers",
            label: "Ativar Placar + Marcadores",
            quickFix: "upgrade_detail_to_scorers",
          };

    items.push({
      id: "incompatible-individual-prizes",
      severity: "error",
      title:
        incompatiblePrizes.length === 1
          ? `Prêmio "${incompatiblePrizes[0]!.label}" incompatível com a súmula`
          : `${incompatiblePrizes.length} prêmios individuais incompatíveis com a súmula`,
      description: `Os prêmios ativos no Passo 03 exigem dados não coletados pela configuração atual: ${summaryParts.join("; ")}.`,
      actions: [
        upgradeAction,
        {
          key: "fix-disable-incompatible-prizes",
          label: "Desativar prêmios incompatíveis",
          quickFix: "disable_incompatible_prizes",
        },
      ],
    });
  }

  // Regra: MAT-RPT-01 — playerRatingsMode != "off" exige full_with_cards
  if (!includesCards && config.playerRatingsMode !== "off") {
    items.push({
      id: "player-ratings-requires-full-detail",
      severity: "error",
      title: "Notas Individuais exigem registro completo",
      description:
        "Notas Individuais PES 6 (5.0–9.0) e Participação em Campo ficam disponíveis apenas em 'Completo, com cartões'.",
      actions: [
        {
          key: "fix-ratings-full",
          label: "Ativar Completo, com cartões",
          quickFix: "upgrade_detail_to_full",
        },
      ],
    });
  }

  // Regra: MAT-PRZ-01, MAT-RPT-01 (A09-01) — autoConfirmMatchingScore proibido em manual ou admin
  if (
    config.autoConfirmMatchingScore &&
    (config.approvalMode === "manual" || config.registerMode === "admin")
  ) {
    items.push({
      id: "auto-confirm-invalid-mode",
      severity: "error",
      title: "Auto-confirmação incompatível com o modo escolhido",
      description:
        "A confirmação automática de relatos concordantes só pode ficar ativa sob 'Automática por prazo' quando técnicos registram resultados.",
      actions: [
        {
          key: "jump-registration",
          label: "Ir para Registro",
          targetSection: "step4-registration",
        },
      ],
    });
  }

  // Regra: MAT-RPT-01 (A09-02) — requireScoreScreenshot proibido sob registerMode = "admin"
  if (config.registerMode === "admin" && config.requireScoreScreenshot) {
    items.push({
      id: "require-screenshot-invalid-for-admin",
      severity: "error",
      title: "Print obrigatório incompatível com registro só pelo admin",
      description:
        "Quando apenas dono e administradores registram resultados, a exigência de print dos técnicos deve ficar desligada.",
      actions: [
        {
          key: "jump-registration-screenshot",
          label: "Ir para Registro",
          targetSection: "step4-registration",
        },
      ],
    });
  }

  if (
    config.registerMode !== "admin" &&
    config.approvalMode === "auto_timed" &&
    (!Number.isInteger(config.autoApprovalHours) ||
      config.autoApprovalHours < MIN_AUTO_APPROVAL_HOURS ||
      config.autoApprovalHours > MAX_AUTO_APPROVAL_HOURS)
  ) {
    items.push({
      id: "auto-approval-hours-invalid",
      severity: "error",
      title: "Prazo de aprovação automática inválido",
      description: `Informe entre ${MIN_AUTO_APPROVAL_HOURS} e ${MAX_AUTO_APPROVAL_HOURS} horas para a janela sem conflito antes da confirmação automática.`,
      actions: [
        {
          key: "jump-approval-hours",
          label: "Corrigir horas de aprovação",
          targetSection: "step4-auto-approval-hours-block",
        },
      ],
    });
  }

  // ===========================================================================
  // BLOQUEANTES (ERROR) — 04B (PRAZOS E W.O.)
  // ===========================================================================

  // Regra: MAT-WO-01 (A07-08) — registerMode: "admin" bloqueia auto_wo e mark_not_played
  if (
    config.registerMode === "admin" &&
    (config.expireAction === "auto_wo" ||
      config.expireAction === "mark_not_played")
  ) {
    const actionLabel =
      config.expireAction === "auto_wo"
        ? "W.O. duplo automático"
        : "Não realizada";
    items.push({
      id: "expire-action-incompatible-with-admin-register",
      severity: "error",
      title: `"${actionLabel}" incompatível com Só o admin`,
      description:
        "Quando apenas dono e administradores lançam resultados, ações punitivas/zeradas na expiração prejudicariam clubes por atraso administrativo. Use 'Avisar o admin' ou 'Prorrogar uma vez'.",
      actions: [
        {
          key: "fix-notify-admin",
          label: "Mudar para Avisar o admin",
          quickFix: "set_expire_notify_admin",
        },
      ],
    });
  }

  if (
    !Number.isInteger(config.postRoundGraceHours) ||
    config.postRoundGraceHours < MIN_POST_ROUND_GRACE_HOURS ||
    config.postRoundGraceHours > MAX_POST_ROUND_GRACE_HOURS
  ) {
    items.push({
      id: "post-round-grace-invalid",
      severity: "error",
      title: "Tolerância pós-rodada inválida",
      description: `A tolerância extra após o encerramento da rodada deve ficar entre ${MIN_POST_ROUND_GRACE_HOURS} e ${MAX_POST_ROUND_GRACE_HOURS} horas.`,
      actions: [
        {
          key: "jump-grace",
          label: "Corrigir tolerância",
          targetSection: "step4-grace-hours",
        },
      ],
    });
  }

  if (
    config.expireAction === "extend_once" &&
    (!Number.isInteger(config.expireExtendHours) ||
      config.expireExtendHours < MIN_EXPIRE_EXTEND_HOURS ||
      config.expireExtendHours > MAX_EXPIRE_EXTEND_HOURS)
  ) {
    items.push({
      id: "extend-hours-invalid",
      severity: "error",
      title: "Horas de prorrogação inválidas",
      description: `Informe entre ${MIN_EXPIRE_EXTEND_HOURS} e ${MAX_EXPIRE_EXTEND_HOURS} horas para a prorrogação automática única.`,
      actions: [
        {
          key: "jump-extend",
          label: "Corrigir prorrogação",
          targetSection: "step4-expire-extend",
        },
      ],
    });
  }

  if (
    config.earlyWarningEnabled &&
    (!Number.isInteger(config.earlyWarningHours) ||
      config.earlyWarningHours < MIN_EARLY_WARNING_HOURS ||
      config.earlyWarningHours > MAX_EARLY_WARNING_HOURS)
  ) {
    items.push({
      id: "early-warning-invalid",
      severity: "error",
      title: "Antecedência do aviso inválida",
      description: `Informe entre ${MIN_EARLY_WARNING_HOURS} e ${MAX_EARLY_WARNING_HOURS} horas de antecedência para o lembrete antes do fechamento.`,
      actions: [
        {
          key: "jump-early-warning",
          label: "Corrigir aviso prévio",
          targetSection: "step4-early-warning",
        },
      ],
    });
  }

  if (
    !Number.isInteger(config.woDefaultWinnerGoals) ||
    config.woDefaultWinnerGoals < MIN_WO_WINNER_GOALS ||
    config.woDefaultWinnerGoals > MAX_WO_WINNER_GOALS
  ) {
    items.push({
      id: "wo-default-goals-invalid",
      severity: "error",
      title: "Placar padrão de W.O. inválido",
      description: `O número de gols do vencedor no placar padrão de W.O. deve ficar entre ${MIN_WO_WINNER_GOALS} e ${MAX_WO_WINNER_GOALS}.`,
      actions: [
        {
          key: "jump-wo-score",
          label: "Corrigir placar W.O.",
          targetSection: "step4-wo-score",
        },
      ],
    });
  }

  if (
    config.woFineEnabled &&
    (!Number.isInteger(config.woFineAmount) ||
      config.woFineAmount <= 0 ||
      config.woFineAmount > MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  ) {
    items.push({
      id: "wo-fine-zero",
      severity: "error",
      title: "Multa por W.O. inválida",
      description:
        "A multa por W.O. está ativada, mas o valor é inválido ou zerado. Informe um valor inteiro positivo ou desative a multa.",
      actions: [
        {
          key: "jump-wo-fine",
          label: "Corrigir multa",
          targetSection: "step4-wo-fine",
        },
      ],
    });
  }

  if (
    config.woSeasonLimitEnabled &&
    (!Number.isInteger(config.woSeasonLimitCount) ||
      config.woSeasonLimitCount < MIN_WO_SEASON_LIMIT ||
      config.woSeasonLimitCount > MAX_WO_SEASON_LIMIT)
  ) {
    items.push({
      id: "wo-season-limit-invalid",
      severity: "error",
      title: "Limite de W.O.s inválido",
      description: `Defina entre ${MIN_WO_SEASON_LIMIT} e ${MAX_WO_SEASON_LIMIT} W.O.s na temporada para acionar o alerta de decisão do admin.`,
      actions: [
        {
          key: "jump-wo-limit",
          label: "Corrigir limite de W.O.",
          targetSection: "step4-wo-limit",
        },
      ],
    });
  }

  // ===========================================================================
  // BLOQUEANTES (ERROR) — 04C (DISCIPLINA)
  // ===========================================================================

  if (
    config.yellowCardSuspensionEnabled &&
    (!Number.isInteger(config.yellowCardsThreshold) ||
      config.yellowCardsThreshold < MIN_YELLOW_CARDS_THRESHOLD ||
      config.yellowCardsThreshold > MAX_YELLOW_CARDS_THRESHOLD)
  ) {
    items.push({
      id: "yellow-threshold-invalid",
      severity: "error",
      title: "Limite de cartões amarelos inválido",
      description: `O acúmulo de cartões amarelos para suspensão deve ficar entre ${MIN_YELLOW_CARDS_THRESHOLD} e ${MAX_YELLOW_CARDS_THRESHOLD} cartões.`,
      actions: [
        {
          key: "jump-yellow-threshold",
          label: "Corrigir limite de amarelos",
          targetSection: "step4-yellow-threshold-block",
        },
      ],
    });
  }

  // Regra: MAT-DIS-01 (A09-07) — each_knockout_phase proibido sob federation_wide
  if (
    config.yellowCardSuspensionEnabled &&
    config.cardCountScope === "federation_wide" &&
    config.yellowCardResetMode === "each_knockout_phase"
  ) {
    items.push({
      id: "yellow-reset-federation-wide-knockout-invalid",
      severity: "error",
      title: "Limpeza por mata-mata incompatível com conta única",
      description:
        "Sob 'Única na federação', não existe fase eliminatória única entre ligas e copas. Escolha 'Nunca' ou 'A cada X jogos oficiais'.",
      actions: [
        {
          key: "fix-yellow-reset-never",
          label: "Mudar limpeza para Nunca",
          quickFix: "set_yellow_reset_never",
        },
        {
          key: "jump-yellow-reset",
          label: "Ir para Limpeza",
          targetSection: "step4-yellow-reset-block",
        },
      ],
    });
  }

  // Regra: MAT-DIS-01, T02-05 — teto alinhado a MAX_YELLOW_CARD_RESET_ROUNDS (62)
  if (
    config.yellowCardSuspensionEnabled &&
    config.yellowCardResetMode === "every_x_rounds" &&
    (!Number.isInteger(config.yellowCardResetRounds) ||
      config.yellowCardResetRounds < MIN_YELLOW_CARD_RESET_ROUNDS ||
      config.yellowCardResetRounds > MAX_YELLOW_CARD_RESET_ROUNDS)
  ) {
    items.push({
      id: "yellow-reset-rounds-invalid",
      severity: "error",
      title: "Ciclo de limpeza de amarelos inválido",
      description: `Informe entre ${MIN_YELLOW_CARD_RESET_ROUNDS} e ${MAX_YELLOW_CARD_RESET_ROUNDS} ${config.cardCountScope === "federation_wide" ? "jogos oficiais" : "rodadas"} para a limpeza periódica de cartões amarelos.`,
      actions: [
        {
          key: "jump-yellow-reset-rounds",
          label: "Corrigir ciclo de limpeza",
          targetSection: "step4-yellow-reset-block",
        },
      ],
    });
  }

  if (
    config.redCardSuspensionEnabled &&
    (!Number.isInteger(config.redCardSuspensionMatches) ||
      config.redCardSuspensionMatches < MIN_RED_CARD_SUSPENSION_MATCHES ||
      config.redCardSuspensionMatches > MAX_RED_CARD_SUSPENSION_MATCHES)
  ) {
    items.push({
      id: "red-suspension-invalid",
      severity: "error",
      title: "Suspensão por vermelho direto inválida",
      description: `A suspensão por cartão vermelho direto deve ficar entre ${MIN_RED_CARD_SUSPENSION_MATCHES} e ${MAX_RED_CARD_SUSPENSION_MATCHES} partidas.`,
      actions: [
        {
          key: "jump-red-matches",
          label: "Corrigir jogos de suspensão",
          targetSection: "step4-red-matches-block",
        },
      ],
    });
  }

  // ===========================================================================
  // BLOQUEANTES (ERROR) — 04D (TREINOS & EVOLUÇÃO)
  // ===========================================================================

  if (config.trainingEnabled) {
    // Regra: TRN-EVO-01 (A10-05) — Ao menos 1 de 3 categorias treináveis
    if (
      !config.trainingAllowStats &&
      !config.trainingAllowSpecialSkills &&
      !config.trainingAllowPositions
    ) {
      items.push({
        id: "training-types-empty",
        severity: "error",
        title: "Nenhum tipo de treino selecionado",
        description:
          "Com Treinos & Evolução habilitados, selecione ao menos uma categoria treinável (Stats, Estrelas Especiais ou Novas Posições).",
        actions: [
          {
            key: "fix-training-types",
            label: "Habilitar estrelas",
            quickFix: "enable_training_special_skills",
          },
        ],
      });
    }

    // Regra: TRN-EVO-01 (A10-06) — Limite de vagas preso às 6 estações físicas do CT (1..6)
    if (
      !Number.isInteger(config.trainingClubSlotLimit) ||
      config.trainingClubSlotLimit < MIN_TRAINING_CLUB_SLOTS ||
      config.trainingClubSlotLimit > MAX_TRAINING_CLUB_SLOTS
    ) {
      items.push({
        id: "training-slot-limit-invalid",
        severity: "error",
        title: "Limite de vagas de treino inválido",
        description: `O limite de atletas em treino simultâneo por clube deve ficar entre ${MIN_TRAINING_CLUB_SLOTS} e ${MAX_TRAINING_CLUB_SLOTS} (1 atleta por estação física do CT).`,
        actions: [
          {
            key: "jump-training-slots",
            label: "Corrigir vagas do CT",
            targetSection: "step4-training-slots",
          },
        ],
      });
    }

    // Regra: TRN-EVO-01 (A10-05) — maxAttributeCap em 85..99
    if (
      !Number.isInteger(config.maxAttributeCap) ||
      config.maxAttributeCap < MIN_MAX_ATTRIBUTE_CAP ||
      config.maxAttributeCap > MAX_MAX_ATTRIBUTE_CAP
    ) {
      items.push({
        id: "training-max-attribute-cap-invalid",
        severity: "error",
        title: "Teto máximo de evolução inválido",
        description: `O teto máximo de atributo evoluível (maxAttributeCap) deve ficar entre ${MIN_MAX_ATTRIBUTE_CAP} e ${MAX_MAX_ATTRIBUTE_CAP}.`,
        actions: [
          {
            key: "jump-training-cap",
            label: "Corrigir teto de evolução",
            targetSection: "step4-training-cap",
          },
        ],
      });
    }
  }

  // ===========================================================================
  // BLOQUEANTES (ERROR) — 04E (MERCADO, JANELAS, LEILÕES & EMPRÉSTIMOS)
  // ===========================================================================

  if (config.windowRegime === "fixed_windows") {
    if (config.transferWindows.length > MAX_TRANSFER_WINDOWS) {
      pushMarketError({
        id: "transfer-windows-too-many",
        severity: "error",
        title: "Limite de janelas excedido",
        description: `Cadastre no máximo ${MAX_TRANSFER_WINDOWS} janelas fixas por temporada.`,
        actions: [
          {
            key: "jump-windows-limit",
            label: "Revisar janelas",
            targetSection: "step4-transfer-windows",
          },
        ],
      });
    }

    if (config.windowTransferLimitsEnabled) {
      const incomingInvalid =
        !Number.isInteger(config.maxIncomingPerWindow) ||
        config.maxIncomingPerWindow < MIN_WINDOW_TRANSFER_LIMIT ||
        config.maxIncomingPerWindow > MAX_WINDOW_TRANSFER_LIMIT;
      const outgoingInvalid =
        !Number.isInteger(config.maxOutgoingPerWindow) ||
        config.maxOutgoingPerWindow < MIN_WINDOW_TRANSFER_LIMIT ||
        config.maxOutgoingPerWindow > MAX_WINDOW_TRANSFER_LIMIT;

      if (incomingInvalid || outgoingInvalid) {
        pushMarketError({
          id: "window-limits-out-of-range",
          severity: "error",
          title: "Limites por janela fora do intervalo",
          description: `Os limites de entradas e saídas por janela devem ficar entre ${MIN_WINDOW_TRANSFER_LIMIT} e ${MAX_WINDOW_TRANSFER_LIMIT} atletas.`,
          actions: [
            {
              key: "jump-windows-limits-range",
              label: "Ir para Janelas",
              targetSection: "step4-transfer-windows",
            },
          ],
        });
      }
    }

    // Regra: MKT-TRF-02, PLT-TIM-01 (A10-07, T02-07) — Validação granular por linha e sobreposição
    const seenIds = new Map<string, string>();
    const validDateRanges: Array<{
      id: string;
      label: string;
      start: number;
      end: number;
    }> = [];
    const validRoundRangesByComp = new Map<
      string,
      Array<{ id: string; label: string; start: number; end: number }>
    >();

    const datedCompetitionStarts = competitions
      .filter(
        (comp) =>
          comp.startTrigger === "date" &&
          isStrictUtcIsoDateTime(comp.startDateTime),
      )
      .map((comp) => Date.parse(comp.startDateTime));
    const earliestCompStartTs =
      datedCompetitionStarts.length > 0
        ? Math.min(...datedCompetitionStarts)
        : null;

    let hasOverlapError = false;
    const dateWarningWindowNames: string[] = [];

    for (let idx = 0; idx < config.transferWindows.length; idx += 1) {
      const win = config.transferWindows[idx]!;
      const winLabel = win.name.trim() || `Janela #${idx + 1}`;
      const rowWarnings: string[] = [];

      const trimmedId = win.id.trim();
      if (!trimmedId) {
        appendFieldIssue(
          windowFieldIssues,
          win.id,
          "name",
          "Identificador da janela ausente.",
        );
      } else if (seenIds.has(trimmedId)) {
        appendFieldIssue(
          windowFieldIssues,
          win.id,
          "overlap",
          "ID duplicado entre janelas cadastradas.",
        );
      } else {
        seenIds.set(trimmedId, winLabel);
      }

      if (win.name.trim().length < 2 || win.name.trim().length > 60) {
        appendFieldIssue(
          windowFieldIssues,
          win.id,
          "name",
          "Informe um nome entre 2 e 60 caracteres.",
        );
      }

      let openDateValid = false;
      let closeDateValid = false;
      let openTs = Number.NaN;
      let closeTs = Number.NaN;

      if (win.openType === "date") {
        if (
          win.openDateTime.trim() === "" ||
          !isStrictUtcIsoDateTime(win.openDateTime)
        ) {
          appendFieldIssue(
            windowFieldIssues,
            win.id,
            "open",
            "Informe uma data e hora válida de abertura.",
          );
        } else {
          openDateValid = true;
          openTs = Date.parse(win.openDateTime);
          if (openTs < nowMs - PAST_DATE_TOLERANCE_MS) {
            rowWarnings.push("A data de abertura está no passado.");
          }
        }
      } else if (win.openType === "competition_round") {
        const comp = competitionMap.get(win.openCompetitionId);
        if (!comp) {
          appendFieldIssue(
            windowFieldIssues,
            win.id,
            "open",
            win.openCompetitionId !== "none" &&
              win.openCompetitionId.trim() !== ""
              ? "A competição de abertura selecionada foi removida no Passo 02. Escolha outra competição."
              : "Selecione a competição de abertura.",
          );
        } else if (comp.roundsCount === null || comp.roundsCount < 1) {
          appendFieldIssue(
            windowFieldIssues,
            win.id,
            "open",
            `"${comp.name}" é mata-mata direto e não possui fase por rodadas.`,
          );
        } else if (
          !Number.isInteger(win.openRound) ||
          win.openRound < 1 ||
          win.openRound > comp.roundsCount
        ) {
          appendFieldIssue(
            windowFieldIssues,
            win.id,
            "open",
            `Rodada de abertura (${win.openRound}) deve ficar entre 1 e ${comp.roundsCount} (${comp.name}).`,
          );
        }
      }

      if (win.closeType === "date") {
        if (
          win.closeDateTime.trim() === "" ||
          !isStrictUtcIsoDateTime(win.closeDateTime)
        ) {
          appendFieldIssue(
            windowFieldIssues,
            win.id,
            "close",
            "Informe uma data e hora válida de fechamento.",
          );
        } else {
          closeDateValid = true;
          closeTs = Date.parse(win.closeDateTime);
          if (closeTs < nowMs - PAST_DATE_TOLERANCE_MS) {
            rowWarnings.push("A data de fechamento está no passado.");
          }
          if (
            earliestCompStartTs !== null &&
            closeTs <= earliestCompStartTs
          ) {
            rowWarnings.push(
              "A janela fecha antes da data de início agendada das competições no Passo 02.",
            );
          }
        }
      } else if (win.closeType === "competition_round") {
        const comp = competitionMap.get(win.closeCompetitionId);
        if (!comp) {
          appendFieldIssue(
            windowFieldIssues,
            win.id,
            "close",
            win.closeCompetitionId !== "none" &&
              win.closeCompetitionId.trim() !== ""
              ? "A competição de fechamento selecionada foi removida no Passo 02. Escolha outra competição."
              : "Selecione a competição de fechamento.",
          );
        } else if (comp.roundsCount === null || comp.roundsCount < 1) {
          appendFieldIssue(
            windowFieldIssues,
            win.id,
            "close",
            `"${comp.name}" é mata-mata direto e não possui fase por rodadas.`,
          );
        } else if (
          !Number.isInteger(win.closeRound) ||
          win.closeRound < 1 ||
          win.closeRound > comp.roundsCount
        ) {
          appendFieldIssue(
            windowFieldIssues,
            win.id,
            "close",
            `Rodada de fechamento (${win.closeRound}) deve ficar entre 1 e ${comp.roundsCount} (${comp.name}).`,
          );
        }
      }

      if (
        win.openType === "competition_round" &&
        win.closeType === "competition_round" &&
        win.openCompetitionId !== "none" &&
        win.openCompetitionId === win.closeCompetitionId &&
        Number.isInteger(win.openRound) &&
        Number.isInteger(win.closeRound) &&
        win.closeRound < win.openRound
      ) {
        appendFieldIssue(
          windowFieldIssues,
          win.id,
          "close",
          "A rodada de fechamento não pode ser anterior à rodada de abertura.",
        );
      }

      if (
        win.openType === "date" &&
        win.closeType === "date" &&
        openDateValid &&
        closeDateValid
      ) {
        if (closeTs <= openTs) {
          appendFieldIssue(
            windowFieldIssues,
            win.id,
            "close",
            "A data de fechamento deve ser posterior à data de abertura.",
          );
        } else {
          for (const existing of validDateRanges) {
            if (openTs <= existing.end && existing.start <= closeTs) {
              hasOverlapError = true;
              appendFieldIssue(
                windowFieldIssues,
                win.id,
                "overlap",
                `Sobrepõe o período de datas de "${existing.label}".`,
              );
              appendFieldIssue(
                windowFieldIssues,
                existing.id,
                "overlap",
                `Sobrepõe o período de datas de "${winLabel}".`,
              );
            }
          }
          validDateRanges.push({
            id: win.id,
            label: winLabel,
            start: openTs,
            end: closeTs,
          });
        }
      }

      if (
        win.openType === "competition_round" &&
        win.closeType === "competition_round" &&
        win.openCompetitionId === win.closeCompetitionId
      ) {
        const comp = competitionMap.get(win.openCompetitionId);
        if (
          comp &&
          comp.roundsCount !== null &&
          Number.isInteger(win.openRound) &&
          Number.isInteger(win.closeRound) &&
          win.openRound >= 1 &&
          win.closeRound >= win.openRound &&
          win.closeRound <= comp.roundsCount
        ) {
          const existingList = validRoundRangesByComp.get(comp.id) ?? [];
          for (const existing of existingList) {
            if (
              win.openRound <= existing.end &&
              existing.start <= win.closeRound
            ) {
              hasOverlapError = true;
              appendFieldIssue(
                windowFieldIssues,
                win.id,
                "overlap",
                `Sobrepõe as rodadas de "${existing.label}" em ${comp.name}.`,
              );
              appendFieldIssue(
                windowFieldIssues,
                existing.id,
                "overlap",
                `Sobrepõe as rodadas de "${winLabel}" em ${comp.name}.`,
              );
            }
          }
          existingList.push({
            id: win.id,
            label: winLabel,
            start: win.openRound,
            end: win.closeRound,
          });
          validRoundRangesByComp.set(comp.id, existingList);
        }
      }

      if (rowWarnings.length > 0) {
        windowRowWarnings[win.id] = rowWarnings;
        dateWarningWindowNames.push(winLabel);
      }
    }

    let windowsWithErrors = 0;
    for (const win of config.transferWindows) {
      const fieldIssues = windowFieldIssues[win.id];
      if (fieldIssues) {
        const flat = flattenFieldIssues(fieldIssues);
        if (flat.length > 0) {
          invalidWindowIds.add(win.id);
          windowRowIssues[win.id] = flat;
          windowsWithErrors += 1;
        }
      }
    }

    if (windowsWithErrors > 0) {
      pushMarketError({
        id: "transfer-windows-invalid-rows",
        severity: "error",
        title: `${windowsWithErrors} ${windowsWithErrors === 1 ? "janela com erro" : "janelas com erro"}`,
        description:
          "Revise nome, datas, competição com fase por rodadas, intervalo 1..N e ordem de abertura/fechamento na lista de janelas fixas.",
        actions: [
          {
            key: "jump-windows-table",
            label: "Corrigir janelas",
            targetSection: "step4-transfer-windows",
          },
        ],
      });
    }

    if (hasOverlapError) {
      pushMarketError({
        id: "transfer-windows-overlap",
        severity: "error",
        title: "Janelas de transferência sobrepostas",
        description:
          "Duas ou mais janelas fixas possuem intervalos de datas ou de rodadas da mesma competição que se sobrepõem.",
        actions: [
          {
            key: "jump-windows-overlap",
            label: "Ajustar sobreposição",
            targetSection: "step4-transfer-windows",
          },
        ],
      });
    }

    if (dateWarningWindowNames.length > 0) {
      items.push({
        id: "transfer-windows-date-warnings",
        severity: "warning",
        title: "Datas de janelas merecem revisão",
        description: `Verifique as datas agendadas em: ${dateWarningWindowNames.join(", ")}.`,
        actions: [
          {
            key: "jump-windows-dates",
            label: "Revisar datas",
            targetSection: "step4-transfer-windows",
          },
        ],
      });
    }
  }

  // Regras de mercado validadas em todos os regimes (alinhadas estritamente a DeployOperationsDto e Janela de Emergência nativa)
  if (
    config.directProposalsEnabled &&
    (!Number.isInteger(config.directProposalResponseHours) ||
      config.directProposalResponseHours < MIN_DIRECT_PROPOSAL_RESPONSE_HOURS ||
      config.directProposalResponseHours > MAX_DIRECT_PROPOSAL_RESPONSE_HOURS)
  ) {
    pushMarketError({
      id: "direct-proposal-hours-invalid",
      severity: "error",
      title: "Prazo de resposta de proposta inválido",
      description: `Informe entre ${MIN_DIRECT_PROPOSAL_RESPONSE_HOURS} e ${MAX_DIRECT_PROPOSAL_RESPONSE_HOURS} horas para o prazo de resposta antes da recusa automática.`,
      actions: [
        {
          key: "jump-proposals",
          label: "Ir para Propostas",
          targetSection: "step4-proposals-listing",
        },
      ],
    });
  }

  // Regra: FIN-VAL-01 (A10-03) — % OVR sem tabela OVR no Passo 03 é ERRO BLOQUEANTE
  if (missingOvrReferenceTable) {
    pushMarketError({
      id: "min-price-missing-ovr-table",
      severity: "error",
      title: "Piso % OVR bloqueado: tabela OVR desligada no Passo 03",
      description:
        "O piso mínimo usa percentual do Valor de Referência por OVR, mas essa tabela está desativada nas Finanças (Passo 03). Ative a tabela no Passo 03 ou altere o modo do piso.",
      actions: [
        {
          key: "fix-min-price-none",
          label: "Usar sem piso mínimo",
          quickFix: "set_min_price_none",
        },
        {
          key: "fix-min-price-fixed",
          label: "Usar valor fixo",
          quickFix: "set_min_price_fixed",
        },
      ],
    });
  }

  // Regra: FIN-VAL-01 (A10 Decisão #3) — Piso fixo >= 0 (0 preserva mercado livre)
  if (
    config.minTransferPriceMode === "fixed_amount" &&
    (!Number.isInteger(config.minTransferPriceFixedAmount) ||
      config.minTransferPriceFixedAmount < 0 ||
      config.minTransferPriceFixedAmount > MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  ) {
    pushMarketError({
      id: "min-transfer-price-fixed-invalid",
      severity: "error",
      title: "Valor do piso mínimo inválido",
      description:
        "Informe um valor inteiro maior ou igual a zero para o piso mínimo de transferências.",
      actions: [
        {
          key: "jump-min-price",
          label: "Corrigir piso mínimo",
          targetSection: "step4-min-transfer-price",
        },
      ],
    });
  }

  if (
    config.minTransferPriceMode === "ovr_reference_pct" &&
    (!Number.isInteger(config.minTransferPriceOvrPercent) ||
      config.minTransferPriceOvrPercent < MIN_TRANSFER_PRICE_OVR_PERCENT ||
      config.minTransferPriceOvrPercent > MAX_TRANSFER_PRICE_OVR_PERCENT)
  ) {
    pushMarketError({
      id: "min-transfer-price-pct-invalid",
      severity: "error",
      title: "Percentual do piso mínimo inválido",
      description: `Informe entre ${MIN_TRANSFER_PRICE_OVR_PERCENT}% e ${MAX_TRANSFER_PRICE_OVR_PERCENT}% sobre o valor de referência por OVR do Passo 03.`,
      actions: [
        {
          key: "jump-min-price-pct",
          label: "Corrigir percentual",
          targetSection: "step4-min-transfer-price",
        },
      ],
    });
  }

  if (
    !Number.isInteger(config.auctionDefaultDurationHours) ||
    config.auctionDefaultDurationHours < MIN_AUCTION_DURATION_HOURS ||
    config.auctionDefaultDurationHours > MAX_AUCTION_DURATION_HOURS
  ) {
    pushMarketError({
      id: "auction-duration-invalid",
      severity: "error",
      title: "Duração padrão do leilão inválida",
      description: `A duração padrão dos leilões deve ficar entre ${MIN_AUCTION_DURATION_HOURS} e ${MAX_AUCTION_DURATION_HOURS} horas.`,
      actions: [
        {
          key: "jump-auctions",
          label: "Ir para Leilões",
          targetSection: "step4-auctions-defaults",
        },
      ],
    });
  }

  if (
    config.auctionMinIncrementMode === "fixed_amount" &&
    (!Number.isInteger(config.auctionMinIncrementFixedAmount) ||
      config.auctionMinIncrementFixedAmount <= 0 ||
      config.auctionMinIncrementFixedAmount > MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
  ) {
    pushMarketError({
      id: "auction-increment-zero",
      severity: "error",
      title: "Incremento mínimo do leilão zerado",
      description:
        "Informe um incremento mínimo positivo em moeda para cada novo lance no leilão.",
      actions: [
        {
          key: "jump-auction-inc",
          label: "Corrigir incremento",
          targetSection: "step4-auctions-defaults",
        },
      ],
    });
  }

  if (
    config.auctionMinIncrementMode === "percentage" &&
    (!Number.isInteger(config.auctionMinIncrementPercent) ||
      config.auctionMinIncrementPercent < MIN_AUCTION_INCREMENT_PERCENT ||
      config.auctionMinIncrementPercent > MAX_AUCTION_INCREMENT_PERCENT)
  ) {
    pushMarketError({
      id: "auction-increment-pct-invalid",
      severity: "error",
      title: "Percentual de incremento mínimo inválido",
      description: `O incremento percentual mínimo do leilão deve ficar entre ${MIN_AUCTION_INCREMENT_PERCENT}% e ${MAX_AUCTION_INCREMENT_PERCENT}%.`,
      actions: [
        {
          key: "jump-auction-inc-pct",
          label: "Corrigir incremento",
          targetSection: "step4-auctions-defaults",
        },
      ],
    });
  }

  if (
    config.auctionAntiSnipingEnabled &&
    (!Number.isInteger(config.auctionAntiSnipingWindowMinutes) ||
      config.auctionAntiSnipingWindowMinutes <
        MIN_AUCTION_ANTI_SNIPING_MINUTES ||
      config.auctionAntiSnipingWindowMinutes >
        MAX_AUCTION_ANTI_SNIPING_MINUTES ||
      !Number.isInteger(config.auctionAntiSnipingExtensionMinutes) ||
      config.auctionAntiSnipingExtensionMinutes <
        MIN_AUCTION_ANTI_SNIPING_MINUTES ||
      config.auctionAntiSnipingExtensionMinutes >
        MAX_AUCTION_ANTI_SNIPING_MINUTES)
  ) {
    pushMarketError({
      id: "auction-antisniping-invalid",
      severity: "error",
      title: "Parâmetros de prorrogação do leilão inválidos",
      description: `A janela final e os minutos acrescentados no lance de última hora devem ficar entre ${MIN_AUCTION_ANTI_SNIPING_MINUTES} e ${MAX_AUCTION_ANTI_SNIPING_MINUTES} minutos.`,
      actions: [
        {
          key: "jump-auction-sniping",
          label: "Corrigir prorrogação",
          targetSection: "step4-auctions-defaults",
        },
      ],
    });
  }

  // Regra: MKT-LOA-01 (A10-08) — loansEnabled exige directProposalsEnabled === true
  if (config.loansEnabled && !config.directProposalsEnabled) {
    pushMarketError({
      id: "loans-require-direct-proposals",
      severity: "error",
      title: "Empréstimos exigem Propostas Diretas ativas",
      description:
        "Empréstimos entre clubes herdam prazo de resposta, contrapropostas e aprovação das Propostas Diretas (Seção 5).",
      actions: [
        {
          key: "fix-enable-direct-proposals",
          label: "Ativar Propostas Diretas",
          quickFix: "enable_direct_proposals",
        },
        {
          key: "fix-disable-loans",
          label: "Desativar Empréstimos",
          quickFix: "disable_loans",
        },
      ],
    });
  }

  if (
    config.loansEnabled &&
    (!Number.isInteger(config.loanMaxDurationRounds) ||
      config.loanMaxDurationRounds < MIN_LOAN_DURATION_ROUNDS ||
      config.loanMaxDurationRounds > MAX_LOAN_DURATION_ROUNDS)
  ) {
    pushMarketError({
      id: "loan-duration-invalid",
      severity: "error",
      title: "Duração máxima de empréstimo inválida",
      description: `A duração máxima de empréstimos deve ficar entre ${MIN_LOAN_DURATION_ROUNDS} e ${MAX_LOAN_DURATION_ROUNDS} rodadas.`,
      actions: [
        {
          key: "jump-loans",
          label: "Ir para Empréstimos",
          targetSection: "step4-loans",
        },
      ],
    });
  }

  // ===========================================================================
  // AVISOS (WARNING)
  // ===========================================================================

  // Regra: MKT-TRF-02 (A10 Decisão #2) — 0 janelas em fixed_windows é aviso gentil não-bloqueante
  if (
    config.windowRegime === "fixed_windows" &&
    config.transferWindows.length === 0
  ) {
    items.push({
      id: "fixed-windows-empty",
      severity: "warning",
      title: "Nenhuma janela fixa pré-agendada",
      description:
        "O mercado iniciará fechado até que um dono ou admin crie ou abra uma janela no painel de /market (ou você pode agendar agora).",
      actions: [
        {
          key: "fix-add-window",
          label: "Adicionar janela padrão",
          quickFix: "add_default_transfer_window",
        },
      ],
    });
  }

  // Regra: MAT-PRZ-01 (A09-13) — autoApprovalHours >= shortestRoundDurationHours
  if (
    config.registerMode !== "admin" &&
    config.approvalMode === "auto_timed" &&
    !allCompetitionsWithoutDates &&
    shortestRoundDurationHours !== null &&
    Number.isInteger(config.autoApprovalHours) &&
    config.autoApprovalHours >= shortestRoundDurationHours
  ) {
    const shortestDays = Math.round(shortestRoundDurationHours / 24);
    items.push({
      id: "auto-approval-exceeds-round",
      severity: "warning",
      title: "Aprovação automática maior ou igual à menor rodada",
      description: `A janela de ${config.autoApprovalHours}h sem conflito atinge ou supera o menor ciclo do Passo 02 (${shortestDays}d = ${shortestRoundDurationHours}h), podendo manter jogos pendentes além do fechamento da rodada.`,
      actions: [
        {
          key: "jump-auto-approval",
          label: "Ajustar prazo",
          targetSection: "step4-auto-approval-hours-block",
        },
      ],
    });
  }

  if (
    config.earlyWarningEnabled &&
    !allCompetitionsWithoutDates &&
    shortestRoundDurationHours !== null &&
    Number.isInteger(config.earlyWarningHours) &&
    config.earlyWarningHours >= shortestRoundDurationHours
  ) {
    const shortestDays = Math.round(shortestRoundDurationHours / 24);
    items.push({
      id: "early-warning-exceeds-round",
      severity: "warning",
      title: "Aviso maior ou igual à menor rodada",
      description: `O lembrete de ${config.earlyWarningHours}h antes atinge ou supera o menor ciclo configurado no Passo 02 (${shortestDays}d = ${shortestRoundDurationHours}h).`,
      actions: [
        {
          key: "jump-warning-hours",
          label: "Ajustar aviso",
          targetSection: "step4-early-warning",
        },
      ],
    });
  }

  if (
    config.yellowCardSuspensionEnabled &&
    config.cardCountScope === "per_competition" &&
    config.yellowCardResetMode === "each_knockout_phase"
  ) {
    if (!hasAnyKnockoutCompetition) {
      items.push({
        id: "yellow-reset-knockout-missing",
        severity: "warning",
        title: "Limpeza por mata-mata sem fases eliminatórias",
        description:
          "Nenhuma competição do Passo 02 possui fase de mata-mata no momento; os cartões amarelos não serão limpos durante a temporada.",
        actions: [
          {
            key: "jump-yellow-reset",
            label: "Revisar limpeza",
            targetSection: "step4-yellow-reset-block",
          },
        ],
      });
    } else if (hasAnyPurePointsLeague) {
      // Regra: MAT-DIS-01 (A09-07) — alerta explícito para ligas pontos corridos puras
      items.push({
        id: "yellow-reset-knockout-ignores-points-leagues",
        severity: "warning",
        title: "Ligas de pontos corridos não limpam por mata-mata",
        description:
          "A limpeza por fase eliminatória se aplica apenas às competições com mata-mata; nas ligas de pontos corridos puras, os amarelos acumulam até o fim da temporada.",
        actions: [
          {
            key: "jump-yellow-reset-points",
            label: "Revisar limpeza",
            targetSection: "step4-yellow-reset-block",
          },
        ],
      });
    }
  }

  // Regra: MAT-DIS-01 (A09-07, A09-13) — valida contra maxLeagueRounds e minLeagueRounds
  if (
    config.yellowCardSuspensionEnabled &&
    config.cardCountScope === "per_competition" &&
    config.yellowCardResetMode === "every_x_rounds" &&
    Number.isInteger(config.yellowCardResetRounds) &&
    config.yellowCardResetRounds >= MIN_YELLOW_CARD_RESET_ROUNDS &&
    config.yellowCardResetRounds <= MAX_YELLOW_CARD_RESET_ROUNDS
  ) {
    if (
      maxLeagueRounds !== null &&
      config.yellowCardResetRounds >= maxLeagueRounds
    ) {
      items.push({
        id: "yellow-reset-rounds-exceeds-season",
        severity: "warning",
        title: "Limpeza excede o total de rodadas",
        description: `Limpar a cada ${config.yellowCardResetRounds} rodadas é maior ou igual à maior liga da temporada (${maxLeagueRounds} rodadas), equivalendo a nunca limpar.`,
        actions: [
          {
            key: "jump-yellow-rounds",
            label: "Ajustar rodadas",
            targetSection: "step4-yellow-reset-block",
          },
        ],
      });
    } else if (
      minLeagueRounds !== null &&
      config.yellowCardResetRounds >= minLeagueRounds
    ) {
      items.push({
        id: "yellow-reset-rounds-exceeds-shortest-league",
        severity: "warning",
        title: "Limpeza inoperante em divisões mais curtas",
        description: `Limpar a cada ${config.yellowCardResetRounds} rodadas atinge ou supera a menor divisão (${minLeagueRounds} rodadas), não disparando limpeza nessa divisão.`,
        actions: [
          {
            key: "jump-yellow-rounds-short",
            label: "Ajustar rodadas",
            targetSection: "step4-yellow-reset-block",
          },
        ],
      });
    }
  }

  // Regra: MKT-LOA-01 (A10-10) — valida contra maxLeagueRounds e minLeagueRounds
  if (
    isMarketEffectivelyActive &&
    config.loansEnabled &&
    Number.isInteger(config.loanMaxDurationRounds) &&
    config.loanMaxDurationRounds >= MIN_LOAN_DURATION_ROUNDS &&
    config.loanMaxDurationRounds <= MAX_LOAN_DURATION_ROUNDS
  ) {
    if (
      maxLeagueRounds !== null &&
      config.loanMaxDurationRounds > maxLeagueRounds
    ) {
      items.push({
        id: "loan-duration-exceeds-season",
        severity: "warning",
        title: "Duração do empréstimo excede a maior liga",
        description: `O máximo de ${config.loanMaxDurationRounds} rodadas supera as ${maxLeagueRounds} rodadas da maior liga do Passo 02 (emprestados sempre retornam na virada de temporada).`,
        actions: [
          {
            key: "jump-loans-duration",
            label: "Ajustar empréstimos",
            targetSection: "step4-loans",
          },
        ],
      });
    } else if (
      minLeagueRounds !== null &&
      config.loanMaxDurationRounds > minLeagueRounds
    ) {
      items.push({
        id: "loan-duration-exceeds-shortest-league",
        severity: "warning",
        title: "Duração do empréstimo supera divisões mais curtas",
        description: `O limite de ${config.loanMaxDurationRounds} rodadas excede a menor divisão (${minLeagueRounds} rodadas); todos os emprestados retornam automaticamente ao encerrar a temporada.`,
        actions: [
          {
            key: "jump-loans-duration-short",
            label: "Ajustar empréstimos",
            targetSection: "step4-loans",
          },
        ],
      });
    }
  }

  // ===========================================================================
  // INFORMATIVOS (INFO)
  // ===========================================================================

  // Regra: CMP-PTS-01, T04-08 (D3) — Critérios por cartões ignorados como informativo (`info`)
  if (ignoredTiebreakers.length > 0) {
    const compNames = ignoredTiebreakers
      .map((entry) => entry.competitionName)
      .join(", ");
    items.push({
      id: "ignored-card-tiebreakers",
      severity: "info",
      title: "Critérios de desempate por cartões pulados automaticamente",
      description: `Sem coleta de cartões na súmula, Cartões Amarelos/Vermelhos serão pulados automaticamente no desempate em: ${compNames} (ou você pode desativá-los no Passo 02).`,
      actions: [
        {
          key: "fix-tiebreakers-full",
          label: "Ativar Completo, com cartões",
          quickFix: "upgrade_detail_to_full",
        },
      ],
    });
  }

  if (isMarketLocked) {
    items.push({
      id: "market-regime-closed",
      severity: "info",
      title: "Mercado travado durante a temporada",
      description:
        "Regime definido como Fechado: todo o mercado fica pausado durante a temporada. Dono e admins mantêm acesso à Janela de Emergência nativa em /market (com motivo em auditoria).",
    });
  }

  if (competitionsWithoutDates.length > 0) {
    const names = competitionsWithoutDates.map((c) => c.name).join(", ");
    items.push({
      id: "competitions-without-dates",
      severity: "info",
      title: allCompetitionsWithoutDates
        ? "Todas as competições operam sem datas fixas"
        : "Competições sem datas fixas",
      description: allCompetitionsWithoutDates
        ? `Todas as competições (${names}) usam 'Sem Datas' no Passo 02 — expiração automática, tolerância e aviso prévio não incidem; apenas o W.O. manual segue ativo.`
        : `${names} opera(m) no modo 'Sem Datas' no Passo 02 e não sofrerá(ão) expiração automática de prazo.`,
    });
  }

  if (competitionsWithManualDates.length > 0) {
    const names = competitionsWithManualDates.map((c) => c.name).join(", ");
    items.push({
      id: "competitions-manual-dates",
      severity: "info",
      title: "Competições com calendário manual por rodada",
      description: `${names} usa(m) datas manuais: rodadas abertas sem data de fechamento não expiram automaticamente, passando a herdar tolerância, aviso e expiração assim que o admin definir prazo em /matches.`,
    });
  }

  // Regra: MAT-WO-01 (A07-08) — Mata-mata unificado (copas + 2ª fase points_knockout)
  if (
    !allCompetitionsWithoutDates &&
    (config.expireAction === "auto_wo" ||
      config.expireAction === "mark_not_played") &&
    hasAnyKnockoutCompetition
  ) {
    items.push({
      id: "knockout-wo-admin-decides",
      severity: "info",
      title: "Regra especial em fases de mata-mata",
      description:
        "Em jogos eliminatórios (copas e Mata-Mata Final de ligas), expiração sem registro não aplica W.O. duplo nem sorteia — o dono ou admin decide quem avança.",
    });
  }

  if (config.woFineEnabled && config.woFineAmount > 0) {
    items.push({
      id: "wo-fine-ledger-note",
      severity: "info",
      title: "Multa por W.O. compulsória no ledger",
      description: `Cada W.O. debita ${formatCurrencyAmount(config.woFineAmount, symbol)} na categoria 'fine' (mesmo sob saldo negativo bloqueado), sem acumular penalidade por derrota.`,
    });
  }

  const errorCount = items.filter((item) => item.severity === "error").length;
  const warningCount = items.filter(
    (item) => item.severity === "warning",
  ).length;

  if (errorCount === 0) {
    items.unshift({
      id: "operations-ok",
      severity: "success",
      title: "Operação & Mercado Validados",
      description:
        warningCount === 0
          ? "Resultados, prazos, disciplina, treinos e todas as regras de mercado estão consistentes entre os passos."
          : `Nenhuma pendência bloqueante. Revise ${warningCount} ${warningCount === 1 ? "aviso" : "avisos"} de impacto cruzado abaixo.`,
    });
  }

  return {
    hasActiveDisciplineSuspensions,
    includesGoals,
    includesCards,
    isMarketLocked,
    isMarketEffectivelyActive,
    hasMarketErrors: marketErrorIds.size > 0,
    ignoredTiebreakers,
    incompatiblePrizes,
    hasHighestAvgRatingPrizeActive,
    missingOvrReferenceTable,
    invalidWindowIds,
    windowRowIssues,
    windowFieldIssues,
    windowRowWarnings,
    shortestRoundDurationHours,
    minLeagueRounds,
    maxLeagueRounds,
    roundBasedCompetitions,
    competitionsWithoutDates,
    competitionsWithManualDates,
    allCompetitionsWithoutDates,
    hasAnyKnockoutCompetition,
    hasAnyPurePointsLeague,
    hasAnyCup,
    errorCount,
    warningCount,
    isValid: errorCount === 0,
    items,
  };
}
