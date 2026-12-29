"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Calculator,
  Coins,
  Lock,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@repo/ui/components/ui/card";
import { cn } from "@repo/ui/lib/utils";
import {
  ValidationAlertCard,
  type ValidationAlertAction,
} from "../../../../../../components/validation-alert-card";
import { WIZARD_ROUTES } from "../../_shared/wizard-steps";
import {
  BUDGET_MODE_LABELS,
  formatCompactCurrencyAmount,
  formatCurrencyAmount,
  type FinanceSectionId,
  type FinancesConfig,
} from "./finances-types";
import type {
  FinanceChecklistItem,
  FinancesValidationSummary,
} from "./finances-validation";

interface FinancesSummarySidebarProps {
  config: FinancesConfig;
  loansEnabled: boolean;
  isLoadingSnapshot?: boolean;
  snapshotLoadError?: string | null;
  isCatalogBusy?: boolean;
  validation: FinancesValidationSummary;
  draftSaved: boolean;
  submitError: string | null;
  onJumpToSection: (sectionId: FinanceSectionId) => void;
  onClampDivisionPositionPrizes: (divisionId: string) => void;
  onSave: () => void;
}

const SEVERITY_PRIORITY: Record<FinanceChecklistItem["severity"], number> = {
  error: 0,
  warning: 1,
  success: 2,
  info: 3,
};

