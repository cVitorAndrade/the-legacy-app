"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { WIZARD_STEPS } from "./wizard-steps";
import {
  WIZARD_STEP_STATUS_EVENT,
  readWizardStepStatuses,
  type WizardStepStatusMap,
} from "./wizard-storage-schemas";

interface WizardStepNavProps {
  currentStep: number;
}

/**
 * Navegação interativa entre as 6 etapas do Wizard com navegação livre preservada
 * e indicadores reativos de pendência por passo (`A04-01`, `T04-07`).
 */
export function WizardStepNav({ currentStep }: WizardStepNavProps) {
  const totalSteps = WIZARD_STEPS.length;
  const [stepStatuses, setStepStatuses] = useState<WizardStepStatusMap>({});

  useEffect(() => {
    const syncStatuses = () => {
      setStepStatuses(readWizardStepStatuses());
    };

    syncStatuses();
    window.addEventListener(WIZARD_STEP_STATUS_EVENT, syncStatuses);
    window.addEventListener("storage", syncStatuses);
    return () => {
      window.removeEventListener(WIZARD_STEP_STATUS_EVENT, syncStatuses);
      window.removeEventListener("storage", syncStatuses);
    };
  }, []);

  return (
    <nav
      aria-label="Etapas de criação da federação"
      className="flex flex-col border-l-2 border-border/30 pl-5 py-1 relative shrink-0 min-w-[290px]"
    >
      <div
        aria-hidden="true"
        className="absolute -left-0.5 top-0 w-0.5 bg-primary shadow-[0_0_8px_var(--primary)] transition-all motion-reduce:transition-none duration-700 ease-out"
        style={{ height: `${(currentStep / totalSteps) * 100}%` }}
      />

      <ol className="space-y-3 font-mono text-[10px] tracking-widest uppercase">
        {WIZARD_STEPS.map((step) => {
          const isActive = currentStep === step.id;
          const isCompleted = currentStep > step.id;
          const canNavigate = step.implemented && !isActive;
          const status = stepStatuses[String(step.id)];
          const hasBlockingErrors =
            status !== undefined && status.blockingErrorsCount > 0;
          const isValidated = status !== undefined && status.isValid;

          const pendingCount = status?.blockingErrorsCount ?? 0;

          const stepContent = (
            <>
              {hasBlockingErrors ? (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-destructive shadow-[0_0_8px_var(--destructive)] shrink-0"
                />
              ) : isActive ? (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-primary shadow-[0_0_8px_var(--primary)] shrink-0"
                />
              ) : isCompleted || isValidated ? (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-foreground/70 shrink-0"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full border border-muted-foreground/75 shrink-0"
                />
              )}

              <span className="flex items-center gap-2 min-w-0">
                <span className="truncate">
                  SEQ_0{step.id}: {step.label}
                </span>

                {hasBlockingErrors ? (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-destructive/45 bg-destructive/15 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-destructive tabular-nums shrink-0">
                    <AlertTriangle
                      className="w-2.5 h-2.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span aria-hidden="true">{pendingCount} pend.</span>
                    <span className="sr-only">
                      {pendingCount}{" "}
                      {pendingCount === 1
                        ? "pendência bloqueante"
                        : "pendências bloqueantes"}{" "}
                      na etapa {step.id}
                    </span>
                  </span>
                ) : isValidated && !isActive ? (
                  <span className="inline-flex items-center text-primary shrink-0">
                    <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                    <span className="sr-only">Etapa {step.id} validada</span>
                  </span>
                ) : null}

                {isActive && (
                  <span
                    aria-hidden="true"
                    className="motion-safe:animate-pulse text-primary text-base leading-none mb-1"
                  >
                    _
                  </span>
                )}
              </span>
            </>
          );

          return (
            <li
              key={step.id}
              aria-current={isActive ? "step" : undefined}
              className={cn(
                "flex items-center gap-3 transition-colors duration-300",
                hasBlockingErrors && !isActive
                  ? "text-destructive"
                  : isActive
                    ? "text-primary font-bold"
                    : isCompleted
                      ? "text-foreground/80"
                      : step.implemented
                        ? "text-muted-foreground"
                        : "text-muted-foreground/55",
              )}
            >
              {canNavigate ? (
                <Link
                  href={step.href}
                  className="flex items-center gap-3 hover:text-primary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {stepContent}
                </Link>
              ) : (
                <span className="flex items-center gap-3">{stepContent}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
