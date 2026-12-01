"use client";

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
        <span className={cn("font-heading font-black tabular-nums", ratingStyle)}>
          {overall}
        </span>
      );
    },
    meta: {
      filterVariant: "range",
    },
  },
  {
    id: "originalClub",
    accessorKey: "originalClub",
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
