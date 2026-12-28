import { WIZARD_STEPS } from "./wizard-steps";
import { WizardStepNav } from "./wizard-step-nav";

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

      <WizardStepNav currentStep={currentStep} />
    </header>
  );
}
