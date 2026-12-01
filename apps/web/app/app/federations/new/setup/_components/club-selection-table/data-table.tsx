"use client";

import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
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
import React, { useCallback, useMemo } from "react";
import { DataTablePagination } from "./club-selection-table-pagination";

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  selectedRowIds: string[];
  onSelectedRowIdsChange: (ids: string[]) => void;
  getRowId: (row: TData) => string;
}

export function ClubSelectionDataTable<TData, TValue>({
  columns,
  data,
  selectedRowIds,
  onSelectedRowIdsChange,
  getRowId,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    [],
  );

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

  const table = useReactTable({
    data,
    columns,
    getRowId,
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

  const handleSelectAllFiltered = () => {
    const filteredIds = table
      .getFilteredRowModel()
      .rows.map((row) => row.id);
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

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 py-4">
        <Input
          placeholder="Buscar por nome do clube..."
          aria-label="Buscar por nome do clube"
          value={(table.getColumn("club")?.getFilterValue() as string) ?? ""}
          onChange={(event) =>
            table.getColumn("club")?.setFilterValue(event.target.value)
          }
          className="max-w-sm bg-card"
        />

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSelectAllFiltered}
            className="font-heading text-xs uppercase tracking-wider"
          >
            Selecionar Todos
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClearFiltered}
            disabled={table.getFilteredSelectedRowModel().rows.length === 0}
            className="font-heading text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground"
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
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  aria-selected={row.getIsSelected()}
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
                  Nenhum clube encontrado.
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
