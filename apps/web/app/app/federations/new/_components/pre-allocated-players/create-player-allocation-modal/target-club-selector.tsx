"use client";

import { useState } from "react";
import { Shield, ChevronDown, Check, Goal } from "lucide-react";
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

const MOCK_CLUBS = [
  {
    value: "pms",
    label: "Palmeiras",
    logoUrl: "https://img.sofascore.com/api/v1/team/1963/image",
  },
  {
    value: "lfc",
    label: "Chelsea",
    logoUrl: "https://img.sofascore.com/api/v1/team/38/image",
  },
  {
    value: "man_blue",
    label: "Manchester Blue",
    logoUrl: "https://img.sofascore.com/api/v1/team/17/image",
  },
  {
    value: "rmd",
    label: "Real Madrid",
    logoUrl: "https://img.sofascore.com/api/v1/team/2829/image",
  },
];

interface TargetClubSelectorProps {
  value: string;
  onChange: (value: string) => void;
}

export function TargetClubSelector({
  value,
  onChange,
}: TargetClubSelectorProps) {
  const [open, setOpen] = useState(false);
  const selectedClub = MOCK_CLUBS.find((club) => club.value === value);

  return (
    <div className="bg-muted/10 border border-border/50 rounded-lg p-4 flex flex-col gap-4 shrink-0">
      <div className="border-b border-border/40 pb-2">
        <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
          <Goal className="w-5 h-5 text-primary" />
          Clube Alvo
        </h3>
      </div>

      <div className="flex flex-col w-full">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              role="combobox"
              aria-expanded={open}
              className="w-full h-14 bg-card/20 border border-border/50 rounded-lg flex items-center justify-between px-4 cursor-pointer hover:bg-card/40 hover:border-primary/40 transition-all group text-left"
            >
              <div className="flex items-center gap-3">
                <Avatar className="h-8 w-8 bg-transparent rounded-sm">
                  {selectedClub ? (
                    <AvatarImage
                      className="object-contain"
                      src={selectedClub.logoUrl}
                      alt={`Logo do ${selectedClub.label}`}
                    />
                  ) : (
                    <AvatarFallback className="bg-transparent rounded-sm border border-border/50 group-hover:border-primary/30 transition-colors">
                      <Shield className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                    </AvatarFallback>
                  )}
                </Avatar>

                <span
                  className={cn(
                    "font-heading font-black text-sm uppercase tracking-wide",
                    selectedClub ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {selectedClub ? selectedClub.label : "SELECIONE O CLUBE..."}
                </span>
              </div>

              <ChevronDown
                className={cn(
                  "w-4 h-4 text-muted-foreground group-hover:text-foreground transition-all shrink-0",
                  open && "rotate-180",
                )}
              />
            </button>
          </PopoverTrigger>

          <PopoverContent
            className="w-[--radix-popover-trigger-width] p-0 border-border/50 bg-bento-card shadow-xl rounded-lg"
            align="start"
          >
            <Command className="bg-transparent">
              <CommandInput
                placeholder="Buscar equipe..."
                className="font-sans text-sm"
              />
              <CommandList className="max-h-60 scrollbar-thin">
                <CommandEmpty className="font-sans text-sm text-muted-foreground p-4 text-center">
                  Nenhuma equipe encontrada.
                </CommandEmpty>
                <CommandGroup>
                  {MOCK_CLUBS.map((club) => (
                    <CommandItem
                      key={club.value}
                      value={club.label}
                      onSelect={() => {
                        onChange(club.value === value ? "" : club.value);
                        setOpen(false);
                      }}
                      className="font-heading font-bold uppercase tracking-wide cursor-pointer hover:bg-primary/10 hover:text-primary aria-selected:bg-primary/10 aria-selected:text-primary flex items-center py-2"
                    >
                      <Avatar className="h-6 w-6 mr-3 bg-transparent rounded-sm shrink-0">
                        <AvatarImage
                          className="object-contain"
                          src={club.logoUrl}
                          alt={`Logo do ${club.label}`}
                        />
                        <AvatarFallback className="bg-transparent rounded-sm">
                          <Shield className="w-4 h-4 text-muted-foreground" />
                        </AvatarFallback>
                      </Avatar>

                      {club.label}

                      <Check
                        className={cn(
                          "ml-auto h-4 w-4 text-primary transition-opacity",
                          value === club.value ? "opacity-100" : "opacity-0",
                        )}
                      />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
