"use client";

import Image from "next/image";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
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
  optClubIndex?: number;
  logoUrl?: string;
  name: string;
  abbreviation: string;
  primaryColorHex?: string;
  secondaryColorHex?: string;
};

const HEX_COLOR_REGEX = /^#[0-9a-f]{6}$/i;

function computeStableIndex(club: Club): number {
  if (typeof club.optClubIndex === "number" && Number.isFinite(club.optClubIndex)) {
    return Math.abs(Math.trunc(club.optClubIndex));
  }
  let hash = 0;
  for (let i = 0; i < club.id.length; i += 1) {
    hash = (hash * 31 + club.id.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export const columns: ColumnDef<Club>[] = [
  {
    id: "club",
    // Regra: A04-12 — permite busca por nome OU sigla e ordenação clicável
    accessorFn: (row) => `${row.name} ${row.abbreviation}`,
    sortingFn: (rowA, rowB) =>
      rowA.original.name.localeCompare(rowB.original.name),
    header: ({ column }) => {
      const sorted = column.getIsSorted();
      return (
        <button
          type="button"
          onClick={() => column.toggleSorting(sorted === "asc")}
          className="inline-flex items-center gap-1.5 font-heading font-bold uppercase tracking-wider text-xs hover:text-primary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          Clube
          {sorted === "asc" ? (
            <ArrowUp className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
          ) : sorted === "desc" ? (
            <ArrowDown className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
          ) : (
            <ArrowUpDown
              className="w-3.5 h-3.5 text-muted-foreground"
              aria-hidden="true"
            />
          )}
        </button>
      );
    },
    cell: ({ row }) => {
      const club = row.original;
      const { name, logoUrl, abbreviation, primaryColorHex, secondaryColorHex } =
        club;
      // Regra: A04-15 — fallback visual estável por optClubIndex/id + cores reais do .opt (nunca row.index)
      const usePesUnitedFallback = computeStableIndex(club) % 2 === 0;
      const hasPrimaryColor =
        typeof primaryColorHex === "string" &&
        HEX_COLOR_REGEX.test(primaryColorHex);
      const hasSecondaryColor =
        typeof secondaryColorHex === "string" &&
        HEX_COLOR_REGEX.test(secondaryColorHex);

      return (
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10 bg-transparent shadow-sm shrink-0">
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
                  usePesUnitedFallback
                    ? pesUnitedDefaultClubLogo
                    : weUnitedDefaultClubLogo
                }
                alt={`Logo padrão para o time ${name}`}
                className="h-full w-full object-cover"
              />
            </AvatarFallback>
          </Avatar>

          <div className="flex flex-col min-w-0">
            <span className="font-heading font-bold text-foreground truncate max-w-[150px] sm:max-w-[220px] tracking-wide">
              {name}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                {abbreviation}
              </span>
              {(hasPrimaryColor || hasSecondaryColor) && (
                <span
                  aria-hidden="true"
                  className="inline-flex items-center gap-0.5"
                >
                  {hasPrimaryColor && (
                    <span
                      className="size-2.5 rounded-full border border-border/80"
                      style={{ backgroundColor: primaryColorHex }}
                    />
                  )}
                  {hasSecondaryColor && (
                    <span
                      className="size-2.5 rounded-full border border-border/80"
                      style={{ backgroundColor: secondaryColorHex }}
                    />
                  )}
                </span>
              )}
            </div>
          </div>
        </div>
      );
    },
  },
  {
    id: "select",
    enableSorting: false,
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
