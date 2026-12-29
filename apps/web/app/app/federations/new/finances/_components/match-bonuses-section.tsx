"use client";

import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Flame,
  Handshake,
  Info,
  Layers,
  Shield,
  Target,
  TrendingDown,
  Trophy,
} from "lucide-react";
import { Label } from "@repo/ui/components/ui/label";
import { cn } from "@repo/ui/lib/utils";
import { CurrencyAmountInput } from "../../_shared/currency-amount-input";
import { SectionCard } from "../../_shared/section-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import {
  formatCurrencyAmount,
  type FinancesConfig,
  type MatchBonusOverrideMode,
  type MatchBonusValues,
  type WizardCupContext,
  type WizardDivisionContext,
} from "./finances-types";
import type { FinancesValidationSummary } from "./finances-validation";
import { MatchBonusOverridesBlock } from "./match-bonus-overrides-block";

interface MatchBonusesSectionProps {
  config: FinancesConfig;
  divisions: readonly WizardDivisionContext[];
  cups: readonly WizardCupContext[];
  validation: FinancesValidationSummary;
  onUpdateConfig: (patch: Partial<FinancesConfig>) => void;
  onSetCompetitionMode: (
    competitionId: string,
    mode: MatchBonusOverrideMode,
  ) => void;
  onUpdateCompetitionValues: (
    competitionId: string,
    patch: Partial<MatchBonusValues>,
  ) => void;
  onCopyGlobalToCompetition: (competitionId: string) => void;
}

