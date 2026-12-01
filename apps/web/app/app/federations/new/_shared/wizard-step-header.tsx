import Link from "next/link";
import { cn } from "@repo/ui/lib/utils";
import { WIZARD_STEPS } from "./wizard-steps";

interface WizardStepHeaderProps {
  currentStep: number;
  badgeLabel: string;
  title: string;
  highlight: string;
  description: string;
}

export function WizardStepHeader({
  currentStep,
  badgeLabel,
  title,
  highlight,
  description,
}: WizardStepHeaderProps) {
  const totalSteps = WIZARD_STEPS.length;
  const formattedCurrent = String(currentStep).padStart(2, "0");
  const formattedTotal = String(totalSteps).padStart(2, "0");

  return (
    <header className="mb-8 flex flex-col lg:flex-row lg:justify-between lg:items-start gap-6 relative z-10 border-b border-border/40 pb-8">
      <div className="max-w-2xl mt-1">
        <div className="flex flex-wrap items-center gap-4 mb-4">
          <div className="flex items-center gap-1.5 bg-primary/10 px-2.5 py-1 rounded-sm border border-primary/30 w-fit">
            <span
              aria-hidden="true"
              className="size-1.5 bg-primary rounded-full motion-safe:animate-pulse shadow-[0_0_10px_var(--primary)]"
            />
            <span className="text-primary font-heading font-bold text-[10px] tracking-widest uppercase mt-0.5">
              {badgeLabel}
            </span>
          </div>

          <span className="text-muted-foreground font-heading font-bold text-[11px] tracking-[0.2em] uppercase mt-0.5 flex items-center gap-2 tabular-nums">
            <span
              aria-hidden="true"
              className="w-1 h-1 rounded-full bg-muted-foreground/70"
            />
            Passo {formattedCurrent} de {formattedTotal}
          </span>
        </div>

        <h1 className="text-4xl md:text-5xl font-heading uppercase font-black tracking-tighter text-foreground mb-3">
          {title}{" "}
          <span className="text-primary drop-shadow-[0_0_15px_color-mix(in_srgb,var(--primary)_40%,transparent)]">
            {highlight}
          </span>
        </h1>

        <p className="text-muted-foreground font-sans font-medium text-sm leading-relaxed">
          {description}
        </p>
      </div>

      <nav
        aria-label="Etapas de criação da federação"
        className="flex flex-col border-l-2 border-border/30 pl-5 py-1 relative shrink-0 min-w-[270px]"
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

            const stepContent = (
              <>
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-primary shadow-[0_0_8px_var(--primary)] shrink-0"
                  />
                ) : isCompleted ? (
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

                <span className="flex items-center">
                  SEQ_0{step.id}: {step.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="ml-2 motion-safe:animate-pulse text-primary text-base leading-none mb-1"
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
                  isActive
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
    </header>
  );
}
