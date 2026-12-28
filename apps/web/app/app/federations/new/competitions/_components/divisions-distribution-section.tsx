"use client";

import { useMemo, useState } from "react";
import { ArrowRightLeft, Search, Shuffle, Users } from "lucide-react";
import { MAX_CLUBS_PER_LEAGUE, MIN_CLUBS_PER_LEAGUE } from "@repo/contracts";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import type { OptCatalogClubDto } from "../../../../../../lib/option-file.api";
import { SectionCard } from "../../_shared/section-card";
import { getDivisionStyle, type LeagueConfig } from "./types";

interface DivisionsDistributionSectionProps {
  leagues: LeagueConfig[];
  catalogClubs: readonly OptCatalogClubDto[];
  isLoadingCatalog?: boolean;
  onMoveClub: (
    clubId: string,
    sourceLeagueId: string,
    targetLeagueId: string,
  ) => void;
  onShuffleClubs: () => void;
}

/**
 * Regra: CMP-DIV-01 (A05-03, A05 #1 e #5)
 * Bloco "Distribuição de Clubes por Divisão" exibido quando `D >= 2`:
 * fonte única de verdade (`league.clubIds`), permitindo movimentação pontual entre divisões
 * (bloqueada em `< 2` / `> 32`) e sorteio global mantendo os tamanhos exatos de cada divisão.
 */
export function DivisionsDistributionSection({
  leagues,
  catalogClubs,
  isLoadingCatalog = false,
  onMoveClub,
  onShuffleClubs,
}: DivisionsDistributionSectionProps) {
  const [searchTerm, setSearchTerm] = useState("");

  const clubById = useMemo(
    () => new Map(catalogClubs.map((club) => [club.id, club])),
    [catalogClubs],
  );

  const normalizedQuery = searchTerm.trim().toLowerCase();

  if (leagues.length < 2) {
    return null;
  }

  return (
    <SectionCard
      title="Distribuição de Clubes por Divisão"
      description="Defina exatamente quais clubes disputam cada divisão. Esta distribuição é a fonte única usada pelo Financeiro, Draft e Deploy."
      icon={<ArrowRightLeft className="w-4 h-4" />}
      badge={
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onShuffleClubs}
          className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider border-primary/35 bg-primary/5 text-primary hover:bg-primary/15 cursor-pointer"
        >
          <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
          Sortear clubes entre divisões
        </Button>
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search
            aria-hidden="true"
            className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
          />
          <Input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filtrar clube por nome ou sigla..."
            aria-label="Filtrar clube na distribuição por divisão"
            className="pl-8 h-9 bg-card text-xs"
          />
        </div>

        <span className="text-[11px] text-muted-foreground tabular-nums">
          Mínimo {MIN_CLUBS_PER_LEAGUE} e máximo {MAX_CLUBS_PER_LEAGUE} clubes
          por divisão • Movimento manual não altera demais divisões
        </span>
      </div>

      <div
        className={cn(
          "grid grid-cols-1 gap-4",
          leagues.length === 2
            ? "md:grid-cols-2"
            : "md:grid-cols-2 xl:grid-cols-3",
        )}
      >
        {leagues.map((league) => {
          const style = getDivisionStyle(league.divisionLevel);
          const canMoveOut = league.clubIds.length > MIN_CLUBS_PER_LEAGUE;
          const otherDivisions = leagues.filter((l) => l.id !== league.id);

          const filteredClubIds = league.clubIds.filter((clubId) => {
            if (!normalizedQuery) return true;
            const club = clubById.get(clubId);
            const name = (club?.name ?? clubId).toLowerCase();
            const abbr = (club?.abbreviation ?? "").toLowerCase();
            return (
              name.includes(normalizedQuery) || abbr.includes(normalizedQuery)
            );
          });

          return (
            <div
              key={league.id}
              className="rounded-lg border border-border/60 bg-card/40 overflow-hidden flex flex-col"
            >
              <div className="px-3.5 py-2.5 border-b border-border/50 bg-bento-card/60 flex items-center justify-between gap-2 relative">
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-0 w-1 h-full"
                  style={{ backgroundColor: league.color }}
                />
                <div className="min-w-0 pl-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="font-heading font-bold text-xs uppercase tracking-wider text-foreground truncate">
                      {league.name.trim() || `${league.divisionLevel}ª Divisão`}
                    </span>
                    <span
                      className={cn(
                        "text-[9px] font-heading font-bold uppercase px-1.5 py-0.5 border shrink-0",
                        style.badgeClass,
                      )}
                    >
                      {league.divisionLevel}ª Div.
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-foreground bg-background/70 border border-border/50 px-2 py-0.5 rounded-sm shrink-0 tabular-nums">
                  <Users className="w-3 h-3 text-primary" aria-hidden="true" />
                  {league.clubIds.length}
                </span>
              </div>

              <div className="p-2.5 space-y-1.5 max-h-72 overflow-y-auto scrollbar-thin">
                {isLoadingCatalog && catalogClubs.length === 0 ? (
                  <div
                    role="status"
                    aria-label="Carregando clubes da divisão"
                    className="space-y-1.5"
                  >
                    {Array.from({
                      length: Math.min(4, Math.max(2, league.clubsCount)),
                    }).map((_, skeletonIdx) => (
                      <div
                        key={skeletonIdx}
                        className="h-9 rounded-md border border-border/40 bg-muted/30 motion-safe:animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredClubIds.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground text-center py-4">
                    {normalizedQuery
                      ? "Nenhum clube encontrado nesta divisão."
                      : "Nenhum clube alocado."}
                  </p>
                ) : (
                  filteredClubIds.map((clubId, index) => {
                    const club = clubById.get(clubId);
                    const clubName = club?.name ?? clubId;
                    const clubAbbr = club?.abbreviation;

                    return (
                      <div
                        key={clubId}
                        className="flex items-center justify-between gap-2 rounded-md border border-border/40 bg-background/60 px-2.5 py-1.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[10px] text-muted-foreground tabular-nums w-5 shrink-0">
                            {index + 1}.
                          </span>
                          <span className="text-xs font-medium text-foreground truncate">
                            {clubName}
                          </span>
                          {clubAbbr && (
                            <span className="font-mono text-[9px] font-bold uppercase text-muted-foreground bg-muted px-1 py-0.5 rounded-sm shrink-0">
                              {clubAbbr}
                            </span>
                          )}
                        </div>

                        <Select
                          value={league.id}
                          disabled={!canMoveOut}
                          onValueChange={(targetLeagueId) => {
                            if (targetLeagueId !== league.id) {
                              onMoveClub(clubId, league.id, targetLeagueId);
                            }
                          }}
                        >
                          <SelectTrigger
                            aria-label={`Mover ${clubName} para outra divisão`}
                            className="h-7 w-28 text-[10px] font-heading font-bold uppercase tracking-wider bg-card border-border/60 shrink-0 cursor-pointer"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={league.id}>
                              {league.divisionLevel}ª Div. (atual)
                            </SelectItem>
                            {otherDivisions.map((target) => {
                              const isTargetFull =
                                target.clubIds.length >= MAX_CLUBS_PER_LEAGUE;
                              return (
                                <SelectItem
                                  key={target.id}
                                  value={target.id}
                                  disabled={isTargetFull}
                                >
                                  Mover → {target.divisionLevel}ª Div.
                                  {isTargetFull ? " (lotada)" : ""}
                                </SelectItem>
                              );
                            })}
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}
