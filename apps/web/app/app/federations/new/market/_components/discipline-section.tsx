"use client";

import {
  AlertTriangle,
  Ban,
  Info,
  Layers,
  RotateCcw,
  ShieldAlert,
  Square,
  X,
} from "lucide-react";
import { Label } from "@repo/ui/components/ui/label";
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import {
  CARD_COUNT_SCOPE_LABELS,
  type CardCountScope,
  type OperationsConfig,
  type YellowCardResetMode,
} from "./operations-types";
import type { OperationsValidationSummary } from "./operations-validation";

interface DisciplineSectionProps {
  config: OperationsConfig;
  validation: OperationsValidationSummary;
  autoPromotedDetailNote: string | null;
  onUpdateConfig: (patch: Partial<OperationsConfig>) => void;
  onToggleYellowSuspension: (enabled: boolean) => void;
  onToggleRedSuspension: (enabled: boolean) => void;
  onDismissAutoDetailNote: () => void;
}

const CARD_COUNT_SCOPE_OPTIONS: ReadonlyArray<{
  value: CardCountScope;
  title: string;
  description: string;
}> = [
  {
    value: "per_competition",
    title: "Por competição",
    description:
      "Cartões e suspensões são contabilizados separadamente em cada liga ou copa.",
  },
  {
    value: "federation_wide",
    title: "Única na federação",
    description:
      "Todos os cartões da temporada somam em uma conta única, valendo entre ligas e copas.",
  },
];

const YELLOW_RESET_OPTIONS: ReadonlyArray<{
  value: YellowCardResetMode;
  title: string;
  description: string;
}> = [
  {
    value: "never",
    title: "Nunca",
    description:
      "Os cartões amarelos acumulam durante toda a competição ou temporada sem limpeza.",
  },
  {
    value: "each_knockout_phase",
    title: "A cada fase de mata-mata",
    description:
      "Zera amarelos pendentes ao avançar de fase eliminatória (suspensões já atingidas continuam).",
  },
  {
    value: "every_x_rounds",
    title: "A cada X rodadas",
    description:
      "Limpa o saldo de amarelos pendentes em ciclos regulares de rodadas.",
  },
];

