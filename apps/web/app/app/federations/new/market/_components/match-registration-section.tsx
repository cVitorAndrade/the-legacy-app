"use client";

import {
  AlertTriangle,
  BarChart3,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Gavel,
  Info,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import {
  MAX_AUTO_APPROVAL_HOURS,
  MIN_AUTO_APPROVAL_HOURS,
} from "@repo/contracts";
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
  type PlayerRatingsMode,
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
      "Um técnico envia a súmula e o adversário pode confirmar como está, confirmar e complementar (1×) ou contestar.",
  },
  {
    value: "winner",
    title: "Só o vencedor",
    description:
      "O vencedor lança; em empate, qualquer lado pode enviar. Quem envia primeiro atua como vencedor sujeito a confirmação ou contestação do rival.",
  },
  {
    value: "admin",
    title: "Só o admin",
    description:
      "Somente dono e administradores lançam resultados oficiais na federação (comissários não registram partidas de terceiros).",
  },
];

const DETAIL_LEVEL_OPTIONS: ReadonlyArray<{
  value: ResultDetailLevel;
  title: string;
  description: string;
  badge?: string;
}> = [
  {
    value: "score_only",
    title: "Só placar",
    description:
      "Registra apenas placar final e pênaltis em mata-mata. Sem autores de gols, assistências, cartões, MOTM ou notas.",
  },
  {
    value: "score_and_scorers",
    title: "Placar + Marcadores",
    description:
      "Placar, pênaltis e autores de gols (incluindo gols contra). Sem assistências, cartões, MOTM nem notas individuais.",
  },
  {
    value: "full_with_cards",
    title: "Completo, com cartões",
    badge: "Recomendado",
    description:
      "Placar, gols, assistências, cartões (CA/2º CA/CV), MOTM e suporte a Notas Individuais PES 6 (5.0–9.0) e Participação em Campo.",
  },
];

const PLAYER_RATINGS_OPTIONS: ReadonlyArray<{
  value: PlayerRatingsMode;
  title: string;
  description: string;
}> = [
  {
    value: "off",
    title: "Desligado",
    description:
      "Não coleta notas 5.0–9.0 nem participação em campo (Luva de Ouro usa goleiro titular do Plano A como fallback).",
  },
  {
    value: "optional",
    title: "Opcional",
    description:
      "Técnicos podem enviar os 2 prints de Avaliação Individual (L1/R1) para registrar Jogos (J), goleiro real e notas 5.0–9.0.",
  },
  {
    value: "required",
    title: "Obrigatório",
    description:
      "Exige notas individuais (5.0–9.0) e participação em campo em todas as partidas (obrigatório quando Maior Nota Média estiver ativo).",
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
      "Toda súmula — inclusive concordante ou pedido de W.O. — aguarda revisão obrigatória de dono ou administrador.",
  },
  {
    value: "auto_timed",
    title: "Automática por prazo",
    description:
      "Homologa na hora se ambos concordarem (quando ativo) ou automaticamente após o prazo sem contestação.",
  },
];

