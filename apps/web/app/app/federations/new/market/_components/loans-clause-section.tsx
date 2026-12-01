"use client";

import {
  AlertTriangle,
  ArrowLeftRight,
  FileCheck2,
  FileSignature,
  Undo2,
} from "lucide-react";
import { Label } from "@repo/ui/components/ui/label";
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import type { OperationsConfig } from "./operations-types";
import type { OperationsValidationSummary } from "./operations-validation";
import { MarketLockedNotice } from "./market-locked-notice";

interface LoansClauseSectionProps {
  config: OperationsConfig;
  validation: OperationsValidationSummary;
  onUpdateConfig: (patch: Partial<OperationsConfig>) => void;
}

export function LoansClauseSection({
  config,
  validation,
  onUpdateConfig,
}: LoansClauseSectionProps) {
  const loanExceedsLeague =
    validation.isMarketEffectivelyActive &&
    config.loansEnabled &&
    validation.maxLeagueRounds !== null &&
    config.loanMaxDurationRounds > validation.maxLeagueRounds;

  const badgeText = `${config.loansEnabled ? `Emp. ≤${config.loanMaxDurationRounds}r` : "Emp. Off"} • ${config.releaseClauseEnabled ? (config.releaseClauseMandatory ? "Cláusula Obrig." : "Cláusula Opc.") : "Cláusula Off"}`;

  return (
    <SectionCard
      id="step4-loans-clause"
      title="8. Empréstimos e Cláusula"
      description="Configure empréstimos temporários entre clubes (sincronizados com a regra salarial do Passo 03) e a política de cláusula de rescisão contratual."
      icon={<FileSignature className="w-4 h-4" />}
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-primary/10 text-primary border border-primary/25 tabular-nums">
          {badgeText}
        </span>
      }
    >
      {validation.isMarketLocked && (
        <MarketLockedNotice
          emergencyWindowEnabled={config.emergencyWindowEnabled}
          emergencyMessage="empréstimos e acionamento de cláusulas ficam disponíveis apenas em janela de emergência."
          closedMessage="com o regime Fechado e sem janela de emergência, empréstimos e cláusulas ficam bloqueados."
        />
      )}

      {/* Empréstimos */}
      <div className="flex flex-col gap-3">
        <ToggleSettingRow
          id="step4-loans-enabled-toggle"
          title="Empréstimos entre Clubes"
          description="Permite ceder atletas temporariamente a outro clube durante a janela de propostas. Sincronizado com quem paga o salário no Passo 03."
          icon={<ArrowLeftRight className="size-5" />}
          badge={
            <span className="font-mono text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-sm bg-secondary/15 text-secondary border border-secondary/30">
              Sync Passo 03
            </span>
          }
          checked={config.loansEnabled}
          onCheckedChange={(loansEnabled) => onUpdateConfig({ loansEnabled })}
        />

        {config.loansEnabled && (
          <div className="pl-4 border-l-2 border-primary/35 flex flex-col gap-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <div className="flex flex-col gap-2 max-w-sm">
              <Label
                htmlFor="step4-loan-max-rounds"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Duração máxima em rodadas
              </Label>
              <NumberStepper
                id="step4-loan-max-rounds"
                label="Duração máxima de empréstimo em rodadas"
                value={config.loanMaxDurationRounds}
                onChange={(loanMaxDurationRounds) =>
                  onUpdateConfig({ loanMaxDurationRounds })
                }
                min={1}
                max={62}
                suffix="rod."
                tone={loanExceedsLeague ? "quaternary" : "primary"}
                describedBy={
                  loanExceedsLeague
                    ? "step4-loan-max-rounds-warning"
                    : undefined
                }
                className="max-w-xs"
              />
              {loanExceedsLeague && validation.maxLeagueRounds && (
                <p
                  id="step4-loan-max-rounds-warning"
                  className="text-[11px] font-medium text-quaternary flex items-center gap-1.5"
                >
                  <AlertTriangle
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  Maior que o total da maior liga ({validation.maxLeagueRounds}{" "}
                  rodadas).
                </p>
              )}
            </div>

            <ToggleSettingRow
              id="step4-loan-origin-recall-toggle"
              title="Clube de Origem Pode Cancelar"
              description="Permite que o clube dono do passe encerre o empréstimo antecipadamente e solicite o retorno do jogador."
              icon={<Undo2 className="size-5" />}
              checked={config.loanOriginCanRecall}
              onCheckedChange={(loanOriginCanRecall) =>
                onUpdateConfig({ loanOriginCanRecall })
              }
            />
          </div>
        )}
      </div>

      {/* Cláusula de rescisão */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
        <ToggleSettingRow
          id="step4-release-clause-toggle"
          title="Cláusula de Rescisão"
          description="Permite estipular multa rescisória em contrato. Ao pagar o valor com a janela de propostas aberta, a transferência ocorre sem depender do aceite do vendedor."
          icon={<FileSignature className="size-5" />}
          accent="secondary"
          checked={config.releaseClauseEnabled}
          onCheckedChange={(releaseClauseEnabled) =>
            onUpdateConfig({ releaseClauseEnabled })
          }
        />

        {config.releaseClauseEnabled && (
          <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <ToggleSettingRow
              id="step4-release-clause-mandatory-toggle"
              title="Obrigatória em Todo Contrato"
              description="Exige que todo jogador do elenco tenha um valor de cláusula de rescisão definido."
              icon={<FileCheck2 className="size-5" />}
              accent="secondary"
              checked={config.releaseClauseMandatory}
              onCheckedChange={(releaseClauseMandatory) =>
                onUpdateConfig({ releaseClauseMandatory })
              }
            />
          </div>
        )}
      </div>
    </SectionCard>
  );
}
