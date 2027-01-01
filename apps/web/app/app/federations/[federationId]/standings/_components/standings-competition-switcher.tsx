"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, Swords, Trophy } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/ui/components/ui/popover";
import { cn } from "@repo/ui/lib/utils";
import type { CompetitionOption } from "../../../../../../types/competitions";

interface StandingsCompetitionSwitcherProps {
  competitions: readonly CompetitionOption[];
  activeCompetition: CompetitionOption;
  onSelectCompetition: (competitionId: string) => void;
}

export function StandingsCompetitionSwitcher({
  competitions,
  activeCompetition,
  onSelectCompetition,
}: StandingsCompetitionSwitcherProps) {
  const [open, setOpen] = useState(false);

  const leagues = competitions.filter((item) => item.kind === "league");
  const cups = competitions.filter((item) => item.kind === "cup");
  const isCup = activeCompetition.kind === "cup";

  const handleSelect = (id: string) => {
    onSelectCompetition(id);
    setOpen(false);
  };

  return (
    <div className="flex flex-col gap-1.5 lg:items-end">
      <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        Alternar Competição ({competitions.length})
      </span>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`Alternar competição. Atual: ${activeCompetition.name}`}
            aria-haspopup="dialog"
            aria-expanded={open}
            className={cn(
              "inline-flex min-w-60 max-w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isCup
                ? "border-secondary/55 bg-secondary/12 hover:bg-secondary/18"
                : "border-primary/50 bg-primary/12 hover:bg-primary/18",
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-lg border bg-background/80",
                  isCup
                    ? "border-secondary/45 text-secondary"
                    : "border-primary/45 text-primary",
                )}
              >
                {isCup ? (
                  <Swords className="size-4" aria-hidden="true" />
                ) : (
                  <Trophy className="size-4" aria-hidden="true" />
                )}
              </span>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "font-heading text-[9px] font-black uppercase tracking-widest",
                      isCup ? "text-secondary" : "text-primary",
                    )}
                  >
                    {isCup ? "Copa" : `${activeCompetition.division.divisionLevel}ª Divisão`}
                  </span>
                  <span aria-hidden="true" className="text-muted-foreground">
                    •
                  </span>
                  <span className="truncate font-mono text-[10px] font-semibold text-muted-foreground tabular-nums">
                    {activeCompetition.statusLabel}
                  </span>
                </div>
                <p className="truncate font-heading text-xs font-black uppercase tracking-wide text-foreground">
                  {activeCompetition.name}
                </p>
              </div>
            </div>

            <ChevronsUpDown
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          sideOffset={8}
          aria-label="Selecionar competição da federação"
          className="max-h-[70vh] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto border-border bg-popover p-2 shadow-2xl scrollbar-thin sm:w-96"
        >
          <div className="space-y-2.5">
            {leagues.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 pt-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Ligas &amp; Divisões ({leagues.length})
                </p>
                <div className="space-y-1">
                  {leagues.map((item) => {
                    const isSelected = item.id === activeCompetition.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handleSelect(item.id)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          isSelected
                            ? "border-primary/55 bg-primary/15 text-foreground"
                            : "border-transparent bg-card/45 text-foreground hover:border-border/80 hover:bg-card",
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              "flex size-7 shrink-0 items-center justify-center rounded-md border font-mono text-[10px] font-bold",
                              isSelected
                                ? "border-primary/50 bg-primary/20 text-primary"
                                : "border-border/80 bg-background text-muted-foreground",
                            )}
                          >
                            {item.acronym}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-heading text-xs font-bold uppercase text-foreground">
                                {item.name}
                              </span>
                              {item.hasUserClub && (
                                <span className="shrink-0 rounded-xs border border-primary/45 bg-primary/15 px-1 py-0.25 font-heading text-[8px] font-bold uppercase tracking-widest text-primary">
                                  Seu Clube
                                </span>
                              )}
                            </div>
                            <p className="truncate font-sans text-[11px] text-muted-foreground">
                              {item.subtitle} • {item.statusLabel}
                            </p>
                          </div>
                        </div>

                        {isSelected && (
                          <Check
                            className="size-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {cups.length > 0 && (
              <div className={cn(leagues.length > 0 && "border-t border-border/70 pt-2")}>
                <p className="px-2 pb-1.5 pt-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Copas &amp; Mata-Mata ({cups.length})
                </p>
                <div className="space-y-1">
                  {cups.map((item) => {
                    const isSelected = item.id === activeCompetition.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handleSelect(item.id)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          isSelected
                            ? "border-secondary/55 bg-secondary/15 text-foreground"
                            : "border-transparent bg-card/45 text-foreground hover:border-border/80 hover:bg-card",
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              "flex size-7 shrink-0 items-center justify-center rounded-md border",
                              isSelected
                                ? "border-secondary/50 bg-secondary/20 text-secondary"
                                : "border-border/80 bg-background text-secondary",
                            )}
                          >
                            <Swords className="size-3.5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-heading text-xs font-bold uppercase text-foreground">
                                {item.name}
                              </span>
                              {item.hasUserClub && (
                                <span className="shrink-0 rounded-xs border border-secondary/45 bg-secondary/15 px-1 py-0.25 font-heading text-[8px] font-bold uppercase tracking-widest text-secondary">
                                  Seu Clube
                                </span>
                              )}
                            </div>
                            <p className="truncate font-sans text-[11px] text-muted-foreground">
                              {item.subtitle} • {item.statusLabel}
                            </p>
                          </div>
                        </div>

                        {isSelected && (
                          <Check
                            className="size-4 shrink-0 text-secondary"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
