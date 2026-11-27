"use client";

import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpDown,
  ArrowUpRight,
  Building2,
  Coins,
  CopyCheck,
  Info,
  Layers,
  RefreshCcw,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/ui/table";
import { cn } from "@repo/ui/lib/utils";
import {
  CurrencyAmountInput,
  OptionalCurrencyAmountInput,
} from "../../_shared/currency-amount-input";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import { getDivisionStyle } from "../../competitions/_components/types";
import {
  CURRENCY_PRESETS,
  DEFAULT_PLATFORM_BUDGET,
  formatCurrencyAmount,
  type BudgetMode,
  type CurrencyPresetId,
  type FinancesConfig,
  type SeasonRolloverMode,
  type WizardClubContext,
  type WizardDivisionContext,
} from "./finances-types";
import type { FinancesValidationSummary } from "./finances-validation";

interface BudgetSectionProps {
  config: FinancesConfig;
  divisions: readonly WizardDivisionContext[];
  clubs: readonly WizardClubContext[];
  validation: FinancesValidationSummary;
  onUpdateConfig: (patch: Partial<FinancesConfig>) => void;
  onSelectCurrencyPreset: (preset: CurrencyPresetId) => void;
  onCurrencySymbolChange: (symbol: string) => void;
  onDivisionBudgetChange: (divisionId: string, amount: number) => void;
  onClubBudgetChange: (clubId: string, amount: number) => void;
  onApplyBudgetToAllClubs: (amount: number) => void;
}

const BUDGET_MODES: ReadonlyArray<{
  value: BudgetMode;
  title: string;
  description: string;
  icon: typeof Wallet;
}> = [
  {
    value: "platform_default",
    title: "Padrão da plataforma",
    description:
      "Usa o caixa inicial recomendado pelo The Legacy para todos os clubes.",
    icon: Sparkles,
  },
  {
    value: "single_value",
    title: "Valor único",
    description:
      "Define um mesmo orçamento inicial customizado para toda a federação.",
    icon: Wallet,
  },
  {
    value: "by_division",
    title: "Por divisão",
    description:
      "Configura um orçamento diferente para cada divisão criada no Passo 02.",
    icon: Layers,
  },
  {
    value: "by_club",
    title: "Por clube",
    description:
      "Define o caixa inicial individualmente para cada clube participante.",
    icon: Building2,
  },
];

const ROLLOVER_OPTIONS: ReadonlyArray<{
  value: SeasonRolloverMode;
  title: string;
  description: string;
}> = [
  {
    value: "accumulate",
    title: "Acumula",
    description:
      "Cada clube carrega o saldo restante de uma temporada para a seguinte, com aporte e teto opcionais.",
  },
  {
    value: "reset",
    title: "Reseta",
    description:
      "Ao virar a temporada, o caixa de todos os clubes volta ao orçamento inicial configurado.",
  },
];

