"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Dices,
  Gavel,
  Loader2,
  Lock,
  Play,
  Scale,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { formatCompactCurrency } from "@repo/contracts";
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
import {
  DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
  DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
  DEFAULT_AUCTION_LOT_TIMER_SECONDS,
  DEFAULT_FIXED_OPENING_BID,
  DEFAULT_MIN_BID_INCREMENT,
  DEFAULT_OPENING_BID_OVR_PERCENT,
  DRAFT_CLUB_ORDER_LABELS,
  DRAFT_EXECUTION_LABELS,
  DRAFT_MODE_LABELS,
  DRAFT_SURPLUS_LABELS,
  DRAFT_TIMEOUT_LABELS,
  formatOvrAverage,
  formatOvrSpread,
  type DraftConfig,
  type DraftRuleAuditItem,
  type DraftSectionId,
  type DraftSimulationResult,
} from "./draft-types";
import {
  resolveEffectiveOpeningBidMode,
  type DraftChecklistItem,
  type DraftStepQuickFixAction,
  type DraftValidationSummary,
} from "./draft-validation";

interface DraftSummarySidebarProps {
  config: DraftConfig;
  currencySymbol: string;
  simulation: DraftSimulationResult | null;
  validation: DraftValidationSummary;
  isDrawLocked: boolean;
  isLoadingSnapshot?: boolean;
  snapshotLoadError?: string | null;
  draftSaved: boolean;
  submitError: string | null;
  onJumpToSection: (sectionId: DraftSectionId) => void;
  onApplyQuickFix: (fix: DraftStepQuickFixAction) => void;
  onRunDraw: () => void;
  onSave: () => void;
}

const SEVERITY_PRIORITY: Record<DraftChecklistItem["severity"], number> = {
  error: 0,
  warning: 1,
  success: 2,
  info: 3,
};

function renderAuditIcon(status: DraftRuleAuditItem["status"]) {
  switch (status) {
    case "pass":
      return (
        <CheckCircle2
          className="size-3.5 shrink-0 text-primary"
          aria-hidden="true"
        />
      );
    case "warning":
      return (
        <AlertTriangle
          className="size-3.5 shrink-0 text-quaternary"
          aria-hidden="true"
        />
      );
    case "fail":
      return (
        <XCircle
          className="size-3.5 shrink-0 text-destructive"
          aria-hidden="true"
        />
      );
  }
}

