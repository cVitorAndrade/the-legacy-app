"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarRange,
  ClipboardCheck,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@repo/ui/components/ui/card";
import { cn } from "@repo/ui/lib/utils";
import { ValidationAlertCard } from "../../../../../../components/validation-alert-card";
import { WIZARD_ROUTES } from "../../_shared/wizard-steps";
import { formatCompactCurrencyAmount } from "../../finances/_components/finances-types";
import {
  APPROVAL_MODE_LABELS,
  AUCTION_OPENER_LABELS,
  CARD_COUNT_SCOPE_LABELS,
  CONFLICT_RESOLVER_LABELS,
  EXPIRE_ACTION_LABELS,
  PLAYER_RATINGS_MODE_LABELS,
  REGISTER_MODE_LABELS,
  RESULT_DETAIL_LABELS,
  TRAINING_MULTIPLIER_LABELS,
  WINDOW_REGIME_LABELS,
  YELLOW_RESET_MODE_LABELS,
  type OperationFinancesContext,
  type OperationQuickFixAction,
  type OperationSectionId,
  type OperationsConfig,
} from "./operations-types";
import type {
  OperationChecklistItem,
  OperationsValidationSummary,
} from "./operations-validation";

interface OperationsSummarySidebarProps {
  config: OperationsConfig;
  finances: OperationFinancesContext;
  validation: OperationsValidationSummary;
  draftSaved: boolean;
  submitError: string | null;
  onJumpToSection: (sectionId: OperationSectionId) => void;
  onApplyQuickFix: (fix: OperationQuickFixAction) => void;
  onSave: () => void;
}

const SEVERITY_PRIORITY: Record<OperationChecklistItem["severity"], number> = {
  error: 0,
  warning: 1,
  success: 2,
  info: 3,
};

