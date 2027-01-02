"use client";

import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Layers,
  Lock,
  ShieldCheck,
  Trophy,
  Users,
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
import {
  buildCompetitionReferences,
  calculateTotalRounds,
  computeCupQualificationSummary,
  evaluateCupMissingOrigins,
  getCompetitionTabErrorCounts,
  getCupCriticalIssues,
  getDerivedLeagueCupQualifications,
  type CompetitionsValidationSummary,
  type CompetitionTabKey,
} from "./competition-validation";
import {
  estimateCupTotalCycles,
  estimateLeagueTotalCycles,
  summarizeScheduleCompact,
} from "./schedule-utils";
import {
  CUP_FORMAT_LABELS,
  MISSING_ORIGIN_CONTINGENCY_LABELS,
  getDivisionStyle,
  type CupConfig,
  type LeagueConfig,
} from "./types";

interface CompetitionsSummarySidebarProps {
  leagues: LeagueConfig[];
  cups: CupConfig[];
  totalFederationClubs: number;
  validation: CompetitionsValidationSummary;
  isLoadingSnapshot?: boolean;
  snapshotLoadError?: string | null;
  submitError: string | null;
  onSelectCompetition: (
    competitionId: string,
    tab?: CompetitionTabKey,
    focusElementId?: string,
  ) => void;
  onContinue: () => void;
}

