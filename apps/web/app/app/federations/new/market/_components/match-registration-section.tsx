"use client";

import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Gavel,
  Info,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Label } from "@repo/ui/components/ui/label";
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import {
  RESULT_DETAIL_LABELS,
  type ConflictResolverRole,
  type OperationQuickFixAction,
  type OperationsConfig,
  type ResultApprovalMode,
  type ResultDetailLevel,
  type ResultRegisterMode,
} from "./operations-types";
import type { OperationsValidationSummary } from "./operations-validation";

interface MatchRegistrationSectionProps {
  config: OperationsConfig;
  validation: OperationsValidationSummary;
  autoExpireAdjustedNote: string | null;
  onUpdateConfig: (patch: Partial<OperationsConfig>) => void;
  onApplyQuickFix: (fix: OperationQuickFixAction) => void;
  onDismissAutoExpireNote: () => void;
}

const REGISTER_MODE_OPTIONS: ReadonlyArray<{
  value: ResultRegisterMode;
  title: string;
  description: string;
}> = [
  {
    value: "any",
    title: "Qualquer um dos dois",
    description:
      "Um técnico envia o resultado e o adversário pode concordar ou enviar o próprio registro.",
  },
  {
    value: "winner",
    title: "Só o vencedor",
    description:
      "Apenas o vencedor registra. Em caso de empate, qualquer um dos dois pode lançar no mesmo fluxo.",
  },
  {
    value: "admin",
    title: "Só o admin",
    description:
      "Somente administradores lançam os resultados oficialmente na federação.",
  },
];

const DETAIL_LEVEL_OPTIONS: ReadonlyArray<{
  value: ResultDetailLevel;
  title: string;
  description: string;
}> = [
  {
    value: "score_only",
    title: "Só placar",
    description:
      "Registra apenas o placar final. Não coleta autores de gols, assistências nem cartões.",
  },
  {
    value: "score_goals_assists",
    title: "Placar com gols e assistências",
    description:
      "Autores dos gols são obrigatórios para bater com o placar; assistências podem ser informadas quando houver.",
  },
  {
    value: "full_with_cards",
    title: "Completo, com cartões",
    description:
      "Gols obrigatórios + assistências e cartões (amarelos e vermelhos) opcionais quando ocorrerem.",
  },
];

const APPROVAL_MODE_OPTIONS: ReadonlyArray<{
  value: ResultApprovalMode;
  title: string;
  description: string;
}> = [
  {
    value: "manual",
    title: "Sempre manual",
    description:
      "Os técnicos registram a partida e o admin apenas revisa e aprova, sem precisar digitar o placar.",
  },
  {
    value: "auto_timed",
    title: "Automática após X horas sem conflito",
    description:
      "Se o adversário não contestar nem divergir dentro da janela, o placar é homologado automaticamente.",
  },
  {
    value: "auto_immediate",
    title: "Automática imediata",
    description:
      "Confirmado no momento do envio; divergências posteriores ainda podem abrir conflito.",
  },
];

const CONFLICT_RESOLVER_OPTIONS: ReadonlyArray<{
  value: ConflictResolverRole;
  title: string;
  description: string;
}> = [
  {
    value: "admin",
    title: "Admin",
    description:
      "Apenas o dono da federação e administradores julgam divergências de placar, gols, assistências ou cartões.",
  },
  {
    value: "admin_or_moderator",
    title: "Admin ou moderador",
    description:
      "Administradores e moderadores escolhidos pela administração podem analisar provas e encerrar conflitos.",
  },
];

