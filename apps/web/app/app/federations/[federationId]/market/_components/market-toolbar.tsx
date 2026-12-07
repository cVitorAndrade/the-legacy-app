"use client";

import { memo } from "react";
import {
  Clock,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import type { PositionCategory } from "../../../../../../types/players";
import { AuctionFiltersSidebar } from "./auction-filters-sidebar";
import {
  MARKET_SORT_OPTIONS,
  type MarketFilterState,
  type MarketPositionFilter,
  type MarketSortKey,
} from "./market-engine";
import { POSITION_VISUALS } from "./position-visuals";

const SECTOR_CHIP_ORDER: readonly MarketPositionFilter[] = [
  "ALL",
  "GK",
  "DEF",
  "MID",
  "FWD",
];

function renderSortIcon(sortKey: MarketSortKey) {
  switch (sortKey) {
    case "ending_soon":
      return (
        <Clock className="size-3.5 text-muted-foreground" aria-hidden="true" />
      );
    case "newest":
      return (
        <Sparkles
          className="size-3.5 text-muted-foreground"
          aria-hidden="true"
        />
      );
    case "highest_ovr":
      return (
        <Star className="size-3.5 text-muted-foreground" aria-hidden="true" />
      );
    case "highest_bid":
      return (
        <TrendingUp
          className="size-3.5 text-muted-foreground"
          aria-hidden="true"
        />
      );
    case "lowest_bid":
      return (
        <TrendingDown
          className="size-3.5 text-muted-foreground"
          aria-hidden="true"
        />
      );
  }
}

interface MarketToolbarProps {
  filters: MarketFilterState;
  sortKey: MarketSortKey;
  currencySymbol: string;
  sectorCounts: Record<MarketPositionFilter, number>;
  totalShown: number;
  activeAdvancedFilterCount: number;
  hasAnyActiveFilter: boolean;
  onSearchChange: (query: string) => void;
  onSectorChange: (sector: MarketPositionFilter) => void;
  onToggleOnlyAffordable: () => void;
  onSortChange: (sortKey: MarketSortKey) => void;
  onApplyAdvancedFilters: (patch: Partial<MarketFilterState>) => void;
  onResetAllFilters: () => void;
  onFiltersOpenChange?: (open: boolean) => void;
}

export const MarketToolbar = memo(function MarketToolbar({
  filters,
  sortKey,
  currencySymbol,
  sectorCounts,
  totalShown,
  activeAdvancedFilterCount,
  hasAnyActiveFilter,
  onSearchChange,
  onSectorChange,
  onToggleOnlyAffordable,
  onSortChange,
  onApplyAdvancedFilters,
  onResetAllFilters,
  onFiltersOpenChange,
}: MarketToolbarProps) {
  return (
    <section
      aria-label="Busca, filtros e ordenação do mercado"
      className="flex flex-col gap-3 rounded-xl border border-border/80 bg-bento-card p-3.5 sm:p-4"
    >
      {/* Linha 1: Busca + Ordenação + Filtros Avançados */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="text"
            value={filters.query}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Buscar atleta, posição (CF, CB, GK), país ou clube..."
            aria-label="Buscar jogador no mercado"
            className="h-9 border-border/80 bg-background/80 pl-9 pr-9 text-xs text-foreground placeholder:text-muted-foreground"
          />
          {filters.query.length > 0 && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <span
              id="market-sort-label"
              className="sr-only font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground sm:not-sr-only"
            >
              Ordenar:
            </span>
            <Select
              value={sortKey}
              onValueChange={(value) => onSortChange(value as MarketSortKey)}
            >
              <SelectTrigger
                aria-labelledby="market-sort-label"
                className="h-9 w-44 border-border/80 bg-background/80 text-xs font-semibold text-foreground"
              >
                <SelectValue placeholder="Ordenar por..." />
              </SelectTrigger>
              <SelectContent className="border-border bg-popover text-popover-foreground">
                <SelectGroup>
                  {MARKET_SORT_OPTIONS.map((option) => (
                    <SelectItem
                      key={option.value}
                      value={option.value}
                      className="cursor-pointer text-xs"
                    >
                      <div className="flex items-center gap-2">
                        {renderSortIcon(option.value)}
                        <span>{option.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <AuctionFiltersSidebar
            filters={filters}
            currencySymbol={currencySymbol}
            activeCount={activeAdvancedFilterCount}
            onApply={onApplyAdvancedFilters}
            onReset={onResetAllFilters}
            onOpenChange={onFiltersOpenChange}
          />
        </div>
      </div>

      {/* Linha 2: Chips rápidos de setor + Filtro de saldo + Contador */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border/65 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filtrar por setor tático"
            className="flex flex-wrap items-center gap-1.5"
          >
            {SECTOR_CHIP_ORDER.map((sectorKey) => {
              const isActive = filters.sector === sectorKey;
              const count = sectorCounts[sectorKey];
              const visuals =
                sectorKey === "ALL"
                  ? null
                  : POSITION_VISUALS[sectorKey as PositionCategory];

              return (
                <button
                  key={sectorKey}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSectorChange(sectorKey)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 font-heading text-[11px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? visuals
                        ? visuals.activeChipClass
                        : "border-primary/60 bg-primary/14 text-primary"
                      : "border-border/80 bg-background/60 text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
                  )}
                >
                  {visuals && (
                    <span
                      aria-hidden="true"
                      className={cn("size-2 rounded-full", visuals.dotClass)}
                    />
                  )}
                  <span>{visuals ? visuals.sectorShortLabel : "Todos"}</span>
                  <span
                    className={cn(
                      "font-mono text-[10px] tabular-nums",
                      isActive ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-pressed={filters.onlyAffordable}
            onClick={onToggleOnlyAffordable}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 font-heading text-[11px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              filters.onlyAffordable
                ? "border-primary/60 bg-primary/14 text-primary"
                : "border-border/80 bg-background/60 text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
            )}
          >
            <Wallet className="size-3" aria-hidden="true" />
            <span>Dentro do meu saldo</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="font-sans text-xs text-muted-foreground tabular-nums">
            <strong className="font-heading font-bold text-foreground">
              {totalShown}
            </strong>{" "}
            {totalShown === 1 ? "lote encontrado" : "lotes encontrados"}
          </span>

          {hasAnyActiveFilter && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onResetAllFilters}
              className="h-7 cursor-pointer gap-1 px-2 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              <span>Limpar</span>
            </Button>
          )}
        </div>
      </div>
    </section>
  );
});
