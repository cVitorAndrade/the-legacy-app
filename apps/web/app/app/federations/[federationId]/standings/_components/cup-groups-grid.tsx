"use client";

import { useMemo, useState } from "react";
import { Filter, Layers, Search, X } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";
import { getSafeImageUrl } from "../../../_components/federation-types";
import type { CupGroupStanding } from "./cup-engine";
import {
  RecentFormBadges,
  RecentFormTooltipProvider,
} from "./recent-form-badges";
import {
  ZONE_TONE_CLASSES,
  type CompetitionZone,
} from "./standings-engine";

interface CupGroupsGridProps {
  cupName: string;
  groups: readonly CupGroupStanding[];
  groupZones: readonly CompetitionZone[];
  userClubId: string | null;
  hasStarted: boolean;
}

function formatGroupRange(from: number, to: number): string {
  return from === to ? `${from}º` : `${from}º–${to}º`;
}

export function CupGroupsGrid({
  cupName,
  groups,
  groupZones,
  userClubId,
  hasStarted,
}: CupGroupsGridProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeZoneId, setActiveZoneId] = useState<string | null>(null);

  const activeZoneObj = useMemo(
    () => groupZones.find((z) => z.id === activeZoneId) ?? null,
    [groupZones, activeZoneId],
  );
  const effectiveZoneId = activeZoneObj?.id ?? null;
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    return groups
      .map((group) => {
        const groupMatchesQuery =
          normalizedQuery &&
          group.name.toLowerCase().includes(normalizedQuery);

        const rows = group.rows.filter((row) => {
          if (effectiveZoneId && row.zone?.id !== effectiveZoneId) {
            return false;
          }
          if (!normalizedQuery || groupMatchesQuery) return true;
          return (
            row.club.name.toLowerCase().includes(normalizedQuery) ||
            row.club.abbreviation.toLowerCase().includes(normalizedQuery) ||
            (row.club.managerName?.toLowerCase().includes(normalizedQuery) ??
              false)
          );
        });

        return { ...group, rows };
      })
      .filter((group) => group.rows.length > 0);
  }, [groups, effectiveZoneId, normalizedQuery]);

  return (
    <section
      aria-label={`Fase de grupos de ${cupName}`}
      className="flex flex-col gap-4"
    >
      {/* Barra superior da Fase de Grupos */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-bento-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="size-4 text-secondary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Fase de Grupos — {cupName}
            </h2>
            <span className="rounded-sm border border-border/75 bg-background/70 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tabular-nums text-muted-foreground">
              {groups.length} grupos
            </span>
          </div>
          <p className="mt-0.5 font-sans text-xs text-muted-foreground">
            Faixas laterais coloridas destacam classificados ao mata-mata,
            repescagem e eliminados em cada grupo
          </p>
        </div>

        <div className="relative w-full sm:w-60">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Buscar grupo ou clube..."
            aria-label="Buscar grupo ou clube na fase de grupos"
            className="h-8 border-border/80 bg-background/80 pl-8 pr-7 font-sans text-xs text-foreground placeholder:text-muted-foreground/75"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Limpar busca"
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {activeZoneObj && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/75 bg-bento-card px-4 py-2 text-xs">
          <div className="flex items-center gap-2">
            <Filter className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span className="font-sans text-muted-foreground">
              Filtrando faixa:
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider",
                ZONE_TONE_CLASSES[activeZoneObj.tone].badgeClass,
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-1.5 rounded-full",
                  ZONE_TONE_CLASSES[activeZoneObj.tone].dotClass,
                )}
              />
              <span>{activeZoneObj.label}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setActiveZoneId(null)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border/80 bg-card px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3" aria-hidden="true" />
            <span>Mostrar todos</span>
          </button>
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        Exibindo {filteredGroups.length} de {groups.length} grupos.
      </p>

      {/* Grid dos Grupos */}
      {filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-border/80 bg-bento-card px-5 py-12 text-center">
          <p className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Nenhum clube ou grupo encontrado com os filtros aplicados
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setActiveZoneId(null);
            }}
            className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-primary/45 bg-primary/12 px-3 py-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <RecentFormTooltipProvider>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
          {filteredGroups.map((group) => {
            const hasUserClubInGroup =
              userClubId !== null &&
              group.rows.some((row) => row.club.id === userClubId);

            return (
              <article
                key={group.id}
                className={cn(
                  "overflow-hidden rounded-2xl border bg-bento-card shadow-lg",
                  hasUserClubInGroup
                    ? "border-primary/45"
                    : "border-border/80",
                )}
              >
                <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <h3 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                      {group.name}
                    </h3>
                    {hasUserClubInGroup && (
                      <span className="rounded-sm border border-primary/45 bg-primary/15 px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                        Seu Grupo
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[10px] uppercase tabular-nums text-muted-foreground">
                    {hasStarted ? "Turno e Returno" : "Pré-Temporada"}
                  </span>
                </div>

                <div
                  role="region"
                  tabIndex={0}
                  aria-label={`Classificação do ${group.name}`}
                  className="overflow-x-auto scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border/75 bg-background/60 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        <th scope="col" className="w-11 py-2.5 pl-3.5 pr-1 text-center">
                          <abbr title="Posição" className="no-underline">
                            #
                          </abbr>
                        </th>
                        <th scope="col" className="px-2 py-2.5">
                          Clube
                        </th>
                        <th scope="col" className="w-11 px-1.5 py-2.5 text-center text-primary">
                          <abbr title="Pontos" className="no-underline">
                            PTS
                          </abbr>
                        </th>
                        <th scope="col" className="w-9 px-1.5 py-2.5 text-center">
                          <abbr title="Jogos" className="no-underline">
                            J
                          </abbr>
                        </th>
                        <th scope="col" className="w-16 px-1.5 py-2.5 text-center">
                          <abbr title="Vitórias, Empates e Derrotas" className="no-underline">
                            V-E-D
                          </abbr>
                        </th>
                        <th scope="col" className="w-11 px-1.5 py-2.5 text-center">
                          <abbr title="Saldo de Gols" className="no-underline">
                            SG
                          </abbr>
                        </th>
                        <th scope="col" className="w-28 py-2.5 pl-1.5 pr-3.5 text-right">
                          Últ. 5
                        </th>
                      </tr>
                    </thead>

                    <tbody className="tabular-nums">
                      {group.rows.map((row, rIdx) => {
                        const isUserClub = userClubId === row.club.id;
                        const safeLogo = getSafeImageUrl(row.club.logoUrl);
                        const zoneClasses = row.zone
                          ? ZONE_TONE_CLASSES[row.zone.tone]
                          : null;
                        const prevZoneId =
                          rIdx > 0
                            ? (group.rows[rIdx - 1]?.zone?.id ?? null)
                            : null;
                        const isZoneBoundary =
                          rIdx > 0 &&
                          !effectiveZoneId &&
                          !normalizedQuery &&
                          prevZoneId !== (row.zone?.id ?? null);

                        return (
                          <tr
                            key={row.club.id}
                            className={cn(
                              "border-b border-border/45 transition-colors hover:bg-card/65",
                              isZoneBoundary && "border-t-2 border-t-border",
                              zoneClasses &&
                                !isUserClub &&
                                zoneClasses.softRowTintClass,
                              isUserClub && "bg-primary/12",
                            )}
                          >
                            {/* Lateral esquerda colorida */}
                            <td className="relative py-2.5 pl-3.5 pr-1 text-center">
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "absolute inset-y-0.5 left-0 w-1.5 rounded-r-sm",
                                  zoneClasses
                                    ? cn(zoneClasses.barClass, zoneClasses.glowClass)
                                    : "bg-border/35",
                                )}
                              />
                              <span
                                className={cn(
                                  "font-heading text-xs font-black",
                                  zoneClasses
                                    ? zoneClasses.rankTextClass
                                    : "text-muted-foreground",
                                )}
                              >
                                {row.position}
                              </span>
                            </td>

                            <td className="px-2 py-2.5">
                              <div className="flex items-center gap-2">
                                <Avatar className="size-6 shrink-0 rounded-md border border-border/80 bg-background">
                                  {safeLogo && (
                                    <AvatarImage
                                      src={safeLogo}
                                      alt={`Escudo de ${row.club.name}`}
                                      className="object-contain p-0.5"
                                    />
                                  )}
                                  <AvatarFallback className="rounded-md bg-card font-heading text-[8px] font-black text-primary">
                                    {row.club.abbreviation}
                                  </AvatarFallback>
                                </Avatar>
                                <span className="truncate font-heading text-xs font-bold uppercase text-foreground">
                                  {row.club.name}
                                </span>
                                {isUserClub && (
                                  <span className="shrink-0 rounded-xs border border-primary/45 bg-primary/15 px-1 py-0.25 font-heading text-[8px] font-bold uppercase tracking-widest text-primary">
                                    Você
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="px-1.5 py-2.5 text-center font-heading text-sm font-black text-primary">
                              {row.points}
                            </td>
                            <td className="px-1.5 py-2.5 text-center font-mono text-muted-foreground">
                              {row.played}
                            </td>
                            <td className="px-1.5 py-2.5 text-center font-mono text-muted-foreground">
                              {row.wins}-{row.draws}-{row.losses}
                            </td>
                            <td className="px-1.5 py-2.5 text-center font-mono font-bold">
                              <span
                                className={cn(
                                  row.goalDifference > 0
                                    ? "text-primary"
                                    : row.goalDifference < 0
                                      ? "text-tertiary"
                                      : "text-muted-foreground",
                                )}
                              >
                                {row.goalDifference > 0
                                  ? `+${row.goalDifference}`
                                  : row.goalDifference}
                              </span>
                            </td>

                            {/* Últimos 5 (com tooltip do resultado) + Faixa lateral direita colorida */}
                            <td className="relative py-2.5 pl-1.5 pr-3.5 text-right">
                              <RecentFormBadges
                                matches={row.recentMatches}
                                size="sm"
                                align="right"
                              />

                              <span
                                aria-hidden="true"
                                className={cn(
                                  "absolute inset-y-0.5 right-0 w-1.5 rounded-l-sm",
                                  zoneClasses
                                    ? cn(zoneClasses.barClass, zoneClasses.glowClass)
                                    : "bg-border/30",
                                )}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </article>
            );
          })}
          </div>
        </RecentFormTooltipProvider>
      )}

      {/* Legenda Interativa das Zonas de Grupo */}
      {groupZones.length > 0 && (
        <div className="rounded-2xl border border-border/80 bg-bento-card px-5 py-4">
          <p className="mb-3 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Legenda da Fase de Grupos (clique para filtrar)
          </p>
          <div className="grid grid-cols-1 gap-2 lg:grid-cols-3 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
            {groupZones.map((zone) => {
              const classes = ZONE_TONE_CLASSES[zone.tone];
              const isSelected = effectiveZoneId === zone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    setActiveZoneId((prev) =>
                      prev === zone.id ? null : zone.id,
                    )
                  }
                  className={cn(
                    "relative flex cursor-pointer items-start gap-3 overflow-hidden rounded-xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? classes.legendBorderClass
                      : "border-border/70 bg-background/60 hover:border-border hover:bg-card/80",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-y-0 left-0 w-1.5",
                      classes.barClass,
                    )}
                  />
                  <div className="min-w-0 flex-1 pl-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "font-mono text-[10px] font-bold uppercase tabular-nums",
                          classes.rankTextClass,
                        )}
                      >
                        {formatGroupRange(zone.fromPosition, zone.toPosition)}
                      </span>
                      <span
                        className={cn(
                          "rounded-sm border px-1.5 py-0.25 font-heading text-[9px] font-black uppercase tracking-widest",
                          classes.badgeClass,
                        )}
                      >
                        {zone.shortLabel}
                      </span>
                    </div>
                    <p className="mt-1 truncate font-heading text-xs font-bold uppercase text-foreground">
                      {zone.label}
                    </p>
                    <p className="mt-0.5 line-clamp-2 font-sans text-[11px] leading-snug text-muted-foreground">
                      {zone.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
