"use client";

import Image from "next/image";
import pesUnitedDefaultClubLogo from "../../../../../../../public/clubs/pes-united-default-club-logo.png";
import weUnitedDefaultClubLogo from "../../../../../../../public/clubs/we-united-default-club-logo.png";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Checkbox } from "@repo/ui/components/ui/checkbox";
import { ColumnDef } from "@tanstack/react-table";

export type Club = {
  id: string;
  logoUrl?: string;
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
            {logoUrl ? (
              <AvatarImage
                className="rounded-md object-contain p-0.5"
                src={logoUrl}
                alt={`Logo do ${name}`}
              />
            ) : null}
            <AvatarFallback className="rounded-md bg-transparent">
              <Image
                src={
                  row.index % 2 === 0
                    ? pesUnitedDefaultClubLogo
                    : weUnitedDefaultClubLogo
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
        aria-label="Selecionar todos os clubes da página"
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
  },
];