export function MatchRegistrationSection({
  config,
  validation,
  autoExpireAdjustedNote,
  onUpdateConfig,
  onApplyQuickFix,
  onDismissAutoExpireNote,
}: MatchRegistrationSectionProps) {
  const isAdminOnly = config.registerMode === "admin";
  const allowsBothSides = config.registerMode === "any";
  const hasDisciplineBlocking =
    validation.hasActiveDisciplineSuspensions && !validation.includesCards;
  const hasIgnoredCrossStepItems =
    validation.ignoredTiebreakers.length > 0 ||
    validation.ignoredPrizes.topScorer ||
    validation.ignoredPrizes.fairPlay;

  return (
    <SectionCard
      id="step4-registration"
      title="1. Registro de Resultados"
      description="Defina quem registra placares, o nível de detalhe da súmula, exigência de print, aprovação e quem resolve conflitos."
      icon={<ClipboardCheck className="w-4 h-4" />}
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-primary/10 text-primary border border-primary/25">
          {RESULT_DETAIL_LABELS[config.resultDetailLevel]}
        </span>
      }
    >
      {/* Quem registra */}
      <div className="flex flex-col gap-3">
        <SelectableOptionGroup
          id="step4-register-mode-label"
          label="Quem Registra"
          labelIcon={<UserCheck className="w-3.5 h-3.5" />}
          gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
        >
          {REGISTER_MODE_OPTIONS.map((option) => (
            <SelectableOptionCard
              key={option.value}
              compact
              selected={config.registerMode === option.value}
              onSelect={() => onUpdateConfig({ registerMode: option.value })}
              title={option.title}
              description={option.description}
            />
          ))}
        </SelectableOptionGroup>

        {allowsBothSides && (
          <div className="pl-4 border-l-2 border-primary/35 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <ToggleSettingRow
              id="step4-auto-confirm-matching"
              title="Confirmar sozinho se os dois registrarem o mesmo placar"
              description={
                config.approvalMode === "manual"
                  ? "Um envia e o outro concorda ou envia o próprio registro. Mesmo com aprovação manual, quando tudo bate a partida é confirmada na hora; qualquer divergência em placar, gols, assistências ou cartões abre conflito."
                  : "Um técnico envia o resultado e o outro pode concordar diretamente ou enviar o próprio registro. Se tudo bater, confirma na hora; qualquer divergência em placar, gols, assistências ou cartões abre conflito."
              }
              icon={<CheckCircle2 className="size-5" />}
              checked={config.autoConfirmMatchingScore}
              onCheckedChange={(autoConfirmMatchingScore) =>
                onUpdateConfig({ autoConfirmMatchingScore })
              }
            />
          </div>
        )}

        <div role="status" aria-live="polite" aria-atomic="true">
          {autoExpireAdjustedNote && (
            <div className="flex items-start justify-between gap-3 rounded-lg border border-secondary/35 bg-secondary/5 px-3.5 py-2.5">
              <div className="flex items-start gap-2.5">
                <Info
                  aria-hidden="true"
                  className="size-4 text-secondary shrink-0 mt-0.5"
                />
                <p className="text-xs text-foreground/90 leading-relaxed">
                  {autoExpireAdjustedNote}
                </p>
              </div>
              <button
                type="button"
                onClick={onDismissAutoExpireNote}
                aria-label="Fechar aviso"
                className="size-7 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Detalhe do registro */}
      <div
        id="step4-detail-level"
        className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
      >
        <SelectableOptionGroup
          id="step4-detail-level-label"
          label="Detalhe do Registro (Súmula)"
          labelIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}
          gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
        >
          {DETAIL_LEVEL_OPTIONS.map((option) => (
            <SelectableOptionCard
              key={option.value}
              compact
              selected={config.resultDetailLevel === option.value}
              onSelect={() =>
                onUpdateConfig({ resultDetailLevel: option.value })
              }
              title={option.title}
              description={option.description}
            />
          ))}
        </SelectableOptionGroup>

        {hasDisciplineBlocking && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-destructive/45 bg-destructive/10 px-4 py-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                aria-hidden="true"
                className="size-4 text-destructive shrink-0 mt-0.5"
              />
              <div className="space-y-0.5">
                <p className="font-heading text-xs font-bold uppercase tracking-wider text-destructive">
                  Suspensões por Cartões Exigem Registro Completo
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  A seção <strong className="text-foreground">Disciplina</strong>{" "}
                  possui regras ativas de cartões. Ative{" "}
                  <strong className="text-foreground">
                    Completo, com cartões
                  </strong>{" "}
                  ou desative as suspensões abaixo.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                size="sm"
                onClick={() => onApplyQuickFix("upgrade_detail_to_full")}
                className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
              >
                Ativar Completo
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onApplyQuickFix("disable_card_suspensions")}
                className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
              >
                Desativar Suspensões
              </Button>
            </div>
          </div>
        )}

        {hasIgnoredCrossStepItems && (
          <div className="flex flex-col gap-3 rounded-lg border border-quaternary/40 bg-quaternary/5 px-4 py-3">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  aria-hidden="true"
                  className="size-4 text-quaternary shrink-0 mt-0.5"
                />
                <div className="space-y-1">
                  <p className="font-heading text-xs font-bold uppercase tracking-wider text-quaternary">
                    Itens de Passos Anteriores Ignorados com Este Detalhe
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Nada será apagado nos passos anteriores, mas os itens abaixo
                    ficarão inativos até que o registro colete os dados
                    correspondentes:
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onApplyQuickFix("upgrade_detail_to_full")}
                className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider border-quaternary/40 text-quaternary hover:bg-quaternary/10 hover:text-quaternary cursor-pointer shrink-0 w-fit"
              >
                Habilitar Completo, com cartões
              </Button>
            </div>

            <ul className="pl-6 space-y-1.5 text-xs text-muted-foreground list-disc">
              {validation.ignoredTiebreakers.map((entry) => {
                const labels = entry.criteria
                  .map((c) =>
                    c === "yellow_cards"
                      ? "Cartões Amarelos"
                      : "Cartões Vermelhos",
                  )
                  .join(" e ");
                return (
                  <li key={entry.competitionId}>
                    <strong className="text-foreground">
                      Passo 02 ({entry.competitionName}):
                    </strong>{" "}
                    critério de desempate{" "}
                    <span className="text-quaternary font-medium">
                      {labels}
                    </span>{" "}
                    será pulado automaticamente.
                  </li>
                );
              })}
              {validation.ignoredPrizes.topScorer && (
                <li>
                  <strong className="text-foreground">
                    Passo 03 (Finanças):
                  </strong>{" "}
                  prêmio de{" "}
                  <span className="text-quaternary font-medium">Artilheiro</span>{" "}
                  não terá dados com &ldquo;Só placar&rdquo;.
                </li>
              )}
              {validation.ignoredPrizes.fairPlay && (
                <li>
                  <strong className="text-foreground">
                    Passo 03 (Finanças):
                  </strong>{" "}
                  prêmio{" "}
                  <span className="text-quaternary font-medium">Fair Play</span>{" "}
                  não terá dados sem coleta de cartões.
                </li>
              )}
            </ul>
          </div>
        )}
      </div>

      {/* Comprovante (print do placar) */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
        {isAdminOnly ? (
          <div className="flex items-start gap-3 rounded-lg border border-secondary/30 bg-card/40 px-4 py-3">
            <Camera
              aria-hidden="true"
              className="size-4 text-secondary shrink-0 mt-0.5"
            />
            <div className="space-y-0.5">
              <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                Print Opcional como Fonte de Verdade
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Mesmo no modo &ldquo;Só o admin&rdquo;, a administração pode
                anexar o print do placar ao registrar cada partida (inclusive
                para leitura automática pela IA na hora de lançar) e manter
                comprovante auditável para os clubes.
              </p>
            </div>
          </div>
        ) : (
          <ToggleSettingRow
            id="step4-require-screenshot"
            title="Exigir Print do Placar"
            description="Obriga os técnicos a anexar o print da tela final do PES 6 ao enviar o resultado. O admin também pode anexar o print quando registrar manualmente."
            icon={<Camera className="size-5" />}
            accent="secondary"
            checked={config.requireScoreScreenshot}
            onCheckedChange={(requireScoreScreenshot) =>
              onUpdateConfig({ requireScoreScreenshot })
            }
          />
        )}
      </div>

      {/* Aprovação e Resolução de Conflitos */}
      <div
        id="step4-approval"
        className="pt-4 border-t border-border/40 flex flex-col gap-4 scroll-mt-4"
      >
        {isAdminOnly ? (
          <div className="flex items-start gap-3 rounded-lg border border-primary/30 bg-card/40 p-4">
            <ShieldCheck
              aria-hidden="true"
              className="w-5 h-5 text-primary shrink-0 mt-0.5"
            />
            <div className="space-y-1">
              <p className="text-xs font-heading font-bold uppercase tracking-wider text-foreground">
                Homologação Direta pela Administração
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Como somente administradores inserem os resultados, não há fila
                de aprovação nem disputa de conflitos entre técnicos — cada
                placar lançado já entra homologado.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3">
              <SelectableOptionGroup
                id="step4-approval-mode-label"
                label="Aprovação"
                labelIcon={<ShieldCheck className="w-3.5 h-3.5" />}
                gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
              >
                {APPROVAL_MODE_OPTIONS.map((option) => (
                  <SelectableOptionCard
                    key={option.value}
                    compact
                    selected={config.approvalMode === option.value}
                    onSelect={() =>
                      onUpdateConfig({ approvalMode: option.value })
                    }
                    title={option.title}
                    description={option.description}
                  />
                ))}
              </SelectableOptionGroup>

              {config.approvalMode === "auto_timed" && (
                <div className="pl-4 border-l-2 border-primary/35 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
                  <div className="flex flex-col gap-2 max-w-xs">
                    <Label
                      htmlFor="step4-auto-approval-hours"
                      className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                    >
                      Horas sem conflito para aprovar automaticamente
                    </Label>
                    <NumberStepper
                      id="step4-auto-approval-hours"
                      label="Horas para aprovação automática"
                      value={config.autoApprovalHours}
                      onChange={(autoApprovalHours) =>
                        onUpdateConfig({ autoApprovalHours })
                      }
                      min={1}
                      max={168}
                      suffix="h"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-border/40">
              <SelectableOptionGroup
                id="step4-conflict-resolver-label"
                label="Quem Resolve Conflitos"
                labelIcon={<Gavel className="w-3.5 h-3.5" />}
                accent="secondary"
                gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
              >
                {CONFLICT_RESOLVER_OPTIONS.map((option) => (
                  <SelectableOptionCard
                    key={option.value}
                    compact
                    accent="secondary"
                    selected={config.conflictResolver === option.value}
                    onSelect={() =>
                      onUpdateConfig({ conflictResolver: option.value })
                    }
                    title={option.title}
                    description={option.description}
                  />
                ))}
              </SelectableOptionGroup>
            </div>
          </>
        )}
      </div>
    </SectionCard>
  );
}