export function MatchBonusesSection({
  config,
  divisions,
  cups,
  validation,
  onUpdateConfig,
  onSetCompetitionMode,
  onUpdateCompetitionValues,
  onCopyGlobalToCompetition,
}: MatchBonusesSectionProps) {
  const activeSymbol = config.currencySymbol.trim() || "€";
  const hasCups = cups.length > 0;

  const activeCount = [
    config.winBonusEnabled,
    config.drawBonusEnabled,
    config.goalScoredBonusEnabled,
    config.cleanSheetBonusEnabled,
    config.lossPenaltyEnabled,
  ].filter(Boolean).length;

  const isScopeMissing =
    activeCount > 0 &&
    !config.matchBonusAppliesTo.leagues &&
    !config.matchBonusAppliesTo.cups;

  const isCupsOnlyWithoutCups =
    activeCount > 0 &&
    !config.matchBonusAppliesTo.leagues &&
    config.matchBonusAppliesTo.cups &&
    !hasCups;

  const toggleScope = (key: "leagues" | "cups") => {
    onUpdateConfig({
      matchBonusAppliesTo: {
        ...config.matchBonusAppliesTo,
        [key]: !config.matchBonusAppliesTo[key],
      },
    });
  };

  return (
    <SectionCard
      id="step3-match-bonuses"
      title="4. Bônus por Partida"
      description="Padrão global pago automaticamente quando o resultado é confirmado, com sobrescrita opcional para cada liga ou copa."
      icon={<Flame className="w-4 h-4" />}
      accent="secondary"
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-secondary/10 text-secondary border border-secondary/25 tabular-nums">
          {activeCount} {activeCount === 1 ? "regra global" : "regras globais"}
        </span>
      }
    >
      <div className="flex flex-col gap-3">
        {/* Bônus por vitória */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-bonus-win-toggle"
            title="Bônus por Vitória"
            description="Credita um prêmio em dinheiro ao clube vencedor ao confirmar o placar."
            icon={<Award className="size-5" />}
            accent="primary"
            checked={config.winBonusEnabled}
            onCheckedChange={(winBonusEnabled) =>
              onUpdateConfig({ winBonusEnabled })
            }
          />
          {config.winBonusEnabled && (
            <div className="pl-4 border-l-2 border-primary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label
                  htmlFor="step3-bonus-win-amount"
                  className="text-[10px] font-bold text-primary uppercase tracking-widest"
                >
                  Valor por vitória
                </Label>
                <CurrencyAmountInput
                  id="step3-bonus-win-amount"
                  value={config.winBonusAmount}
                  onChange={(winBonusAmount) =>
                    onUpdateConfig({ winBonusAmount })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="+"
                  tone="primary"
                  invalid={config.winBonusAmount <= 0}
                  describedBy={
                    config.winBonusAmount <= 0
                      ? "step3-bonus-win-error"
                      : undefined
                  }
                  compact
                />
                {config.winBonusAmount <= 0 && (
                  <p
                    id="step3-bonus-win-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe um valor maior que zero ou desative o bônus.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bônus por empate */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-bonus-draw-toggle"
            title="Bônus por Empate"
            description="Credita um valor para ambos os clubes em partidas encerradas empatadas."
            icon={<Handshake className="size-5" />}
            accent="secondary"
            checked={config.drawBonusEnabled}
            onCheckedChange={(drawBonusEnabled) =>
              onUpdateConfig({ drawBonusEnabled })
            }
          />
          {config.drawBonusEnabled && (
            <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label
                  htmlFor="step3-bonus-draw-amount"
                  className="text-[10px] font-bold text-secondary uppercase tracking-widest"
                >
                  Valor por empate
                </Label>
                <CurrencyAmountInput
                  id="step3-bonus-draw-amount"
                  value={config.drawBonusAmount}
                  onChange={(drawBonusAmount) =>
                    onUpdateConfig({ drawBonusAmount })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="+"
                  tone="secondary"
                  invalid={config.drawBonusAmount <= 0}
                  describedBy={
                    config.drawBonusAmount <= 0
                      ? "step3-bonus-draw-error"
                      : undefined
                  }
                  compact
                />
                {config.drawBonusAmount <= 0 && (
                  <p
                    id="step3-bonus-draw-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe um valor maior que zero ou desative o bônus.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bônus por gol marcado */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-bonus-goal-toggle"
            title="Bônus por Gol Marcado"
            description="Credita um valor multiplicado pela quantidade de gols feitos pelo clube na partida."
            icon={<Target className="size-5" />}
            accent="primary"
            checked={config.goalScoredBonusEnabled}
            onCheckedChange={(goalScoredBonusEnabled) =>
              onUpdateConfig({ goalScoredBonusEnabled })
            }
          />
          {config.goalScoredBonusEnabled && (
            <div className="pl-4 border-l-2 border-primary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label
                  htmlFor="step3-bonus-goal-amount"
                  className="text-[10px] font-bold text-primary uppercase tracking-widest"
                >
                  Valor por gol marcado
                </Label>
                <CurrencyAmountInput
                  id="step3-bonus-goal-amount"
                  value={config.goalScoredBonusAmount}
                  onChange={(goalScoredBonusAmount) =>
                    onUpdateConfig({ goalScoredBonusAmount })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="+"
                  suffix="/gol"
                  tone="primary"
                  invalid={config.goalScoredBonusAmount <= 0}
                  describedBy={
                    config.goalScoredBonusAmount <= 0
                      ? "step3-bonus-goal-error"
                      : undefined
                  }
                  compact
                />
                {config.goalScoredBonusAmount <= 0 && (
                  <p
                    id="step3-bonus-goal-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe um valor maior que zero ou desative o bônus.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bônus por clean sheet */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-bonus-cleansheet-toggle"
            title="Bônus por Clean Sheet"
            description="Premia o clube sempre que terminar a partida sem sofrer gols."
            icon={<Shield className="size-5" />}
            accent="secondary"
            checked={config.cleanSheetBonusEnabled}
            onCheckedChange={(cleanSheetBonusEnabled) =>
              onUpdateConfig({ cleanSheetBonusEnabled })
            }
          />
          {config.cleanSheetBonusEnabled && (
            <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label
                  htmlFor="step3-bonus-cleansheet-amount"
                  className="text-[10px] font-bold text-secondary uppercase tracking-widest"
                >
                  Valor por partida sem sofrer gols
                </Label>
                <CurrencyAmountInput
                  id="step3-bonus-cleansheet-amount"
                  value={config.cleanSheetBonusAmount}
                  onChange={(cleanSheetBonusAmount) =>
                    onUpdateConfig({ cleanSheetBonusAmount })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="+"
                  tone="secondary"
                  invalid={config.cleanSheetBonusAmount <= 0}
                  describedBy={
                    config.cleanSheetBonusAmount <= 0
                      ? "step3-bonus-cleansheet-error"
                      : undefined
                  }
                  compact
                />
                {config.cleanSheetBonusAmount <= 0 && (
                  <p
                    id="step3-bonus-cleansheet-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe um valor maior que zero ou desative o bônus.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Penalidade por derrota */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-penalty-loss-toggle"
            title="Penalidade por Derrota"
            description="Debita automaticamente uma penalidade financeira compulsória do clube derrotado."
            icon={<TrendingDown className="size-5" />}
            accent="secondary"
            checked={config.lossPenaltyEnabled}
            onCheckedChange={(lossPenaltyEnabled) =>
              onUpdateConfig({ lossPenaltyEnabled })
            }
          />
          {config.lossPenaltyEnabled && (
            <div className="pl-4 border-l-2 border-destructive/50 motion-safe:animate-in motion-safe:fade-in duration-150">
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label
                  htmlFor="step3-penalty-loss-amount"
                  className="text-[10px] font-bold text-destructive uppercase tracking-widest"
                >
                  Valor descontado por derrota
                </Label>
                <CurrencyAmountInput
                  id="step3-penalty-loss-amount"
                  value={config.lossPenaltyAmount}
                  onChange={(lossPenaltyAmount) =>
                    onUpdateConfig({ lossPenaltyAmount })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="-"
                  tone="destructive"
                  invalid={config.lossPenaltyAmount <= 0}
                  describedBy={
                    config.lossPenaltyAmount <= 0
                      ? "step3-penalty-loss-error"
                      : undefined
                  }
                  compact
                />
                {config.lossPenaltyAmount <= 0 && (
                  <p
                    id="step3-penalty-loss-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe um valor maior que zero ou desative a penalidade.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Nota informativa MAT-WO-01 (A08-09) */}
      <div className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-card/40 px-3.5 py-2.5 text-xs text-muted-foreground">
        <Info
          className="size-4 text-secondary shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <p className="leading-relaxed">
          <strong className="text-foreground">Regra em W.O. unilateral:</strong>{" "}
          o clube vencedor recebe apenas o{" "}
          <strong className="text-foreground">bônus por vitória</strong> (sem
          bônus por gol marcado nem clean sheet) e o clube infrator paga apenas
          a <strong className="text-foreground">multa de W.O.</strong> do
          Passo 04 (sem acumular penalidade por derrota).
        </p>
      </div>

      {/* Valem em (multi: Ligas · Copas) */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            id="step3-match-bonus-scope-label"
            className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
          >
            Padrão Global Vale Em (seleção múltipla)
          </span>
          <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
            Impacto médio/temporada:{" "}
            <strong className="text-foreground">
              {formatCurrencyAmount(
                validation.projection.expectedMatchBonusesPerSeason,
                activeSymbol,
              )}
            </strong>
            /clube
          </span>
        </div>

        <div
          role="group"
          aria-labelledby="step3-match-bonus-scope-label"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <button
            type="button"
            aria-pressed={config.matchBonusAppliesTo.leagues}
            onClick={() => toggleScope("leagues")}
            className={cn(
              "relative flex items-start gap-3 rounded-lg border p-3.5 text-left transition-all motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              config.matchBonusAppliesTo.leagues
                ? "border-primary bg-primary/5 ring-1 ring-primary/35"
                : isScopeMissing || isCupsOnlyWithoutCups
                  ? "border-destructive/50 bg-destructive/5"
                  : "border-border/50 bg-card/30 hover:bg-muted/20 hover:border-border",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-md border bg-background",
                config.matchBonusAppliesTo.leagues
                  ? "border-primary/40 text-primary"
                  : "border-border/60 text-muted-foreground",
              )}
            >
              <Layers className="size-4" />
            </span>
            <span className="flex-1 min-w-0 pr-5">
              <span className="block font-heading text-xs font-black uppercase tracking-wider text-foreground">
                Ligas
              </span>
              <span className="block text-[11px] text-muted-foreground mt-0.5 leading-snug">
                Aplica nas rodadas de pontos corridos e mata-mata final das
                divisões.
              </span>
            </span>
            {config.matchBonusAppliesTo.leagues && (
              <CheckCircle2
                aria-hidden="true"
                className="size-4 text-primary absolute top-3 right-3"
              />
            )}
          </button>

          <button
            type="button"
            aria-pressed={config.matchBonusAppliesTo.cups}
            onClick={() => toggleScope("cups")}
            className={cn(
              "relative flex items-start gap-3 rounded-lg border p-3.5 text-left transition-all motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              config.matchBonusAppliesTo.cups
                ? isCupsOnlyWithoutCups
                  ? "border-destructive/60 bg-destructive/5 ring-1 ring-destructive/35"
                  : "border-secondary bg-secondary/5 ring-1 ring-secondary/35"
                : isScopeMissing
                  ? "border-destructive/50 bg-destructive/5"
                  : "border-border/50 bg-card/30 hover:bg-muted/20 hover:border-border",
              !hasCups && !config.matchBonusAppliesTo.cups && "opacity-75",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-md border bg-background",
                config.matchBonusAppliesTo.cups
                  ? "border-secondary/40 text-secondary"
                  : "border-border/60 text-muted-foreground",
              )}
            >
              <Trophy className="size-4" />
            </span>
            <span className="flex-1 min-w-0 pr-5">
              <span className="block font-heading text-xs font-black uppercase tracking-wider text-foreground">
                Copas
              </span>
              <span className="block text-[11px] text-muted-foreground mt-0.5 leading-snug">
                {hasCups
                  ? "Aplica nas partidas de fase de grupos, fase de liga e mata-mata das copas."
                  : "Nenhuma copa criada no Passo 02 — passará a valer se adicionar copas."}
              </span>
            </span>
            {config.matchBonusAppliesTo.cups && (
              <CheckCircle2
                aria-hidden="true"
                className="size-4 text-secondary absolute top-3 right-3"
              />
            )}
          </button>
        </div>

        {isScopeMissing && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span>
              Selecione ao menos <strong>Ligas</strong> ou{" "}
              <strong>Copas</strong> enquanto houver bônus global ativado.
            </span>
          </div>
        )}

        {isCupsOnlyWithoutCups && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span>
              Não há nenhuma copa configurada no Passo 02. Marque{" "}
              <strong>Ligas</strong> ou desative os bônus por partida.
            </span>
          </div>
        )}
      </div>

      {/* Sobrescrita opcional por competição */}
      <MatchBonusOverridesBlock
        config={config}
        divisions={divisions}
        cups={cups}
        onSetMode={onSetCompetitionMode}
        onUpdateValues={onUpdateCompetitionValues}
        onCopyFromGlobal={onCopyGlobalToCompetition}
      />
    </SectionCard>
  );
}
