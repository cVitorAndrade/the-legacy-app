"use client";

import {
  AlertTriangle,
  ArrowLeftRight,
  FileSignature,
  Info,
  Undo2,
} from "lucide-react";
import {
  MAX_LOAN_DURATION_ROUNDS,
  MIN_LOAN_DURATION_ROUNDS,
} from "@repo/contracts";
import { Button } from "@repo/ui/components/ui/button";
import { Label } from "@repo/ui/components/ui/label";
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import type {
  OperationQuickFixAction,
  OperationsConfig,
} from "./operations-types";
import type { OperationsValidationSummary } from "./operations-validation";
import { MarketLockedNotice } from "./market-locked-notice";

interface LoansSectionProps {
  config: OperationsConfig;
  validation: OperationsValidationSummary;
  onUpdateConfig: (patch: Partial<OperationsConfig>) => void;
  onApplyQuickFix: (fix: OperationQuickFixAction) => void;
}

export function LoansSection({
  config,
  validation,
  onUpdateConfig,
  onApplyQuickFix,
}: LoansSectionProps) {
  const directProposalsDisabled = !config.directProposalsEnabled;
  const hasStaleLoansConflict = config.loansEnabled && directProposalsDisabled;

  const loanExceedsMaxLeague =
    validation.isMarketEffectivelyActive &&
    config.loansEnabled &&
    validation.maxLeagueRounds !== null &&
    config.loanMaxDurationRounds > validation.maxLeagueRounds;

  const loanExceedsMinLeague =
    !loanExceedsMaxLeague &&
    validation.isMarketEffectivelyActive &&
    config.loansEnabled &&
    validation.minLeagueRounds !== null &&
    config.loanMaxDurationRounds > validation.minLeagueRounds;

  const badgeText = !config.directProposalsEnabled
    ? "Requer Propostas"
    : config.loansEnabled
      ? `Emp. ≤${config.loanMaxDurationRounds}r`
      : "Emp. Off";

  return (
    <SectionCard
      id="step4-loans"
      title="8. Empréstimos entre Clubes"
      description="Configure empréstimos temporários entre clubes (sincronizados com a regra salarial do Passo 03 e com retorno automático ao clube de origem na virada de temporada)."
      icon={<FileSignature className="w-4 h-4" />}
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-primary/10 text-primary border border-primary/25 tabular-nums">
          {badgeText}
        </span>
      }
    >
      {validation.isMarketLocked && (
        <MarketLockedNotice message="empréstimos ficam pausados durante a temporada e valem caso dono ou admin abra uma Janela de Emergência em /market." />
      )}

      {hasStaleLoansConflict && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-destructive/45 bg-destructive/10 px-4 py-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              aria-hidden="true"
              className="size-4 text-destructive shrink-0 mt-0.5"
            />
            <p className="text-xs text-muted-foreground leading-relaxed">
              <strong className="text-destructive">
                Empréstimos exigem Propostas Diretas ativas:
              </strong>{" "}
              reative Propostas Diretas na Seção 5 ou desative Empréstimos.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              onClick={() => onApplyQuickFix("enable_direct_proposals")}
              className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
            >
              Ativar Propostas Diretas
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onApplyQuickFix("disable_loans")}
              className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
            >
              Desativar Empréstimos
            </Button>
          </div>
        </div>
      )}

      {directProposalsDisabled && !hasStaleLoansConflict && (
        <div className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-card/30 px-3.5 py-2.5">
          <Info
            aria-hidden="true"
            className="size-4 text-muted-foreground shrink-0 mt-0.5"
          />
          <p className="text-xs text-muted-foreground leading-relaxed">
            Para habilitar empréstimos entre clubes, ative{" "}
            <strong className="text-foreground">
              Propostas Diretas entre Clubes
            </strong>{" "}
            na Seção 5 (empréstimos herdam prazo de resposta, contrapropostas e
            aprovação).
          </p>
        </div>
      )}

      {/* Empréstimos */}
      <div className="flex flex-col gap-3">
        <ToggleSettingRow
          id="step4-loans-enabled-toggle"
          title="Empréstimos entre Clubes"
          description="Permite ceder atletas temporariamente a outro clube com janela aberta. Sincronizado com quem paga o salário no Passo 03."
          icon={<ArrowLeftRight className="size-5" />}
          badge={
            <span className="font-mono text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-sm bg-secondary/15 text-secondary border border-secondary/30">
              Sync Passo 03
            </span>
          }
          disabled={directProposalsDisabled}
          checked={config.loansEnabled}
          onCheckedChange={(loansEnabled) => onUpdateConfig({ loansEnabled })}
        />

        {config.loansEnabled && config.directProposalsEnabled && (
          <div className="pl-4 border-l-2 border-primary/35 flex flex-col gap-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <div className="flex flex-col gap-2 max-w-md">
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
                min={MIN_LOAN_DURATION_ROUNDS}
                max={MAX_LOAN_DURATION_ROUNDS}
                suffix="rod."
                tone={
                  loanExceedsMaxLeague || loanExceedsMinLeague
                    ? "quaternary"
                    : "primary"
                }
                describedBy={
                  loanExceedsMaxLeague || loanExceedsMinLeague
                    ? "step4-loan-max-rounds-warning"
                    : undefined
                }
                className="max-w-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                Contagem segue as rodadas da liga do clube que recebeu o atleta
                (com retorno automático ao encerrar a temporada).
              </p>
              {loanExceedsMaxLeague && validation.maxLeagueRounds && (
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
              {loanExceedsMinLeague && validation.minLeagueRounds && (
                <p
                  id="step4-loan-max-rounds-warning"
                  className="text-[11px] font-medium text-quaternary flex items-center gap-1.5"
                >
                  <AlertTriangle
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  Supera a menor divisão ({validation.minLeagueRounds} rodadas);
                  emprestados sempre retornam na virada de temporada.
                </p>
              )}
            </div>

            <ToggleSettingRow
              id="step4-loan-origin-recall-toggle"
              title="Clube de Origem Pode Solicitar Retorno (Recall)"
              description="Permite chamar o jogador de volta durante janela aberta, validando vaga no elenco (< 32 atletas), cancelando treino ativo e sem consumir o limite de entradas/saídas da janela."
              icon={<Undo2 className="size-5" />}
              checked={config.loanOriginCanRecall}
              onCheckedChange={(loanOriginCanRecall) =>
                onUpdateConfig({ loanOriginCanRecall })
              }
            />
          </div>
        )}
      </div>
    </SectionCard>
  );
}
