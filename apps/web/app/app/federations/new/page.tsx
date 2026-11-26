"use client";

import { useState } from "react";
import { FederationOptUpload } from "./_components/federation-opt-upload";
import { OverallDistributionManager } from "./_components/overal-ditribution-manager";
import { PreAllocatedPlayers } from "./_components/pre-allocated-players";
import { SquadStructure } from "./_components/squad-structure";
import { FederationPlayerSelector } from "./_components/federation-player-selector";
import { FederationClubSelector } from "./_components/federation-club-selector";
import { RealTimeValidation } from "./_components/real-time-validation";

export default function CreateNewFederationPage() {
  const [currentStep, setCurrentStep] = useState<number>(1);

  const increment = () => {
    setCurrentStep((prev) => Math.min(prev + 1, steps.length));
  };

  const decrement = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const steps = [
    { id: 1, label: "IMPORTAÇÃO DE BASE" },
    { id: 2, label: "ESTRUTURA TÁTICA" },
    { id: 3, label: "REGRAS DE OVR" },
    { id: 4, label: "PRÉ-ALOCAÇÃO" },
    { id: 5, label: "REGRAS DE MERCADO" },
    { id: 6, label: "SORTEIO DO DRAFT" },
    { id: 7, label: "REVISÃO E DEPLOY" },
  ];

  return (
    <div className="py-4 flex flex-col gap-4">
      {/* <div className="flex gap-2">
        <button onClick={decrement} className="p-2 bg-muted text-xs rounded">
          -1
        </button>
        <button onClick={increment} className="p-2 bg-muted text-xs rounded">
          +1
        </button>
      </div> */}

      <header className="mb-10 flex flex-col lg:flex-row lg:justify-between lg:items-start gap-6 relative z-10 border-b border-border/40 pb-8">
        <div className="max-w-2xl mt-1">
          <div className="flex items-center gap-4 mb-4">
            <div className="flex items-center gap-1.5 bg-primary/10 px-2.5 py-1 rounded-sm border border-primary/30 w-fit shadow-[0_0_15px_rgba(var(--primary),0.05)]">
              <span className="size-1.5 bg-primary rounded-full animate-pulse shadow-[0_0_10px_var(--primary)]"></span>
              <span className="text-primary font-heading font-bold text-[10px] tracking-widest uppercase mt-0.5">
                Preparação do Draft
              </span>
            </div>
            <span className="text-muted-foreground font-heading font-bold text-[11px] tracking-[0.2em] uppercase mt-0.5 flex items-center gap-2">
              <div className="w-1 h-1 rounded-full bg-muted-foreground/50"></div>
              Passo 0{currentStep} de 0{steps.length}
            </span>
          </div>

          <h1 className="text-4xl md:text-5xl font-heading uppercase font-black tracking-tighter text-foreground mb-3">
            Setup de Base &{" "}
            <span className="text-primary drop-shadow-[0_0_15px_rgba(var(--primary),0.3)]">
              Regras
            </span>
          </h1>

          <p className="text-muted-foreground font-sans font-medium text-sm leading-relaxed">
            Importe o Option File para carregar os clubes e a pool de jogadores
            participantes. Configure a estrutura tática dos plantéis, estabeleça
            restrições de distribuição por Overall e valide o cenário ideal
            antes de executar o sorteio oficial.
          </p>
        </div>

        <div className="flex flex-col border-l-2 border-border/30 pl-5 py-1 relative shrink-0 min-w-[280px]">
          <div
            className="absolute -left-0.5 top-0 w-0.5 bg-primary shadow-[0_0_8px_var(--primary)] transition-all duration-700 ease-out"
            style={{ height: `${(currentStep / steps.length) * 100}%` }}
          ></div>

          <ul className="space-y-3 font-mono text-[10px] tracking-widest uppercase">
            {steps.map((step) => {
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id;

              return (
                <li
                  key={step.id}
                  className={`flex items-center gap-3 transition-colors duration-300 ${
                    isActive
                      ? "text-primary font-bold"
                      : isCompleted
                        ? "text-muted-foreground"
                        : "text-muted-foreground/40"
                  }`}
                >
                  {isActive ? (
                    <div className="w-1.5 h-1.5 rounded-full bg-primary shadow-[0_0_8px_var(--primary)] shrink-0"></div>
                  ) : isCompleted ? (
                    <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground shrink-0"></div>
                  ) : (
                    <div className="w-1.5 h-1.5 rounded-full border border-muted-foreground/40 shrink-0"></div>
                  )}

                  <span className="flex items-center">
                    SEQ_0{step.id}: {step.label}
                    {isActive && (
                      <span className="ml-2 animate-pulse text-primary text-base leading-none mb-1">
                        _
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-6 gap-6 mt-2">
        <div className="lg:col-span-4 flex flex-col gap-6">
          <FederationOptUpload />
          <div id="step1-squad-structure" className="scroll-mt-4">
            <SquadStructure />
          </div>

          <FederationClubSelector />

          <div id="step1-overall-rules" className="scroll-mt-4">
            <OverallDistributionManager />
          </div>
          <PreAllocatedPlayers />

          <div id="step1-player-selector" className="scroll-mt-4">
            <FederationPlayerSelector />
          </div>
        </div>

        <div className="lg:col-span-2">
          <RealTimeValidation />
        </div>
      </div>
    </div>
  );
}
