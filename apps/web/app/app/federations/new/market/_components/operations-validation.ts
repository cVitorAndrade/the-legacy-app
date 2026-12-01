import { formatCurrencyAmount } from "../../finances/_components/finances-types";
import type {
  OperationCompetitionContext,
  OperationFinancesContext,
  OperationQuickFixAction,
  OperationSectionId,
  OperationsConfig,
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

export type IgnoredStep3Prizes = {
  topScorer: boolean;
  fairPlay: boolean;
};

export type TransferWindowRowIssue = {
  windowId: string;
  reasons: string[];
};

export type OperationsValidationInput = {
  config: OperationsConfig;
  competitions: readonly OperationCompetitionContext[];
  finances: OperationFinancesContext;
};

export type OperationsValidationSummary = {
  hasActiveDisciplineSuspensions: boolean;
  includesGoals: boolean;
  includesCards: boolean;
  isMarketLocked: boolean;
  isMarketEffectivelyActive: boolean;
  hasMarketErrors: boolean;
  ignoredTiebreakers: IgnoredTiebreakerEntry[];
  ignoredPrizes: IgnoredStep3Prizes;
  missingOvrReferenceTable: boolean;
  invalidWindowIds: Set<string>;
  windowRowIssues: Record<string, string[]>;
  windowRowWarnings: Record<string, string[]>;
  shortestRoundDurationHours: number | null;
  maxLeagueRounds: number | null;
  competitionsWithoutDates: OperationCompetitionContext[];
  hasAnyKnockoutCompetition: boolean;
  hasAnyCup: boolean;
  errorCount: number;
  warningCount: number;
  isValid: boolean;
  items: OperationChecklistItem[];
};

export function validateOperationsConfig(
  input: OperationsValidationInput,
): OperationsValidationSummary {
  const { config, competitions, finances } = input;
  const items: OperationChecklistItem[] = [];
  const symbol = finances.currencySymbol.trim() || "€";

  const includesGoals = config.resultDetailLevel !== "score_only";
  const includesCards = config.resultDetailLevel === "full_with_cards";
  const hasActiveDisciplineSuspensions =
    config.yellowCardSuspensionEnabled || config.redCardSuspensionEnabled;

  const isMarketLocked = config.windowRegime === "closed";
  const isMarketEffectivelyActive =
    !isMarketLocked || config.emergencyWindowEnabled;

  const competitionMap = new Map(competitions.map((c) => [c.id, c]));

  const competitionsWithoutDates = competitions.filter(
    (comp) => comp.roundDateModel === "none",
  );

  const timedRoundDurationsHours = competitions
    .filter(
      (comp) =>
        comp.roundDateModel === "fixed" || comp.roundDateModel === "recurrent",
    )
    .map((comp) => Math.max(1, comp.roundDurationDays) * 24);

  const shortestRoundDurationHours =
    timedRoundDurationsHours.length > 0
      ? Math.min(...timedRoundDurationsHours)
      : null;

  const leagueRoundCounts = competitions
    .filter((comp) => comp.kind === "league" && comp.roundsCount !== null)
    .map((comp) => comp.roundsCount ?? 0)
    .filter((count) => count > 0);

  const maxLeagueRounds =
    leagueRoundCounts.length > 0 ? Math.max(...leagueRoundCounts) : null;

  const hasAnyKnockoutCompetition = competitions.some(
    (comp) => comp.hasKnockout,
  );
  const hasAnyCup = competitions.some((comp) => comp.kind === "cup");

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

  const ignoredPrizes: IgnoredStep3Prizes = {
    topScorer: finances.topScorerPrizeEnabled && !includesGoals,
    fairPlay: finances.fairPlayPrizeEnabled && !includesCards,
  };

  const missingOvrReferenceTable =
    isMarketEffectivelyActive &&
    config.minTransferPriceMode === "ovr_reference_pct" &&
    !finances.ovrReferenceValueEnabled;

  const invalidWindowIds = new Set<string>();
  const windowRowIssues: Record<string, string[]> = {};
  const windowRowWarnings: Record<string, string[]> = {};
  const marketErrorIds = new Set<string>();

  const pushMarketError = (item: OperationChecklistItem) => {
    marketErrorIds.add(item.id);
    items.push(item);
  };

  // --- BLOQUEANTES (ERROR) — SEÇÕES 1, 2 e 3 ---

  if (hasActiveDisciplineSuspensions && !includesCards) {
    items.push({
      id: "discipline-requires-full-detail",
      severity: "error",
      title: "Disciplina exige registro completo",
      description:
        "Há regras de suspensão por cartões ativas na seção Disciplina, mas o detalhe do registro não inclui cartões.",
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

  if (config.registerMode === "admin" && config.expireAction === "auto_wo") {
    items.push({
      id: "auto-wo-with-admin-register",
      severity: "error",
      title: "W.O. duplo automático incompatível com Só o admin",
      description:
        "Quando apenas o admin registra placares, a expiração automática por W.O. duplo puniria clubes por atraso administrativo.",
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
    config.registerMode !== "admin" &&
    config.approvalMode === "auto_timed" &&
    (!Number.isInteger(config.autoApprovalHours) ||
      config.autoApprovalHours < 1 ||
      config.autoApprovalHours > 168)
  ) {
    items.push({
      id: "auto-approval-hours-invalid",
      severity: "error",
      title: "Prazo de aprovação automática inválido",
      description:
        "Informe entre 1 e 168 horas para a janela sem conflito antes da confirmação automática.",
      actions: [
        {
          key: "jump-approval",
          label: "Ir para Aprovação",
          targetSection: "step4-approval",
        },
      ],
    });
  }

  if (
    !Number.isInteger(config.postRoundGraceHours) ||
    config.postRoundGraceHours < 0 ||
    config.postRoundGraceHours > 72
  ) {
    items.push({
      id: "post-round-grace-invalid",
      severity: "error",
      title: "Tolerância pós-rodada inválida",
      description:
        "A tolerância extra após o encerramento da rodada deve ficar entre 0 e 72 horas.",
      actions: [
        {
          key: "jump-deadlines",
          label: "Ir para Prazos e W.O.",
          targetSection: "step4-deadlines-wo",
        },
      ],
    });
  }

  if (
    config.expireAction === "extend_once" &&
    (!Number.isInteger(config.expireExtendHours) ||
      config.expireExtendHours < 1 ||
      config.expireExtendHours > 168)
  ) {
    items.push({
      id: "extend-hours-invalid",
      severity: "error",
      title: "Horas de prorrogação inválidas",
      description:
        "Informe entre 1 e 168 horas para a prorrogação automática única.",
      actions: [
        {
          key: "jump-extend",
          label: "Ir para Prazos e W.O.",
          targetSection: "step4-deadlines-wo",
        },
      ],
    });
  }

  if (
    config.earlyWarningEnabled &&
    (!Number.isInteger(config.earlyWarningHours) ||
      config.earlyWarningHours < 1 ||
      config.earlyWarningHours > 168)
  ) {
    items.push({
      id: "early-warning-invalid",
      severity: "error",
      title: "Antecedência do aviso inválida",
      description:
        "Informe entre 1 e 168 horas de antecedência para o lembrete antes do fechamento.",
      actions: [
        {
          key: "jump-early-warning",
          label: "Ir para Prazos e W.O.",
          targetSection: "step4-deadlines-wo",
        },
      ],
    });
  }

  if (
    !Number.isInteger(config.woDefaultWinnerGoals) ||
    config.woDefaultWinnerGoals < 1 ||
    config.woDefaultWinnerGoals > 10
  ) {
    items.push({
      id: "wo-default-goals-invalid",
      severity: "error",
      title: "Placar padrão de W.O. inválido",
      description:
        "O número de gols do vencedor no placar padrão de W.O. deve ficar entre 1 e 10.",
      actions: [
        {
          key: "jump-wo-score",
          label: "Ir para Prazos e W.O.",
          targetSection: "step4-deadlines-wo",
        },
      ],
    });
  }

  if (
    config.woFineEnabled &&
    (!Number.isInteger(config.woFineAmount) || config.woFineAmount <= 0)
  ) {
    items.push({
      id: "wo-fine-zero",
      severity: "error",
      title: "Multa por W.O. sem valor",
      description:
        "A multa por W.O. está ativada, mas o valor está zerado. Informe um valor positivo ou desative a multa.",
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
      config.woSeasonLimitCount < 1 ||
      config.woSeasonLimitCount > 20)
  ) {
    items.push({
      id: "wo-season-limit-invalid",
      severity: "error",
      title: "Limite de W.O.s inválido",
      description:
        "Defina entre 1 e 20 W.O.s na temporada para acionar o alerta de decisão do admin.",
      actions: [
        {
          key: "jump-wo-limit",
          label: "Ir para Prazos e W.O.",
          targetSection: "step4-wo-fine",
        },
      ],
    });
  }

  if (
    config.yellowCardSuspensionEnabled &&
    (!Number.isInteger(config.yellowCardsThreshold) ||
      config.yellowCardsThreshold < 2 ||
      config.yellowCardsThreshold > 10)
  ) {
    items.push({
      id: "yellow-threshold-invalid",
      severity: "error",
      title: "Limite de cartões amarelos inválido",
      description:
        "O acúmulo de cartões amarelos para suspensão deve ficar entre 2 e 10 cartões.",
      actions: [
        {
          key: "jump-yellows",
          label: "Ir para Disciplina",
          targetSection: "step4-yellow-cards",
        },
      ],
    });
  }

  if (
    config.yellowCardSuspensionEnabled &&
    config.yellowCardResetMode === "every_x_rounds" &&
    (!Number.isInteger(config.yellowCardResetRounds) ||
      config.yellowCardResetRounds < 1 ||
      config.yellowCardResetRounds > 60)
  ) {
    items.push({
      id: "yellow-reset-rounds-invalid",
      severity: "error",
      title: "Ciclo de limpeza de amarelos inválido",
      description:
        "Informe entre 1 e 60 rodadas para a limpeza periódica de cartões amarelos.",
      actions: [
        {
          key: "jump-yellows-reset",
          label: "Ir para Disciplina",
          targetSection: "step4-yellow-cards",
        },
      ],
    });
  }

  if (
    config.redCardSuspensionEnabled &&
    (!Number.isInteger(config.redCardSuspensionMatches) ||
      config.redCardSuspensionMatches < 1 ||
      config.redCardSuspensionMatches > 10)
  ) {
    items.push({
      id: "red-suspension-invalid",
      severity: "error",
      title: "Suspensão por vermelho direto inválida",
      description:
        "A suspensão por cartão vermelho direto deve ficar entre 1 e 10 partidas.",
      actions: [
        {
          key: "jump-reds",
          label: "Ir para Disciplina",
          targetSection: "step4-red-cards",
        },
      ],
    });
  }

  // --- BLOQUEANTES (ERROR) — SEÇÃO 4 (TREINOS) ---

  if (config.trainingEnabled) {
    if (!config.trainingAllowStats && !config.trainingAllowSpecialSkills) {
      items.push({
        id: "training-types-empty",
        severity: "error",
        title: "Nenhum tipo de treino selecionado",
        description:
          "Com treinos habilitados, selecione ao menos uma categoria treinável (Habilidades com stats e/ou Habilidades especiais).",
        actions: [
          {
            key: "fix-training-types",
            label: "Habilitar estrelas",
            quickFix: "enable_training_special_skills",
          },
        ],
      });
    }

    if (
      config.trainingClubSlotLimit !== null &&
      (!Number.isInteger(config.trainingClubSlotLimit) ||
        config.trainingClubSlotLimit < 1 ||
        config.trainingClubSlotLimit > 32)
    ) {
      items.push({
        id: "training-slot-limit-invalid",
        severity: "error",
        title: "Limite de vagas de treino inválido",
        description:
          "O limite de treinos simultâneos por clube deve ficar entre 1 e 32 (ou em branco para sem limite).",
        actions: [
          {
            key: "jump-training-slots",
            label: "Ir para Treinos",
            targetSection: "step4-training",
          },
        ],
      });
    }
  }

  // --- BLOQUEANTES (ERROR) — SEÇÕES 5, 6, 7 e 8 (MERCADO) ---

  if (config.windowRegime === "fixed_windows") {
    if (config.transferWindows.length === 0) {
      pushMarketError({
        id: "fixed-windows-empty",
        severity: "error",
        title: "Nenhuma janela fixa cadastrada",
        description:
          "No regime 'Janelas fixas', cadastre pelo menos uma janela de transferências.",
        actions: [
          {
            key: "fix-add-window",
            label: "Adicionar janela padrão",
            quickFix: "add_default_transfer_window",
          },
        ],
      });
    }

    if (
      !config.windowAppliesToDirectProposals &&
      !config.windowAppliesToAuctions
    ) {
      pushMarketError({
        id: "window-scope-empty",
        severity: "error",
        title: "Escopo da janela sem nenhuma operação",
        description:
          "Selecione pelo menos uma operação controlada pela janela (Propostas entre clubes e/ou Leilões).",
        actions: [
          {
            key: "fix-window-scope",
            label: "Aplicar em Propostas",
            quickFix: "enable_window_proposals_scope",
          },
        ],
      });
    }

    if (config.windowTransferLimitsEnabled) {
      const incomingInvalid =
        !Number.isInteger(config.maxIncomingPerWindow) ||
        config.maxIncomingPerWindow < 0 ||
        config.maxIncomingPerWindow > 32;
      const outgoingInvalid =
        !Number.isInteger(config.maxOutgoingPerWindow) ||
        config.maxOutgoingPerWindow < 0 ||
        config.maxOutgoingPerWindow > 32;

      if (incomingInvalid || outgoingInvalid) {
        pushMarketError({
          id: "window-limits-out-of-range",
          severity: "error",
          title: "Limites por janela fora do intervalo",
          description:
            "Os limites de entradas e saídas por janela devem ficar entre 0 e 32 atletas.",
          actions: [
            {
              key: "jump-windows-limits-range",
              label: "Ir para Janelas",
              targetSection: "step4-transfer-windows",
            },
          ],
        });
      } else if (
        config.maxIncomingPerWindow <= 0 &&
        config.maxOutgoingPerWindow <= 0
      ) {
        pushMarketError({
          id: "window-limits-both-zero",
          severity: "error",
          title: "Limites por janela zerados",
          description:
            "Defina pelo menos um limite maior que zero (entradas ou saídas) ou desative os limites por janela.",
          actions: [
            {
              key: "jump-windows-limits",
              label: "Ir para Janelas",
              targetSection: "step4-transfer-windows",
            },
          ],
        });
      }
    }

    let windowsWithErrors = 0;
    for (const win of config.transferWindows) {
      const reasons: string[] = [];

      if (win.name.trim().length < 2) {
        reasons.push("Informe um nome com ao menos 2 caracteres.");
      }

      if (win.openType === "date") {
        if (
          win.openDateTime.trim() === "" ||
          Number.isNaN(Date.parse(win.openDateTime))
        ) {
          reasons.push("Informe uma data e hora válida de abertura.");
        }
      } else if (win.openType === "competition_round") {
        const comp = competitionMap.get(win.openCompetitionId);
        if (!comp) {
          reasons.push("Selecione a competição de abertura.");
        } else if (!Number.isInteger(win.openRound) || win.openRound < 1) {
          reasons.push("Rodada de abertura inválida.");
        }
      }

      if (win.closeType === "date") {
        if (
          win.closeDateTime.trim() === "" ||
          Number.isNaN(Date.parse(win.closeDateTime))
        ) {
          reasons.push("Informe uma data e hora válida de fechamento.");
        }
      } else if (win.closeType === "competition_round") {
        const comp = competitionMap.get(win.closeCompetitionId);
        if (!comp) {
          reasons.push("Selecione a competição de fechamento.");
        } else if (!Number.isInteger(win.closeRound) || win.closeRound < 1) {
          reasons.push("Rodada de fechamento inválida.");
        }
      }

      if (
        win.openType === "competition_round" &&
        win.closeType === "competition_round" &&
        win.openCompetitionId !== "none" &&
        win.openCompetitionId === win.closeCompetitionId &&
        win.closeRound < win.openRound
      ) {
        reasons.push(
          "A rodada de fechamento não pode ser anterior à rodada de abertura.",
        );
      }

      if (
        win.openType === "date" &&
        win.closeType === "date" &&
        win.openDateTime.trim() !== "" &&
        win.closeDateTime.trim() !== ""
      ) {
        const openTs = Date.parse(win.openDateTime);
        const closeTs = Date.parse(win.closeDateTime);
        if (!Number.isNaN(openTs) && !Number.isNaN(closeTs) && closeTs <= openTs) {
          reasons.push(
            "A data de fechamento deve ser posterior à data de abertura.",
          );
        }
      }

      if (reasons.length > 0) {
        invalidWindowIds.add(win.id);
        windowRowIssues[win.id] = reasons;
        windowsWithErrors += 1;
      }
    }

    if (windowsWithErrors > 0) {
      pushMarketError({
        id: "transfer-windows-invalid-rows",
        severity: "error",
        title: `${windowsWithErrors} ${windowsWithErrors === 1 ? "janela com erro" : "janelas com erro"}`,
        description:
          "Revise nome, datas, competição de referência e ordem de abertura/fechamento na tabela de janelas fixas.",
        actions: [
          {
            key: "jump-windows-table",
            label: "Corrigir janelas",
            targetSection: "step4-transfer-windows",
          },
        ],
      });
    }
  }

  if (isMarketEffectivelyActive) {
    if (
      config.directProposalsEnabled &&
      (!Number.isInteger(config.directProposalResponseHours) ||
        config.directProposalResponseHours < 1 ||
        config.directProposalResponseHours > 168)
    ) {
      pushMarketError({
        id: "direct-proposal-hours-invalid",
        severity: "error",
        title: "Prazo de resposta de proposta inválido",
        description:
          "Informe entre 1 e 168 horas para o prazo de resposta antes da recusa automática.",
        actions: [
          {
            key: "jump-proposals",
            label: "Ir para Propostas",
            targetSection: "step4-proposals-listing",
          },
        ],
      });
    }

    if (
      config.minTransferPriceMode === "fixed_amount" &&
      (!Number.isInteger(config.minTransferPriceFixedAmount) ||
        config.minTransferPriceFixedAmount <= 0)
    ) {
      pushMarketError({
        id: "min-transfer-price-zero",
        severity: "error",
        title: "Piso mínimo de transferência zerado",
        description:
          "Informe um valor positivo para o piso mínimo de listagens e vendas diretas ou escolha 'Sem piso mínimo'.",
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
      (!Number.isInteger(config.minTransferPriceOvrPct) ||
        config.minTransferPriceOvrPct < 10 ||
        config.minTransferPriceOvrPct > 200)
    ) {
      pushMarketError({
        id: "min-transfer-price-pct-invalid",
        severity: "error",
        title: "Percentual do piso mínimo inválido",
        description:
          "Informe entre 10% e 200% sobre o valor de referência por OVR do Passo 03.",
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
      config.auctionDefaultDurationHours < 1 ||
      config.auctionDefaultDurationHours > 168
    ) {
      pushMarketError({
        id: "auction-duration-invalid",
        severity: "error",
        title: "Duração padrão do leilão inválida",
        description:
          "A duração padrão dos leilões deve ficar entre 1 e 168 horas.",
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
        config.auctionMinIncrementFixedAmount <= 0)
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
      (!Number.isInteger(config.auctionMinIncrementPct) ||
        config.auctionMinIncrementPct < 1 ||
        config.auctionMinIncrementPct > 50)
    ) {
      pushMarketError({
        id: "auction-increment-pct-invalid",
        severity: "error",
        title: "Percentual de incremento mínimo inválido",
        description:
          "O incremento percentual mínimo do leilão deve ficar entre 1% e 50%.",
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
        config.auctionAntiSnipingWindowMinutes < 1 ||
        config.auctionAntiSnipingWindowMinutes > 60 ||
        !Number.isInteger(config.auctionAntiSnipingExtensionMinutes) ||
        config.auctionAntiSnipingExtensionMinutes < 1 ||
        config.auctionAntiSnipingExtensionMinutes > 60)
    ) {
      pushMarketError({
        id: "auction-antisniping-invalid",
        severity: "error",
        title: "Parâmetros de prorrogação do leilão inválidos",
        description:
          "A janela final e os minutos acrescentados no lance de última hora devem ficar entre 1 e 60 minutos.",
        actions: [
          {
            key: "jump-auction-sniping",
            label: "Corrigir prorrogação",
            targetSection: "step4-auctions-defaults",
          },
        ],
      });
    }

    if (
      config.loansEnabled &&
      (!Number.isInteger(config.loanMaxDurationRounds) ||
        config.loanMaxDurationRounds < 1 ||
        config.loanMaxDurationRounds > 62)
    ) {
      pushMarketError({
        id: "loan-duration-invalid",
        severity: "error",
        title: "Duração máxima de empréstimo inválida",
        description:
          "A duração máxima de empréstimos deve ficar entre 1 e 62 rodadas.",
        actions: [
          {
            key: "jump-loans",
            label: "Ir para Empréstimos",
            targetSection: "step4-loans-clause",
          },
        ],
      });
    }
  }

  // --- AVISOS (WARNING) ---

  if (ignoredTiebreakers.length > 0) {
    const compNames = ignoredTiebreakers
      .map((entry) => entry.competitionName)
      .join(", ");
    items.push({
      id: "ignored-card-tiebreakers",
      severity: "warning",
      title: "Critérios de desempate por cartões ignorados",
      description: `Com o detalhe atual, os critérios de Cartões Amarelos/Vermelhos serão pulados automaticamente em: ${compNames}. A ordem configurada no Passo 02 permanece preservada.`,
      actions: [
        {
          key: "fix-tiebreakers-full",
          label: "Ativar Completo, com cartões",
          quickFix: "upgrade_detail_to_full",
        },
      ],
    });
  }

  if (ignoredPrizes.topScorer) {
    items.push({
      id: "ignored-topscorer-prize",
      severity: "warning",
      title: "Prêmio de Artilheiro (Passo 03) sem dados",
      description:
        "Você ativou o prêmio de Artilheiro nas Finanças, mas 'Só placar' não coleta autores de gols.",
      actions: [
        {
          key: "fix-topscorer-goals",
          label: "Ativar Placar + Gols",
          quickFix: "upgrade_detail_to_goals",
        },
      ],
    });
  }

  if (ignoredPrizes.fairPlay) {
    items.push({
      id: "ignored-fairplay-prize",
      severity: "warning",
      title: "Prêmio Fair Play (Passo 03) sem dados",
      description:
        "Você ativou o prêmio Fair Play nas Finanças, mas o registro atual não coleta cartões.",
      actions: [
        {
          key: "fix-fairplay-full",
          label: "Ativar Completo, com cartões",
          quickFix: "upgrade_detail_to_full",
        },
      ],
    });
  }

  if (missingOvrReferenceTable) {
    items.push({
      id: "min-price-missing-ovr-table",
      severity: "warning",
      title: "Tabela de valor por OVR desativada no Passo 03",
      description:
        "O piso mínimo usa percentual do valor de referência (OVR), mas essa tabela está desligada nas Finanças (Passo 03). Ative-a no Passo 03 ou troque para valor fixo.",
      actions: [
        {
          key: "jump-min-price-ovr",
          label: "Revisar piso mínimo",
          targetSection: "step4-min-transfer-price",
        },
      ],
    });
  }

  if (
    config.earlyWarningEnabled &&
    shortestRoundDurationHours !== null &&
    config.earlyWarningHours >= shortestRoundDurationHours
  ) {
    const shortestDays = Math.round(shortestRoundDurationHours / 24);
    items.push({
      id: "early-warning-exceeds-round",
      severity: "warning",
      title: "Aviso maior ou igual à menor rodada",
      description: `O lembrete de ${config.earlyWarningHours}h antes atinge ou supera a menor duração de ciclo configurada no Passo 02 (${shortestDays}d = ${shortestRoundDurationHours}h).`,
      actions: [
        {
          key: "jump-warning-hours",
          label: "Ajustar aviso",
          targetSection: "step4-deadlines-wo",
        },
      ],
    });
  }

  if (
    config.yellowCardSuspensionEnabled &&
    config.yellowCardResetMode === "each_knockout_phase" &&
    !hasAnyKnockoutCompetition
  ) {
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
          targetSection: "step4-yellow-cards",
        },
      ],
    });
  }

  if (
    config.yellowCardSuspensionEnabled &&
    config.yellowCardResetMode === "every_x_rounds" &&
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
          targetSection: "step4-yellow-cards",
        },
      ],
    });
  }

  if (
    isMarketEffectivelyActive &&
    config.loansEnabled &&
    maxLeagueRounds !== null &&
    config.loanMaxDurationRounds > maxLeagueRounds
  ) {
    items.push({
      id: "loan-duration-exceeds-season",
      severity: "warning",
      title: "Duração do empréstimo excede a maior liga",
      description: `O máximo de ${config.loanMaxDurationRounds} rodadas supera as ${maxLeagueRounds} rodadas da maior liga configurada no Passo 02.`,
      actions: [
        {
          key: "jump-loans-duration",
          label: "Ajustar empréstimos",
          targetSection: "step4-loans-clause",
        },
      ],
    });
  }

  if (config.windowRegime === "fixed_windows") {
    const outOfBoundsNames: string[] = [];

    for (const win of config.transferWindows) {
      const warnings: string[] = [];
      const openComp =
        win.openType === "competition_round"
          ? competitionMap.get(win.openCompetitionId)
          : undefined;
      const closeComp =
        win.closeType === "competition_round"
          ? competitionMap.get(win.closeCompetitionId)
          : undefined;

      if (
        openComp?.roundsCount !== null &&
        openComp?.roundsCount !== undefined &&
        win.openRound > openComp.roundsCount
      ) {
        warnings.push(
          `Abertura (rod. ${win.openRound}) excede as ${openComp.roundsCount} rodadas de ${openComp.name}.`,
        );
      }

      if (
        closeComp?.roundsCount !== null &&
        closeComp?.roundsCount !== undefined &&
        win.closeRound > closeComp.roundsCount
      ) {
        warnings.push(
          `Fechamento (rod. ${win.closeRound}) excede as ${closeComp.roundsCount} rodadas de ${closeComp.name}.`,
        );
      }

      if (warnings.length > 0) {
        windowRowWarnings[win.id] = warnings;
        outOfBoundsNames.push(win.name.trim() || "Janela sem nome");
      }
    }

    if (outOfBoundsNames.length > 0) {
      items.push({
        id: "window-round-exceeds-league",
        severity: "warning",
        title: "Janela aponta para rodada acima do calendário",
        description: `As janelas a seguir configuram rodada maior do que o total da liga selecionada: ${outOfBoundsNames.join(", ")}.`,
        actions: [
          {
            key: "jump-windows-bounds",
            label: "Revisar janelas",
            targetSection: "step4-transfer-windows",
          },
        ],
      });
    }
  }

  // --- INFORMATIVOS (INFO) ---

  if (isMarketLocked) {
    items.push({
      id: "market-regime-closed",
      severity: "info",
      title: "Mercado travado durante a temporada",
      description: config.emergencyWindowEnabled
        ? "Regime definido como Fechado: todo o mercado fica bloqueado, exceto se o admin abrir uma janela de emergência."
        : "Regime definido como Fechado: propostas, leilões, empréstimos e cláusulas permanecem bloqueados durante toda a temporada.",
    });
  }

  if (competitionsWithoutDates.length > 0) {
    const names = competitionsWithoutDates.map((c) => c.name).join(", ");
    items.push({
      id: "competitions-without-dates",
      severity: "info",
      title: "Competições sem calendário fixo",
      description: `${names} opera(m) no modo 'Sem Datas' no Passo 02 e não sofrerá(ão) expiração automática de prazo.`,
    });
  }

  if (
    (config.expireAction === "auto_wo" ||
      config.expireAction === "mark_not_played") &&
    hasAnyCup
  ) {
    items.push({
      id: "cup-wo-admin-decides",
      severity: "info",
      title: "Regra especial em mata-mata de Copa",
      description:
        "Quando nenhum dos dois registra no mata-mata de uma copa, o sistema não soma zero nem sorteia — o admin decide qual clube avança.",
    });
  }

  if (config.woFineEnabled && config.woFineAmount > 0) {
    items.push({
      id: "wo-fine-ledger-note",
      severity: "info",
      title: "Multa por W.O. no ledger",
      description: `Cada W.O. (unilateral ou duplo) debita ${formatCurrencyAmount(config.woFineAmount, symbol)} como lançamento de penalidade.`,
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
    ignoredPrizes,
    missingOvrReferenceTable,
    invalidWindowIds,
    windowRowIssues,
    windowRowWarnings,
    shortestRoundDurationHours,
    maxLeagueRounds,
    competitionsWithoutDates,
    hasAnyKnockoutCompetition,
    hasAnyCup,
    errorCount,
    warningCount,
    isValid: errorCount === 0,
    items,
  };
}
