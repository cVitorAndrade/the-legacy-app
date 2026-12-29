"use client";

import {
  AlertTriangle,
  Ban,
  Info,
  Layers,
  RotateCcw,
  ShieldAlert,
  Square,
  Undo2,
  X,
} from "lucide-react";
import {
  MAX_RED_CARD_SUSPENSION_MATCHES,
  MAX_YELLOW_CARD_RESET_ROUNDS,
  MAX_YELLOW_CARDS_THRESHOLD,
  MIN_RED_CARD_SUSPENSION_MATCHES,
  MIN_YELLOW_CARD_RESET_ROUNDS,
  MIN_YELLOW_CARDS_THRESHOLD,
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
  CARD_COUNT_SCOPE_LABELS,
  type CardCountScope,
  type OperationQuickFixAction,
  type OperationsConfig,
  type YellowCardResetMode,
} from "./operations-types";
import type { OperationsValidationSummary } from "./operations-validation";

interface DisciplineSectionProps {
  config: OperationsConfig;
  validation: OperationsValidationSummary;
  autoPromotedDetailNote: string | null;
  canUndoAutoPromotedDetail: boolean;
  onUpdateConfig: (patch: Partial<OperationsConfig>) => void;
  onToggleYellowSuspension: (enabled: boolean) => void;
  onToggleRedSuspension: (enabled: boolean) => void;
  onApplyQuickFix: (fix: OperationQuickFixAction) => void;
  onUndoAutoPromotedDetail: () => void;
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
      "Todos os cartões da temporada somam em uma conta única entre ligas e copas.",
  },
];

