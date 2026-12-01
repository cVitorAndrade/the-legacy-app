"use client";

import { ArrowLeftRight, Layers, Shield, Trophy, Users } from "lucide-react";
import { Switch } from "@repo/ui/components/ui/switch";
import { cn } from "@repo/ui/lib/utils";

interface FinancesContextBarProps {
  loansEnabled: boolean;
  clubsCount: number;
  divisionsCount: number;
  cupsCount: number;
  poolCount: number;
  onLoansEnabledChange: (enabled: boolean) => void;
}

export function FinancesContextBar({
  loansEnabled,
  clubsCount,
  divisionsCount,
  cupsCount,
  poolCount,
  onLoansEnabledChange,
}: FinancesContextBarProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-border/60 bg-bento-card/70 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground tabular-nums">
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-foreground/80">
          Contexto
        </span>
        <span aria-hidden="true" className="text-border">
          |
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Shield className="size-3.5 text-primary" aria-hidden="true" />
          <strong className="text-foreground font-heading">{clubsCount}</strong>{" "}
          {clubsCount === 1 ? "clube" : "clubes"}
        </span>
        <span aria-hidden="true" className="text-muted-foreground/50">
          •
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users className="size-3.5 text-primary/80" aria-hidden="true" />
          <strong className="text-foreground font-heading">{poolCount}</strong>{" "}
          na pool
        </span>
        <span aria-hidden="true" className="text-muted-foreground/50">
          •
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Layers className="size-3.5 text-secondary" aria-hidden="true" />
          <strong className="text-foreground font-heading">
            {divisionsCount}
          </strong>{" "}
          {divisionsCount === 1 ? "divisão" : "divisões"}
        </span>
        <span aria-hidden="true" className="text-muted-foreground/50">
          •
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Trophy className="size-3.5 text-quaternary" aria-hidden="true" />
          <strong className="text-foreground font-heading">{cupsCount}</strong>{" "}
          {cupsCount === 1 ? "copa" : "copas"}
        </span>
      </div>

      <label
        htmlFor="step3-loans-preview-toggle"
        className="inline-flex items-center gap-2 rounded-md border border-border/70 bg-background/70 px-2.5 py-1.5 cursor-pointer hover:border-border transition-colors w-fit"
      >
        <ArrowLeftRight
          className={cn(
            "size-3.5 transition-colors",
            loansEnabled ? "text-secondary" : "text-muted-foreground",
          )}
          aria-hidden="true"
        />
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Empréstimos (Mercado)
        </span>
        <Switch
          id="step3-loans-preview-toggle"
          checked={loansEnabled}
          onCheckedChange={onLoansEnabledChange}
          className="scale-90 border border-border/80 data-[state=unchecked]:bg-muted data-[state=checked]:bg-secondary data-[state=checked]:border-secondary"
        />
      </label>
    </div>
  );
}
