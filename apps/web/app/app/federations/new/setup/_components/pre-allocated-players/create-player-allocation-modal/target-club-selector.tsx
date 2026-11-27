"use client";

import { useId, useState } from "react";
import { Check, ChevronDown, Shield } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/ui/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@repo/ui/components/ui/command";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import type { FederationClub } from "../../draft-setup-types";

interface TargetClubSelectorProps {
  clubs: FederationClub[];
  value: string;
  squadTotal: number;
  allocationCountByClub: Record<string, number>;
  onChange: (value: string) => void;
}

export function TargetClubSelector({
  clubs,
  value,
  squadTotal,
  allocationCountByClub,
  onChange,
}: TargetClubSelectorProps) {
  const [open, setOpen] = useState(false);
  const listboxId = useId();
  const labelId = useId();
  const valueId = useId();
  const selectedClub = clubs.find((club) => club.id === value);
  const selectedClubCount = selectedClub
    ? (allocationCountByClub[selectedClub.id] ?? 0)
    : 0;
  const remainingForSelectedClub = Math.max(0, squadTotal - selectedClubCount);

  return (
    <div className="bg-card/40 border border-border/60 rounded-lg p-3.5 flex flex-col gap-2.5 shrink-0">
      <div className="flex items-center justify-between gap-2">
        <span
          id={labelId}
          className="font-heading font-bold tracking-wider text-xs flex items-center gap-2 text-muted-foreground uppercase"
        >
          <Shield className="w-4 h-4 text-primary" aria-hidden="true" />
          Clube de Destino
        </span>

        {selectedClub && (
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground tabular-nums">
            {selectedClubCount}/{squadTotal} vinculados •{" "}
            {remainingForSelectedClub}{" "}
            {remainingForSelectedClub === 1 ? "vaga livre" : "vagas livres"}
          </span>
        )}
      </div>

      <Popover modal open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-labelledby={`${labelId} ${valueId}`}
            className={cn(
              "w-full h-13 bg-bento-card border rounded-lg flex items-center justify-between px-3.5 cursor-pointer transition-all motion-reduce:transition-none group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selectedClub
                ? "border-border hover:border-primary/50 hover:bg-card"
                : "border-quaternary/50 bg-quaternary/5 hover:border-quaternary",
            )}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Avatar className="h-8 w-8 bg-muted/40 rounded-md p-1 border border-border/50 shrink-0">
                {selectedClub && (
                  <AvatarImage
                    className="object-contain"
                    src={selectedClub.logoUrl}
                    alt={`Logo do ${selectedClub.name}`}
                  />
                )}
                <AvatarFallback className="bg-transparent rounded-sm">
                  <Shield
                    className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </AvatarFallback>
              </Avatar>

              <span className="flex flex-col min-w-0">
                <span
                  id={valueId}
                  className={cn(
                    "font-heading font-black text-sm uppercase tracking-wide truncate leading-tight",
                    selectedClub ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {selectedClub ? selectedClub.name : "Selecione o clube alvo..."}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground truncate mt-0.5">
                  {selectedClub
                    ? `${selectedClub.abbreviation} • clique para trocar equipe`
                    : "Escolha um clube participante da federação"}
                </span>
              </span>
            </span>

            <ChevronDown
              aria-hidden="true"
              className={cn(
                "w-4 h-4 text-muted-foreground group-hover:text-foreground transition-all motion-reduce:transition-none motion-reduce:transform-none shrink-0 ml-2",
                open && "rotate-180",
              )}
            />
          </button>
        </PopoverTrigger>

        <PopoverContent
          className="w-(--radix-popover-trigger-width) p-0 border-border bg-bento-card shadow-xl rounded-lg"
          align="start"
        >
          <Command className="bg-transparent">
            <CommandInput
              placeholder="Buscar equipe por nome ou sigla..."
              className="font-sans text-sm"
            />
            <CommandList id={listboxId} className="max-h-60 scrollbar-thin">
              <CommandEmpty className="font-sans text-sm text-muted-foreground p-4 text-center">
                Nenhuma equipe encontrada.
              </CommandEmpty>
              <CommandGroup>
                {clubs.map((club) => {
                  const clubCount = allocationCountByClub[club.id] ?? 0;
                  const isSelected = value === club.id;

                  return (
                    <CommandItem
                      key={club.id}
                      value={`${club.name} ${club.abbreviation}`}
                      onSelect={() => {
                        if (club.id !== value) {
                          onChange(club.id);
                        }
                        setOpen(false);
                      }}
                      className="font-heading font-bold uppercase tracking-wide cursor-pointer hover:bg-primary/10 hover:text-primary aria-selected:bg-primary/10 aria-selected:text-primary flex items-center justify-between gap-2 py-2 px-2.5"
                    >
                      <span className="flex items-center min-w-0 gap-2.5">
                        <Avatar className="h-6 w-6 bg-transparent rounded-sm shrink-0">
                          <AvatarImage
                            className="object-contain"
                            src={club.logoUrl}
                            alt={`Logo do ${club.name}`}
                          />
                          <AvatarFallback className="bg-transparent rounded-sm">
                            <Shield
                              className="w-4 h-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                          </AvatarFallback>
                        </Avatar>

                        <span className="truncate">{club.name}</span>
                        <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                          {club.abbreviation}
                        </span>
                      </span>

                      <span className="flex items-center gap-2 shrink-0">
                        <span
                          className={cn(
                            "font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm border tabular-nums",
                            clubCount > 0
                              ? "bg-primary/10 border-primary/30 text-primary"
                              : "bg-muted/40 border-border text-muted-foreground",
                          )}
                        >
                          {clubCount}/{squadTotal}
                        </span>
                        <Check
                          aria-hidden="true"
                          className={cn(
                            "h-4 w-4 text-primary transition-opacity",
                            isSelected ? "opacity-100" : "opacity-0",
                          )}
                        />
                      </span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
