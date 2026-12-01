"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import type { StepAuditStatus } from "./review-validation";

interface ReviewReadinessBarProps {
  stepStatuses: StepAuditStatus[];
  readinessPct: number;
}

function renderStatusIcon(status: StepAuditStatus["status"]) {
  switch (status) {
    case "ok":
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
    case "error":
      return (
        <XCircle
          className="size-3.5 shrink-0 text-destructive"
          aria-hidden="true"
        />
      );
  }
}

export function ReviewReadinessBar({
  stepStatuses,
  readinessPct,
}: ReviewReadinessBarProps) {
  return (
    <section
      aria-label="Status consolidado dos 6 passos do wizard"
      className="rounded-lg border border-border/70 bg-bento-card/85 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          Auditoria dos 6 Passos
        </span>
        <span className="font-heading text-xs font-black uppercase tracking-wider text-foreground tabular-nums">
          Prontidão:{" "}
          <span
            className={cn(
              readinessPct === 100 ? "text-primary" : "text-quaternary",
            )}
          >
            {readinessPct}%
          </span>
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-6">
        {stepStatuses.map((step) => {
          const isCurrent = step.stepId === 6;
          const badgeTone =
            step.status === "error"
              ? "border-destructive/45 bg-destructive/10"
              : step.status === "warning"
                ? "border-quaternary/45 bg-quaternary/10"
                : "border-primary/35 bg-primary/8";

          const content = (
            <>
              <div className="flex items-center justify-between gap-1.5 w-full">
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  0{step.stepId}
                </span>
                {renderStatusIcon(step.status)}
              </div>
              <span className="font-heading text-xs font-bold uppercase tracking-tight text-foreground truncate w-full">
                {step.shortLabel}
              </span>
              <span className="font-sans text-[10px] text-muted-foreground tabular-nums truncate w-full">
                {step.errorCount > 0
                  ? `${step.errorCount} ${step.errorCount === 1 ? "erro" : "erros"}`
                  : step.warningCount > 0
                    ? `${step.warningCount} ${step.warningCount === 1 ? "aviso" : "avisos"}`
                    : step.savedInSession
                      ? "Salvo"
                      : "Padrão"}
              </span>
            </>
          );

          if (isCurrent) {
            return (
              <div
                key={step.stepId}
                aria-current="step"
                className={cn(
                  "flex flex-col items-start gap-1 rounded-md border px-3 py-2",
                  badgeTone,
                )}
              >
                {content}
              </div>
            );
          }

          return (
            <Link
              key={step.stepId}
              href={step.href}
              title={`Abrir Passo 0${step.stepId}: ${step.label}`}
              className={cn(
                "flex flex-col items-start gap-1 rounded-md border px-3 py-2 transition-colors hover:border-foreground/40 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card",
                badgeTone,
              )}
            >
              {content}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
