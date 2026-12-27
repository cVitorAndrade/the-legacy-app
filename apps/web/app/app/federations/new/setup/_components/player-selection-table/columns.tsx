"use client";

import type { DecodedPes6GrowthType } from "@repo/contracts";
import { type ColumnDef } from "@tanstack/react-table";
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
  overall: number;
  nationality: string;
  originalClub: string;
  originalClubName?: string | null;
  growthType?: number | null;
  growthCurve?: DecodedPes6GrowthType;
};

export const columns: ColumnDef<Player>[] = [
  {
    id: "name",
    accessorKey: "name",
    header: "Jogador",
    cell: ({ row }) => (
      <span className="font-heading font-bold text-foreground">
        {row.original.name}
      </span>
    ),
  },
  {
    id: "position",
    accessorKey: "position",
    header: "Posição",
    cell: ({ row }) => {
      const position = row.original.position;
      const positionStyle = getPlayerPositionStyle(position);
      return (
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
      );
    },
    meta: {
      filterVariant: "select",
    },
  },
  {
    id: "overall",
    accessorKey: "overall",
    header: "Overall",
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
    },
  },
  {
    id: "growthCurve",
    accessorFn: (row) => row.growthCurve?.shortLabelPtBr ?? "Padrão",
    header: "Curva",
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
    header: "Clube",
    meta: {
      filterVariant: "select",
    },
  },
  {
    id: "nationality",
    accessorKey: "nationality",
    header: "Nacionalidade",
    meta: {
      filterVariant: "select",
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