export function BudgetSection({
  config,
  divisions,
  clubs,
  validation,
  onUpdateConfig,
  onSelectCurrencyPreset,
  onCurrencySymbolChange,
  onDivisionBudgetChange,
  onClubBudgetChange,
  onApplyBudgetToAllClubs,
}: BudgetSectionProps) {
  const [bulkClubBudget, setBulkClubBudget] = useState<number>(
    DEFAULT_PLATFORM_BUDGET,
  );
  const [bulkAppliedCount, setBulkAppliedCount] = useState<number | null>(null);

  const activeMode = config.budgetMode;
  const activeSymbol = config.currencySymbol.trim() || "€";
  const isSymbolInvalid = config.currencySymbol.trim().length === 0;

  const totalClubBudgets = clubs.reduce(
    (sum, club) => sum + (config.clubBudgets[club.id] ?? 0),
    0,
  );

  return (
    <SectionCard
      id="step3-budget-mode"
      title="1. Orçamento"
      description="Defina o caixa inicial dos clubes, a moeda de exibição cosmética, o comportamento do saldo na virada de temporada e ajustes por acesso ou rebaixamento."
      icon={<Wallet className="w-4 h-4" />}
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-primary/10 text-primary border border-primary/25 tabular-nums">
          Média: {formatCurrencyAmount(validation.budgetMetrics.averagePerClub, activeSymbol)}
        </span>
      }
    >
      {/* Modo de orçamento */}
      <div className="flex flex-col gap-4">
        <SelectableOptionGroup
          id="step3-budget-mode-label"
          label="Modo de Orçamento"
          labelIcon={<Wallet className="w-3.5 h-3.5" />}
          gridClassName="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3"
        >
          {BUDGET_MODES.map((option) => {
            const Icon = option.icon;
            const isSelected = activeMode === option.value;

            return (
              <SelectableOptionCard
                key={option.value}
                compact
                selected={isSelected}
                icon={<Icon className="w-4 h-4" />}
                title={option.title}
                description={option.description}
                onSelect={() => onUpdateConfig({ budgetMode: option.value })}
              />
            );
          })}
        </SelectableOptionGroup>

        {/* Sub-painel condicional do Modo de Orçamento */}
        {activeMode === "platform_default" && (
          <div className="pl-4 border-l-2 border-primary/30 motion-safe:animate-in motion-safe:fade-in duration-150">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border/60 bg-card/40 px-4 py-3">
              <div className="flex items-start gap-2.5">
                <Info
                  className="size-4 text-primary shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="text-xs font-heading font-bold uppercase tracking-wider text-foreground">
                    Orçamento Padrão da Plataforma
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Todos os clubes iniciam com o valor equilibrado pela
                    plataforma para leilões e folha salarial.
                  </p>
                </div>
              </div>
              <span className="font-heading font-black text-base text-primary tabular-nums shrink-0">
                {formatCurrencyAmount(DEFAULT_PLATFORM_BUDGET, activeSymbol)}
                <span className="text-[10px] font-mono font-bold text-muted-foreground ml-1">
                  /clube
                </span>
              </span>
            </div>
          </div>
        )}

        {activeMode === "single_value" && (
          <div className="pl-4 border-l-2 border-primary/40 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <div className="flex flex-col gap-2 max-w-sm">
              <Label
                htmlFor="step3-single-budget"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Orçamento Inicial por Clube
              </Label>
              <CurrencyAmountInput
                id="step3-single-budget"
                value={config.singleBudget}
                onChange={(singleBudget) => onUpdateConfig({ singleBudget })}
                currencySymbol={activeSymbol}
                tone="primary"
                invalid={config.singleBudget <= 0}
                describedBy={
                  config.singleBudget <= 0
                    ? "step3-single-budget-error"
                    : undefined
                }
              />
              {config.singleBudget <= 0 ? (
                <p
                  id="step3-single-budget-error"
                  role="alert"
                  className="text-[11px] font-medium text-destructive"
                >
                  Informe um valor maior que zero para o orçamento inicial.
                </p>
              ) : (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Total injetado na liga:{" "}
                  <strong className="text-foreground">
                    {formatCurrencyAmount(
                      config.singleBudget * clubs.length,
                      activeSymbol,
                    )}
                  </strong>{" "}
                  ({clubs.length} {clubs.length === 1 ? "clube" : "clubes"})
                </p>
              )}
            </div>
          </div>
        )}

        {activeMode === "by_division" && (
          <div className="pl-4 border-l-2 border-primary/40 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                Orçamento Inicial por Divisão
              </span>
              <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                {divisions.length}{" "}
                {divisions.length === 1
                  ? "divisão carregada"
                  : "divisões carregadas"}{" "}
                do Passo 02
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {divisions.map((division) => {
                const style = getDivisionStyle(division.divisionLevel);
                const amount = config.divisionBudgets[division.id] ?? 0;
                const isInvalid = amount <= 0;

                return (
                  <div
                    key={division.id}
                    className={cn(
                      "relative overflow-hidden rounded-lg border bg-card/50 p-3.5 flex flex-col gap-3",
                      isInvalid ? "border-destructive/50" : "border-border/60",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-0 bottom-0 w-1"
                      style={{ backgroundColor: division.color }}
                    />

                    <div className="flex items-center justify-between gap-2 pl-2">
                      <div className="min-w-0">
                        <Label
                          htmlFor={`step3-division-budget-${division.id}`}
                          className="font-heading font-bold text-sm text-foreground truncate block"
                        >
                          {division.name}
                        </Label>
                        <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                          {division.clubsCount} clubes • {division.roundsCount}{" "}
                          rodadas
                        </span>
                      </div>

                      <span
                        className={cn(
                          "text-[10px] font-heading font-bold uppercase tracking-wider px-2 py-0.5 border shrink-0",
                          style.badgeClass,
                        )}
                      >
                        {style.label}
                      </span>
                    </div>

                    <div className="pl-2">
                      <CurrencyAmountInput
                        id={`step3-division-budget-${division.id}`}
                        value={amount}
                        onChange={(nextAmount) =>
                          onDivisionBudgetChange(division.id, nextAmount)
                        }
                        currencySymbol={activeSymbol}
                        tone={isInvalid ? "destructive" : "primary"}
                        invalid={isInvalid}
                        compact
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeMode === "by_club" && (
          <div className="pl-4 border-l-2 border-quaternary/50 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 rounded-lg border border-border/60 bg-card/40 p-3.5">
              <div className="flex flex-col gap-1.5 flex-1 max-w-xs">
                <Label
                  htmlFor="step3-bulk-club-budget"
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Valor para preenchimento rápido
                </Label>
                <CurrencyAmountInput
                  id="step3-bulk-club-budget"
                  value={bulkClubBudget}
                  onChange={(next) => {
                    setBulkClubBudget(next);
                    setBulkAppliedCount(null);
                  }}
                  currencySymbol={activeSymbol}
                  compact
                />
              </div>

              <div className="flex flex-col sm:items-end gap-1 shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onApplyBudgetToAllClubs(bulkClubBudget);
                    setBulkAppliedCount(clubs.length);
                  }}
                  className="h-9 font-heading font-bold text-xs uppercase tracking-wider cursor-pointer shrink-0"
                >
                  <CopyCheck className="w-4 h-4" aria-hidden="true" />
                  Aplicar a todos ({clubs.length})
                </Button>
                {bulkAppliedCount !== null && (
                  <span
                    aria-live="polite"
                    className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary"
                  >
                    Aplicado a {bulkAppliedCount}{" "}
                    {bulkAppliedCount === 1 ? "clube" : "clubes"}
                  </span>
                )}
              </div>
            </div>

            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-3">Clube</TableHead>
                  <TableHead className="px-3 w-24 hidden sm:table-cell">
                    Sigla
                  </TableHead>
                  <TableHead className="px-3 w-64">
                    Orçamento Inicial
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clubs.map((club) => {
                  const amount = config.clubBudgets[club.id] ?? 0;
                  const isInvalid = amount <= 0;

                  return (
                    <TableRow
                      key={club.id}
                      className="hover:bg-accent/20 hover:text-foreground"
                    >
                      <TableCell className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar className="size-7 rounded-sm border border-border/60 bg-background shrink-0">
                            <AvatarImage src={club.logoUrl} alt={club.name} />
                            <AvatarFallback className="text-[10px] font-mono font-bold bg-muted text-foreground rounded-sm">
                              {club.abbreviation.slice(0, 3)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-heading font-bold text-sm text-foreground truncate">
                            {club.name}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="px-3 py-2.5 hidden sm:table-cell">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-sm bg-muted text-muted-foreground">
                          {club.abbreviation}
                        </span>
                      </TableCell>
                      <TableCell className="px-3 py-2.5">
                        <CurrencyAmountInput
                          id={`step3-club-budget-${club.id}`}
                          ariaLabel={`Orçamento inicial de ${club.name}`}
                          value={amount}
                          onChange={(nextAmount) =>
                            onClubBudgetChange(club.id, nextAmount)
                          }
                          currencySymbol={activeSymbol}
                          invalid={isInvalid}
                          compact
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
              <TableFooter>
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={2}
                    className="px-3 py-2.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground"
                  >
                    Total distribuído ({clubs.length}{" "}
                    {clubs.length === 1 ? "clube" : "clubes"})
                  </TableCell>
                  <TableCell className="px-3 py-2.5 font-heading font-black text-sm text-primary tabular-nums">
                    {formatCurrencyAmount(totalClubBudgets, activeSymbol)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        )}
      </div>

      {/* Moeda de exibição (cosmético) */}
      <div
        id="step3-currency"
        className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            Moeda de Exibição
          </span>
          <span className="font-mono text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-sm bg-muted/70 text-muted-foreground border border-border/60">
            Somente cosmético
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          <div className="flex flex-col gap-2">
            <Label
              htmlFor="step3-currency-preset"
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Predefinição
            </Label>
            <Select
              value={config.currencyPreset}
              onValueChange={(value) =>
                onSelectCurrencyPreset(value as CurrencyPresetId)
              }
            >
              <SelectTrigger
                id="step3-currency-preset"
                className="h-10 bg-card border-border/70 text-foreground"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCY_PRESETS.map((preset) => (
                  <SelectItem key={preset.id} value={preset.id}>
                    {preset.label}
                  </SelectItem>
                ))}
                <SelectItem value="CUSTOM">Personalizada (texto livre)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label
              htmlFor="step3-currency-symbol"
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Símbolo / Texto Exibido
            </Label>
            <Input
              id="step3-currency-symbol"
              value={config.currencySymbol}
              maxLength={10}
              onChange={(e) => onCurrencySymbolChange(e.target.value)}
              placeholder="Ex.: €, R$, LC, PES$"
              aria-invalid={isSymbolInvalid}
              aria-describedby={
                isSymbolInvalid ? "step3-currency-symbol-error" : undefined
              }
              className={cn(
                "h-10 bg-card font-mono text-sm",
                isSymbolInvalid &&
                  "border-destructive focus-visible:ring-destructive",
              )}
            />
            {isSymbolInvalid && (
              <p
                id="step3-currency-symbol-error"
                role="alert"
                className="text-[11px] font-medium text-destructive"
              >
                Informe pelo menos 1 caractere para a moeda.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Prévia na Interface
            </span>
            <div className="h-10 px-3.5 rounded-md border border-border/60 bg-background/60 flex items-center justify-between gap-2 tabular-nums">
              <span className="text-[11px] text-muted-foreground">Exemplo</span>
              <span className="font-heading font-black text-sm text-primary">
                {formatCurrencyAmount(DEFAULT_PLATFORM_BUDGET, activeSymbol)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Saldo ao virar a temporada */}
      <div
        id="step3-rollover"
        className="pt-4 border-t border-border/40 flex flex-col gap-4 scroll-mt-4"
      >
        <SelectableOptionGroup
          id="step3-rollover-mode-label"
          label="Saldo ao Virar a Temporada"
          labelIcon={<RefreshCcw className="w-3.5 h-3.5" />}
          gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
        >
          {ROLLOVER_OPTIONS.map((option) => (
            <SelectableOptionCard
              key={option.value}
              compact
              selected={config.seasonRolloverMode === option.value}
              onSelect={() =>
                onUpdateConfig({ seasonRolloverMode: option.value })
              }
              title={option.title}
              description={option.description}
            />
          ))}
        </SelectableOptionGroup>

        {config.seasonRolloverMode === "accumulate" && (
          <div className="pl-4 border-l-2 border-primary/30 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="step3-season-injection"
                    className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                  >
                    Aporte por Temporada
                  </Label>
                  <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                    Opcional
                  </span>
                </div>
                <OptionalCurrencyAmountInput
                  id="step3-season-injection"
                  value={config.seasonInjection}
                  onChange={(seasonInjection) =>
                    onUpdateConfig({ seasonInjection })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="+"
                  placeholder="Sem aporte adicional"
                  clearLabel="Limpar aporte por temporada"
                />
                <p className="text-[11px] text-muted-foreground">
                  Crédito extra concedido a cada clube na abertura de uma nova
                  temporada.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="step3-balance-cap"
                    className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                  >
                    Teto de Saldo Acumulado
                  </Label>
                  <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                    Opcional
                  </span>
                </div>
                <OptionalCurrencyAmountInput
                  id="step3-balance-cap"
                  value={config.balanceCap}
                  onChange={(balanceCap) => onUpdateConfig({ balanceCap })}
                  currencySymbol={activeSymbol}
                  placeholder="Sem limite de acúmulo"
                  invalid={config.balanceCap !== null && config.balanceCap <= 0}
                  clearLabel="Limpar teto de saldo"
                />
                <p className="text-[11px] text-muted-foreground">
                  Limita o saldo máximo que um clube pode carregar para a
                  próxima temporada.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Ajuste por movimento de divisão */}
      <div
        id="step3-division-movement"
        className="pt-4 border-t border-border/40 flex flex-col gap-4 scroll-mt-4"
      >
        <ToggleSettingRow
          id="step3-division-movement-toggle"
          title="Ajuste por Movimento de Divisão"
          description="Concede bônus financeiro ao subir de divisão e aplica penalidade ao ser rebaixado na virada de temporada."
          icon={<ArrowUpDown className="size-5" />}
          checked={config.divisionMovementAdjustmentEnabled}
          onCheckedChange={(divisionMovementAdjustmentEnabled) =>
            onUpdateConfig({ divisionMovementAdjustmentEnabled })
          }
        />

        {config.divisionMovementAdjustmentEnabled && (
          <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="step3-promotion-bonus"
                  className="text-[10px] font-bold text-primary uppercase tracking-widest flex items-center gap-1.5"
                >
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  Bônus por Subir de Divisão
                </Label>
                <CurrencyAmountInput
                  id="step3-promotion-bonus"
                  value={config.promotionBonus}
                  onChange={(promotionBonus) =>
                    onUpdateConfig({ promotionBonus })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="+"
                  tone="primary"
                />
                <p className="text-[11px] text-muted-foreground">
                  Valor creditado no caixa do clube promovido ao encerrar a
                  temporada.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="step3-relegation-penalty"
                  className="text-[10px] font-bold text-destructive uppercase tracking-widest flex items-center gap-1.5"
                >
                  <ArrowDownRight className="size-3.5" aria-hidden="true" />
                  Penalidade por Cair de Divisão
                </Label>
                <CurrencyAmountInput
                  id="step3-relegation-penalty"
                  value={config.relegationPenalty}
                  onChange={(relegationPenalty) =>
                    onUpdateConfig({ relegationPenalty })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="-"
                  tone="destructive"
                />
                <p className="text-[11px] text-muted-foreground">
                  Valor descontado do caixa do clube rebaixado na virada de
                  temporada.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </SectionCard>
  );
}
