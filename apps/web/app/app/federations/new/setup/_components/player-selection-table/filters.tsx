"use client";

import { MAX_OVR, MIN_OVR } from "@repo/contracts";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import type { Column, RowData } from "@tanstack/react-table";
import { SearchIcon } from "lucide-react";
import { useId, useMemo } from "react";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    filterVariant?: "text" | "range" | "select";
    filterLabel?: string;
  }
}

interface FilterProps<TData> {
  column: Column<TData, unknown>;
}

export function Filter<TData>({ column }: FilterProps<TData>) {
  const id = useId();
  const columnFilterValue = column.getFilterValue();
  const filterVariant = column.columnDef.meta?.filterVariant;
  const columnHeader =
    column.columnDef.meta?.filterLabel ??
    (typeof column.columnDef.header === "string"
      ? column.columnDef.header
      : column.id);

  const facetedUniqueValues =
    filterVariant === "select" ? column.getFacetedUniqueValues() : null;

  const sortedUniqueValues = useMemo(() => {
    if (filterVariant !== "select" || !facetedUniqueValues) return [];

    const uniqueSet = new Set<string>();
    for (const key of facetedUniqueValues.keys()) {
      if (Array.isArray(key)) {
        for (const item of key) {
          if (item !== null && item !== undefined) {
            uniqueSet.add(String(item));
          }
        }
      } else if (key !== null && key !== undefined) {
        uniqueSet.add(String(key));
      }
    }

    return Array.from(uniqueSet).sort();
  }, [facetedUniqueValues, filterVariant]);

  if (filterVariant === "range") {
    const rangeValue = columnFilterValue as
      | [number | undefined, number | undefined]
      | undefined;

    // Regra: A04-12 — valida limites 1..99 e sinaliza/normaliza inversão min > max
    const parseNumericInput = (raw: string): number | undefined => {
      if (raw.trim() === "") return undefined;
      const parsed = Number.parseInt(raw, 10);
      if (!Number.isFinite(parsed)) return undefined;
      return Math.max(MIN_OVR, Math.min(MAX_OVR, parsed));
    };

    const updateRange = (
      nextMin: number | undefined,
      nextMax: number | undefined,
    ) => {
      if (nextMin === undefined && nextMax === undefined) {
        column.setFilterValue(undefined);
        return;
      }
      column.setFilterValue([nextMin, nextMax]);
    };

    const isInverted =
      rangeValue?.[0] !== undefined &&
      rangeValue?.[1] !== undefined &&
      rangeValue[0] > rangeValue[1];

    return (
      <div className="*:not-first:mt-2">
        <div className="flex items-center justify-between gap-1">
          <Label htmlFor={`${id}-range-1`}>{columnHeader}</Label>
          {isInverted && (
            <button
              type="button"
              onClick={() => updateRange(rangeValue?.[1], rangeValue?.[0])}
              className="font-mono text-[10px] font-bold text-destructive hover:underline cursor-pointer"
            >
              Inverter ({rangeValue?.[1]}–{rangeValue?.[0]})
            </button>
          )}
        </div>
        <div className="flex">
          <Input
            id={`${id}-range-1`}
            min={MIN_OVR}
            max={MAX_OVR}
            aria-invalid={isInverted || undefined}
            aria-describedby={isInverted ? `${id}-range-error` : undefined}
            className="bg-card flex-1 rounded-r-none [-moz-appearance:textfield] focus:z-10 [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none"
            value={rangeValue?.[0] ?? ""}
            onChange={(e) =>
              updateRange(parseNumericInput(e.target.value), rangeValue?.[1])
            }
            placeholder={`Mín (${MIN_OVR})`}
            type="number"
            aria-label={`${columnHeader} mínimo`}
          />
          <Input
            id={`${id}-range-2`}
            min={MIN_OVR}
            max={MAX_OVR}
            aria-invalid={isInverted || undefined}
            aria-describedby={isInverted ? `${id}-range-error` : undefined}
            className="-ms-px flex-1 rounded-l-none [-moz-appearance:textfield] focus:z-10 [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none bg-card"
            value={rangeValue?.[1] ?? ""}
            onChange={(e) =>
              updateRange(rangeValue?.[0], parseNumericInput(e.target.value))
            }
            placeholder={`Máx (${MAX_OVR})`}
            type="number"
            aria-label={`${columnHeader} máximo`}
          />
        </div>
        {isInverted && (
          <p
            id={`${id}-range-error`}
            role="alert"
            className="font-mono text-[10px] text-destructive"
          >
            Mínimo maior que o máximo.
          </p>
        )}
      </div>
    );
  }

  if (filterVariant === "select") {
    return (
      <div className="*:not-first:mt-2">
        <Label htmlFor={`${id}-select`}>{columnHeader}</Label>
        <Select
          value={
            columnFilterValue !== undefined && columnFilterValue !== null
              ? String(columnFilterValue)
              : "Todos"
          }
          onValueChange={(value) => {
            column.setFilterValue(value === "Todos" ? undefined : value);
          }}
        >
          <SelectTrigger id={`${id}-select`} className="w-full bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-80">
            <SelectItem value="Todos">Todos</SelectItem>
            {sortedUniqueValues.map((value) => (
              <SelectItem key={value} value={value}>
                {value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  return (
    <div className="*:not-first:mt-2">
      <Label htmlFor={`${id}-input`}>{columnHeader}</Label>
      <div className="relative">
        <Input
          id={`${id}-input`}
          className="peer pl-9 bg-card"
          value={typeof columnFilterValue === "string" ? columnFilterValue : ""}
          onChange={(e) => column.setFilterValue(e.target.value)}
          placeholder={`Buscar ${columnHeader.toLowerCase()}`}
          type="text"
        />
        <div
          aria-hidden="true"
          className="text-muted-foreground/80 pointer-events-none absolute inset-y-0 left-0 flex items-center justify-center pl-3 peer-disabled:opacity-50"
        >
          <SearchIcon size={16} />
        </div>
      </div>
    </div>
  );
}
