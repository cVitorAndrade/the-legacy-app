"use client";

import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Scale,
} from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import type { MatchesKpiSummary, MatchesViewTab } from "./matches-engine";

interface MatchesKpiStripProps {
  summary: MatchesKpiSummary;
  onJumpToTab: (tab: MatchesViewTab) => void;
}

export function MatchesKpiStrip({
  summary,
  onJumpToTab,
}: MatchesKpiStripProps) {
  return (
    <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4 tabular-nums">
      {/* KPI 1: Rodada & Progresso */}
      <div className="rounded-xl border border-border/80 bg-bento-card p-4">
        <dt className="flex items-center justify-between gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 truncate">
            <Activity
              className="size-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span className="truncate">Rodada em Curso</span>
          </span>
          <span className="font-mono text-primary">
            {summary.currentRoundProgressPercent}%
          </span>
        </dt>
        <dd className="mt-2 space-y-2">
          <p className="truncate font-heading text-xl font-black uppercase text-foreground sm:text-2xl">
            {summary.currentRoundLabel}
          </p>
          <div
            aria-hidden="true"
            className="h-1.5 w-full overflow-hidden rounded-full bg-card"
          >
            <div
              className="h-full w-full origin-left rounded-full bg-linear-to-r from-primary to-secondary transition-transform motion-reduce:transition-none"
              style={{
                transform: `scaleX(${summary.currentRoundProgressPercent / 100})`,
              }}
            />
          </div>
        </dd>
      </div>

      {/* KPI 2: Aguardando Aprovação */}
      <div className="rounded-xl border border-border/80 bg-bento-card p-4">
        <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <CheckCircle2
            className="size-3.5 shrink-0 text-quaternary"
            aria-hidden="true"
          />
          <span className="truncate">Aguardando Aprovação</span>
        </dt>
        <dd className="mt-2">
          <button
            type="button"
            onClick={() => onJumpToTab("approvals")}
            className="group flex w-full cursor-pointer items-baseline justify-between gap-2 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div>
              <p
                className={cn(
                  "font-heading text-2xl font-black",
                  summary.pendingApprovalCount > 0
                    ? "text-quaternary"
                    : "text-foreground",
                )}
              >
                {summary.pendingApprovalCount}
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-muted-foreground group-hover:text-foreground">
                {summary.pendingApprovalCount > 0
                  ? "Abrir fila de súmulas"
                  : "Nenhuma súmula pendente"}
              </p>
            </div>
          </button>
        </dd>
      </div>

      {/* KPI 3: Conflitos Abertos */}
      <div
        className={cn(
          "rounded-xl border bg-bento-card p-4",
          summary.openConflictsCount > 0
            ? "border-tertiary/45"
            : "border-border/80",
        )}
      >
        <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <Scale
            className="size-3.5 shrink-0 text-tertiary"
            aria-hidden="true"
          />
          <span className="truncate">Conflitos em Aberto</span>
        </dt>
        <dd className="mt-2">
          <button
            type="button"
            onClick={() => onJumpToTab("conflicts")}
            className="group flex w-full cursor-pointer items-baseline justify-between gap-2 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div>
              <p
                className={cn(
                  "font-heading text-2xl font-black",
                  summary.openConflictsCount > 0
                    ? "text-tertiary"
                    : "text-foreground",
                )}
              >
                {summary.openConflictsCount}
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-muted-foreground group-hover:text-foreground">
                {summary.openConflictsCount > 0
                  ? "Abrir sala de arbitragem"
                  : "Sem disputas abertas"}
              </p>
            </div>
          </button>
        </dd>
      </div>

      {/* KPI 4: Prazos Críticos / Jogos Homologados */}
      <div className="rounded-xl border border-border/80 bg-bento-card p-4">
        <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <AlertTriangle
            className="size-3.5 shrink-0 text-secondary"
            aria-hidden="true"
          />
          <span className="truncate">Prazos Críticos</span>
        </dt>
        <dd className="mt-2">
          <button
            type="button"
            onClick={() => onJumpToTab("approvals")}
            className="group flex w-full cursor-pointer items-baseline justify-between gap-2 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div>
              <p className="font-heading text-2xl font-black text-foreground">
                {summary.urgentDeadlinesCount}
                <span className="ml-1.5 font-mono text-xs font-semibold text-primary">
                  • {summary.confirmedCount} OK
                </span>
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-muted-foreground group-hover:text-foreground">
                {summary.scheduledCount} agendados no recorte
              </p>
            </div>
          </button>
        </dd>
      </div>
    </dl>
  );
}
