"use client";

import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Skeleton } from "@repo/ui/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/ui/table";
import { cn } from "@repo/ui/lib/utils";
import {
  type ColumnDef,
  type ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type RowSelectionState,
  type SortingState,
  type Updater,
  useReactTable,
} from "@tanstack/react-table";
import { CheckCircle2 } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { DataTablePagination } from "./club-selection-table-pagination";

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  selectedRowIds: string[];
  isLoading?: boolean;
  onSelectedRowIdsChange: (ids: string[]) => void;
  getRowId: (row: TData) => string;
}

export function ClubSelectionDataTable<TData, TValue>({
  columns,
  data,
  selectedRowIds,
  isLoading = false,
  onSelectedRowIdsChange,
  getRowId,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    [],
  );
  const [onlySelected, setOnlySelected] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedRowIds), [selectedRowIds]);

  const tableData = useMemo(() => {
    if (!onlySelected) return data;
    return data.filter((row) => selectedSet.has(getRowId(row)));
  }, [data, onlySelected, selectedSet, getRowId]);

  const rowSelection = useMemo<RowSelectionState>(() => {
    const selection: RowSelectionState = {};
    for (const id of selectedRowIds) {
      selection[id] = true;
    }
    return selection;
  }, [selectedRowIds]);

  const handleRowSelectionChange = useCallback(
    (updater: Updater<RowSelectionState>) => {
      const next =
        typeof updater === "function" ? updater(rowSelection) : updater;
      const nextIds = Object.keys(next).filter((key) => Boolean(next[key]));
      onSelectedRowIdsChange(nextIds);
    },
    [onSelectedRowIdsChange, rowSelection],
  );

  // Evita side-effect assíncrono de autoResetPageIndex durante render/transitions no React 19
  const table = useReactTable({
    data: tableData,
    columns,
    getRowId,
    autoResetPageIndex: false,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnFiltersChange: setColumnFilters,
    getFilteredRowModel: getFilteredRowModel(),
    onRowSelectionChange: handleRowSelectionChange,
    state: {
      sorting,
      columnFilters,
      rowSelection,
    },
  });

  const filteredRowCount = table.getFilteredRowModel().rows.length;
  const pageIndex = table.getState().pagination.pageIndex;
  const pageSize = table.getState().pagination.pageSize;

  useEffect(() => {
    const maxPageIndex = Math.max(
      0,
      Math.ceil(filteredRowCount / Math.max(1, pageSize)) - 1,
    );
    if (pageIndex > maxPageIndex) {
      table.setPageIndex(maxPageIndex);
    }
  }, [filteredRowCount, pageIndex, pageSize, table]);

  const handleSelectAllFiltered = () => {
    const filteredIds = table.getFilteredRowModel().rows.map((row) => row.id);
    const merged = Array.from(new Set([...selectedRowIds, ...filteredIds]));
    onSelectedRowIdsChange(merged);
  };

  const handleClearFiltered = () => {
    const filteredSet = new Set(
      table.getFilteredRowModel().rows.map((row) => row.id),
    );
    onSelectedRowIdsChange(
      selectedRowIds.filter((id) => !filteredSet.has(id)),
    );
  };

  const isCatalogEmpty = data.length === 0;
  const showLoadingSkeleton = isLoading && isCatalogEmpty;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
          <Input
            placeholder="Buscar por nome ou sigla do clube..."
            aria-label="Buscar por nome ou sigla do clube"
            value={(table.getColumn("club")?.getFilterValue() as string) ?? ""}
            onChange={(event) => {
              table.getColumn("club")?.setFilterValue(event.target.value);
              table.setPageIndex(0);
            }}
            className="max-w-sm bg-card"
          />

          <button
            type="button"
            aria-pressed={onlySelected}
            onClick={() => {
              setOnlySelected((prev) => !prev);
              table.setPageIndex(0);
            }}
            className={cn(
              "inline-flex items-center gap-1.5 h-9 px-3 rounded-md border font-heading text-xs font-bold uppercase tracking-wider transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              onlySelected
                ? "bg-primary/15 border-primary/50 text-primary"
                : "bg-card border-input text-muted-foreground hover:text-foreground",
            )}
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            Só selecionados ({selectedRowIds.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={table.getFilteredRowModel().rows.length === 0}
            onClick={handleSelectAllFiltered}
            className="font-heading text-xs uppercase tracking-wider cursor-pointer"
          >
            Selecionar Todos
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClearFiltered}
            disabled={table.getFilteredSelectedRowModel().rows.length === 0}
            className="font-heading text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Limpar
          </Button>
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
                <TableRow key={`club-skeleton-${rowIdx}`} aria-hidden="true">
                  {columns.map((_, colIdx) => (
                    <TableCell key={`club-skeleton-${rowIdx}-${colIdx}`}>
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
                    ? "Nenhum catálogo de clubes carregado. Importe um Option File acima."
                    : "Nenhum clube encontrado para os filtros aplicados."}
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
