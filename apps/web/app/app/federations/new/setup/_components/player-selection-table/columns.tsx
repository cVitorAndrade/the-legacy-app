"use client";

import type { DecodedPes6GrowthType } from "@repo/contracts";
import { type Column, type ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Checkbox } from "@repo/ui/components/ui/checkbox";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../../lib/utils";

export type Player = {
  id: string;
  name: string;
  position: string;
  playablePositions?: string[];
  age?: number;
  overall: number;
  nationality: string;
  originalClub: string;
  originalClubName?: string | null;
  growthType?: number | null;
  growthCurve?: DecodedPes6GrowthType;
};

function SortableHeader({
  column,
  label,
}: {
  column: Column<Player, unknown>;
  label: string;
}) {
  const sorted = column.getIsSorted();
  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className="inline-flex items-center gap-1 font-heading font-bold uppercase tracking-wider text-xs hover:text-primary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
    >
      {label}
      {sorted === "asc" ? (
        <ArrowUp className="w-3 h-3 text-primary" aria-hidden="true" />
      ) : sorted === "desc" ? (
        <ArrowDown className="w-3 h-3 text-primary" aria-hidden="true" />
      ) : (
        <ArrowUpDown
          className="w-3 h-3 text-muted-foreground"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

export const columns: ColumnDef<Player>[] = [
  {
    id: "name",
    accessorKey: "name",
    header: ({ column }) => <SortableHeader column={column} label="Jogador" />,
    meta: {
      filterLabel: "Jogador",
    },
    cell: ({ row }) => (
      <span className="font-heading font-bold text-foreground">
        {row.original.name}
      </span>
    ),
  },
  {
    id: "position",
    accessorKey: "position",
    header: ({ column }) => <SortableHeader column={column} label="Posição" />,
    cell: ({ row }) => {
      const position = row.original.position;
      const positionStyle = getPlayerPositionStyle(position);
      const extraPositions = (row.original.playablePositions ?? []).filter(
        (pos) => pos !== position,
      );
      const visibleExtras = extraPositions.slice(0, 2);
      const hiddenCount = extraPositions.length - visibleExtras.length;

      return (
        <div className="flex flex-wrap items-center gap-1">
          <span
            className={cn(
              "inline-block border rounded w-fit py-0.5 px-1.5 font-heading text-xs font-bold",
              positionStyle.bg,
              positionStyle.border,
              positionStyle.text,
            )}
          >
            {position}
          </span>
          {visibleExtras.map((extra) => (
            <span
              key={extra}
              title={`Posição secundária jogável: ${extra}`}
              className="inline-block rounded border border-border/70 bg-muted/40 px-1 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground leading-none"
            >
              {extra}
            </span>
          ))}
          {hiddenCount > 0 && (
            <span
              title={`Outras posições: ${extraPositions.slice(2).join(", ")}`}
              className="font-mono text-[10px] font-semibold text-muted-foreground"
            >
              +{hiddenCount}
            </span>
          )}
        </div>
      );
    },
    meta: {
      filterVariant: "select",
      filterLabel: "Posição",
    },
  },
  {
    id: "overall",
    accessorKey: "overall",
    header: ({ column }) => <SortableHeader column={column} label="Overall" />,
    cell: ({ row }) => {
      const overall = row.original.overall;
      const ratingStyle = getRatingTextColor(overall);
      return (
        <span
          className={cn("font-heading font-black tabular-nums", ratingStyle)}
        >
          {overall}
        </span>
      );
    },
    meta: {
      filterVariant: "range",
      filterLabel: "Overall",
    },
  },
  {
    id: "age",
    accessorFn: (row) => row.age ?? null,
    header: ({ column }) => <SortableHeader column={column} label="Idade" />,
    cell: ({ row }) => (
      <span className="font-mono text-xs font-semibold text-muted-foreground tabular-nums">
        {typeof row.original.age === "number" ? row.original.age : "—"}
      </span>
    ),
  },
  {
    id: "growthCurve",
    accessorFn: (row) => row.growthCurve?.shortLabelPtBr ?? "Padrão",
    header: ({ column }) => <SortableHeader column={column} label="Curva" />,
    cell: ({ row }) => {
      const curve = row.original.growthCurve;
      const label = curve?.shortLabelPtBr ?? "Padrão";
      const title = curve
        ? `${curve.labelPtBr}${curve.rawCode !== null ? ` (código ${curve.rawCode})` : ""}`
        : "Curva de evolução padrão";
      return (
        <span
          title={title}
          className="inline-block rounded border border-border/80 bg-muted/60 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground"
        >
          <span aria-hidden="true">{label}</span>
          <span className="sr-only">{title}</span>
        </span>
      );
    },
  },
  {
    id: "originalClub",
    accessorFn: (row) =>
      row.originalClubName?.trim() ||
      row.originalClub?.trim() ||
      "Sem Clube",
    header: ({ column }) => <SortableHeader column={column} label="Clube" />,
    meta: {
      filterVariant: "select",
      filterLabel: "Clube",
    },
  },
  {
    id: "nationality",
    accessorKey: "nationality",
    header: ({ column }) => (
      <SortableHeader column={column} label="Nacionalidade" />
    ),
    meta: {
      filterVariant: "select",
      filterLabel: "Nacionalidade",
    },
  },
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && "indeterminate")
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Selecionar todos os jogadores da página"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onClick={(event) => event.stopPropagation()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label={`Selecionar ${row.original.name}`}
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
];