export function CompetitionsSummarySidebar({
  leagues,
  cups,
  totalFederationClubs,
  validation,
  isLoadingSnapshot = false,
  snapshotLoadError = null,
  submitError,
  onSelectCompetition,
  onContinue,
}: CompetitionsSummarySidebarProps) {
  const allReferences = buildCompetitionReferences(leagues, cups);
  const isCatalogBlocked = isLoadingSnapshot || Boolean(snapshotLoadError);
  const canProceed = validation.isValid && !isCatalogBlocked;

  return (
    // Regra: A05-14 — desconta altura do AppHeaderHud no sticky desktop (padrão RealTimeValidation)
    <aside
      aria-label="Resumo e validação das competições"
      className="w-full xl:h-[calc(100dvh-5rem)] flex flex-col shrink-0 xl:sticky xl:top-16"
    >
      <Card className="w-full h-full flex flex-col shrink-0 overflow-hidden bg-bento-card border border-border shadow-2xl rounded-xl">
        <CardHeader className="border-b border-border/50 bg-card/30 p-4 flex flex-col gap-5 shrink-0">
          <div className="flex justify-between items-center gap-2">
            <div>
              <h2 className="font-heading font-black text-xl tracking-tight uppercase text-foreground leading-none">
                Validação das Competições
              </h2>
              <p
                aria-live="polite"
                className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground tabular-nums"
              >
                {isLoadingSnapshot
                  ? "Sincronizando catálogo OPT..."
                  : snapshotLoadError
                    ? "Catálogo OPT indisponível"
                    : validation.isValid
                      ? "Estrutura pronta para avançar"
                      : `${validation.errorCount} ${validation.errorCount === 1 ? "pendência crítica" : "pendências críticas"}`}
              </p>
            </div>
            <ShieldCheck
              aria-hidden="true"
              className={cn(
                "w-6 h-6 transition-colors shrink-0",
                canProceed
                  ? "text-primary"
                  : isLoadingSnapshot
                    ? "text-muted-foreground motion-safe:animate-pulse"
                    : "text-destructive",
              )}
            />
          </div>

          <div className="grid grid-cols-3 bg-card border border-border rounded-md overflow-hidden text-center divide-x divide-border shadow-sm tabular-nums">
            <div className="px-2 py-2 bg-background/50 flex flex-col items-center justify-center">
              <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5 mb-0.5">
                <Layers className="w-3 h-3" aria-hidden="true" />
                Ligas
              </div>
              <div className="text-lg font-heading font-bold text-foreground">
                {validation.totalLeagues}
              </div>
            </div>

            <div className="px-2 py-2 bg-background/50 flex flex-col items-center justify-center">
              <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5 mb-0.5">
                <Trophy className="w-3 h-3" aria-hidden="true" />
                Copas
              </div>
              <div className="text-lg font-heading font-bold text-secondary">
                {validation.totalCups}
              </div>
            </div>

            {/* Regra: A05-14 — KPI Clubes reflete especificamente o casamento com o Passo 01 */}
            <div
              className={cn(
                "px-2 py-2 flex flex-col items-center justify-center border-b-2 transition-colors",
                validation.clubsMatchStep1
                  ? "border-primary bg-primary/5"
                  : "border-destructive bg-destructive/5",
              )}
            >
              <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5 mb-0.5">
                <Users className="w-3 h-3" aria-hidden="true" />
                Clubes
              </div>
              <div
                className={cn(
                  "text-lg font-heading font-bold transition-colors",
                  validation.clubsMatchStep1
                    ? "text-primary"
                    : "text-destructive",
                )}
              >
                {validation.step1ClubsCount !== null &&
                !validation.clubsMatchStep1
                  ? `${validation.totalClubs}/${validation.step1ClubsCount}`
                  : validation.totalClubs}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex-1 overflow-y-auto p-4 space-y-8 scrollbar-thin">
          <section className="space-y-4">
            <h3 className="font-heading font-semibold text-sm uppercase tracking-widest flex items-center gap-2 text-muted-foreground">
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full shadow-sm bg-quaternary"
              />
              Pirâmide de Ligas
            </h3>

            <div className="space-y-2.5">
              {leagues.map((league) => {
                const style = getDivisionStyle(league.divisionLevel);
                const rounds = calculateTotalRounds(
                  league.clubsCount,
                  league.format,
                );
                const derivedCupQuals = getDerivedLeagueCupQualifications(
                  league,
                  cups,
                );
                const uniqueCupPositions = new Set<number>();
                for (const qual of derivedCupQuals) {
                  for (
                    let pos = qual.positionFrom;
                    pos <= qual.positionTo;
                    pos++
                  ) {
                    uniqueCupPositions.add(pos);
                  }
                }
                const cupQualifiersCount = uniqueCupPositions.size;
                const isBottomDivision =
                  league.divisionLevel === leagues.length;

                return (
                  <button
                    key={league.id}
                    type="button"
                    onClick={() => onSelectCompetition(league.id)}
                    className="w-full text-left relative overflow-hidden bg-card/50 hover:bg-card border border-border/60 hover:border-border p-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute top-0 left-0 w-1 h-full"
                      style={{ backgroundColor: league.color }}
                    />

                    <span className="flex items-center justify-between gap-2 pl-2">
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="font-heading font-bold text-sm text-foreground truncate">
                            {league.name.trim() || "Liga sem nome"}
                          </span>
                          {league.acronym.trim() && (
                            <span className="font-mono text-[9px] font-bold uppercase text-muted-foreground bg-muted px-1.5 py-0.5 rounded-sm shrink-0">
                              {league.acronym}
                            </span>
                          )}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px] text-muted-foreground tabular-nums">
                          <span>{league.clubsCount} clubes</span>
                          <span aria-hidden="true">•</span>
                          <span>{rounds} rod.</span>
                          <span aria-hidden="true">•</span>
                          <span className="truncate">
                            {summarizeScheduleCompact(
                              league,
                              estimateLeagueTotalCycles(league),
                            )}
                          </span>
                        </span>
                      </span>

                      <span className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className={cn(
                            "text-[10px] font-heading font-bold uppercase tracking-wider px-2 py-0.5 border",
                            style.badgeClass,
                          )}
                        >
                          {style.label}
                        </span>

                        <span className="flex items-center gap-2 text-[10px] font-mono font-bold tabular-nums">
                          {league.divisionLevel > 1 &&
                            league.promotionSlots > 0 && (
                              <span className="text-primary flex items-center gap-0.5">
                                <ArrowUp
                                  className="w-3 h-3"
                                  aria-hidden="true"
                                />
                                {league.promotionSlots}
                                <span className="sr-only"> sobem</span>
                              </span>
                            )}
                          {cupQualifiersCount > 0 && (
                            <span className="text-secondary flex items-center gap-0.5">
                              <Trophy
                                className="w-3 h-3"
                                aria-hidden="true"
                              />
                              {cupQualifiersCount}
                              <span className="sr-only"> vagas para copa</span>
                            </span>
                          )}
                          {!isBottomDivision && league.relegationSlots > 0 && (
                            <span className="text-destructive flex items-center gap-0.5">
                              <ArrowDown
                                className="w-3 h-3"
                                aria-hidden="true"
                              />
                              {league.relegationSlots}
                              <span className="sr-only"> rebaixados</span>
                            </span>
                          )}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="font-heading font-semibold text-sm uppercase tracking-widest flex items-center gap-2 text-muted-foreground">
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full shadow-sm bg-secondary"
              />
              Copas da Temporada
            </h3>

            {cups.length === 0 ? (
              <p className="text-xs text-muted-foreground bg-card/30 border border-dashed border-border/60 p-3">
                Nenhuma copa adicionada. Copas são opcionais e podem ser criadas
                a qualquer momento.
              </p>
            ) : (
              <div className="space-y-2.5">
                {cups.map((cup) => {
                  const summary = computeCupQualificationSummary(
                    cup,
                    leagues,
                    cups,
                  );
                  const cupCriticalIssues = getCupCriticalIssues(
                    cup,
                    leagues,
                    cups,
                    summary,
                    {
                      allReferences,
                      totalFederationClubs,
                    },
                  );
                  const cupTabErrors = getCompetitionTabErrorCounts(
                    validation,
                    cup.id,
                  );
                  const cupCrossErrors =
                    cupTabErrors.general +
                    cupTabErrors.qualification +
                    cupTabErrors.schedule;
                  const hasCupBlockingError =
                    cupCriticalIssues.length > 0 || cupCrossErrors > 0;
                  const missingEval = evaluateCupMissingOrigins(
                    cup,
                    leagues,
                    cups,
                  );
                  const cupCycles = estimateCupTotalCycles(
                    cup,
                    summary.initialStageSlots > 0
                      ? summary.initialStageSlots
                      : Math.max(0, cup.totalSlots - summary.byeStageSlots),
                    summary.byeStageSlots,
                  );
                  const contingencyLabel =
                    missingEval.hasPendingOrigins && cup.missingOriginContingency
                      ? MISSING_ORIGIN_CONTINGENCY_LABELS[
                          cup.missingOriginContingency
                        ].title
                      : null;
                  const isContingencyPending =
                    missingEval.hasPendingOrigins &&
                    cup.missingOriginContingency === null;

                  // Regra: A06-13 — badge da sidebar alinhado com getCupCriticalIssues
                  const quotaColor = hasCupBlockingError
                    ? "text-destructive border-destructive/30 bg-destructive/10"
                    : "text-secondary border-secondary/30 bg-secondary/10";

                  return (
                    <button
                      key={cup.id}
                      type="button"
                      onClick={() => onSelectCompetition(cup.id)}
                      className="w-full text-left relative overflow-hidden bg-card/50 hover:bg-card border border-border/60 hover:border-border p-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute top-0 left-0 w-1 h-full"
                        style={{ backgroundColor: cup.color }}
                      />

                      <span className="flex items-center justify-between gap-2 pl-2">
                        <span className="min-w-0">
                          <span className="flex items-center gap-2">
                            <span className="font-heading font-bold text-sm text-foreground truncate">
                              {cup.name.trim() || "Copa sem nome"}
                            </span>
                            {cup.acronym.trim() && (
                              <span className="font-mono text-[9px] font-bold uppercase text-muted-foreground bg-muted px-1.5 py-0.5 rounded-sm shrink-0">
                                {cup.acronym}
                              </span>
                            )}
                          </span>
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px] text-muted-foreground">
                            <span className="truncate">
                              {CUP_FORMAT_LABELS[cup.cupFormat]}
                            </span>
                            <span aria-hidden="true">•</span>
                            <span className="truncate">
                              {summarizeScheduleCompact(cup, cupCycles)}
                            </span>
                          </span>
                          {isContingencyPending && (
                            <span className="mt-1 inline-flex items-center rounded-sm border border-destructive/35 bg-destructive/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-destructive">
                              Contingência T1 pendente
                            </span>
                          )}
                          {contingencyLabel && (
                            <span className="mt-1 inline-flex items-center rounded-sm border border-quaternary/35 bg-quaternary/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-quaternary">
                              T1: {contingencyLabel}
                            </span>
                          )}
                        </span>

                        <span
                          className={cn(
                            "text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 border shrink-0 tabular-nums",
                            quotaColor,
                          )}
                        >
                          {summary.allocatedSlots}/{cup.totalSlots}
                          <span className="sr-only">
                            {hasCupBlockingError
                              ? " vagas (copa com pendências)"
                              : " vagas preenchidas"}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading font-semibold text-sm uppercase tracking-widest flex items-center gap-2 text-muted-foreground">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shadow-sm bg-primary"
                />
                Checklist de Regras
              </h3>
              <span aria-live="polite" className="sr-only">
                {validation.errorCount === 0
                  ? `Configuração válida com ${validation.warningCount} aviso(s).`
                  : `${validation.errorCount} pendência(s) crítica(s) e ${validation.warningCount} aviso(s).`}
              </span>
            </div>

            <div className="space-y-3">
              {validation.items.map((item) => (
                <ValidationAlertCard
                  key={item.id}
                  severity={item.severity}
                  title={item.title}
                  description={item.description}
                  actions={item.targets?.map((target) => ({
                    key: `${item.id}-${target.competitionId}-${target.tab ?? "default"}`,
                    label: `Ir para ${target.label}`,
                    onClick: () =>
                      onSelectCompetition(
                        target.competitionId,
                        target.tab,
                        target.focusElementId,
                      ),
                  }))}
                />
              ))}
            </div>
          </section>
        </CardContent>

        <div className="bg-card/50 border-t border-border mt-auto shrink-0">
          <CardFooter className="p-5 flex-col gap-2.5 bg-transparent z-10 border-none">
            {/* Regra: A05-05 — CTA sempre claro ("Avançar para Finanças"), auto-save contínuo e bloqueio em loading/erro OPT */}
            <Button
              type="button"
              disabled={!canProceed}
              onClick={onContinue}
              className={cn(
                "w-full h-12 font-heading font-bold text-sm uppercase tracking-widest flex items-center justify-center gap-2 transition-all motion-reduce:transition-none duration-300",
                canProceed
                  ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_15px_color-mix(in_srgb,var(--primary)_45%,transparent)] cursor-pointer"
                  : "bg-muted text-muted-foreground opacity-60 cursor-not-allowed",
              )}
            >
              {isLoadingSnapshot ? (
                <>
                  <Lock className="w-5 h-5" aria-hidden="true" />
                  Carregando Catálogo...
                </>
              ) : snapshotLoadError ? (
                <>
                  <Lock className="w-5 h-5" aria-hidden="true" />
                  Catálogo Indisponível
                </>
              ) : validation.isValid ? (
                <>
                  Avançar para Finanças
                  <ArrowRight className="w-5 h-5" aria-hidden="true" />
                </>
              ) : (
                <>
                  <Lock className="w-5 h-5" aria-hidden="true" />
                  Corrija os Erros
                </>
              )}
            </Button>

            <Button
              asChild
              variant="ghost"
              size="sm"
              className="w-full text-[11px] font-heading uppercase tracking-widest text-muted-foreground hover:text-foreground"
            >
              <Link href={WIZARD_ROUTES.setup}>
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Voltar ao Passo 01
              </Link>
            </Button>

            <p
              aria-live="polite"
              className={cn(
                "text-center font-sans font-bold text-[10px] uppercase tracking-widest",
                submitError || snapshotLoadError
                  ? "text-destructive"
                  : "text-muted-foreground",
              )}
            >
              {submitError
                ? submitError
                : isLoadingSnapshot
                  ? "Aguarde a sincronização do catálogo OPT..."
                  : snapshotLoadError
                    ? "Tente recarregar o catálogo OPT no banner superior para continuar."
                    : validation.isValid
                      ? "Rascunho salvo automaticamente • Próximo: Orçamento & Premiações"
                  : "Resolva as pendências vermelhas para habilitar"}
            </p>
          </CardFooter>
        </div>
      </Card>
    </aside>
  );
}
