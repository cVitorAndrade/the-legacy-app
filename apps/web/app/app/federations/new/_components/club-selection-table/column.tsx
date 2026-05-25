"use client";

import pesUnitedDefaultClubLogo from "../../../../../../public/clubs/pes-united-default-club-logo.png";
import weUnitedDefaultClubLogo from "../../../../../../public/clubs/we-united-default-club-logo.png";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Checkbox } from "@repo/ui/components/ui/checkbox";
import { ColumnDef } from "@tanstack/react-table";

export type Club = {
  logoUrl: string;
  name: string;
  abbreviation: string;
};

export const columns: ColumnDef<Club>[] = [
  {
    id: "club",
    header: "Clube",
    accessorFn: (row) => row.name,
    cell: ({ row }) => {
      const { name, logoUrl, abbreviation } = row.original;

      return (
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10 bg-transparent shadow-sm">
            <AvatarImage
              className="rounded-md object-contain p-0.5"
              src={logoUrl}
              alt={`Logo do ${name}`}
            />
            <AvatarFallback className="rounded-md bg-transparent">
              <img
                src={
                  row.index % 2 === 0
                    ? pesUnitedDefaultClubLogo.src
                    : weUnitedDefaultClubLogo.src
                }
                alt={`Logo padrão para o time ${name}`}
                className="h-full w-full object-cover"
              />
            </AvatarFallback>
          </Avatar>

          <div className="flex flex-col">
            <span className="font-heading font-bold text-foreground truncate max-w-[150px] sm:max-w-[200px] tracking-wide">
              {name}
            </span>
            <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              {abbreviation}
            </span>
          </div>
        </div>
      );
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
  },
];
