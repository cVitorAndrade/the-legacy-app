import { CalendarClock, Coins, Globe, Layers, Trophy } from "lucide-react";
import type {
  OperationCompetitionContext,
  OperationFinancesContext,
} from "./operations-types";
import type { OperationsValidationSummary } from "./operations-validation";

interface OperationsContextBarProps {
  timezone: string;
  competitions: readonly OperationCompetitionContext[];
  finances: OperationFinancesContext;
  validation: OperationsValidationSummary;
}

export function OperationsContextBar({
  timezone,
  competitions,
  finances,
  validation,
}: OperationsContextBarProps) {
  const leaguesCount = competitions.filter((c) => c.kind === "league").length;
  const cupsCount = competitions.filter((c) => c.kind === "cup").length;
  const symbol = finances.currencySymbol.trim() || "€";
  const shortestDays =
    validation.shortestRoundDurationHours !== null
      ? Math.round(validation.shortestRoundDurationHours / 24)
      : null;

  const hasManualDates = validation.competitionsWithManualDates.length > 0;
  const hasNoDates = validation.competitionsWithoutDates.length > 0;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border/60 bg-bento-card/70 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground tabular-nums">
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-foreground/80">
          Contexto
        </span>
        <span aria-hidden="true" className="text-border">
          |
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Layers className="size-3.5 text-primary" aria-hidden="true" />
          <strong className="text-foreground font-heading">
            {leaguesCount}
          </strong>{" "}
          {leaguesCount === 1 ? "liga" : "ligas"}
        </span>
        <span aria-hidden="true" className="text-muted-foreground/50">
          •
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Trophy className="size-3.5 text-secondary" aria-hidden="true" />
          <strong className="text-foreground font-heading">{cupsCount}</strong>{" "}
          {cupsCount === 1 ? "copa" : "copas"}
        </span>
        <span aria-hidden="true" className="text-muted-foreground/50">
          •
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarClock
            className="size-3.5 text-quaternary"
            aria-hidden="true"
          />
          {shortestDays !== null ? (
            <>
              Menor ciclo:{" "}
              <strong className="text-foreground font-heading">
                {shortestDays} {shortestDays === 1 ? "dia" : "dias"}
              </strong>
            </>
          ) : validation.allCompetitionsWithoutDates ? (
            <span>Sem datas fixas</span>
          ) : hasManualDates && hasNoDates ? (
            <span>Manual e Sem datas</span>
          ) : (
            <span>Calendário manual (por rodada)</span>
          )}
        </span>
        <span aria-hidden="true" className="text-muted-foreground/50">
          •
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Globe className="size-3.5 text-secondary/80" aria-hidden="true" />
          <span className="font-mono text-[11px] text-foreground">
            {timezone}
          </span>
        </span>
        <span aria-hidden="true" className="text-muted-foreground/50">
          •
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Coins className="size-3.5 text-primary/80" aria-hidden="true" />
          Moeda:{" "}
          <strong className="text-foreground font-mono">{symbol}</strong>
        </span>
      </div>

      <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-sm bg-primary/10 text-primary border border-primary/25 w-fit shrink-0">
        Política Única da Federação
      </span>
    </div>
  );
}
