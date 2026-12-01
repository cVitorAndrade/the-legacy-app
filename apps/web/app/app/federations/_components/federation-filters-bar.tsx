"use client";

import { useId, useRef } from "react";
import {
  ArrowUpDown,
  BadgeCheck,
  DoorOpen,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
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
import { cn } from "@repo/ui/lib/utils";
import {
  FEDERATION_SORT_LABELS,
  type FederationFilterOptions,
  type FederationFilterState,
  type FederationSortOption,
} from "./federation-catalog-utils";
import { FEDERATION_STATUS_CONFIG } from "./federation-status-config";
import type { FederationEffectiveStatus } from "./federation-types";

const STATUS_FILTER_OPTIONS: {
  value: FederationEffectiveStatus | "all";
  label: string;
}[] = [
  { value: "all", label: "Todos os status" },
  { value: "open", label: FEDERATION_STATUS_CONFIG.open.label },
  { value: "request", label: FEDERATION_STATUS_CONFIG.request.label },
  { value: "pending", label: FEDERATION_STATUS_CONFIG.pending.label },
  { value: "full", label: FEDERATION_STATUS_CONFIG.full.label },
  { value: "closed", label: FEDERATION_STATUS_CONFIG.closed.label },
];

const SORT_FILTER_OPTIONS = Object.entries(FEDERATION_SORT_LABELS) as [
  FederationSortOption,
  string,
][];

export interface FederationFiltersBarProps {
  filters: FederationFilterState;
  options: FederationFilterOptions;
  totalCount: number;
  filteredCount: number;
  activeFilterCount: number;
  onFilterChange: <K extends keyof FederationFilterState>(
    key: K,
    value: FederationFilterState[K],
  ) => void;
  onResetFilters: () => void;
}

export function FederationFiltersBar({
  filters,
  options,
  totalCount,
  filteredCount,
  activeFilterCount,
  onFilterChange,
  onResetFilters,
}: FederationFiltersBarProps) {
  const baseId = useId();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchId = `${baseId}-search`;
  const statusId = `${baseId}-status`;
  const formatId = `${baseId}-format`;
  const patchId = `${baseId}-patch`;
  const sortId = `${baseId}-sort`;

  const hasNonDefaultSort = filters.sortBy !== "featured";
  const canReset = activeFilterCount > 0 || hasNonDefaultSort;

  const activeChips: { key: string; label: string; onClear: () => void }[] = [];

  if (filters.search.trim().length > 0) {
    activeChips.push({
      key: "search",
      label: `Busca: "${filters.search.trim()}"`,
      onClear: () => onFilterChange("search", ""),
    });
  }

  if (filters.status !== "all") {
    activeChips.push({
      key: "status",
      label: `Status: ${FEDERATION_STATUS_CONFIG[filters.status].label}`,
      onClear: () => onFilterChange("status", "all"),
    });
  }

  if (filters.format !== "all") {
    activeChips.push({
      key: "format",
      label: `Formato: ${filters.format}`,
      onClear: () => onFilterChange("format", "all"),
    });
  }

  if (filters.patch !== "all") {
    activeChips.push({
      key: "patch",
      label: `Patch: ${filters.patch}`,
      onClear: () => onFilterChange("patch", "all"),
    });
  }

  if (filters.onlyWithSlots) {
    activeChips.push({
      key: "onlyWithSlots",
      label: "Com vagas livres",
      onClear: () => onFilterChange("onlyWithSlots", false),
    });
  }

  if (filters.onlyVerified) {
    activeChips.push({
      key: "onlyVerified",
      label: "Somente verificadas",
      onClear: () => onFilterChange("onlyVerified", false),
    });
  }

  const handleClearSearch = () => {
    onFilterChange("search", "");
    searchInputRef.current?.focus();
  };

  return (
    <div
      role="search"
      aria-label="Filtros de federações e ligas"
      className="flex flex-col gap-3.5 rounded-lg border border-border/70 bg-bento-card p-4"
    >
      {/* Primary search + select controls */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-12">
        {/* Search input */}
        <div className="flex flex-col gap-1.5 md:col-span-2 xl:col-span-4 md:group-data-[state=expanded]/sidebar-wrapper:col-span-1 lg:group-data-[state=expanded]/sidebar-wrapper:col-span-2 xl:group-data-[state=expanded]/sidebar-wrapper:col-span-4">
          <Label
            htmlFor={searchId}
            className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
          >
            Buscar Liga / Federação
          </Label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              ref={searchInputRef}
              id={searchId}
              type="search"
              value={filters.search}
              onChange={(event) => onFilterChange("search", event.target.value)}
              placeholder="Nome, patch, competição ou organizador..."
              className="h-9 border-border/80 bg-card/75 pl-9 pr-9 text-base text-foreground placeholder:text-muted-foreground/80 focus-visible:ring-1 focus-visible:ring-ring md:text-xs [&::-webkit-search-cancel-button]:hidden"
            />
            {filters.search.length > 0 && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Limpar busca"
                className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Status select */}
        <div className="flex flex-col gap-1.5 xl:col-span-2">
          <Label
            htmlFor={statusId}
            className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
          >
            Status
          </Label>
          <Select
            value={filters.status}
            onValueChange={(value) =>
              onFilterChange(
                "status",
                value as FederationFilterState["status"],
              )
            }
          >
            <SelectTrigger
              id={statusId}
              className="h-9 w-full border-border/80 bg-card/75 text-xs"
            >
              <SelectValue placeholder="Todos os status" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTER_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Format select */}
        <div className="flex flex-col gap-1.5 xl:col-span-2">
          <Label
            htmlFor={formatId}
            className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
          >
            Formato
          </Label>
          <Select
            value={filters.format}
            onValueChange={(value) => onFilterChange("format", value)}
          >
            <SelectTrigger
              id={formatId}
              className="h-9 w-full border-border/80 bg-card/75 text-xs"
            >
              <SelectValue placeholder="Todos os formatos" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="all">Todos os formatos</SelectItem>
              {options.formats.map((format) => (
                <SelectItem key={format} value={format}>
                  {format}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Patch select */}
        <div className="flex flex-col gap-1.5 xl:col-span-2">
          <Label
            htmlFor={patchId}
            className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
          >
            Patch / Base
          </Label>
          <Select
            value={filters.patch}
            onValueChange={(value) => onFilterChange("patch", value)}
          >
            <SelectTrigger
              id={patchId}
              className="h-9 w-full border-border/80 bg-card/75 text-xs"
            >
              <SelectValue placeholder="Todos os patches" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="all">Todos os patches</SelectItem>
              {options.patches.map((patch) => (
                <SelectItem key={patch} value={patch}>
                  {patch}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Sort select */}
        <div className="flex flex-col gap-1.5 xl:col-span-2">
          <Label
            htmlFor={sortId}
            className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
          >
            <ArrowUpDown className="size-3 shrink-0" aria-hidden="true" />
            <span>Ordenar</span>
          </Label>
          <Select
            value={filters.sortBy}
            onValueChange={(value) =>
              onFilterChange("sortBy", value as FederationSortOption)
            }
          >
            <SelectTrigger
              id={sortId}
              className="h-9 w-full border-border/80 bg-card/75 text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_FILTER_OPTIONS.map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Quick toggles + results summary + reset */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <SlidersHorizontal className="size-3 shrink-0" aria-hidden="true" />
            <span>Filtros rápidos:</span>
          </span>

          <button
            type="button"
            aria-pressed={filters.onlyWithSlots}
            onClick={() =>
              onFilterChange("onlyWithSlots", !filters.onlyWithSlots)
            }
            className={cn(
              "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm border px-2.5 font-heading text-[10px] font-bold uppercase tracking-widest transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card",
              filters.onlyWithSlots
                ? "border-primary/50 bg-primary/15 text-primary"
                : "border-border/70 bg-card/60 text-muted-foreground hover:border-foreground/30 hover:text-foreground",
            )}
          >
            <DoorOpen className="size-3 shrink-0" aria-hidden="true" />
            <span>Com vagas</span>
          </button>

          <button
            type="button"
            aria-pressed={filters.onlyVerified}
            onClick={() =>
              onFilterChange("onlyVerified", !filters.onlyVerified)
            }
            className={cn(
              "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm border px-2.5 font-heading text-[10px] font-bold uppercase tracking-widest transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card",
              filters.onlyVerified
                ? "border-secondary/50 bg-secondary/15 text-secondary"
                : "border-border/70 bg-card/60 text-muted-foreground hover:border-foreground/30 hover:text-foreground",
            )}
          >
            <BadgeCheck className="size-3 shrink-0" aria-hidden="true" />
            <span>Verificadas</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <p
            aria-live="polite"
            aria-atomic="true"
            className="font-sans text-xs text-muted-foreground tabular-nums"
          >
            <span className="font-heading font-bold text-foreground">
              {filteredCount}
            </span>{" "}
            de{" "}
            <span className="font-heading font-bold text-foreground">
              {totalCount}
            </span>{" "}
            {totalCount === 1 ? "federação" : "federações"}
          </p>

          {canReset && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onResetFilters}
              className="h-7 cursor-pointer gap-1.5 rounded-sm border border-border/70 bg-background/60 px-2.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:border-foreground/30 hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              <RotateCcw className="size-3 shrink-0" aria-hidden="true" />
              <span>Limpar filtros</span>
              {activeFilterCount > 0 && (
                <span className="rounded-sm bg-primary/15 px-1.5 py-0.5 text-[9px] text-primary tabular-nums">
                  {activeFilterCount}
                </span>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Removable active filter chips */}
      {activeChips.length > 0 && (
        <ul
          aria-label="Filtros ativos"
          className="flex flex-wrap items-center gap-1.5"
        >
          {activeChips.map((chip) => (
            <li key={chip.key}>
              <button
                type="button"
                onClick={chip.onClear}
                aria-label={`Remover filtro ${chip.label}`}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-border/80 bg-card px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground/90 transition-colors hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                <span>{chip.label}</span>
                <X className="size-3 shrink-0" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