export function DisciplineSection({
  config,
  validation,
  autoPromotedDetailNote,
  onUpdateConfig,
  onToggleYellowSuspension,
  onToggleRedSuspension,
  onDismissAutoDetailNote,
}: DisciplineSectionProps) {
  const cardsDisabledInDetail = !validation.includesCards;
  const resetRoundsExceedSeason =
    config.yellowCardSuspensionEnabled &&
    config.yellowCardResetMode === "every_x_rounds" &&
    validation.maxLeagueRounds !== null &&
    config.yellowCardResetRounds >= validation.maxLeagueRounds;
  const activeBadge = validation.hasActiveDisciplineSuspensions
    ? `${config.yellowCardSuspensionEnabled ? `${config.yellowCardsThreshold} CA` : "CA Off"} • ${config.redCardSuspensionEnabled ? `${config.redCardSuspensionMatches}J CV` : "CV Off"}`
    : "Suspensões Desligadas";

  return (
    <SectionCard
      id="step4-discipline"
      title="3. Disciplina"
      description="Configure o escopo da contagem de cartões, suspensões por acúmulo de amarelos, limpeza periódica e gancho por cartão vermelho direto."
      icon={<ShieldAlert className="w-4 h-4" />}
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-primary/10 text-primary border border-primary/25 tabular-nums">
          {activeBadge}
        </span>
      }
    >
      <div role="status" aria-live="polite" aria-atomic="true">
        {autoPromotedDetailNote && (
          <div className="flex items-start justify-between gap-3 rounded-lg border border-secondary/35 bg-secondary/5 px-3.5 py-2.5">
            <div className="flex items-start gap-2.5">
              <Info
                aria-hidden="true"
                className="size-4 text-secondary shrink-0 mt-0.5"
              />
              <p className="text-xs text-foreground/90 leading-relaxed">
                {autoPromotedDetailNote}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissAutoDetailNote}
              aria-label="Fechar aviso"
              className="size-7 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {cardsDisabledInDetail && !validation.hasActiveDisciplineSuspensions && (
        <div className="flex items-start gap-3 rounded-lg border border-secondary/30 bg-secondary/5 px-4 py-3">
          <Info
            aria-hidden="true"
            className="size-4 text-secondary shrink-0 mt-0.5"
          />
          <p className="text-xs text-muted-foreground leading-relaxed">
            O detalhe do registro na Seção 1 não coleta cartões atualmente. Se
            você ativar{" "}
            <strong className="text-foreground">Amarelos acumulados</strong> ou{" "}
            <strong className="text-foreground">Vermelho direto</strong> abaixo,
            o registro será ajustado automaticamente para{" "}
            <strong className="text-foreground">Completo, com cartões</strong>.
          </p>
        </div>
      )}

      {/* Contagem de cartões */}
      <SelectableOptionGroup
        id="step4-card-count-scope-label"
        label="Contagem de Cartões"
        labelIcon={<Layers className="w-3.5 h-3.5" />}
        gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
      >
        {CARD_COUNT_SCOPE_OPTIONS.map((option) => (
          <SelectableOptionCard
            key={option.value}
            compact
            selected={config.cardCountScope === option.value}
            onSelect={() => onUpdateConfig({ cardCountScope: option.value })}
            title={option.title}
            description={option.description}
          />
        ))}
      </SelectableOptionGroup>

      {/* Amarelos acumulados */}
      <div
        id="step4-yellow-cards"
        className="pt-4 border-t border-border/40 flex flex-col gap-4 scroll-mt-4"
      >
        <ToggleSettingRow
          id="step4-yellow-suspension-toggle"
          title="Amarelos Acumulados"
          description="Suspende automaticamente por 1 partida o jogador que atingir o limite de cartões amarelos."
          icon={<Square className="size-5 fill-quaternary text-quaternary" />}
          checked={config.yellowCardSuspensionEnabled}
          onCheckedChange={onToggleYellowSuspension}
        />

        {config.yellowCardSuspensionEnabled && (
          <div className="pl-4 border-l-2 border-primary/35 flex flex-col gap-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <div className="flex flex-col gap-2 max-w-xs">
              <Label
                htmlFor="step4-yellow-threshold"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Amarelos para suspensão
              </Label>
              <NumberStepper
                id="step4-yellow-threshold"
                label="Cartões amarelos para suspensão"
                value={config.yellowCardsThreshold}
                onChange={(yellowCardsThreshold) =>
                  onUpdateConfig({ yellowCardsThreshold })
                }
                min={2}
                max={10}
                suffix="cartões"
              />
              <p className="text-[11px] text-muted-foreground">
                A cada{" "}
                <strong className="text-foreground">
                  {config.yellowCardsThreshold} amarelos
                </strong>{" "}
                ({CARD_COUNT_SCOPE_LABELS[config.cardCountScope].toLowerCase()}),
                o atleta cumpre 1 jogo de suspensão automática.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <SelectableOptionGroup
                id="step4-yellow-reset-label"
                label="Limpeza de Cartões Amarelos"
                labelIcon={<RotateCcw className="w-3.5 h-3.5" />}
                gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
              >
                {YELLOW_RESET_OPTIONS.map((option) => (
                  <SelectableOptionCard
                    key={option.value}
                    compact
                    selected={config.yellowCardResetMode === option.value}
                    onSelect={() =>
                      onUpdateConfig({ yellowCardResetMode: option.value })
                    }
                    title={option.title}
                    description={option.description}
                  />
                ))}
              </SelectableOptionGroup>

              {config.yellowCardResetMode === "each_knockout_phase" &&
                !validation.hasAnyKnockoutCompetition && (
                  <p className="text-[11px] font-medium text-quaternary flex items-center gap-1.5">
                    <AlertTriangle
                      className="size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    Nenhuma competição no Passo 02 possui fase de mata-mata no
                    momento.
                  </p>
                )}

              {config.yellowCardResetMode === "every_x_rounds" && (
                <div className="flex flex-col gap-2 max-w-sm motion-safe:animate-in motion-safe:fade-in duration-150">
                  <Label
                    htmlFor="step4-yellow-reset-rounds"
                    className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                  >
                    Limpar a cada quantas rodadas
                  </Label>
                  <NumberStepper
                    id="step4-yellow-reset-rounds"
                    label="Rodadas para limpeza de cartões amarelos"
                    value={config.yellowCardResetRounds}
                    onChange={(yellowCardResetRounds) =>
                      onUpdateConfig({ yellowCardResetRounds })
                    }
                    min={1}
                    max={60}
                    suffix="rod."
                    tone={resetRoundsExceedSeason ? "quaternary" : "primary"}
                    describedBy={
                      resetRoundsExceedSeason
                        ? "step4-yellow-reset-rounds-warning"
                        : undefined
                    }
                    className="max-w-xs"
                  />
                  {resetRoundsExceedSeason && validation.maxLeagueRounds && (
                    <p
                      id="step4-yellow-reset-rounds-warning"
                      className="text-[11px] font-medium text-quaternary flex items-center gap-1.5"
                    >
                      <AlertTriangle
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      Igual ou superior ao total da maior liga (
                      {validation.maxLeagueRounds} rodadas) — equivale a nunca
                      limpar.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Vermelho direto */}
      <div
        id="step4-red-cards"
        className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
      >
        <ToggleSettingRow
          id="step4-red-suspension-toggle"
          title="Vermelho Direto"
          description="Aplica suspensão automática ao jogador expulso com cartão vermelho direto (expulsão por 2º amarelo na mesma partida cumpre 1 jogo)."
          icon={<Ban className="size-5 text-destructive" />}
          checked={config.redCardSuspensionEnabled}
          onCheckedChange={onToggleRedSuspension}
        />

        {config.redCardSuspensionEnabled && (
          <div className="pl-4 border-l-2 border-destructive/45 flex flex-col gap-2 max-w-xs motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <Label
              htmlFor="step4-red-suspension-matches"
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Jogos de suspensão
            </Label>
            <NumberStepper
              id="step4-red-suspension-matches"
              label="Jogos de suspensão por vermelho direto"
              value={config.redCardSuspensionMatches}
              onChange={(redCardSuspensionMatches) =>
                onUpdateConfig({ redCardSuspensionMatches })
              }
              min={1}
              max={10}
              suffix={config.redCardSuspensionMatches === 1 ? "jogo" : "jogos"}
              tone="tertiary"
            />
          </div>
        )}
      </div>
    </SectionCard>
  );
}
