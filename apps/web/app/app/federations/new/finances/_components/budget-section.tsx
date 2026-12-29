"use client";

import { useMemo, useState } from "react";
import { CURRENCY_SYMBOL_MAX_LENGTH } from "@repo/contracts";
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
  Search,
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
  const [clubSearch, setClubSearch] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<string>("all");

  const activeMode = config.budgetMode;
  const activeSymbol = config.currencySymbol.trim() || "€";
  const isSymbolEmpty = config.currencySymbol.trim().length === 0;
  const isSymbolTooLong =
    config.currencySymbol.length > CURRENCY_SYMBOL_MAX_LENGTH;
  const isSymbolInvalid = isSymbolEmpty || isSymbolTooLong;
  const isInjectionInvalid =
    config.seasonInjection !== null && config.seasonInjection <= 0;
  const isBalanceCapInvalid =
    config.balanceCap !== null && config.balanceCap <= 0;
  const isDivisionMovementZero =
    config.divisionMovementAdjustmentEnabled &&
    config.promotionBonus <= 0 &&
    config.relegationPenalty <= 0;

  const activeDivisionFilter =
    divisionFilter === "all" ||
    divisions.some((div) => div.id === divisionFilter)
      ? divisionFilter
      : "all";

  const totalClubBudgets = clubs.reduce(
    (sum, club) => sum + (config.clubBudgets[club.id] ?? 0),
    0,
  );

  // Busca e filtro por divisão na tabela by_club para escalar até 140 clubes (`A08-14`)
  const filteredClubs = useMemo(() => {
    const query = clubSearch.trim().toLowerCase();
    return clubs.filter((club) => {
      if (
        activeDivisionFilter !== "all" &&
        club.divisionId !== activeDivisionFilter
      ) {
        return false;
      }
      if (!query) return true;
      return (
        club.name.toLowerCase().includes(query) ||
        club.abbreviation.toLowerCase().includes(query)
      );
    });
  }, [clubs, clubSearch, activeDivisionFilter]);

  return (
    <SectionCard
      id="step3-budget-mode"
      title="1. Orçamento"
      description="Defina o caixa inicial dos clubes, a moeda de exibição cosmética, o comportamento do saldo na virada de temporada e ajustes por acesso ou rebaixamento."
      icon={<Wallet className="w-4 h-4" />}
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-primary/10 text-primary border border-primary/25 tabular-nums">
          Média:{" "}
          {formatCurrencyAmount(
            validation.budgetMetrics.averagePerClub,
            activeSymbol,
          )}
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

                    <div className="pl-2 space-y-1">
                      <CurrencyAmountInput
                        id={`step3-division-budget-${division.id}`}
                        value={amount}
                        onChange={(nextAmount) =>
                          onDivisionBudgetChange(division.id, nextAmount)
                        }
                        currencySymbol={activeSymbol}
                        tone={isInvalid ? "destructive" : "primary"}
                        invalid={isInvalid}
                        describedBy={
                          isInvalid
                            ? `step3-division-budget-error-${division.id}`
                            : undefined
                        }
                        compact
                      />
                      {isInvalid && (
                        <p
                          id={`step3-division-budget-error-${division.id}`}
                          role="alert"
                          className="text-[11px] font-medium text-destructive"
                        >
                          Informe um orçamento maior que zero para esta divisão.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeMode === "by_club" && (
          <div className="pl-4 border-l-2 border-quaternary/50 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150 space-y-3">
            {/* Preenchimento em lote (bloqueado quando <= 0 — A08-14) */}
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
                  invalid={bulkClubBudget <= 0}
                  describedBy={
                    bulkClubBudget <= 0
                      ? "step3-bulk-club-budget-error"
                      : undefined
                  }
                  compact
                />
                {bulkClubBudget <= 0 && (
                  <p
                    id="step3-bulk-club-budget-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe um valor maior que zero para aplicar em lote.
                  </p>
                )}
              </div>

              <div className="flex flex-col sm:items-end gap-1 shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={bulkClubBudget <= 0 || clubs.length === 0}
                  onClick={() => {
                    if (bulkClubBudget <= 0) return;
                    onApplyBudgetToAllClubs(bulkClubBudget);
                    setBulkAppliedCount(clubs.length);
                  }}
                  className="h-9 font-heading font-bold text-xs uppercase tracking-wider cursor-pointer shrink-0 disabled:cursor-not-allowed"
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

            {/* Busca por nome/sigla e filtro por divisão (`A08-14`, `T02-04`) */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search
                  className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <Input
                  id="step3-by-club-search"
                  type="search"
                  value={clubSearch}
                  onChange={(e) => setClubSearch(e.target.value)}
                  placeholder="Buscar clube por nome ou sigla..."
                  aria-label="Buscar clube por nome ou sigla"
                  className="h-9 pl-8 bg-card text-xs"
                />
              </div>

              {divisions.length >= 2 && (
                <Select
                  value={activeDivisionFilter}
                  onValueChange={setDivisionFilter}
                >
                  <SelectTrigger
                    aria-label="Filtrar clubes por divisão"
                    className="h-9 w-full sm:w-56 bg-card border-border/70 text-xs"
                  >
                    <SelectValue placeholder="Todas as divisões" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      Todas as divisões ({clubs.length})
                    </SelectItem>
                    {divisions.map((div) => (
                      <SelectItem key={div.id} value={div.id}>
                        {div.name} ({div.clubsCount})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="max-h-[420px] overflow-y-auto rounded-md border border-border/60 scrollbar-thin">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="px-3">Clube</TableHead>
                    <TableHead className="px-3 w-36 hidden md:table-cell">
                      Divisão
                    </TableHead>
                    <TableHead className="px-3 w-20 hidden sm:table-cell">
                      Sigla
                    </TableHead>
                    <TableHead className="px-3 w-60">
                      Orçamento Inicial
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredClubs.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={4}
                        className="px-3 py-6 text-center text-xs text-muted-foreground"
                      >
                        <div className="flex flex-col items-center gap-2">
                          <span>
                            Nenhum clube encontrado com os filtros informados.
                          </span>
                          {(clubSearch.trim().length > 0 ||
                            activeDivisionFilter !== "all") && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setClubSearch("");
                                setDivisionFilter("all");
                              }}
                              className="h-7 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                            >
                              Limpar filtros
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredClubs.map((club) => {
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
                                <AvatarImage
                                  src={club.logoUrl}
                                  alt={club.name}
                                />
                                <AvatarFallback className="text-[10px] font-mono font-bold bg-muted text-foreground rounded-sm">
                                  {club.abbreviation.slice(0, 3)}
                                </AvatarFallback>
                              </Avatar>
                              <span className="font-heading font-bold text-sm text-foreground truncate">
                                {club.name}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="px-3 py-2.5 hidden md:table-cell">
                            {club.divisionName ? (
                              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
                                <span
                                  aria-hidden="true"
                                  className="size-2 rounded-full shrink-0"
                                  style={{
                                    backgroundColor:
                                      club.divisionColor ?? "var(--primary)",
                                  }}
                                />
                                <span className="truncate max-w-[110px]">
                                  {club.divisionName}
                                </span>
                              </span>
                            ) : (
                              <span className="font-mono text-[10px] text-muted-foreground/60">
                                —
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="px-3 py-2.5 hidden sm:table-cell">
                            <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-sm bg-muted text-muted-foreground">
                              {club.abbreviation}
                            </span>
                          </TableCell>
                          <TableCell className="px-3 py-2.5">
                            <div className="space-y-1">
                              <CurrencyAmountInput
                                id={`step3-club-budget-${club.id}`}
                                ariaLabel={`Orçamento inicial de ${club.name}`}
                                value={amount}
                                onChange={(nextAmount) =>
                                  onClubBudgetChange(club.id, nextAmount)
                                }
                                currencySymbol={activeSymbol}
                                invalid={isInvalid}
                                describedBy={
                                  isInvalid
                                    ? `step3-club-budget-error-${club.id}`
                                    : undefined
                                }
                                compact
                              />
                              {isInvalid && (
                                <p
                                  id={`step3-club-budget-error-${club.id}`}
                                  role="alert"
                                  className="text-[10px] font-medium text-destructive"
                                >
                                  Informe um valor maior que zero.
                                </p>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
                <TableFooter>
                  <TableRow className="hover:bg-transparent">
                    <TableCell className="px-3 py-2.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      Total distribuído ({clubs.length}{" "}
                      {clubs.length === 1 ? "clube" : "clubes"})
                      {filteredClubs.length !== clubs.length
                        ? ` • Exibindo ${filteredClubs.length}`
                        : ""}
                    </TableCell>
                    <TableCell className="hidden md:table-cell" />
                    <TableCell className="hidden sm:table-cell" />
                    <TableCell className="px-3 py-2.5 font-heading font-black text-sm text-primary tabular-nums">
                      {formatCurrencyAmount(totalClubBudgets, activeSymbol)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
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
                <SelectItem value="CUSTOM">
                  Personalizada (texto livre)
                </SelectItem>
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
              maxLength={CURRENCY_SYMBOL_MAX_LENGTH}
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
                {isSymbolTooLong
                  ? `Informe no máximo ${CURRENCY_SYMBOL_MAX_LENGTH} caracteres.`
                  : "Informe pelo menos 1 caractere para a moeda."}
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

      {/* Saldo contínuo ao virar a temporada (ADR 0006 — FIN-ROL-01) */}
      <div
        id="step3-rollover"
        className="pt-4 border-t border-border/40 flex flex-col gap-4 scroll-mt-4"
      >
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
            <RefreshCcw
              className="w-3.5 h-3.5 text-primary"
              aria-hidden="true"
            />
            Saldo Contínuo Entre Temporadas
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            O saldo de cada clube é acumulado no ledger financeiro de forma
            contínua entre temporadas, sem reset automático. Na virada, os
            lançamentos seguem a ordem determinística:{" "}
            <strong className="text-foreground">
              prêmios finais → acesso/rebaixamento → aporte → corte de teto de
              saldo
            </strong>
            .
          </p>
        </div>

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
                invalid={isInjectionInvalid}
                describedBy={
                  isInjectionInvalid ? "step3-season-injection-error" : undefined
                }
                clearLabel="Limpar aporte por temporada"
              />
              {isInjectionInvalid && (
                <p
                  id="step3-season-injection-error"
                  role="alert"
                  className="text-[11px] font-medium text-destructive"
                >
                  Informe um valor maior que zero ou deixe em branco (sem
                  aporte).
                </p>
              )}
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
                invalid={isBalanceCapInvalid}
                describedBy={
                  isBalanceCapInvalid ? "step3-balance-cap-error" : undefined
                }
                clearLabel="Limpar teto de saldo"
              />
              {isBalanceCapInvalid && (
                <p
                  id="step3-balance-cap-error"
                  role="alert"
                  className="text-[11px] font-medium text-destructive"
                >
                  Informe um valor maior que zero ou deixe em branco (sem teto).
                </p>
              )}
              <p className="text-[11px] text-muted-foreground">
                Atua exclusivamente na virada de temporada (nunca bloqueia
                vendas ou prêmios em andamento), gravando eventual corte como
                lançamento dedicado no ledger.
              </p>
            </div>
          </div>
        </div>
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
          <div className="pl-4 border-l-2 border-secondary/40 space-y-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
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
                  invalid={isDivisionMovementZero}
                  describedBy={
                    isDivisionMovementZero
                      ? "step3-division-movement-error"
                      : undefined
                  }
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
                  invalid={isDivisionMovementZero}
                  describedBy={
                    isDivisionMovementZero
                      ? "step3-division-movement-error"
                      : undefined
                  }
                />
                <p className="text-[11px] text-muted-foreground">
                  Débito compulsório aplicado ao caixa do clube rebaixado na
                  virada de temporada.
                </p>
              </div>
            </div>

            {isDivisionMovementZero && (
              <p
                id="step3-division-movement-error"
                role="alert"
                className="text-[11px] font-medium text-destructive"
              >
                Informe ao menos um valor maior que zero (bônus por subir ou
                penalidade por cair) ou desative esta regra.
              </p>
            )}
          </div>
        )}
      </div>
    </SectionCard>
  );
}