export function OperationsSummarySidebar({
  config,
  finances,
  validation,
  draftSaved,
  submitError,
  onJumpToSection,
  onApplyQuickFix,
  onSave,
}: OperationsSummarySidebarProps) {
  const symbol = finances.currencySymbol.trim() || "€";
  const sortedItems = [...validation.items].sort(
    (a, b) => SEVERITY_PRIORITY[a.severity] - SEVERITY_PRIORITY[b.severity],
  );

  const registerKpi =
    config.registerMode === "any"
      ? "2 Lados"
      : config.registerMode === "winner"
        ? "Vencedor"
        : "Admin";

  const disciplineKpi = validation.hasActiveDisciplineSuspensions
    ? `${config.yellowCardSuspensionEnabled ? `${config.yellowCardsThreshold}CA` : "—"} / ${config.redCardSuspensionEnabled ? `${config.redCardSuspensionMatches}J CV` : "—"}`
    : "Off";

  const marketKpi =
    config.windowRegime === "always_open"
      ? "Aberto"
      : config.windowRegime === "closed"
        ? "Fechado"
        : `${config.transferWindows.length} ${config.transferWindows.length === 1 ? "Janela" : "Janelas"}`;

  const yellowResetSummary =
    config.yellowCardResetMode === "every_x_rounds"
      ? config.cardCountScope === "federation_wide"
        ? `A cada ${config.yellowCardResetRounds} ${config.yellowCardResetRounds === 1 ? "jogo" : "jogos"}`
        : `A cada ${config.yellowCardResetRounds} ${config.yellowCardResetRounds === 1 ? "rodada" : "rodadas"}`
      : YELLOW_RESET_MODE_LABELS[config.yellowCardResetMode];

  // Regra: A09-14 — Explicitar "Apenas registro (sem suspensões)" quando inclui cartões sem suspensões
  const cardsSummary = !validation.includesCards
    ? validation.hasActiveDisciplineSuspensions
      ? "Conflito com súmula"
      : "Não coletados"
    : !validation.hasActiveDisciplineSuspensions
      ? "Apenas registro (sem suspensões)"
      : `${CARD_COUNT_SCOPE_LABELS[config.cardCountScope]}${config.yellowCardSuspensionEnabled ? ` • ${yellowResetSummary}` : ""}`;

  // Regra: A07-10 — Detalhar tolerância, aviso prévio, multa e limite de W.O. na Sidebar
  const deadlinesSummary = validation.allCompetitionsWithoutDates
    ? "Sem datas fixas"
    : `Tol. +${config.postRoundGraceHours}h • ${
        config.earlyWarningEnabled
          ? `Aviso ${config.earlyWarningHours}h antes`
          : "Sem aviso"
      }`;

  const woDetailsParts: string[] = [`${config.woDefaultWinnerGoals}×0`];
  if (config.woFineEnabled && config.woFineAmount > 0) {
    woDetailsParts.push(
      `Multa ${formatCompactCurrencyAmount(config.woFineAmount, symbol)}`,
    );
  }
  if (config.woSeasonLimitEnabled) {
    woDetailsParts.push(`Alerta ${config.woSeasonLimitCount} W.O.`);
  }

  const expireSummary = validation.allCompetitionsWithoutDates
    ? woDetailsParts.join(" • ")
    : `${
        config.expireAction === "extend_once"
          ? `Prorroga +${config.expireExtendHours}h`
          : EXPIRE_ACTION_LABELS[config.expireAction]
      } • ${woDetailsParts.join(" • ")}`;

  const detailSummary = [
    RESULT_DETAIL_LABELS[config.resultDetailLevel],
    config.resultDetailLevel === "full_with_cards"
      ? `Notas: ${PLAYER_RATINGS_MODE_LABELS[config.playerRatingsMode]}`
      : null,
    config.technicalStatsEnabled ? "Layer 2" : null,
  ]
    .filter(Boolean)
    .join(" • ");

  // Regra: A10-14 — Enriquecer resumo de Treinos com categorias ativas, vagas, teto e envelhecimento
  const activeTrainingCategories = [
    config.trainingAllowStats ? "Stats" : null,
    config.trainingAllowSpecialSkills ? "Estrelas" : null,
    config.trainingAllowPositions ? "Posições" : null,
  ].filter(Boolean);

  const trainingSummary = !config.trainingEnabled
    ? "Estático (Desligado)"
    : `${activeTrainingCategories.length > 0 ? activeTrainingCategories.join("/") : "Nenhuma"} • ${TRAINING_MULTIPLIER_LABELS[config.trainingDurationMultiplier]} • ${config.trainingClubSlotLimit} est. • Cap ${config.maxAttributeCap}`;

  const minPriceSummary =
    config.minTransferPriceMode === "none"
      ? "Livre"
      : config.minTransferPriceMode === "fixed_amount"
        ? config.minTransferPriceFixedAmount === 0
          ? "Livre (0)"
          : `≥ ${formatCompactCurrencyAmount(config.minTransferPriceFixedAmount, symbol)}`
        : `≥ ${config.minTransferPriceOvrPercent}% OVR`;

  const auctionSummary = `${config.auctionDefaultDurationHours}h • ${
    config.auctionMinIncrementMode === "fixed_amount"
      ? `+${formatCompactCurrencyAmount(config.auctionMinIncrementFixedAmount, symbol)}`
      : `+${config.auctionMinIncrementPercent}%`
  }${config.auctionAntiSnipingEnabled ? ` • +${config.auctionAntiSnipingExtensionMinutes}m` : ""}`;

  const loansSummary = !config.directProposalsEnabled
    ? "Requer Propostas"
    : config.loansEnabled
      ? `Ativo (≤${config.loanMaxDurationRounds}r${config.loanOriginCanRecall ? ", recall" : ""})`
      : "Desativado";

  return (
    <aside
      aria-label="Painel operacional e de mercado"
      className="w-full xl:h-screen flex flex-col shrink-0 xl:sticky xl:top-0"
    >
      <Card className="w-full h-full flex flex-col shrink-0 overflow-hidden bg-bento-card border border-border shadow-2xl rounded-xl">
        <CardHeader className="border-b border-border/50 bg-card/30 p-4 flex flex-col gap-4 shrink-0">
          <div className="flex justify-between items-center gap-2">
            <div>
              <h2 className="font-heading font-black text-xl tracking-tight uppercase text-foreground leading-none">
                Painel Operacional
              </h2>
              <p className="mt-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums">
                {validation.isValid
                  ? validation.warningCount > 0
                    ? `${validation.warningCount} ${validation.warningCount === 1 ? "aviso" : "avisos"}`
                    : "Regras consistentes"
                  : `${validation.errorCount} ${validation.errorCount === 1 ? "bloqueante" : "bloqueantes"}`}
              </p>
            </div>
            <ShieldCheck
              aria-hidden="true"
              className={cn(
                "w-6 h-6 transition-colors shrink-0",
                validation.isValid
                  ? validation.warningCount > 0
                    ? "text-quaternary"
                    : "text-primary"
                  : "text-destructive",
              )}
            />
          </div>

          {/* 3 KPIs principais */}
          <div className="grid grid-cols-3 bg-card border border-border rounded-md overflow-hidden text-center divide-x divide-border shadow-sm tabular-nums">
            <div className="px-2 py-2 bg-background/50 flex flex-col items-center justify-center">
              <div className="text-[9px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1 mb-0.5">
                <ClipboardCheck className="w-3 h-3" aria-hidden="true" />
                Registro
              </div>
              <div className="text-sm font-heading font-black text-primary truncate max-w-full">
                {registerKpi}
              </div>
            </div>

            <div
              className={cn(
                "px-2 py-2 flex flex-col items-center justify-center border-b-2 transition-colors",
                validation.hasActiveDisciplineSuspensions &&
                  !validation.includesCards
                  ? "border-destructive bg-destructive/5"
                  : validation.hasActiveDisciplineSuspensions
                    ? "border-primary bg-primary/5"
                    : "border-border bg-background/50",
              )}
            >
              <div className="text-[9px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1 mb-0.5">
                <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                Disciplina
              </div>
              <div
                className={cn(
                  "text-sm font-heading font-black truncate max-w-full",
                  validation.hasActiveDisciplineSuspensions &&
                    !validation.includesCards
                    ? "text-destructive"
                    : validation.hasActiveDisciplineSuspensions
                      ? "text-primary"
                      : "text-muted-foreground",
                )}
              >
                {disciplineKpi}
              </div>
            </div>

            <div
              className={cn(
                "px-2 py-2 flex flex-col items-center justify-center border-b-2 transition-colors",
                validation.hasMarketErrors
                  ? "border-destructive bg-destructive/5"
                  : validation.isMarketLocked
                    ? "border-quaternary bg-quaternary/5"
                    : "border-secondary/70 bg-background/50",
              )}
            >
              <div className="text-[9px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1 mb-0.5">
                <CalendarRange className="w-3 h-3" aria-hidden="true" />
                Mercado
              </div>
              <div
                className={cn(
                  "text-sm font-heading font-black truncate max-w-full",
                  validation.hasMarketErrors
                    ? "text-destructive"
                    : validation.isMarketLocked
                      ? "text-quaternary"
                      : "text-secondary",
                )}
              >
                {marketKpi}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent
          tabIndex={0}
          role="region"
          aria-label="Resumo operacional e alertas de validação"
          className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          {/* Resumo compacto das regras */}
          <section className="space-y-2.5" aria-label="Resumo das regras ativas">
            <h3 className="font-heading font-semibold text-xs uppercase tracking-widest flex items-center gap-2 text-muted-foreground">
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full shadow-sm bg-secondary"
              />
              Regras Configuradas
            </h3>

            <dl className="rounded-lg border border-border/60 bg-card/40 divide-y divide-border/40 text-[11px] tabular-nums">
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Quem registra</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {REGISTER_MODE_LABELS[config.registerMode]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Súmula</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {detailSummary}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Aprovação</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {config.registerMode === "admin"
                    ? "Direta (admin)"
                    : config.approvalMode === "auto_timed"
                      ? `Auto (${config.autoApprovalHours}h)`
                      : APPROVAL_MODE_LABELS[config.approvalMode]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Print do placar</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {config.registerMode === "admin"
                    ? "Opcional (admin)"
                    : config.requireScoreScreenshot
                      ? "Obrigatório"
                      : "Opcional"}
                </dd>
              </div>
              {config.registerMode !== "admin" && (
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <dt className="text-muted-foreground">Conflitos</dt>
                  <dd className="font-heading font-bold text-foreground text-right">
                    {CONFLICT_RESOLVER_LABELS[config.conflictResolver]}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Prazos</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {deadlinesSummary}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Expiração / W.O.</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {expireSummary}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Cartões</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {cardsSummary}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Treinos &amp; Idade</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {trainingSummary}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Janelas</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {WINDOW_REGIME_LABELS[config.windowRegime]}
                  {config.windowRegime === "fixed_windows"
                    ? ` (${config.transferWindows.length})`
                    : ""}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Listagem / Piso</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {validation.isMarketEffectivelyActive
                    ? `${AUCTION_OPENER_LABELS[config.auctionOpenerRole]} • ${minPriceSummary}`
                    : "Fechado (padrão salvo)"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Leilões</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {validation.isMarketEffectivelyActive
                    ? auctionSummary
                    : "Fechado (padrão salvo)"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Empréstimos</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {validation.isMarketEffectivelyActive
                    ? loansSummary
                    : "Fechado"}
                </dd>
              </div>
            </dl>
          </section>

          {/* Bloqueantes e Avisos */}
          <section className="space-y-3" aria-label="Bloqueantes e avisos">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading font-semibold text-xs uppercase tracking-widest flex items-center gap-2 text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={cn(
                    "w-2 h-2 rounded-full shadow-sm",
                    validation.errorCount > 0
                      ? "bg-destructive"
                      : validation.warningCount > 0
                        ? "bg-quaternary"
                        : "bg-primary",
                  )}
                />
                Bloqueantes &amp; Avisos
              </h3>

              <div className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tabular-nums">
                {validation.errorCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-sm bg-destructive/15 text-destructive">
                    {validation.errorCount} bloq.
                  </span>
                )}
                {validation.warningCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-sm bg-quaternary/15 text-quaternary">
                    {validation.warningCount}{" "}
                    {validation.warningCount === 1 ? "aviso" : "avisos"}
                  </span>
                )}
              </div>

              <span aria-live="polite" className="sr-only">
                {validation.errorCount === 0
                  ? `Configuração válida com ${validation.warningCount} aviso(s).`
                  : `${validation.errorCount} pendência(s) bloqueante(s) e ${validation.warningCount} aviso(s).`}
              </span>
            </div>

            <div className="space-y-3">
              {sortedItems.map((item) => (
                <ValidationAlertCard
                  key={item.id}
                  severity={item.severity}
                  title={item.title}
                  description={item.description}
                  actions={item.actions?.map((action) => ({
                    key: `${item.id}-${action.key}`,
                    label: action.label,
                    onClick: () => {
                      if (action.quickFix) {
                        onApplyQuickFix(action.quickFix);
                      } else if (action.targetSection) {
                        onJumpToSection(action.targetSection);
                      }
                    },
                  }))}
                />
              ))}
            </div>
          </section>
        </CardContent>

        <div className="bg-card/50 border-t border-border mt-auto shrink-0">
          <CardFooter className="p-5 flex-col gap-3 bg-transparent z-10 border-none">
            <Button
              type="button"
              disabled={!validation.isValid}
              onClick={onSave}
              className={cn(
                "w-full h-12 font-heading font-bold text-sm uppercase tracking-widest flex items-center justify-center gap-2 transition-colors motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card",
                validation.isValid
                  ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_15px_color-mix(in_srgb,var(--primary)_45%,transparent)] cursor-pointer"
                  : "bg-muted/80 text-muted-foreground border border-border/70 disabled:opacity-100",
              )}
            >
              {validation.isValid ? (
                <>
                  Avançar para Sorteio
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  Corrija {validation.errorCount}{" "}
                  {validation.errorCount === 1 ? "Bloqueante" : "Bloqueantes"}
                </>
              )}
            </Button>

            <Button
              asChild
              variant="ghost"
              size="sm"
              className="w-full text-[11px] font-heading uppercase tracking-widest text-muted-foreground hover:text-foreground"
            >
              <Link href={WIZARD_ROUTES.finances}>
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Voltar ao Passo 03
              </Link>
            </Button>

            {submitError ? (
              <p
                role="alert"
                className="text-center font-sans font-bold text-[10px] uppercase tracking-widest text-destructive"
              >
                {submitError}
              </p>
            ) : (
              <p
                role="status"
                aria-live="polite"
                className={cn(
                  "text-center font-sans font-bold text-[10px] uppercase tracking-widest",
                  draftSaved ? "text-primary" : "text-muted-foreground",
                )}
              >
                {draftSaved
                  ? "Rascunho de Operação & Mercado salvo"
                  : validation.isValid
                    ? "Alterações salvas automaticamente • Próximo: Sorteio"
                    : "Resolva os itens bloqueantes para liberar"}
              </p>
            )}
          </CardFooter>
        </div>
      </Card>
    </aside>
  );
}
