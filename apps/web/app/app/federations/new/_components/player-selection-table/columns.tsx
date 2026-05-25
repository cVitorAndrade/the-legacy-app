"use client";
import { ColumnDef } from "@tanstack/react-table";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import { Checkbox } from "@repo/ui/components/ui/checkbox";
import { cn } from "@repo/ui/lib/utils";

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
  },
  {
    id: "position",
    accessorKey: "position",
    header: "Posição",
    cell: ({ row }) => {
      const positionStyle = getPlayerPositionStyle(row.getValue("position"));
      return (
        <div
          className={cn(
            "border rounded w-fit py-0.5 px-1.5",
            positionStyle.bg,
            positionStyle.border,
            positionStyle.text,
          )}
        >
          {row.getValue("position")}
        </div>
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
      const ratingStyle = getRatingTextColor(row.getValue("overall"));
      return <span className={ratingStyle}>{row.getValue("overall")}</span>;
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
        aria-label="Select all"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
];
