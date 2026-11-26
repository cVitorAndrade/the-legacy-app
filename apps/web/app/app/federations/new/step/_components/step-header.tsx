import { cn } from "@repo/ui/lib/utils";
import { WIZARD_STEPS } from "./types";

interface StepHeaderProps {
  currentStep?: number;
}

export function StepHeader({ currentStep = 2 }: StepHeaderProps) {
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
              Configuração das Competições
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
          Competições &amp;{" "}
          <span className="text-primary drop-shadow-[0_0_15px_color-mix(in_srgb,var(--primary)_40%,transparent)]">
            Formatos
          </span>
        </h1>

        <p className="text-muted-foreground font-sans font-medium text-sm leading-relaxed">
          Crie e estruture todas as ligas e copas oficiais da temporada. Defina
          divisões, formatos de pontos corridos e mata-mata, critérios de
          desempate, zonas de acesso e rebaixamento, regras de classificação
          para copas, calendário e homologação de partidas.
        </p>
      </div>

      <nav
        aria-label="Etapas de criação da federação"
        className="flex flex-col border-l-2 border-border/30 pl-5 py-1 relative shrink-0 min-w-[260px]"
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
                      : "text-muted-foreground/80",
                )}
              >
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
              </li>
            );
          })}
        </ol>
      </nav>
    </header>
  );
}
