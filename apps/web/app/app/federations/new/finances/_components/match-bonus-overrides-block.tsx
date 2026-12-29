"use client";

import {
  AlertTriangle,
  Copy,
  Layers,
  SlidersHorizontal,
  Trophy,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@repo/ui/components/ui/accordion";
import { Button } from "@repo/ui/components/ui/button";
import { Switch } from "@repo/ui/components/ui/switch";
import { cn } from "@repo/ui/lib/utils";
import { CurrencyAmountInput } from "../../_shared/currency-amount-input";
import {
  extractMatchBonusValues,
  formatCompactCurrencyAmount,
  type CompetitionMatchBonusOverride,
  type FinancesConfig,
  type MatchBonusOverrideMode,
  type MatchBonusValues,
  type WizardCupContext,
  type WizardDivisionContext,
} from "./finances-types";

interface MatchBonusOverridesBlockProps {
  config: FinancesConfig;
  divisions: readonly WizardDivisionContext[];
  cups: readonly WizardCupContext[];
  onSetMode: (competitionId: string, mode: MatchBonusOverrideMode) => void;
  onUpdateValues: (
    competitionId: string,
    patch: Partial<MatchBonusValues>,
  ) => void;
  onCopyFromGlobal: (competitionId: string) => void;
}

type CompetitionEntry = {
  id: string;
  kind: "league" | "cup";
  name: string;
  acronym: string;
  color: string;
  meta: string;
};

const OVERRIDE_MODES: ReadonlyArray<{
  value: MatchBonusOverrideMode;
  label: string;
}> = [
  { value: "inherit", label: "Herdar padrão" },
  { value: "custom", label: "Personalizar" },
  { value: "disabled", label: "Desativar" },
];

function summarizeMatchBonus(
  values: MatchBonusValues,
  symbol: string,
): string {
  const parts: string[] = [];
  if (values.winBonusEnabled) {
    parts.push(`V +${formatCompactCurrencyAmount(values.winBonusAmount, symbol)}`);
  }
  if (values.drawBonusEnabled) {
    parts.push(`E +${formatCompactCurrencyAmount(values.drawBonusAmount, symbol)}`);
  }
  if (values.goalScoredBonusEnabled) {
    parts.push(
      `Gol +${formatCompactCurrencyAmount(values.goalScoredBonusAmount, symbol)}`,
    );
  }
  if (values.cleanSheetBonusEnabled) {
    parts.push(
      `CS +${formatCompactCurrencyAmount(values.cleanSheetBonusAmount, symbol)}`,
    );
  }
  if (values.lossPenaltyEnabled) {
    parts.push(
      `D -${formatCompactCurrencyAmount(values.lossPenaltyAmount, symbol)}`,
    );
  }
  return parts.length > 0 ? parts.join(" • ") : "Sem valores ativos";
}

function hasZeroOverrideValue(override: CompetitionMatchBonusOverride): boolean {
  if (override.mode !== "custom") return false;
  return (
    (override.winBonusEnabled && override.winBonusAmount <= 0) ||
    (override.drawBonusEnabled && override.drawBonusAmount <= 0) ||
    (override.goalScoredBonusEnabled && override.goalScoredBonusAmount <= 0) ||
    (override.cleanSheetBonusEnabled && override.cleanSheetBonusAmount <= 0) ||
    (override.lossPenaltyEnabled && override.lossPenaltyAmount <= 0)
  );
}

function isCustomOverrideEmpty(
  override: CompetitionMatchBonusOverride | undefined,
): boolean {
  if (!override || override.mode !== "custom") return false;
  return !(
    override.winBonusEnabled ||
    override.drawBonusEnabled ||
    override.goalScoredBonusEnabled ||
    override.cleanSheetBonusEnabled ||
    override.lossPenaltyEnabled
  );
}

export function MatchBonusOverridesBlock({
  config,
  divisions,
  cups,
  onSetMode,
  onUpdateValues,
  onCopyFromGlobal,
}: MatchBonusOverridesBlockProps) {
  const activeSymbol = config.currencySymbol.trim() || "€";
  const globalValues = extractMatchBonusValues(config);

  const competitions: CompetitionEntry[] = [
    ...divisions.map((div) => ({
      id: div.id,
      kind: "league" as const,
      name: div.name,
      acronym: div.acronym,
      color: div.color,
      meta: `${div.divisionLevel}ª Divisão • ${div.clubsCount} times`,
    })),
    ...cups.map((cup) => ({
      id: cup.id,
      kind: "cup" as const,
      name: cup.name,
      acronym: cup.acronym,
      color: cup.color,
      meta: `Copa • ${cup.totalSlots} times`,
    })),
  ];

  const customCount = competitions.filter((comp) => {
    const mode = config.matchBonusOverridesByCompetition[comp.id]?.mode;
    return mode === "custom" || mode === "disabled";
  }).length;

  if (competitions.length === 0) return null;

  return (
    <div
      id="step3-match-bonus-overrides"
      className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
            <SlidersHorizontal
              className="w-3.5 h-3.5 text-secondary"
              aria-hidden="true"
            />
            Sobrescrita Opcional por Competição
          </span>
          <p className="text-xs text-muted-foreground">
            Por padrão todas as competições seguem as regras acima. Expanda uma
            liga ou copa para definir valores próprios ou desativar os bônus
            nela.
          </p>
        </div>

        <span
          className={cn(
            "font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-sm border shrink-0",
            customCount > 0
              ? "bg-secondary/10 text-secondary border-secondary/30"
              : "bg-muted text-muted-foreground border-border/60",
          )}
        >
          {customCount > 0
            ? `${customCount} ${customCount === 1 ? "personalizada" : "personalizadas"}`
            : "Todas herdando padrão"}
        </span>
      </div>

      <Accordion type="multiple" className="flex flex-col gap-2">
        {competitions.map((comp) => {
          const override = config.matchBonusOverridesByCompetition[comp.id];
          const mode: MatchBonusOverrideMode = override?.mode ?? "inherit";
          const values: MatchBonusValues = override
            ? extractMatchBonusValues(override)
            : globalValues;

          const inheritedActive =
            comp.kind === "league"
              ? config.matchBonusAppliesTo.leagues
              : config.matchBonusAppliesTo.cups;

          const hasError = override ? hasZeroOverrideValue(override) : false;
          const isEmptyCustom = isCustomOverrideEmpty(override);

          const previewText =
            mode === "disabled"
              ? "Desativado nesta competição"
              : mode === "custom"
                ? summarizeMatchBonus(values, activeSymbol)
                : inheritedActive
                  ? summarizeMatchBonus(globalValues, activeSymbol)
                  : "Não incluso no escopo global";

          return (
            <AccordionItem
              key={comp.id}
              value={comp.id}
              className={cn(
                "relative overflow-hidden rounded-lg border bg-card/40 transition-colors",
                hasError
                  ? "border-destructive/50"
                  : mode === "custom"
                    ? "border-secondary/40"
                    : "border-border/60",
              )}
            >
              <span
                aria-hidden="true"
                className="absolute left-0 top-0 bottom-0 w-1"
                style={{ backgroundColor: comp.color }}
              />

              <AccordionTrigger className="px-4 py-3 pl-5 hover:bg-card/70 hover:no-underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 w-full pr-3 text-left min-w-0">
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-sm border shrink-0",
                        comp.kind === "league"
                          ? "bg-primary/10 text-primary border-primary/30"
                          : "bg-secondary/10 text-secondary border-secondary/30",
                      )}
                    >
                      {comp.kind === "league" ? (
                        <Layers className="size-2.5" aria-hidden="true" />
                      ) : (
                        <Trophy className="size-2.5" aria-hidden="true" />
                      )}
                      {comp.kind === "league" ? "Liga" : "Copa"}
                    </span>
                    <span className="font-heading font-bold text-sm text-foreground truncate">
                      {comp.name}
                    </span>
                    {comp.acronym && (
                      <span className="hidden md:inline-block font-mono text-[9px] font-bold uppercase text-muted-foreground bg-muted px-1.5 py-0.5 rounded-sm shrink-0">
                        {comp.acronym}
                      </span>
                    )}
                    {hasError && (
                      <>
                        <AlertTriangle
                          className="size-3.5 text-destructive shrink-0"
                          aria-hidden="true"
                        />
                        <span className="sr-only">Possui valor zerado</span>
                      </>
                    )}
                  </span>

                  <span className="flex items-center gap-2 shrink-0">
                    <span className="hidden lg:inline font-mono text-[10px] text-muted-foreground tabular-nums truncate max-w-[260px]">
                      {previewText}
                    </span>
                    <span
                      className={cn(
                        "font-mono text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-sm border shrink-0",
                        mode === "custom"
                          ? "bg-secondary/15 text-secondary border-secondary/40"
                          : mode === "disabled"
                            ? "bg-destructive/10 text-destructive border-destructive/30"
                            : "bg-muted/70 text-muted-foreground border-border/60",
                      )}
                    >
                      {mode === "custom"
                        ? "Personalizado"
                        : mode === "disabled"
                          ? "Desativado"
                          : "Herda padrão"}
                    </span>
                  </span>
                </span>
              </AccordionTrigger>

              <AccordionContent className="px-4 pb-4 pt-1 pl-5 border-t border-border/40 bg-background/30 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  <div
                    role="group"
                    aria-label={`Modo de bônus por partida em ${comp.name}`}
                    className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-card p-1 w-fit"
                  >
                    {OVERRIDE_MODES.map((option) => {
                      const isActive = mode === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => onSetMode(comp.id, option.value)}
                          className={cn(
                            "rounded-sm px-2.5 py-1 font-heading text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            isActive
                              ? option.value === "custom"
                                ? "bg-secondary/20 text-secondary border border-secondary/40"
                                : option.value === "disabled"
                                  ? "bg-destructive/15 text-destructive border border-destructive/35"
                                  : "bg-primary/15 text-primary border border-primary/35"
                              : "text-muted-foreground hover:text-foreground border border-transparent",
                          )}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>

                  {mode === "custom" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onCopyFromGlobal(comp.id)}
                      className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer w-fit"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copiar do padrão global
                    </Button>
                  )}
                </div>

                {mode === "inherit" && (
                  <p className="text-xs text-muted-foreground">
                    {inheritedActive ? (
                      <>
                        {comp.name} ({comp.meta}) herda o padrão global da
                        federação:{" "}
                        <strong className="text-foreground tabular-nums">
                          {summarizeMatchBonus(globalValues, activeSymbol)}
                        </strong>
                        .
                      </>
                    ) : (
                      <>
                        {comp.name} ({comp.meta}) está fora do escopo global (
                        {comp.kind === "league" ? "Ligas" : "Copas"} desmarcado
                        acima). Selecione <strong>Personalizar</strong> caso
                        queira ativar bônus exclusivos aqui.
                      </>
                    )}
                  </p>
                )}

                {mode === "disabled" && (
                  <p className="text-xs text-muted-foreground">
                    Nenhum bônus ou penalidade por partida será aplicado nas
                    partidas de <strong className="text-foreground">{comp.name}</strong>.
                  </p>
                )}

                {mode === "custom" && (
                  <>
                    {isEmptyCustom && (
                      <div className="flex items-center gap-2 rounded-md border border-quaternary/40 bg-quaternary/10 px-3 py-2 text-xs text-quaternary">
                        <AlertTriangle
                          className="size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          Nenhuma regra ativa nesta personalização. Se não
                          deseja bônus em {comp.name}, prefira selecionar{" "}
                          <strong>Desativar</strong>.
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Vitória */}
                    <div className="rounded-md border border-border/60 bg-card/60 p-3 flex flex-col gap-2.5">
                      <label
                        htmlFor={`step3-ov-${comp.id}-win`}
                        className="flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                          Vitória
                        </span>
                        <Switch
                          id={`step3-ov-${comp.id}-win`}
                          checked={values.winBonusEnabled}
                          onCheckedChange={(winBonusEnabled) =>
                            onUpdateValues(comp.id, { winBonusEnabled })
                          }
                        />
                      </label>
                      {values.winBonusEnabled && (
                        <>
                          <CurrencyAmountInput
                            ariaLabel={`Bônus por vitória em ${comp.name}`}
                            value={values.winBonusAmount}
                            onChange={(winBonusAmount) =>
                              onUpdateValues(comp.id, { winBonusAmount })
                            }
                            currencySymbol={activeSymbol}
                            prefixSign="+"
                            tone="primary"
                            invalid={values.winBonusAmount <= 0}
                            describedBy={
                              values.winBonusAmount <= 0
                                ? `step3-ov-${comp.id}-win-error`
                                : undefined
                            }
                            compact
                          />
                          {values.winBonusAmount <= 0 && (
                            <p
                              id={`step3-ov-${comp.id}-win-error`}
                              role="alert"
                              className="text-[10px] font-medium text-destructive"
                            >
                              Informe um valor maior que zero.
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    {/* Empate */}
                    <div className="rounded-md border border-border/60 bg-card/60 p-3 flex flex-col gap-2.5">
                      <label
                        htmlFor={`step3-ov-${comp.id}-draw`}
                        className="flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                          Empate
                        </span>
                        <Switch
                          id={`step3-ov-${comp.id}-draw`}
                          checked={values.drawBonusEnabled}
                          onCheckedChange={(drawBonusEnabled) =>
                            onUpdateValues(comp.id, { drawBonusEnabled })
                          }
                        />
                      </label>
                      {values.drawBonusEnabled && (
                        <>
                          <CurrencyAmountInput
                            ariaLabel={`Bônus por empate em ${comp.name}`}
                            value={values.drawBonusAmount}
                            onChange={(drawBonusAmount) =>
                              onUpdateValues(comp.id, { drawBonusAmount })
                            }
                            currencySymbol={activeSymbol}
                            prefixSign="+"
                            tone="secondary"
                            invalid={values.drawBonusAmount <= 0}
                            describedBy={
                              values.drawBonusAmount <= 0
                                ? `step3-ov-${comp.id}-draw-error`
                                : undefined
                            }
                            compact
                          />
                          {values.drawBonusAmount <= 0 && (
                            <p
                              id={`step3-ov-${comp.id}-draw-error`}
                              role="alert"
                              className="text-[10px] font-medium text-destructive"
                            >
                              Informe um valor maior que zero.
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    {/* Gol marcado */}
                    <div className="rounded-md border border-border/60 bg-card/60 p-3 flex flex-col gap-2.5">
                      <label
                        htmlFor={`step3-ov-${comp.id}-goal`}
                        className="flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                          Gol Marcado
                        </span>
                        <Switch
                          id={`step3-ov-${comp.id}-goal`}
                          checked={values.goalScoredBonusEnabled}
                          onCheckedChange={(goalScoredBonusEnabled) =>
                            onUpdateValues(comp.id, { goalScoredBonusEnabled })
                          }
                        />
                      </label>
                      {values.goalScoredBonusEnabled && (
                        <>
                          <CurrencyAmountInput
                            ariaLabel={`Bônus por gol marcado em ${comp.name}`}
                            value={values.goalScoredBonusAmount}
                            onChange={(goalScoredBonusAmount) =>
                              onUpdateValues(comp.id, { goalScoredBonusAmount })
                            }
                            currencySymbol={activeSymbol}
                            prefixSign="+"
                            suffix="/gol"
                            tone="primary"
                            invalid={values.goalScoredBonusAmount <= 0}
                            describedBy={
                              values.goalScoredBonusAmount <= 0
                                ? `step3-ov-${comp.id}-goal-error`
                                : undefined
                            }
                            compact
                          />
                          {values.goalScoredBonusAmount <= 0 && (
                            <p
                              id={`step3-ov-${comp.id}-goal-error`}
                              role="alert"
                              className="text-[10px] font-medium text-destructive"
                            >
                              Informe um valor maior que zero.
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    {/* Clean sheet */}
                    <div className="rounded-md border border-border/60 bg-card/60 p-3 flex flex-col gap-2.5">
                      <label
                        htmlFor={`step3-ov-${comp.id}-cs`}
                        className="flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                          Clean Sheet
                        </span>
                        <Switch
                          id={`step3-ov-${comp.id}-cs`}
                          checked={values.cleanSheetBonusEnabled}
                          onCheckedChange={(cleanSheetBonusEnabled) =>
                            onUpdateValues(comp.id, { cleanSheetBonusEnabled })
                          }
                        />
                      </label>
                      {values.cleanSheetBonusEnabled && (
                        <>
                          <CurrencyAmountInput
                            ariaLabel={`Bônus por clean sheet em ${comp.name}`}
                            value={values.cleanSheetBonusAmount}
                            onChange={(cleanSheetBonusAmount) =>
                              onUpdateValues(comp.id, { cleanSheetBonusAmount })
                            }
                            currencySymbol={activeSymbol}
                            prefixSign="+"
                            tone="secondary"
                            invalid={values.cleanSheetBonusAmount <= 0}
                            describedBy={
                              values.cleanSheetBonusAmount <= 0
                                ? `step3-ov-${comp.id}-cs-error`
                                : undefined
                            }
                            compact
                          />
                          {values.cleanSheetBonusAmount <= 0 && (
                            <p
                              id={`step3-ov-${comp.id}-cs-error`}
                              role="alert"
                              className="text-[10px] font-medium text-destructive"
                            >
                              Informe um valor maior que zero.
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    {/* Penalidade por derrota */}
                    <div className="rounded-md border border-border/60 bg-card/60 p-3 flex flex-col gap-2.5 md:col-span-2">
                      <label
                        htmlFor={`step3-ov-${comp.id}-loss`}
                        className="flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                          Penalidade por Derrota
                        </span>
                        <Switch
                          id={`step3-ov-${comp.id}-loss`}
                          checked={values.lossPenaltyEnabled}
                          onCheckedChange={(lossPenaltyEnabled) =>
                            onUpdateValues(comp.id, { lossPenaltyEnabled })
                          }
                        />
                      </label>
                      {values.lossPenaltyEnabled && (
                        <>
                          <CurrencyAmountInput
                            ariaLabel={`Penalidade por derrota em ${comp.name}`}
                            value={values.lossPenaltyAmount}
                            onChange={(lossPenaltyAmount) =>
                              onUpdateValues(comp.id, { lossPenaltyAmount })
                            }
                            currencySymbol={activeSymbol}
                            prefixSign="-"
                            tone="destructive"
                            invalid={values.lossPenaltyAmount <= 0}
                            describedBy={
                              values.lossPenaltyAmount <= 0
                                ? `step3-ov-${comp.id}-loss-error`
                                : undefined
                            }
                            compact
                            className="max-w-xs"
                          />
                          {values.lossPenaltyAmount <= 0 && (
                            <p
                              id={`step3-ov-${comp.id}-loss-error`}
                              role="alert"
                              className="text-[10px] font-medium text-destructive"
                            >
                              Informe um valor maior que zero.
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  </>
                )}
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
}