export function FinancesSummarySidebar({
  config,
  loansEnabled,
  isLoadingSnapshot = false,
  snapshotLoadError = null,
  isCatalogBusy = false,
  validation,
  draftSaved,
  submitError,
  onJumpToSection,
  onClampDivisionPositionPrizes,
  onSave,
}: FinancesSummarySidebarProps) {
  const symbol = config.currencySymbol.trim() || "€";
  const { budgetMetrics, projection } = validation;

  const hasCatalogError = Boolean(snapshotLoadError);
  const isCatalogLoading =
    !hasCatalogError && (isLoadingSnapshot || isCatalogBusy);
  const isBlockedByCatalog = hasCatalogError || isCatalogLoading;

  const minCoverage = projection.minPayrollCoverageRounds;
  const maxCoverage = projection.maxPayrollCoverageRounds;
  const worstCoverage = projection.worstCoverageRounds ?? minCoverage;
  const hasHeterogeneousCoverage =
    minCoverage !== null && maxCoverage !== null && minCoverage !== maxCoverage;
  const coverageTargetRounds =
    projection.lowestCoverageRequiredRounds > 0
      ? projection.lowestCoverageRequiredRounds
      : projection.seasonRounds;

  const coversFullSeason =
    worstCoverage === null ||
    (projection.uncoveredClubsCount === 0 &&
      projection.uncoveredDivisionsCount === 0);

  const coveragePct =
    worstCoverage === null
      ? 100
      : coverageTargetRounds > 0
        ? Math.min(100, Math.round((worstCoverage / coverageTargetRounds) * 100))
        : 100;

  const payrollKpiLabel = !config.salariesEnabled
    ? "Off"
    : minCoverage === null
      ? "Zerada"
      : hasHeterogeneousCoverage
        ? `~${minCoverage}–${maxCoverage} rod.`
        : `~${minCoverage} rod.`;

  const payrollCoverageDescription = !config.salariesEnabled
    ? "Sem salários"
    : minCoverage === null
      ? "Folha zerada"
      : hasHeterogeneousCoverage
        ? `Cobre ~${minCoverage}–${maxCoverage} rodadas`
        : `Cobre ~${minCoverage} ${minCoverage === 1 ? "rodada" : "rodadas"} de salário`;

  const sortedItems = [...validation.items].sort(
    (a, b) => SEVERITY_PRIORITY[a.severity] - SEVERITY_PRIORITY[b.severity],
  );

  const prizesRatioPct = projection.prizesToCirculationPercent;
  const isPrizesHigh = projection.isHighPrizesToBudget;
  const canProceed = validation.isValid && !isBlockedByCatalog;

  return (
    <aside
      aria-label="Painel financeiro somente leitura e validação"
      className="w-full xl:h-screen flex flex-col shrink-0 xl:sticky xl:top-0"
    >
      <Card className="w-full h-full flex flex-col shrink-0 overflow-hidden bg-bento-card border border-border shadow-2xl rounded-xl">
        <CardHeader className="border-b border-border/50 bg-card/30 p-4 flex flex-col gap-4 shrink-0">
          <div className="flex justify-between items-center gap-2">
            <div>
              <h2 className="font-heading font-black text-xl tracking-tight uppercase text-foreground leading-none">
                Painel Financeiro
              </h2>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground tabular-nums">
                {hasCatalogError
                  ? "Catálogo OPT indisponível"
                  : isCatalogLoading
                    ? "Carregando catálogo OPT..."
                    : validation.isValid
                      ? validation.warningCount > 0
                        ? `${validation.warningCount} ${validation.warningCount === 1 ? "aviso" : "avisos"}`
                        : "Economia equilibrada"
                      : `${validation.errorCount} ${validation.errorCount === 1 ? "bloqueante" : "bloqueantes"}`}
              </p>
            </div>
            {hasCatalogError ? (
              <AlertTriangle
                aria-hidden="true"
                className="w-6 h-6 transition-colors shrink-0 text-destructive"
              />
            ) : (
              <ShieldCheck
                aria-hidden="true"
                className={cn(
                  "w-6 h-6 transition-colors shrink-0",
                  isCatalogLoading
                    ? "text-muted-foreground"
                    : validation.isValid
                      ? validation.warningCount > 0
                        ? "text-quaternary"
                        : "text-primary"
                      : "text-destructive",
                )}
              />
            )}
          </div>

          {/* 3 KPIs principais */}
          <div className="grid grid-cols-3 bg-card border border-border rounded-md overflow-hidden text-center divide-x divide-border shadow-sm tabular-nums">
            <div className="px-2 py-2 bg-background/50 flex flex-col items-center justify-center">
              <div className="text-[9px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1 mb-0.5">
                <Coins className="w-3 h-3" aria-hidden="true" />
                Circulação
              </div>
              <div
                title={
                  isBlockedByCatalog
                    ? undefined
                    : formatCurrencyAmount(budgetMetrics.totalInjected, symbol)
                }
                className={cn(
                  "text-sm font-heading font-black truncate max-w-full",
                  isBlockedByCatalog ? "text-muted-foreground" : "text-primary",
                )}
              >
                {isBlockedByCatalog
                  ? "—"
                  : formatCompactCurrencyAmount(
                      budgetMetrics.totalInjected,
                      symbol,
                    )}
              </div>
            </div>

            <div
              className={cn(
                "px-2 py-2 flex flex-col items-center justify-center border-b-2 transition-colors",
                isBlockedByCatalog || !config.salariesEnabled
                  ? "border-border bg-background/50"
                  : coversFullSeason
                    ? "border-primary bg-primary/5"
                    : "border-quaternary bg-quaternary/5",
              )}
            >
              <div className="text-[9px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1 mb-0.5">
                <Banknote className="w-3 h-3" aria-hidden="true" />
                Folha
              </div>
              <div
                className={cn(
                  "text-sm font-heading font-black truncate max-w-full inline-flex items-center gap-1",
                  isBlockedByCatalog || !config.salariesEnabled
                    ? "text-muted-foreground"
                    : coversFullSeason
                      ? "text-primary"
                      : "text-quaternary",
                )}
              >
                {!isBlockedByCatalog &&
                  config.salariesEnabled &&
                  !coversFullSeason && (
                    <AlertTriangle
                      className="w-3.5 h-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                <span>{isBlockedByCatalog ? "—" : payrollKpiLabel}</span>
                {!isBlockedByCatalog &&
                  config.salariesEnabled &&
                  !coversFullSeason && (
                    <span className="sr-only">Abaixo da meta da temporada</span>
                  )}
              </div>
            </div>

            <div
              className={cn(
                "px-2 py-2 flex flex-col items-center justify-center border-b-2 transition-colors",
                isBlockedByCatalog
                  ? "border-border bg-background/50"
                  : isPrizesHigh
                    ? "border-quaternary bg-quaternary/5"
                    : "border-secondary/60 bg-background/50",
              )}
            >
              <div className="text-[9px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1 mb-0.5">
                <Trophy className="w-3 h-3" aria-hidden="true" />
                Prêmios
              </div>
              <div
                title={
                  isBlockedByCatalog
                    ? undefined
                    : formatCurrencyAmount(
                        projection.totalSeasonPrizesPool,
                        symbol,
                      )
                }
                className={cn(
                  "text-sm font-heading font-black truncate max-w-full",
                  isBlockedByCatalog
                    ? "text-muted-foreground"
                    : isPrizesHigh
                      ? "text-quaternary"
                      : "text-secondary",
                )}
              >
                {isBlockedByCatalog
                  ? "—"
                  : formatCompactCurrencyAmount(
                      projection.totalSeasonPrizesPool,
                      symbol,
                    )}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent
          tabIndex={0}
          role="region"
          aria-label="Resumo financeiro e alertas de validação"
          className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          {!isBlockedByCatalog && (
            <>
              {/* Total em circulação + Cobertura da folha */}
              <section className="space-y-3" aria-label="Cobertura da folha">
            <h3 className="font-heading font-semibold text-xs uppercase tracking-widest flex items-center gap-2 text-muted-foreground">
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full shadow-sm bg-primary"
              />
              Circulação &amp; Cobertura da Folha
            </h3>

            <div className="rounded-lg border border-border/60 bg-card/50 p-3.5 space-y-3 tabular-nums">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] text-muted-foreground">
                  Total em circulação
                </span>
                <span className="font-heading font-black text-base text-foreground">
                  {formatCurrencyAmount(budgetMetrics.totalInjected, symbol)}
                </span>
              </div>

              <div className="pt-2.5 border-t border-border/40 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Cobertura da folha
                  </span>
                  <span
                    className={cn(
                      "font-heading text-xs font-black uppercase tracking-wider inline-flex items-center gap-1",
                      !config.salariesEnabled
                        ? "text-muted-foreground"
                        : coversFullSeason
                          ? "text-primary"
                          : "text-quaternary",
                    )}
                  >
                    {config.salariesEnabled && !coversFullSeason && (
                      <AlertTriangle
                        className="w-3.5 h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span>{payrollCoverageDescription}</span>
                  </span>
                </div>

                {config.salariesEnabled && worstCoverage !== null && (
                  <>
                    <div
                      aria-hidden="true"
                      className="h-1.5 w-full rounded-full bg-muted/70 overflow-hidden"
                    >
                      <div
                        className={cn(
                          "h-full w-full origin-left rounded-full transition-transform motion-reduce:transition-none duration-300",
                          coversFullSeason ? "bg-primary" : "bg-quaternary",
                        )}
                        style={{ transform: `scaleX(${coveragePct / 100})` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground">
                      <span>
                        Folha est.:{" "}
                        {formatCompactCurrencyAmount(
                          projection.estimatedClubRoundSalary,
                          symbol,
                        )}
                        /rod.
                      </span>
                      <span>
                        Meta: {coverageTargetRounds}{" "}
                        {coverageTargetRounds === 1 ? "rodada" : "rodadas"}
                      </span>
                    </div>
                    {(hasHeterogeneousCoverage || !coversFullSeason) &&
                      projection.lowestCoverageLabel && (
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-muted-foreground">
                          <span className="truncate">
                            Menor cobertura: {projection.lowestCoverageLabel}
                          </span>
                          <span
                            className={cn(
                              "shrink-0 font-bold",
                              coversFullSeason
                                ? "text-primary"
                                : "text-quaternary",
                            )}
                          >
                            ~{worstCoverage}/{coverageTargetRounds} rod.
                            {projection.lowestCoverageBudget !== null
                              ? ` (${formatCompactCurrencyAmount(projection.lowestCoverageBudget, symbol)})`
                              : ""}
                          </span>
                        </div>
                      )}
                  </>
                )}
              </div>
            </div>
          </section>

          {/* Projeção de um clube médio */}
          <section className="space-y-3" aria-label="Projeção de um clube médio">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading font-semibold text-xs uppercase tracking-widest flex items-center gap-2 text-muted-foreground">
                <Calculator
                  className="size-3.5 text-secondary"
                  aria-hidden="true"
                />
                Projeção de um Clube Médio
              </h3>
              <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground tabular-nums">
                {projection.squadSize} atl. • {projection.seasonRounds} rod.
              </span>
            </div>

            <div className="rounded-lg border border-border/60 bg-card/50 p-3.5 space-y-2.5 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Orçamento inicial</span>
                <span className="font-heading font-bold text-foreground">
                  +{" "}
                  {formatCompactCurrencyAmount(
                    budgetMetrics.averagePerClub,
                    symbol,
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  Menos folha da temporada
                </span>
                <span
                  className={cn(
                    "font-heading font-bold",
                    projection.estimatedClubSeasonSalary > 0
                      ? "text-destructive"
                      : "text-muted-foreground",
                  )}
                >
                  {projection.estimatedClubSeasonSalary > 0
                    ? `- ${formatCompactCurrencyAmount(projection.estimatedClubSeasonSalary, symbol)}`
                    : formatCompactCurrencyAmount(0, symbol)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  Mais bônus e receitas esperadas
                </span>
                <span
                  className={cn(
                    "font-heading font-bold",
                    projection.totalExpectedBonusesAndIncome >= 0
                      ? "text-primary"
                      : "text-destructive",
                  )}
                >
                  {projection.totalExpectedBonusesAndIncome >= 0 ? "+ " : "- "}
                  {formatCompactCurrencyAmount(
                    Math.abs(projection.totalExpectedBonusesAndIncome),
                    symbol,
                  )}
                </span>
              </div>

              <div className="pl-3 border-l border-border/60 space-y-1 text-[10px] font-mono text-muted-foreground">
                <div className="flex items-center justify-between gap-2">
                  <span>Partidas (jogos efetivos)</span>
                  <span>
                    {formatCompactCurrencyAmount(
                      projection.expectedMatchBonusesPerSeason,
                      symbol,
                    )}
                  </span>
                </div>
                {projection.expectedFixedRevenuePerSeason > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span>Receita fixa ({projection.seasonRounds} rod.)</span>
                    <span>
                      +
                      {formatCompactCurrencyAmount(
                        projection.expectedFixedRevenuePerSeason,
                        symbol,
                      )}
                    </span>
                  </div>
                )}
                {projection.expectedAveragePrizePerClub > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span>Média de premiações</span>
                    <span>
                      +
                      {formatCompactCurrencyAmount(
                        projection.expectedAveragePrizePerClub,
                        symbol,
                      )}
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-2.5 border-t border-border/60 flex items-center justify-between gap-2">
                <span className="font-heading font-bold uppercase tracking-wider text-[11px] text-foreground">
                  Saldo projetado
                </span>
                <span
                  className={cn(
                    "font-heading font-black text-base",
                    projection.projectedEndBalance >= 0
                      ? "text-primary"
                      : "text-destructive",
                  )}
                >
                  {formatCompactCurrencyAmount(
                    projection.projectedEndBalance,
                    symbol,
                  )}
                </span>
              </div>

              <p className="text-[10px] text-muted-foreground/85 leading-snug">
                Estimativa operacional antes de compras/vendas no leilão.
                Prêmios equivalem a {prizesRatioPct}% do caixa em circulação.
              </p>
            </div>
          </section>
            </>
          )}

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
                <dt className="text-muted-foreground">Orçamento</dt>
                <dd className="font-heading font-bold text-foreground">
                  {BUDGET_MODE_LABELS[config.budgetMode]} ({symbol})
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Escrow / Negativo</dt>
                <dd className="font-heading font-bold text-foreground">
                  {config.reserveBalanceOnBid ? "Escrow ON" : "Escrow OFF"} •{" "}
                  {config.negativeBalanceMode === "block"
                    ? "Bloq."
                    : formatCompactCurrencyAmount(
                        -config.negativeBalanceLimit,
                        symbol,
                      )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Salários</dt>
                <dd className="font-heading font-bold text-foreground">
                  {!config.salariesEnabled ? "Desligado" : "Por rodada"}
                  {config.salariesEnabled && loansEnabled
                    ? config.loanSalaryPayer === "receiving_club"
                      ? " • Emp: Recebe"
                      : " • Emp: Origem"
                    : ""}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Tabela OVR</dt>
                <dd className="font-heading font-bold text-foreground">
                  {config.ovrReferenceValueEnabled ? "Ativa (1–99)" : "Livre (OFF)"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Pagamento prêmios</dt>
                <dd className="font-heading font-bold text-foreground">
                  {config.prizePayoutTiming === "on_competition_end"
                    ? "Fim da competição"
                    : "Fechamento temp."}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Controle</dt>
                <dd className="font-heading font-bold text-foreground">
                  {config.balanceVisibility === "public"
                    ? "Público"
                    : "Privado"}{" "}
                  • Congela s/ técnico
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
                    hasCatalogError
                      ? "bg-destructive"
                      : isCatalogLoading
                        ? "bg-muted-foreground"
                        : validation.errorCount > 0
                          ? "bg-destructive"
                          : validation.warningCount > 0
                            ? "bg-quaternary"
                            : "bg-primary",
                  )}
                />
                Bloqueantes &amp; Avisos
              </h3>

              {!isBlockedByCatalog && (
                <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tabular-nums">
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
              )}

              <span aria-live="polite" className="sr-only">
                {hasCatalogError
                  ? "Catálogo OPT indisponível. Validação pausada."
                  : isCatalogLoading
                    ? "Carregando catálogo OPT."
                    : validation.errorCount === 0
                      ? `Configuração válida com ${validation.warningCount} aviso(s).`
                      : `${validation.errorCount} pendência(s) bloqueante(s) e ${validation.warningCount} aviso(s).`}
              </span>
            </div>

            <div className="space-y-3">
              {hasCatalogError ? (
                <ValidationAlertCard
                  severity="error"
                  title="Catálogo OPT Indisponível"
                  description="Não foi possível carregar os clubes e atletas do Option File. Seu rascunho financeiro salvo permanece preservado — tente recarregar o catálogo acima."
                />
              ) : isCatalogLoading ? (
                <ValidationAlertCard
                  severity="info"
                  title="Carregando Catálogo OPT"
                  description="Aguardando clubes, divisões e atletas do Option File para hidratar e validar as regras financeiras."
                />
              ) : (
                sortedItems.map((item) => {
                  const actions: ValidationAlertAction[] = [];
                  if (item.quickFix?.type === "clamp_position_prizes") {
                    const fix = item.quickFix;
                    actions.push({
                      key: `${item.id}-quickfix`,
                      label: fix.label,
                      onClick: () =>
                        onClampDivisionPositionPrizes(fix.divisionId),
                    });
                  }
                  if (item.targetSection && item.actionLabel) {
                    const targetSection = item.targetSection;
                    actions.push({
                      key: `${item.id}-jump`,
                      label: item.actionLabel,
                      onClick: () => onJumpToSection(targetSection),
                    });
                  }

                  return (
                    <ValidationAlertCard
                      key={item.id}
                      severity={item.severity}
                      title={item.title}
                      description={item.description}
                      actions={actions.length > 0 ? actions : undefined}
                    />
                  );
                })
              )}
            </div>
          </section>
        </CardContent>

        <div className="bg-card/50 border-t border-border mt-auto shrink-0">
          <CardFooter className="p-5 flex-col gap-3 bg-transparent z-10 border-none">
            <Button
              type="button"
              disabled={!canProceed}
              onClick={onSave}
              className={cn(
                "w-full h-12 font-heading font-bold text-sm uppercase tracking-widest flex items-center justify-center gap-2 transition-all motion-reduce:transition-none duration-300",
                canProceed
                  ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_15px_color-mix(in_srgb,var(--primary)_45%,transparent)] cursor-pointer"
                  : "bg-muted text-muted-foreground opacity-60 cursor-not-allowed",
              )}
            >
              {canProceed ? (
                <>
                  Avançar para Operação
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  {hasCatalogError
                    ? "Catálogo OPT Indisponível"
                    : isCatalogLoading
                      ? "Aguardando Catálogo OPT"
                      : `Corrija ${validation.errorCount} ${validation.errorCount === 1 ? "Bloqueante" : "Bloqueantes"}`}
                </>
              )}
            </Button>

            <Button
              asChild
              variant="ghost"
              size="sm"
              className="w-full text-[11px] font-heading uppercase tracking-widest text-muted-foreground hover:text-foreground"
            >
              <Link href={WIZARD_ROUTES.competitions}>
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Voltar ao Passo 02
              </Link>
            </Button>

            <p
              aria-live="polite"
              className={cn(
                "text-center font-sans font-bold text-[10px] uppercase tracking-widest",
                submitError || hasCatalogError
                  ? "text-destructive"
                  : isCatalogLoading
                    ? "text-muted-foreground"
                    : draftSaved
                      ? "text-primary"
                      : "text-muted-foreground",
              )}
            >
              {submitError
                ? submitError
                : hasCatalogError
                  ? "Resolva o carregamento do catálogo OPT para continuar"
                  : isCatalogLoading
                    ? "Sincronizando catálogo OPT • Auto-save aguardando"
                    : draftSaved
                      ? "Rascunho financeiro salvo • Próximo: Operação & Mercado"
                      : validation.isValid
                        ? "Passo 03 validado • Auto-save ativo"
                        : "Resolva os itens bloqueantes para liberar"}
            </p>
          </CardFooter>
        </div>
      </Card>
    </aside>
  );
}
