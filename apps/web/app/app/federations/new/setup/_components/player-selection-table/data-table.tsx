"use client";

import { resolveDraftPositionCategory } from "@repo/draft-core";
import {
  type ColumnDef,
  type ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFacetedMinMaxValues,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
  type Updater,
  useReactTable,
} from "@tanstack/react-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/ui/table";
import { Button } from "@repo/ui/components/ui/button";
import { Skeleton } from "@repo/ui/components/ui/skeleton";
import { cn } from "@repo/ui/lib/utils";
import { CheckCircle2, RotateCcw } from "lucide-react";
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { PositionFilterCategory } from "../draft-setup-types";
import type { Player } from "./columns";
import { Filter } from "./filters";
import { DataTablePagination } from "./player-selection-table-pagination";

interface DataTableProps {
  columns: ColumnDef<Player>[];
  data: Player[];
  selectedPlayerIds: string[];
  isLoading?: boolean;
  positionCategoryFilter: PositionFilterCategory;
  overallRangeFilter: [number | undefined, number | undefined] | null;
  filterResetNonce: number;
  onSelectedPlayerIdsChange: (playerIds: string[]) => void;
  onPositionCategoryFilterChange: (category: PositionFilterCategory) => void;
  onOverallRangeFilterChange: (
    range: [number | undefined, number | undefined] | null,
  ) => void;
}

const POSITION_FILTER_PILLS: ReadonlyArray<{
  value: PositionFilterCategory;
  label: string;
  activeClass: string;
}> = [
  {
    value: "ALL",
    label: "Todos",
    activeClass: "bg-primary/15 border-primary/50 text-primary",
  },
  {
    value: "GK",
    label: "GK",
    activeClass:
      "bg-pos-goalkeeper/15 border-pos-goalkeeper/60 text-pos-goalkeeper",
  },
  {
    value: "DEF",
    label: "DEF",
    activeClass: "bg-pos-defender/15 border-pos-defender/60 text-pos-defender",
  },
  {
    value: "MID",
    label: "MID",
    activeClass:
      "bg-pos-midfielder/15 border-pos-midfielder/60 text-pos-midfielder",
  },
  {
    value: "FWD",
    label: "FWD",
    activeClass: "bg-pos-forward/15 border-pos-forward/60 text-pos-forward",
  },
];

function getPlayerRowId(row: Player): string {
  return row.id;
}

