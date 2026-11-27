"use client";

import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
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
  calculateTotalRounds,
  computeCupQualificationSummary,
  getDerivedLeagueCupQualifications,
  type CompetitionsValidationSummary,
  type CompetitionTabKey,
} from "./competition-validation";
import {
  CUP_FORMAT_LABELS,
  getDivisionStyle,
  type CupConfig,
  type LeagueConfig,
} from "./types";

interface CompetitionsSummarySidebarProps {
  leagues: LeagueConfig[];
  cups: CupConfig[];
  validation: CompetitionsValidationSummary;
  draftSaved: boolean;
  submitError: string | null;
  onSelectCompetition: (
    competitionId: string,
    tab?: CompetitionTabKey,
  ) => void;
  onContinue: () => void;
}

export function CompetitionsSummarySidebar({
  leagues,
  cups,
  validation,
  draftSaved,
  submitError,
  onSelectCompetition,
  onContinue,
}: CompetitionsSummarySidebarProps) {
  return (
    <aside
      aria-label="Resumo e validação das competições"
      className="w-full lg:h-screen flex flex-col shrink-0 lg:sticky lg:top-0"
    >
      <Card className="w-full h-full flex flex-col shrink-0 overflow-hidden bg-bento-card border-l border-border shadow-2xl rounded-none">
        <CardHeader className="border-b border-border/50 bg-card/30 p-4 flex flex-col gap-5 shrink-0">
          <div className="flex justify-between items-center gap-2">
            <h2 className="font-heading font-black text-xl tracking-tight uppercase text-foreground leading-none">
              Validação das Competições
            </h2>
            <ShieldCheck
              aria-hidden="true"
              className={cn(
                "w-6 h-6 transition-colors shrink-0",
                validation.isValid ? "text-primary" : "text-destructive",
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

            <div
              className={cn(
                "px-2 py-2 flex flex-col items-center justify-center border-b-2 transition-colors",
                validation.isValid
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
                  validation.isValid ? "text-primary" : "text-destructive",
                )}
              >
                {validation.totalClubs}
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
                        <span className="flex items-center gap-2 mt-1 text-[11px] text-muted-foreground tabular-nums">
                          <span>{league.clubsCount} clubes</span>
                          <span aria-hidden="true">•</span>
                          <span>{rounds} rod.</span>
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
                          {league.relegationSlots > 0 && (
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

                  const quotaColor =
                    summary.overflowSlots > 0
                      ? "text-destructive border-destructive/30 bg-destructive/10"
                      : summary.isExactMatch
                        ? "text-secondary border-secondary/30 bg-secondary/10"
                        : "text-quaternary border-quaternary/30 bg-quaternary/10";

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
                          <span className="block mt-1 text-[11px] text-muted-foreground truncate">
                            {CUP_FORMAT_LABELS[cup.cupFormat]}
                          </span>
                        </span>

                        <span
                          className={cn(
                            "text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 border shrink-0 tabular-nums",
                            quotaColor,
                          )}
                        >
                          {summary.allocatedSlots}/{cup.totalSlots}
                          <span className="sr-only"> vagas preenchidas</span>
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
                      onSelectCompetition(target.competitionId, target.tab),
                  }))}
                />
              ))}
            </div>
          </section>
        </CardContent>

        <div className="bg-card/50 border-t border-border mt-auto shrink-0">
          <CardFooter className="p-6 flex-col gap-3 bg-transparent z-10 border-none">
            <Button
              type="button"
              disabled={!validation.isValid}
              onClick={onContinue}
              className={cn(
                "w-full h-12 font-heading font-bold text-sm uppercase tracking-widest flex items-center justify-center gap-2 transition-all duration-300 cursor-pointer",
                validation.isValid
                  ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:scale-[1.02] shadow-[0_0_15px_var(--primary)]"
                  : "bg-muted text-muted-foreground opacity-60",
              )}
            >
              {validation.isValid ? (
                <>
                  {draftSaved
                    ? "Competições Salvas"
                    : "Avançar para Finanças"}
                  {draftSaved ? (
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="w-5 h-5" aria-hidden="true" />
                  )}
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
                submitError
                  ? "text-destructive"
                  : draftSaved
                    ? "text-primary"
                    : "text-muted-foreground",
              )}
            >
              {submitError
                ? submitError
                : draftSaved
                  ? "Rascunho das competições salvo com sucesso"
                  : validation.isValid
                    ? "Passo 02 validado • Próximo: Orçamento & Premiações"
                    : "Resolva as pendências vermelhas para habilitar"}
            </p>
          </CardFooter>
        </div>
      </Card>
    </aside>
  );
}