const CONFLICT_RESOLVER_OPTIONS: ReadonlyArray<{
  value: ConflictResolverRole;
  title: string;
  description: string;
}> = [
  {
    value: "admin",
    title: "Dono e administradores",
    description:
      "Apenas o dono da federação e administradores julgam conflitos de súmula, provas adicionais e vereditos.",
  },
  {
    value: "admin_or_commissioner",
    title: "Admins e comissários",
    description:
      "Comissários também podem mediar conflitos esportivos de terceiros (sem aplicar W.O., sem homologar/retificar partidas avulsas e bloqueados no próprio clube).",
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
  const showAutoConfirmMatching =
    !isAdminOnly && config.approvalMode === "auto_timed";
  const hasDisciplineBlocking =
    validation.hasActiveDisciplineSuspensions && !validation.includesCards;
  const hasIncompatiblePrizes = validation.incompatiblePrizes.length > 0;
  const hasIgnoredTiebreakers = validation.ignoredTiebreakers.length > 0;
  const autoApprovalExceedsRound =
    !isAdminOnly &&
    config.approvalMode === "auto_timed" &&
    !validation.allCompetitionsWithoutDates &&
    validation.shortestRoundDurationHours !== null &&
    config.autoApprovalHours >= validation.shortestRoundDurationHours;

  const needsMandatoryRatingsUpgrade = validation.incompatiblePrizes.some(
    (entry) => entry.requiresMandatoryRatings,
  );
  const needsFullDetailUpgrade =
    validation.incompatiblePrizes.some(
      (entry) => entry.requiresFullWithCards,
    ) ||
    validation.hasActiveDisciplineSuspensions ||
    hasIgnoredTiebreakers;

  return (
    <SectionCard
      id="step4-registration"
      title="1. Registro de Resultados"
      description="Defina quem registra placares, o nível de detalhe da súmula, notas individuais PES 6, estatísticas técnicas, exigência de print, aprovação e arbitragem de conflitos."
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

        {showAutoConfirmMatching && (
          <div className="pl-4 border-l-2 border-primary/35 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <ToggleSettingRow
              id="step4-auto-confirm-matching"
              title="Homologar na hora quando ambos os lados concordarem"
              description="Válido em envios paralelos ou confirmação direta (inclusive empates em 'Só o vencedor'): dados oficiais iguais e opcionais alinhados homologam imediatamente; extras preenchidos por apenas um lado aguardam conferência na janela de prazo; divergências abrem conflito."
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
              badge={
                option.badge ? (
                  <span className="font-mono text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-sm bg-primary/15 text-primary border border-primary/30">
                    {option.badge}
                  </span>
                ) : undefined
              }
            />
          ))}
        </SelectableOptionGroup>

        {/* Notas Individuais PES 6 (visível sob full_with_cards) */}
        {config.resultDetailLevel === "full_with_cards" && (
          <div
            id="step4-player-ratings"
            className="pl-4 border-l-2 border-primary/35 flex flex-col gap-3 scroll-mt-4 motion-safe:animate-in motion-safe:fade-in duration-150"
          >
            <SelectableOptionGroup
              id="step4-player-ratings-label"
              label="Notas Individuais (5.0–9.0) & Participação em Campo"
              labelIcon={<Star className="w-3.5 h-3.5" />}
              gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
            >
              {PLAYER_RATINGS_OPTIONS.map((option) => {
                const lockedByAvgRatingPrize =
                  validation.hasHighestAvgRatingPrizeActive &&
                  option.value !== "required";
                const needsKeyboardFallback =
                  validation.hasHighestAvgRatingPrizeActive &&
                  config.playerRatingsMode !== "required" &&
                  option.value === "required";

                return (
                  <SelectableOptionCard
                    key={option.value}
                    compact
                    disabled={lockedByAvgRatingPrize}
                    focusable={needsKeyboardFallback}
                    lockedHint={
                      lockedByAvgRatingPrize
                        ? "Exigido por Maior Nota Média (Passo 03)"
                        : undefined
                    }
                    selected={config.playerRatingsMode === option.value}
                    onSelect={() =>
                      onUpdateConfig({ playerRatingsMode: option.value })
                    }
                    title={option.title}
                    description={option.description}
                  />
                );
              })}
            </SelectableOptionGroup>
          </div>
        )}

        {/* Layer 2: Estatísticas Técnicas Opcionais (independente de playerRatingsMode) */}
        <ToggleSettingRow
          id="step4-technical-stats-toggle"
          title="Estatísticas Técnicas da Partida (Opcional — Layer 2)"
          description="Libera o preenchimento opcional de posse de bola, finalizações, chutes no gol, faltas e escanteios (sem nunca travar a homologação do placar oficial)."
          icon={<BarChart3 className="size-5" />}
          accent="secondary"
          checked={config.technicalStatsEnabled}
          onCheckedChange={(technicalStatsEnabled) =>
            onUpdateConfig({ technicalStatsEnabled })
          }
        />

        {/* Alerta Bloqueante: Disciplina exige Completo */}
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

        {/* Alerta Bloqueante: Prêmios individuais incompatíveis do Passo 03 (T04-01, A09-08) */}
        {hasIncompatiblePrizes && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-lg border border-destructive/45 bg-destructive/10 px-4 py-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  aria-hidden="true"
                  className="size-4 text-destructive shrink-0 mt-0.5"
                />
                <div className="space-y-1">
                  <p className="font-heading text-xs font-bold uppercase tracking-wider text-destructive">
                    Prêmios Individuais do Passo 03 Incompatíveis (Bloqueante)
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Suba o nível da súmula/notas ou desative os prêmios
                    incompatíveis no Passo 03 para liberar o deploy:
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    onApplyQuickFix(
                      needsMandatoryRatingsUpgrade
                        ? "set_player_ratings_required"
                        : needsFullDetailUpgrade
                          ? "upgrade_detail_to_full"
                          : "upgrade_detail_to_scorers",
                    )
                  }
                  className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                >
                  {needsMandatoryRatingsUpgrade
                    ? validation.includesCards
                      ? "Tornar Notas Obrigatórias"
                      : "Ativar Completo + Notas"
                    : needsFullDetailUpgrade
                      ? "Ativar Completo, com cartões"
                      : "Ativar Placar + Marcadores"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onApplyQuickFix("disable_incompatible_prizes")}
                  className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                >
                  Desativar prêmios incompatíveis
                </Button>
              </div>
            </div>

            <ul className="pl-6 space-y-1 text-xs text-muted-foreground list-disc">
              {validation.incompatiblePrizes.map((entry) => (
                <li key={entry.key}>
                  <strong className="text-foreground">{entry.label}</strong>{" "}
                  ativo em{" "}
                  <span className="text-destructive font-medium">
                    {entry.competitionNames.join(", ")}
                  </span>
                  {entry.requiresMandatoryRatings
                    ? " — exige Completo, com cartões e Notas Individuais Obrigatórias."
                    : entry.requiresFullWithCards
                      ? " — exige Completo, com cartões."
                      : " — exige ao menos Placar + Marcadores."}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Nota Informativa (não-bloqueante): Critérios por cartões pulados (T04-08, D3) */}
        {hasIgnoredTiebreakers && (
          <div className="flex flex-col gap-2.5 rounded-lg border border-secondary/35 bg-secondary/5 px-4 py-3">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Info
                  aria-hidden="true"
                  className="size-4 text-secondary shrink-0 mt-0.5"
                />
                <div className="space-y-1">
                  <p className="font-heading text-xs font-bold uppercase tracking-wider text-secondary">
                    Informativo: Critérios de Cartões Pulados no Desempate
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Sem coleta de cartões na súmula, estes critérios do Passo 02
                    serão pulados automaticamente (ou você pode desativá-los no
                    Passo 02):
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onApplyQuickFix("upgrade_detail_to_full")}
                className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider border-secondary/40 text-secondary hover:bg-secondary/10 hover:text-secondary cursor-pointer shrink-0 w-fit"
              >
                Habilitar Completo, com cartões
              </Button>
            </div>

            <ul className="pl-6 space-y-1 text-xs text-muted-foreground list-disc">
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
                      {entry.competitionName}:
                    </strong>{" "}
                    {labels}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {/* Comprovante (print) + IA Assistida Transversal + Retificação (A09-04, A09-09) */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
        {!isAdminOnly && (
          <ToggleSettingRow
            id="step4-require-screenshot"
            title="Exigir Print do Placar"
            description="Chave independente de prova: trava o envio dos técnicos sem print das telas finais do PES 6. Desligado, o print continua aceito como prova opcional."
            icon={<Camera className="size-5" />}
            accent="secondary"
            checked={config.requireScoreScreenshot}
            onCheckedChange={(requireScoreScreenshot) =>
              onUpdateConfig({ requireScoreScreenshot })
            }
          />
        )}

        <div className="flex items-start gap-3 rounded-lg border border-secondary/30 bg-card/40 px-4 py-3">
          <Sparkles
            aria-hidden="true"
            className="size-4 text-secondary shrink-0 mt-0.5"
          />
          <div className="space-y-1">
            <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
              IA Auxiliar Nativa &amp; Retificação Administrativa
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Em todos os modos de registro, a leitura assistida por{" "}
              <strong className="text-foreground">
                IA nativa (prints do PES 6 e texto rápido)
              </strong>{" "}
              fica sempre disponível para agilizar o lançamento — com revisão e
              preenchimento 100% manual sempre liberados. Divergências antes da
              homologação abrem conflito; após homologada, apenas{" "}
              <strong className="text-foreground">dono e administradores</strong>{" "}
              podem retificar a partida enquanto a temporada estiver ativa.
            </p>
          </div>
        </div>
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
                Homologação Direta por Dono e Administradores
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Como somente dono e administradores inserem resultados (com
                print opcional como fonte de verdade), não há fila de aprovação
                nem disputa de conflitos entre técnicos — cada placar lançado
                entra homologado.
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
                gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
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
                <div
                  id="step4-auto-approval-hours-block"
                  className="pl-4 border-l-2 border-primary/35 scroll-mt-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150"
                >
                  <div className="flex flex-col gap-2 max-w-sm">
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
                      min={MIN_AUTO_APPROVAL_HOURS}
                      max={MAX_AUTO_APPROVAL_HOURS}
                      suffix="h"
                      tone={autoApprovalExceedsRound ? "quaternary" : "primary"}
                      describedBy={
                        autoApprovalExceedsRound
                          ? "step4-auto-approval-round-warning"
                          : undefined
                      }
                      className="max-w-xs"
                    />
                    {autoApprovalExceedsRound &&
                      validation.shortestRoundDurationHours && (
                        <p
                          id="step4-auto-approval-round-warning"
                          className="text-[11px] font-medium text-quaternary flex items-center gap-1.5"
                        >
                          <AlertTriangle
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          Atinge ou supera o menor ciclo do Passo 02 (
                          {validation.shortestRoundDurationHours}h).
                        </p>
                      )}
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