export function DataTable({
  columns,
  data,
  selectedPlayerIds,
  isLoading = false,
  positionCategoryFilter,
  overallRangeFilter,
  filterResetNonce,
  onSelectedPlayerIdsChange,
  onPositionCategoryFilterChange,
  onOverallRangeFilterChange,
}: DataTableProps) {
  const sectorLabelId = useId();
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [onlySelected, setOnlySelected] = useState(false);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    () =>
      overallRangeFilter
        ? [{ id: "overall", value: overallRangeFilter }]
        : [],
  );

  const resetPageIndex = useCallback(() => {
    setPagination((prev) =>
      prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 },
    );
  }, []);

  const selectedSet = useMemo(
    () => new Set(selectedPlayerIds),
    [selectedPlayerIds],
  );

  // Regra: A04-08, A04-12 — filtra setor via resolveDraftPositionCategory (sem fallback FWD) + "Só selecionados"
  const preFilteredData = useMemo(() => {
    return data.filter((player) => {
      if (onlySelected && !selectedSet.has(player.id)) {
        return false;
      }
      if (
        positionCategoryFilter !== "ALL" &&
        resolveDraftPositionCategory(player.position) !== positionCategoryFilter
      ) {
        return false;
      }
      return true;
    });
  }, [data, onlySelected, selectedSet, positionCategoryFilter]);

  const rowSelection = useMemo<RowSelectionState>(() => {
    const selection: RowSelectionState = {};
    for (const id of selectedPlayerIds) {
      selection[id] = true;
    }
    return selection;
  }, [selectedPlayerIds]);

  const handleRowSelectionChange = useCallback(
    (updater: Updater<RowSelectionState>) => {
      const next =
        typeof updater === "function" ? updater(rowSelection) : updater;
      const nextIds = Object.keys(next).filter((key) => Boolean(next[key]));
      onSelectedPlayerIdsChange(nextIds);
    },
    [onSelectedPlayerIdsChange, rowSelection],
  );

  const handleColumnFiltersChange = useCallback(
    (updater: Updater<ColumnFiltersState>) => {
      const next =
        typeof updater === "function" ? updater(columnFilters) : updater;
      const prevOverall = columnFilters.find((f) => f.id === "overall")?.value;
      const nextOverall = next.find((f) => f.id === "overall")?.value as
        | [number | undefined, number | undefined]
        | undefined;

      setColumnFilters(next);
      resetPageIndex();
      if (prevOverall !== nextOverall) {
        onOverallRangeFilterChange(nextOverall ?? null);
      }
    },
    [columnFilters, onOverallRangeFilterChange, resetPageIndex],
  );

  // Evita side-effect assíncrono de autoResetPageIndex durante render/transitions no React 19
  const table = useReactTable({
    data: preFilteredData,
    columns,
    getRowId: getPlayerRowId,
    autoResetPageIndex: false,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnFiltersChange: handleColumnFiltersChange,
    getFilteredRowModel: getFilteredRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedMinMaxValues: getFacetedMinMaxValues(),
    onRowSelectionChange: handleRowSelectionChange,
    state: {
      sorting,
      columnFilters,
      rowSelection,
      pagination,
    },
  });

  const filteredCount = table.getFilteredRowModel().rows.length;

  useEffect(() => {
    const maxPageIndex = Math.max(
      0,
      Math.ceil(filteredCount / Math.max(1, pagination.pageSize)) - 1,
    );
    if (pagination.pageIndex > maxPageIndex) {
      setPagination((prev) =>
        prev.pageIndex > maxPageIndex
          ? { ...prev, pageIndex: maxPageIndex }
          : prev,
      );
    }
  }, [filteredCount, pagination.pageIndex, pagination.pageSize]);

  const prevResetNonceRef = useRef(filterResetNonce);

  useEffect(() => {
    if (prevResetNonceRef.current === filterResetNonce) return;
    prevResetNonceRef.current = filterResetNonce;

    setOnlySelected(false);
    setColumnFilters(
      overallRangeFilter
        ? [{ id: "overall", value: overallRangeFilter }]
        : [],
    );
    resetPageIndex();
  }, [filterResetNonce, overallRangeFilter, resetPageIndex]);

  const handleSelectAllFiltered = () => {
    const filteredIds = table.getFilteredRowModel().rows.map((row) => row.id);
    const merged = Array.from(new Set([...selectedPlayerIds, ...filteredIds]));
    onSelectedPlayerIdsChange(merged);
  };

  const handleUnselectAllFiltered = () => {
    const filteredSet = new Set(
      table.getFilteredRowModel().rows.map((row) => row.id),
    );
    onSelectedPlayerIdsChange(
      selectedPlayerIds.filter((id) => !filteredSet.has(id)),
    );
  };

  const hasActiveFilters =
    onlySelected ||
    positionCategoryFilter !== "ALL" ||
    columnFilters.length > 0;

  // Regra: A04-12 — reset sempre retorna à página 0 e limpa todos os filtros
  const handleResetFilters = () => {
    setOnlySelected(false);
    onPositionCategoryFilterChange("ALL");
    onOverallRangeFilterChange(null);
    setColumnFilters([]);
    resetPageIndex();
  };

  const nameColumn = table.getColumn("name");
  const positionColumn = table.getColumn("position");
  const overallColumn = table.getColumn("overall");
  const clubColumn = table.getColumn("originalClub");
  const nationalityColumn = table.getColumn("nationality");

  const isCatalogEmpty = data.length === 0;
  const showLoadingSkeleton = isLoading && isCatalogEmpty;

  return (
    <div>
      {/* Barra unificada de filtros da tabela + seleção em massa */}
      <div className="rounded-lg border border-border/60 bg-card/30 p-3.5 mb-4 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          {nameColumn && (
            <div className="w-44">
              <Filter column={nameColumn} />
            </div>
          )}

          <div className="*:not-first:mt-2">
            <span
              id={sectorLabelId}
              className="block text-sm font-medium leading-none"
            >
              Setor
            </span>
            <div
              className="flex items-center gap-1 h-9 px-1 rounded-md border border-input bg-card"
              role="group"
              aria-labelledby={sectorLabelId}
            >
              {POSITION_FILTER_PILLS.map((pill) => {
                const isActive = positionCategoryFilter === pill.value;
                return (
                  <button
                    key={pill.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      onPositionCategoryFilterChange(pill.value);
                      setColumnFilters((prev) =>
                        prev.some((filter) => filter.id === "position")
                          ? prev.filter((filter) => filter.id !== "position")
                          : prev,
                      );
                      resetPageIndex();
                    }}
                    className={cn(
                      "px-2 py-1 rounded-sm border font-heading text-[11px] font-bold uppercase tracking-wider transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive
                        ? pill.activeClass
                        : "bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40",
                    )}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {positionColumn && (
            <div className="w-28">
              <Filter column={positionColumn} />
            </div>
          )}
          {overallColumn && (
            <div className="w-44">
              <Filter column={overallColumn} />
            </div>
          )}
          {clubColumn && (
            <div className="w-40">
              <Filter column={clubColumn} />
            </div>
          )}
          {nationalityColumn && (
            <div className="w-36">
              <Filter column={nationalityColumn} />
            </div>
          )}

          <button
            type="button"
            aria-pressed={onlySelected}
            onClick={() => {
              setOnlySelected((prev) => !prev);
              resetPageIndex();
            }}
            className={cn(
              "inline-flex items-center gap-1.5 h-9 px-3 rounded-md border font-heading text-xs font-bold uppercase tracking-wider transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              onlySelected
                ? "bg-primary/15 border-primary/50 text-primary"
                : "bg-card border-input text-muted-foreground hover:text-foreground",
            )}
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            Só selecionados ({selectedPlayerIds.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-border/50">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {filteredCount}{" "}
              {filteredCount === 1 ? "jogador listado" : "jogadores listados"}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-heading font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Limpar filtros
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={filteredCount === 0}
              onClick={handleSelectAllFiltered}
              className="font-heading text-xs uppercase tracking-wider cursor-pointer"
            >
              Selecionar Filtrados ({filteredCount})
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={table.getFilteredSelectedRowModel().rows.length === 0}
              onClick={handleUnselectAllFiltered}
              className="font-heading text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Desmarcar
            </Button>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border border-border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const ariaSort = header.column.getCanSort()
                    ? sorted === "asc"
                      ? "ascending"
                      : sorted === "desc"
                        ? "descending"
                        : "none"
                    : undefined;
                  return (
                    <TableHead key={header.id} aria-sort={ariaSort}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody aria-busy={showLoadingSkeleton || undefined}>
            {showLoadingSkeleton ? (
              Array.from({ length: 6 }).map((_, rowIdx) => (
                <TableRow key={`player-skeleton-${rowIdx}`} aria-hidden="true">
                  {columns.map((_, colIdx) => (
                    <TableCell key={`player-skeleton-${rowIdx}-${colIdx}`}>
                      <Skeleton className="h-5 w-full bg-muted/60" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  onClick={() => row.toggleSelected()}
                  className={cn(
                    "cursor-pointer",
                    "data-[state=selected]:bg-[linear-gradient(45deg,color-mix(in_srgb,var(--primary)_18%,transparent),transparent_20%)]",
                    "data-[state=selected]:hover:bg-[linear-gradient(45deg,color-mix(in_srgb,var(--primary)_22%,transparent),transparent_22%)]",
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center text-muted-foreground"
                >
                  {isCatalogEmpty
                    ? "Nenhum catálogo de jogadores carregado. Importe um Option File acima."
                    : "Nenhum jogador encontrado para os filtros aplicados."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="py-4">
        <DataTablePagination table={table} />
      </div>
    </div>
  );
}