export function DraftSummarySidebar({
  config,
  currencySymbol,
  simulation,
  validation,
  isDrawLocked,
  isLoadingSnapshot = false,
  snapshotLoadError = null,
  draftSaved,
  submitError,
  onJumpToSection,
  onApplyQuickFix,
  onRunDraw,
  onSave,
}: DraftSummarySidebarProps) {
  const router = useRouter();
  const sortedItems = [...validation.items].sort(
    (a, b) => SEVERITY_PRIORITY[a.severity] - SEVERITY_PRIORITY[b.severity],
  );
  const openingBidMode = resolveEffectiveOpeningBidMode(config);
  const effectiveError = snapshotLoadError ?? submitError;
  const canProceed =
    validation.isValid && !isLoadingSnapshot && !snapshotLoadError;

  const passedRulesCount = simulation
    ? simulation.ruleAudits.filter((item) => item.status === "pass").length
    : 0;
  const totalRulesCount = simulation ? simulation.ruleAudits.length : 0;

  const spreadLimit = config.maxOvrSpreadTenths / 10;
  const isSpreadOk =
    simulation &&
    (!config.balanceOvrEnabled || simulation.metrics.ovrSpread <= spreadLimit);

  const modeShortKpi =
    config.draftMode === "balanced_auto"
      ? "Auto"
      : config.draftMode === "snake"
        ? "Snake"
        : config.draftMode === "position_snake"
          ? "Setor"
          : "Leilão";

  return (
    <aside
      aria-label="Painel de auditoria de regras e resumo do sorteio"
      className="w-full xl:h-screen flex flex-col shrink-0 xl:sticky xl:top-0"
    >
      <Card className="w-full h-full flex flex-col shrink-0 overflow-hidden bg-bento-card border border-border shadow-2xl rounded-xl">
        <CardHeader className="border-b border-border/50 bg-card/30 p-4 flex flex-col gap-4 shrink-0">
          <div className="flex justify-between items-center gap-2">
            <div>
              <h2 className="font-heading font-black text-xl tracking-tight uppercase text-foreground leading-none">
                Painel do Sorteio
              </h2>
              <p className="mt-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums">
                {!validation.isValid || simulation?.hasHardRuleFailures
                  ? `${validation.errorCount} ${validation.errorCount === 1 ? "bloqueante" : "bloqueantes"}`
                  : validation.warningCount > 0
                    ? `${validation.warningCount} ${validation.warningCount === 1 ? "aviso" : "avisos"}`
                    : isDrawLocked
                      ? "Sorteio travado e auditado"
                      : "Regras 100% atendidas"}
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
                <Dices className="w-3 h-3" aria-hidden="true" />
                Modo
              </div>
              <div className="text-sm font-heading font-black text-primary truncate max-w-full">
                {modeShortKpi}
              </div>
            </div>

            <div
              className={cn(
                "px-2 py-2 flex flex-col items-center justify-center border-b-2 transition-colors",
                !simulation
                  ? "border-border bg-background/50"
                  : simulation.hasHardRuleFailures
                    ? "border-destructive bg-destructive/5"
                    : isSpreadOk
                      ? "border-primary bg-primary/5"
                      : "border-quaternary bg-quaternary/5",
              )}
            >
              <div className="text-[9px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1 mb-0.5">
                <Scale className="w-3 h-3" aria-hidden="true" />
                Desvio
              </div>
              <div
                className={cn(
                  "text-sm font-heading font-black truncate max-w-full",
                  !simulation
                    ? "text-muted-foreground"
                    : simulation.hasHardRuleFailures
                      ? "text-destructive"
                      : isSpreadOk
                        ? "text-primary"
                        : "text-quaternary",
                )}
              >
                {simulation
                  ? `Δ ${formatOvrAverage(simulation.metrics.ovrSpread)}`
                  : "—"}
              </div>
            </div>

            <div className="px-2 py-2 flex flex-col items-center justify-center border-b-2 border-secondary/70 bg-background/50">
              <div className="text-[9px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1 mb-0.5">
                <Gavel className="w-3 h-3" aria-hidden="true" />
                Pool Livre
              </div>
              <div className="text-sm font-heading font-black text-secondary truncate max-w-full">
                {simulation
                  ? simulation.metrics.surplusCount
                  : validation.surplusPlayersCount}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent
          tabIndex={0}
          role="region"
          aria-label="Auditoria de regras e resumo do sorteio"
          className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          {/* Auditoria explícita de cumprimento das regras no sorteio */}
          <section
            className="space-y-2.5"
            aria-label="Auditoria de regras do sorteio"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading font-semibold text-xs uppercase tracking-widest flex items-center gap-2 text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={cn(
                    "w-2 h-2 rounded-full shadow-sm",
                    !simulation
                      ? "bg-muted-foreground"
                      : simulation.hasHardRuleFailures
                        ? "bg-destructive"
                        : simulation.isFullyCompliant
                          ? "bg-primary"
                          : "bg-quaternary",
                  )}
                />
                {validation.isPreDeployAutoDraw
                  ? "Regras no Sorteio"
                  : "Auditoria da Base (Dry Run)"}
              </h3>

              {simulation && (
                <span
                  className={cn(
                    "rounded-sm px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider tabular-nums",
                    simulation.hasHardRuleFailures
                      ? "bg-destructive/15 text-destructive"
                      : simulation.isFullyCompliant
                        ? "bg-primary/15 text-primary"
                        : "bg-quaternary/15 text-quaternary",
                  )}
                >
                  {passedRulesCount}/{totalRulesCount} OK
                </span>
              )}
            </div>

            {simulation ? (
              <ul className="rounded-lg border border-border/60 bg-card/45 divide-y divide-border/40 text-xs tabular-nums">
                {simulation.ruleAudits.map((audit) => (
                  <li
                    key={audit.code}
                    className="flex items-start justify-between gap-2.5 px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <span className="mt-0.5">
                        {renderAuditIcon(audit.status)}
                      </span>
                      <div className="min-w-0">
                        <p className="font-heading text-[11px] font-bold uppercase tracking-wide text-foreground">
                          {audit.label}
                        </p>
                        <p
                          className={cn(
                            "mt-0.5 font-sans text-[11px] leading-snug",
                            audit.status === "fail"
                              ? "text-destructive"
                              : audit.status === "warning"
                                ? "text-quaternary"
                                : "text-muted-foreground",
                          )}
                        >
                          {audit.detail}
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "shrink-0 rounded-sm px-1.5 py-0.5 font-heading text-[9px] font-black uppercase tracking-widest",
                        audit.status === "pass"
                          ? "bg-primary/15 text-primary"
                          : audit.status === "warning"
                            ? "bg-quaternary/15 text-quaternary"
                            : "bg-destructive/15 text-destructive",
                      )}
                    >
                      {audit.status === "pass"
                        ? "OK"
                        : audit.status === "warning"
                          ? "Aviso"
                          : "Falha"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-lg border border-dashed border-border/60 bg-card/30 p-3.5 text-center space-y-2.5">
                <p className="font-sans text-xs text-muted-foreground">
                  Execute uma simulação para auditar o cumprimento das cotas de
                  posição, faixas de Overall e pré-alocações.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onRunDraw}
                  className="h-8 gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest border-primary/40 text-primary hover:bg-primary/10 cursor-pointer"
                >
                  <Play className="size-3" aria-hidden="true" />
                  Simular Agora
                </Button>
              </div>
            )}
          </section>

          {/* Resumo compacto das regras */}
          <section className="space-y-2.5" aria-label="Resumo configurado">
            <h3 className="font-heading font-semibold text-xs uppercase tracking-widest flex items-center gap-2 text-muted-foreground">
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full shadow-sm bg-secondary"
              />
              Configuração Ativa
            </h3>

            <dl className="rounded-lg border border-border/60 bg-card/40 divide-y divide-border/40 text-[11px] tabular-nums">
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Modo</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {DRAFT_MODE_LABELS[config.draftMode]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Execução</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {DRAFT_EXECUTION_LABELS[config.executionTiming]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Ordem dos clubes</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {DRAFT_CLUB_ORDER_LABELS[config.clubOrderMode]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Equilíbrio OVR</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {config.balanceOvrEnabled
                    ? `Meta ≤ ${formatOvrSpread(config.maxOvrSpreadTenths)}`
                    : "Desativado"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Excedentes</dt>
                <dd className="font-heading font-bold text-foreground text-right">
                  {DRAFT_SURPLUS_LABELS[config.surplusPolicy]}
                </dd>
              </div>
              {validation.isInteractiveMode ? (
                <>
                  <div className="flex items-center justify-between gap-2 px-3 py-2">
                    <dt className="text-muted-foreground">
                      {config.draftMode === "opening_auction"
                        ? "Nomeação / Timeout"
                        : "Turno / Timeout"}
                    </dt>
                    <dd className="font-heading font-bold text-foreground text-right">
                      {config.pickTimerSeconds}s •{" "}
                      {DRAFT_TIMEOUT_LABELS[config.timeoutPolicy]}
                    </dd>
                  </div>
                  {config.draftMode === "opening_auction" && (
                    <>
                      <div className="flex items-center justify-between gap-2 px-3 py-2">
                        <dt className="text-muted-foreground">
                          Lote / Anti-sniping
                        </dt>
                        <dd className="font-heading font-bold text-secondary text-right">
                          {config.auctionLotTimerSeconds ??
                            DEFAULT_AUCTION_LOT_TIMER_SECONDS}
                          s •{" "}
                          {config.auctionAntiSnipingWindowSec ??
                            DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC}
                          s/+
                          {config.auctionAntiSnipingExtensionSec ??
                            DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC}
                          s
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 px-3 py-2">
                        <dt className="text-muted-foreground">
                          Piso / Incremento
                        </dt>
                        <dd className="font-heading font-bold text-primary text-right">
                          {openingBidMode === "ovr_reference_pct"
                            ? `${config.openingBidOvrPercent ?? DEFAULT_OPENING_BID_OVR_PERCENT}% OVR`
                            : formatCompactCurrency(
                                config.fixedOpeningBid ??
                                  DEFAULT_FIXED_OPENING_BID,
                                currencySymbol,
                              )}{" "}
                          • +
                          {formatCompactCurrency(
                            config.minBidIncrement ?? DEFAULT_MIN_BID_INCREMENT,
                            currencySymbol,
                          )}
                        </dd>
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <dt className="text-muted-foreground">Seed / Snapshot</dt>
                  <dd className="font-heading font-bold text-foreground text-right">
                    {config.seed || "—"} •{" "}
                    {isDrawLocked ? "Travado" : "Trava no Deploy"}
                  </dd>
                </div>
              )}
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
                  ? `Sorteio válido com ${validation.warningCount} aviso(s).`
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
                      } else if (action.href) {
                        router.push(action.href);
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
              disabled={!canProceed}
              aria-busy={isLoadingSnapshot}
              onClick={onSave}
              className={cn(
                "w-full h-12 font-heading font-bold text-sm uppercase tracking-widest flex items-center justify-center gap-2 transition-colors motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card",
                canProceed
                  ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_15px_color-mix(in_srgb,var(--primary)_45%,transparent)] cursor-pointer"
                  : "bg-muted/80 text-muted-foreground border border-border/70 disabled:opacity-100",
              )}
            >
              {isLoadingSnapshot ? (
                <>
                  <Loader2
                    className="w-4 h-4 motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                  Sincronizando OPT...
                </>
              ) : snapshotLoadError ? (
                <>
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  OPT Indisponível
                </>
              ) : validation.isValid ? (
                <>
                  Avançar para Revisão &amp; Deploy
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span className="tabular-nums">
                    Corrija {validation.errorCount}{" "}
                    {validation.errorCount === 1 ? "Bloqueante" : "Bloqueantes"}
                  </span>
                </>
              )}
            </Button>

            <Button
              asChild
              variant="ghost"
              size="sm"
              className="w-full text-[11px] font-heading uppercase tracking-widest text-muted-foreground hover:text-foreground"
            >
              <Link href={WIZARD_ROUTES.market}>
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Voltar ao Passo 04
              </Link>
            </Button>

            {effectiveError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/45 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                <AlertTriangle
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <p className="font-sans leading-snug">{effectiveError}</p>
              </div>
            )}

            <p
              aria-live="polite"
              aria-atomic="true"
              className={cn(
                "text-center font-sans font-bold text-[10px] uppercase tracking-widest",
                draftSaved ? "text-primary" : "text-muted-foreground",
              )}
            >
              {isLoadingSnapshot
                ? "Sincronizando catálogo do Option File..."
                : snapshotLoadError
                  ? "Reimporte o Option File no Passo 01 para continuar"
                  : draftSaved
                    ? "Rascunho do Sorteio salvo • Próximo: Revisão & Deploy"
                    : validation.isValid
                      ? "Passo 05 validado • Próximo: Revisão & Deploy"
                      : "Resolva os itens bloqueantes para liberar"}
            </p>
          </CardFooter>
        </div>
      </Card>
    </aside>
  );
}