export function DisciplineSection({
  config,
  validation,
  autoPromotedDetailNote,
  canUndoAutoPromotedDetail,
  onUpdateConfig,
  onToggleYellowSuspension,
  onToggleRedSuspension,
  onApplyQuickFix,
  onUndoAutoPromotedDetail,
  onDismissAutoDetailNote,
}: DisciplineSectionProps) {
  const cardsDisabledInDetail = !validation.includesCards;
  const hasDisciplineBlocking =
    validation.hasActiveDisciplineSuspensions && cardsDisabledInDetail;
  const isFederationWide = config.cardCountScope === "federation_wide";

  const resetRoundsExceedMaxLeague =
    config.yellowCardSuspensionEnabled &&
    !isFederationWide &&
    config.yellowCardResetMode === "every_x_rounds" &&
    validation.maxLeagueRounds !== null &&
    config.yellowCardResetRounds >= validation.maxLeagueRounds;

  const resetRoundsExceedMinLeague =
    !resetRoundsExceedMaxLeague &&
    config.yellowCardSuspensionEnabled &&
    !isFederationWide &&
    config.yellowCardResetMode === "every_x_rounds" &&
    validation.minLeagueRounds !== null &&
    config.yellowCardResetRounds >= validation.minLeagueRounds;

  const activeBadge = validation.hasActiveDisciplineSuspensions
    ? `${config.yellowCardSuspensionEnabled ? `${config.yellowCardsThreshold} CA` : "CA Off"} • ${config.redCardSuspensionEnabled ? `${config.redCardSuspensionMatches}J CV` : "CV Off"}`
    : "Suspensões Desligadas";

  const yellowResetOptions: ReadonlyArray<{
    value: YellowCardResetMode;
    title: string;
    description: string;
    disabled?: boolean;
    lockedHint?: string;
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
        "Limpa amarelos abaixo do limite ao avançar de fase eliminatória (suspensões já atingidas continuam).",
      disabled: isFederationWide,
      lockedHint: isFederationWide
        ? "Disponível apenas Por competição"
        : undefined,
    },
    {
      value: "every_x_rounds",
      title: isFederationWide
        ? "A cada X jogos oficiais"
        : "A cada X rodadas",
      description: isFederationWide
        ? "Limpa amarelos abaixo do limite a cada X jogos oficiais disputados pelo clube na temporada."
        : "Limpa amarelos abaixo do limite em ciclos regulares de rodadas da competição.",
    },
  ];

  return (
    <SectionCard
      id="step4-discipline"
      title="3. Disciplina"
      description="Configure escopo da contagem de cartões, suspensões por acúmulo de amarelos, limpeza periódica, expulsão por 2º amarelo e gancho por vermelho direto."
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-secondary/35 bg-secondary/5 px-3.5 py-2.5">
            <div className="flex items-start gap-2.5">
              <Info
                aria-hidden="true"
                className="size-4 text-secondary shrink-0 mt-0.5"
              />
              <p className="text-xs text-foreground/90 leading-relaxed">
                {autoPromotedDetailNote}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {canUndoAutoPromotedDetail && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onUndoAutoPromotedDetail}
                  className="h-7 text-[10px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                >
                  <Undo2 className="size-3" aria-hidden="true" />
                  Desfazer
                </Button>
              )}
              <button
                type="button"
                onClick={onDismissAutoDetailNote}
                aria-label="Fechar aviso"
                className="size-7 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Alerta Bloqueante inline na própria Seção 3 quando conflitar com Seção 1 (A09-14) */}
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
                Súmula Atual Não Coleta Cartões
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Para manter suspensões ativas, suba o detalhe da Seção 1 para{" "}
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

      {cardsDisabledInDetail && !validation.hasActiveDisciplineSuspensions && (
        <div className="flex items-start gap-3 rounded-lg border border-secondary/30 bg-secondary/5 px-4 py-3">
          <Info
            aria-hidden="true"
            className="size-4 text-secondary shrink-0 mt-0.5"
          />
          <p className="text-xs text-muted-foreground leading-relaxed">
            O detalhe do registro na Seção 1 não coleta cartões atualmente. Ao
            ativar <strong className="text-foreground">Amarelos acumulados</strong>{" "}
            ou <strong className="text-foreground">Vermelho / Expulsões</strong>{" "}
            abaixo, o registro sobe automaticamente para{" "}
            <strong className="text-foreground">Completo, com cartões</strong>.
          </p>
        </div>
      )}

      {/* Contagem de cartões — exibida somente com ao menos 1 suspensão ativa (A09-07, MAT-DIS-01) */}
      {validation.hasActiveDisciplineSuspensions ? (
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
      ) : (
        <div className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-card/30 px-3.5 py-2.5">
          <Layers
            aria-hidden="true"
            className="size-4 text-muted-foreground shrink-0 mt-0.5"
          />
          <p className="text-xs text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Contagem de cartões:</strong>{" "}
            com suspensões desligadas, desempates e Fair Play são sempre
            apurados por competição. Ative alguma suspensão abaixo para escolher
            entre contagem por competição ou única na federação.
          </p>
        </div>
      )}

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
            <div
              id="step4-yellow-threshold-block"
              className="flex flex-col gap-2 max-w-xs scroll-mt-4"
            >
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
                min={MIN_YELLOW_CARDS_THRESHOLD}
                max={MAX_YELLOW_CARDS_THRESHOLD}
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

            <div
              id="step4-yellow-reset-block"
              className="flex flex-col gap-3 scroll-mt-4"
            >
              <SelectableOptionGroup
                id="step4-yellow-reset-label"
                label="Limpeza de Cartões Amarelos"
                labelIcon={<RotateCcw className="w-3.5 h-3.5" />}
                gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
              >
                {yellowResetOptions.map((option) => {
                  const needsKeyboardFallback =
                    isFederationWide &&
                    config.yellowCardResetMode === "each_knockout_phase" &&
                    option.value === "never";

                  return (
                    <SelectableOptionCard
                      key={option.value}
                      compact
                      disabled={option.disabled}
                      focusable={needsKeyboardFallback}
                      lockedHint={option.lockedHint}
                      selected={config.yellowCardResetMode === option.value}
                      onSelect={() =>
                        onUpdateConfig({ yellowCardResetMode: option.value })
                      }
                      title={option.title}
                      description={option.description}
                    />
                  );
                })}
              </SelectableOptionGroup>

              {!isFederationWide &&
                config.yellowCardResetMode === "each_knockout_phase" &&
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

              {!isFederationWide &&
                config.yellowCardResetMode === "each_knockout_phase" &&
                validation.hasAnyKnockoutCompetition &&
                validation.hasAnyPurePointsLeague && (
                  <p className="text-[11px] font-medium text-quaternary flex items-center gap-1.5">
                    <AlertTriangle
                      className="size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    Ligas de pontos corridos puras não têm mata-mata e não
                    passarão por limpeza periódica.
                  </p>
                )}

              {config.yellowCardResetMode === "every_x_rounds" && (
                <div className="flex flex-col gap-2 max-w-md motion-safe:animate-in motion-safe:fade-in duration-150">
                  <Label
                    htmlFor="step4-yellow-reset-rounds"
                    className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                  >
                    {isFederationWide
                      ? "Limpar a cada quantos jogos oficiais do clube"
                      : "Limpar a cada quantas rodadas"}
                  </Label>
                  <NumberStepper
                    id="step4-yellow-reset-rounds"
                    label="Ciclo para limpeza de cartões amarelos"
                    value={config.yellowCardResetRounds}
                    onChange={(yellowCardResetRounds) =>
                      onUpdateConfig({ yellowCardResetRounds })
                    }
                    min={MIN_YELLOW_CARD_RESET_ROUNDS}
                    max={MAX_YELLOW_CARD_RESET_ROUNDS}
                    suffix={isFederationWide ? "jogos" : "rod."}
                    tone={
                      resetRoundsExceedMaxLeague || resetRoundsExceedMinLeague
                        ? "quaternary"
                        : "primary"
                    }
                    describedBy={
                      resetRoundsExceedMaxLeague || resetRoundsExceedMinLeague
                        ? "step4-yellow-reset-rounds-warning"
                        : undefined
                    }
                    className="max-w-xs"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Limpa apenas amarelos acumulados abaixo de{" "}
                    {config.yellowCardsThreshold}; suspensões já atingidas na
                    própria rodada do reset continuam válidas.
                  </p>
                  {resetRoundsExceedMaxLeague && validation.maxLeagueRounds && (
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
                  {resetRoundsExceedMinLeague && validation.minLeagueRounds && (
                    <p
                      id="step4-yellow-reset-rounds-warning"
                      className="text-[11px] font-medium text-quaternary flex items-center gap-1.5"
                    >
                      <AlertTriangle
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      Igual ou superior à menor divisão (
                      {validation.minLeagueRounds} rodadas) — não limpará nessa
                      divisão.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Vermelho direto & Expulsão por 2º amarelo (A09-06, A09-14) */}
      <div
        id="step4-red-cards"
        className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
      >
        <ToggleSettingRow
          id="step4-red-suspension-toggle"
          title="Vermelho Direto &amp; Expulsões (2º Amarelo)"
          description="Aplica gancho configurável no vermelho direto. Expulsão por 2º amarelo (second_yellow) cumpre sempre 1 jogo, e os 2 amarelos da mesma partida não somam no acumulador (padrão FIFA/CBF)."
          icon={<Ban className="size-5 text-tertiary" />}
          checked={config.redCardSuspensionEnabled}
          onCheckedChange={onToggleRedSuspension}
        />

        {config.redCardSuspensionEnabled && (
          <div
            id="step4-red-matches-block"
            className="pl-4 border-l-2 border-tertiary/45 flex flex-col gap-2 max-w-xs scroll-mt-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150"
          >
            <Label
              htmlFor="step4-red-suspension-matches"
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Jogos de suspensão (vermelho direto)
            </Label>
            <NumberStepper
              id="step4-red-suspension-matches"
              label="Jogos de suspensão por vermelho direto"
              value={config.redCardSuspensionMatches}
              onChange={(redCardSuspensionMatches) =>
                onUpdateConfig({ redCardSuspensionMatches })
              }
              min={MIN_RED_CARD_SUSPENSION_MATCHES}
              max={MAX_RED_CARD_SUSPENSION_MATCHES}
              suffix={config.redCardSuspensionMatches === 1 ? "jogo" : "jogos"}
              tone="tertiary"
            />
          </div>
        )}
      </div>

      {/* Regras fixas de W.O. e virada de temporada (MAT-DIS-01) */}
      <div className="pt-3 border-t border-border/40 flex items-start gap-2.5 text-[11px] text-muted-foreground">
        <Info
          aria-hidden="true"
          className="size-3.5 text-secondary shrink-0 mt-0.5"
        />
        <p className="leading-relaxed">
          <strong className="text-foreground">Cumprimento &amp; virada:</strong>{" "}
          W.O. unilateral conta como 1 jogo cumprido de suspensão apenas para o
          clube vencedor (nunca para o infrator nem em W.O. duplo). Na virada de
          temporada, amarelos acumulados e suspensões pendentes zeram
          integralmente.
        </p>
      </div>
    </SectionCard>
  );
}
