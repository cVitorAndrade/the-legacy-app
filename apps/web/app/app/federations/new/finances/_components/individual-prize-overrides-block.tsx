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
  extractIndividualPrizeValues,
  formatCompactCurrencyAmount,
  getDefaultIndividualPrizeModeForKind,
  type CompetitionIndividualPrizeOverride,
  type FinancesConfig,
  type IndividualPrizeOverrideMode,
  type IndividualPrizeValues,
  type WizardCupContext,
  type WizardDivisionContext,
} from "./finances-types";

interface IndividualPrizeOverridesBlockProps {
  config: FinancesConfig;
  divisions: readonly WizardDivisionContext[];
  cups: readonly WizardCupContext[];
  onSetMode: (competitionId: string, mode: IndividualPrizeOverrideMode) => void;
  onUpdateValues: (
    competitionId: string,
    patch: Partial<IndividualPrizeValues>,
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
  value: IndividualPrizeOverrideMode;
  label: string;
}> = [
  { value: "inherit", label: "Herdar padrão" },
  { value: "custom", label: "Personalizar" },
  { value: "disabled", label: "Desativar" },
];

const PRIZE_FIELDS: ReadonlyArray<{
  idSuffix: string;
  label: string;
  shortLabel: string;
  enabledKey: keyof IndividualPrizeValues;
  amountKey: keyof IndividualPrizeValues;
}> = [
  {
    idSuffix: "topscorer",
    label: "Artilheiro",
    shortLabel: "Art.",
    enabledKey: "topScorerPrizeEnabled",
    amountKey: "topScorerPrizeAmount",
  },
  {
    idSuffix: "goalkeeper",
    label: "Melhor Goleiro",
    shortLabel: "Gol.",
    enabledKey: "bestGoalkeeperPrizeEnabled",
    amountKey: "bestGoalkeeperPrizeAmount",
  },
  {
    idSuffix: "fairplay",
    label: "Fair Play",
    shortLabel: "FP",
    enabledKey: "fairPlayPrizeEnabled",
    amountKey: "fairPlayPrizeAmount",
  },
  {
    idSuffix: "assists",
    label: "Líder de Assistências",
    shortLabel: "Ass.",
    enabledKey: "topAssisterPrizeEnabled",
    amountKey: "topAssisterPrizeAmount",
  },
  {
    idSuffix: "motm",
    label: "Mais MOTMs",
    shortLabel: "MOTM",
    enabledKey: "mostMotmsPrizeEnabled",
    amountKey: "mostMotmsPrizeAmount",
  },
  {
    idSuffix: "avgrating",
    label: "Maior Nota Média",
    shortLabel: "Nota",
    enabledKey: "highestAvgRatingPrizeEnabled",
    amountKey: "highestAvgRatingPrizeAmount",
  },
];

function summarizeIndividualPrizes(
  values: IndividualPrizeValues,
  symbol: string,
): string {
  const parts: string[] = [];
  for (const field of PRIZE_FIELDS) {
    if (values[field.enabledKey]) {
      parts.push(
        `${field.shortLabel} +${formatCompactCurrencyAmount(Number(values[field.amountKey]), symbol)}`,
      );
    }
  }
  return parts.length > 0 ? parts.join(" • ") : "Nenhum prêmio ativo";
}

function hasZeroIndividualOverrideValue(
  override: CompetitionIndividualPrizeOverride,
): boolean {
  if (override.mode !== "custom") return false;
  return PRIZE_FIELDS.some(
    (field) =>
      Boolean(override[field.enabledKey]) &&
      Number(override[field.amountKey]) <= 0,
  );
}

/**
 * Regra: FIN-PRZ-01 (A08-07) — Sobrescrita opcional de prêmios individuais por competição
 * no mesmo padrão de `MatchBonusOverridesBlock`. Ligas nascem herdando o padrão global;
 * Copas nascem desativadas para evitar distorções em torneios curtos (como Supercopa).
 */
export function IndividualPrizeOverridesBlock({
  config,
  divisions,
  cups,
  onSetMode,
  onUpdateValues,
  onCopyFromGlobal,
}: IndividualPrizeOverridesBlockProps) {
  const activeSymbol = config.currencySymbol.trim() || "€";
  const globalValues = extractIndividualPrizeValues(config);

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

  if (competitions.length === 0) return null;

  const customOrExplicitCount = competitions.filter((comp) => {
    const mode =
      config.individualPrizeOverridesByCompetition[comp.id]?.mode ??
      getDefaultIndividualPrizeModeForKind(comp.kind);
    return mode !== getDefaultIndividualPrizeModeForKind(comp.kind);
  }).length;

  return (
    <div
      id="step3-individual-prize-overrides"
      className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
            <SlidersHorizontal
              className="w-3.5 h-3.5 text-secondary"
              aria-hidden="true"
            />
            Prêmios Individuais por Competição
          </span>
          <p className="text-xs text-muted-foreground">
            Por padrão, todas as <strong>Ligas</strong> herdam os prêmios
            individuais globais acima e as <strong>Copas</strong> nascem
            desativadas. Expanda qualquer competição para personalizar ou
            alterar o escopo.
          </p>
        </div>

        <span
          className={cn(
            "font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-sm border shrink-0",
            customOrExplicitCount > 0
              ? "bg-secondary/10 text-secondary border-secondary/30"
              : "bg-muted text-muted-foreground border-border/60",
          )}
        >
          {customOrExplicitCount > 0
            ? `${customOrExplicitCount} ${customOrExplicitCount === 1 ? "alterada" : "alteradas"}`
            : "Ligas herdam • Copas off"}
        </span>
      </div>

      <Accordion type="multiple" className="flex flex-col gap-2">
        {competitions.map((comp) => {
          const override = config.individualPrizeOverridesByCompetition[comp.id];
          const defaultMode = getDefaultIndividualPrizeModeForKind(comp.kind);
          const mode: IndividualPrizeOverrideMode =
            override?.mode ?? defaultMode;
          const values: IndividualPrizeValues = override
            ? extractIndividualPrizeValues(override)
            : globalValues;

          const hasError = override
            ? hasZeroIndividualOverrideValue(override)
            : false;
          const isEmptyCustom =
            mode === "custom" &&
            !PRIZE_FIELDS.some((field) => Boolean(values[field.enabledKey]));

          const previewText =
            mode === "disabled"
              ? "Desativado nesta competição"
              : mode === "custom"
                ? summarizeIndividualPrizes(values, activeSymbol)
                : summarizeIndividualPrizes(globalValues, activeSymbol);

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
                        <span className="sr-only">
                          Possui prêmio individual zerado
                        </span>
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
                    aria-label={`Modo de prêmios individuais em ${comp.name}`}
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
                    {comp.name} ({comp.meta}) herda os prêmios individuais
                    globais configurados acima:{" "}
                    <strong className="text-foreground tabular-nums">
                      {summarizeIndividualPrizes(globalValues, activeSymbol)}
                    </strong>
                    .
                  </p>
                )}

                {mode === "disabled" && (
                  <p className="text-xs text-muted-foreground">
                    Nenhum prêmio individual será pago em{" "}
                    <strong className="text-foreground">{comp.name}</strong>.
                    {comp.kind === "cup"
                      ? " Copas nascem desativadas por padrão para evitar distorções em torneios curtos."
                      : ""}
                  </p>
                )}

                {mode === "custom" && (
                  <>
                    {isEmptyCustom && (
                      <div
                        role="status"
                        className="flex items-center gap-2 rounded-md border border-quaternary/40 bg-quaternary/10 px-3 py-2 text-xs text-quaternary"
                      >
                        <AlertTriangle
                          className="size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          Nenhum prêmio individual ativo nesta personalização.
                          Se não deseja premiar destaques em {comp.name},
                          prefira selecionar <strong>Desativar</strong>.
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {PRIZE_FIELDS.map((field) => {
                        const enabled = Boolean(values[field.enabledKey]);
                        const amount = Number(values[field.amountKey]);
                        const errorId = `step3-ind-ov-${comp.id}-${field.idSuffix}-error`;
                        return (
                          <div
                            key={field.idSuffix}
                            className="rounded-md border border-border/60 bg-card/60 p-3 flex flex-col gap-2.5"
                          >
                            <label
                              htmlFor={`step3-ind-ov-${comp.id}-${field.idSuffix}`}
                              className="flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                                {field.label}
                              </span>
                              <Switch
                                id={`step3-ind-ov-${comp.id}-${field.idSuffix}`}
                                checked={enabled}
                                onCheckedChange={(checked) =>
                                  onUpdateValues(comp.id, {
                                    [field.enabledKey]: checked,
                                  } as Partial<IndividualPrizeValues>)
                                }
                              />
                            </label>
                            {enabled && (
                              <>
                                <CurrencyAmountInput
                                  ariaLabel={`Prêmio ${field.label} em ${comp.name}`}
                                  value={amount}
                                  onChange={(nextAmount) =>
                                    onUpdateValues(comp.id, {
                                      [field.amountKey]: nextAmount,
                                    } as Partial<IndividualPrizeValues>)
                                  }
                                  currencySymbol={activeSymbol}
                                  prefixSign="+"
                                  tone="secondary"
                                  invalid={amount <= 0}
                                  describedBy={
                                    amount <= 0 ? errorId : undefined
                                  }
                                  compact
                                />
                                {amount <= 0 && (
                                  <p
                                    id={errorId}
                                    role="alert"
                                    className="text-[10px] font-medium text-destructive"
                                  >
                                    Informe um valor maior que zero.
                                  </p>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })}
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
