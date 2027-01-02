"use client";

import { AlertTriangle, ShieldAlert, Sparkles } from "lucide-react";
import {
  MISSING_ORIGIN_CONTINGENCIES,
  type CupMissingOriginsEvaluation,
  type MissingOriginContingency,
} from "@repo/contracts";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../../_shared/selectable-option-card";
import { MISSING_ORIGIN_CONTINGENCY_LABELS } from "../types";

interface CupMissingOriginContingencyPanelProps {
  id: string;
  idPrefix: string;
  evaluation: CupMissingOriginsEvaluation;
  selectedContingency: MissingOriginContingency | null;
  onSelectContingency: (contingency: MissingOriginContingency) => void;
  resolvableOriginIds?: readonly string[];
  onAdjustToAfterAllOrigins?: () => void;
  variant?: "prominent" | "inline";
}

/**
 * Regra: CMP-QLF-02 (A06-01, 7C-2)
 * Painel compartilhado entre as abas `Classificação & Vagas` (topo) e `Calendário` (inline)
 * para escolha explícita de contingência T1 (`SKIP | MANUAL | RANDOM`) ou ajuste em 1 clique
 * do gatilho para `after_competition` (todas as origens).
 */
export function CupMissingOriginContingencyPanel({
  id,
  idPrefix,
  evaluation,
  selectedContingency,
  onSelectContingency,
  resolvableOriginIds = [],
  onAdjustToAfterAllOrigins,
  variant = "prominent",
}: CupMissingOriginContingencyPanelProps) {
  if (!evaluation.hasPendingOrigins) {
    return null;
  }

  const isPendingChoice = selectedContingency === null;
  const hasInheritedSkip = evaluation.inheritedSkipFromCupIds.length > 0;
  const canAdjustToAfterAll =
    !hasInheritedSkip &&
    resolvableOriginIds.length > 0 &&
    Boolean(onAdjustToAfterAllOrigins);

  const activeMeta = selectedContingency
    ? MISSING_ORIGIN_CONTINGENCY_LABELS[selectedContingency]
    : null;

  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={`${idPrefix}-contingency-heading`}
      className={cn(
        "rounded-lg border p-4 space-y-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring scroll-mt-6",
        isPendingChoice
          ? "border-destructive/60 bg-destructive/5"
          : "border-quaternary/45 bg-quaternary/5",
        variant === "inline" && "p-3.5",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            aria-hidden="true"
            className={cn(
              "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border",
              isPendingChoice
                ? "border-destructive/40 bg-destructive/15 text-destructive"
                : "border-quaternary/40 bg-quaternary/15 text-quaternary",
            )}
          >
            {isPendingChoice ? (
              <AlertTriangle className="h-4 w-4" />
            ) : (
              <ShieldAlert className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0 space-y-0.5">
            <h4
              id={`${idPrefix}-contingency-heading`}
              className="font-heading text-xs font-black uppercase tracking-wider text-foreground"
            >
              Edição Sem Resultado Prévio (T1 / Expansão)
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {isPendingChoice
                ? "Escolha obrigatória: uma ou mais origens ainda não terão tabela final encerrada no início desta copa na Temporada 1. Ajuste o calendário ou selecione explicitamente a contingência abaixo."
                : `Contingência ativa para a Temporada 1: ${activeMeta?.title}. Você pode alterar a política abaixo ou ajustar o gatilho do calendário.`}
            </p>
          </div>
        </div>

        <span
          role={isPendingChoice ? "alert" : "status"}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest",
            isPendingChoice
              ? "border-destructive/40 bg-destructive/15 text-destructive"
              : "border-quaternary/40 bg-quaternary/15 text-quaternary",
          )}
        >
          {isPendingChoice
            ? "Ação Obrigatória na T1"
            : `T1: ${activeMeta?.shortTitle}`}
        </span>
      </div>

      <ul
        className={cn(
          "list-disc pl-5 space-y-1 text-xs",
          isPendingChoice ? "text-destructive" : "text-quaternary",
        )}
      >
        {evaluation.pendingReasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>

      {canAdjustToAfterAll && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onAdjustToAfterAllOrigins}
            className="h-8 px-3 text-[11px] font-heading font-bold uppercase tracking-wider border-secondary/50 bg-secondary/10 text-secondary hover:bg-secondary/20 hover:text-secondary cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Ajustar para Após Encerramento de todas as origens
          </Button>
          <span className="text-[11px] text-muted-foreground">
            Resolve automaticamente sem precisar de contingência na T1.
          </span>
        </div>
      )}

      <SelectableOptionGroup
        id={`${idPrefix}-missing-origin-contingency-label`}
        label="Política de Contingência da Copa na Temporada 1"
        accent="secondary"
        gridClassName="grid-cols-1 md:grid-cols-3 gap-2.5"
      >
        {MISSING_ORIGIN_CONTINGENCIES.map((option, index) => {
          const meta = MISSING_ORIGIN_CONTINGENCY_LABELS[option];
          return (
            <SelectableOptionCard
              key={option}
              compact
              accent="secondary"
              selected={selectedContingency === option}
              focusable={isPendingChoice && index === 0}
              onSelect={() => onSelectContingency(option)}
              title={meta.title}
              description={meta.description}
            />
          );
        })}
      </SelectableOptionGroup>

      {hasInheritedSkip && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-quaternary/40 bg-quaternary/10 px-3 py-2 text-xs text-quaternary"
        >
          <AlertTriangle
            className="w-4 h-4 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            Atenção: uma copa de origem está configurada como{" "}
            <strong>Pular Edição</strong> na Temporada 1. Caso deseje pular esta
            edição em cascata, selecione <strong>Pular Edição</strong> acima.
          </span>
        </div>
      )}
    </section>
  );
}
