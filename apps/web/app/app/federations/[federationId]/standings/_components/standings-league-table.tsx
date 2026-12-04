"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Crown,
  Filter,
  Minus,
  Search,
  Snowflake,
  Trophy,
  X,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";
import { getSafeImageUrl } from "../../../_components/federation-types";
import {
  RecentFormBadges,
  RecentFormTooltipProvider,
} from "./recent-form-badges";
import {
  ZONE_TONE_CLASSES,
  buildScopedStandingView,
  type CompetitionZone,
  type EnrichedClubStandingRow,
  type TableScopeFilter,
} from "./standings-engine";

interface StandingsLeagueTableProps {
  divisionName: string;
  seasonLabel: string;
  rows: readonly EnrichedClubStandingRow[];
  zones: readonly CompetitionZone[];
  userClubId: string | null;
  hasSeasonStarted: boolean;
  isLiveDraftPending: boolean;
  selectedClubId: string | null;
  onInspectClub: (row: EnrichedClubStandingRow) => void;
}

const SCOPE_OPTIONS: ReadonlyArray<{ key: TableScopeFilter; label: string }> = [
  { key: "overall", label: "Geral" },
  { key: "home", label: "Mandante" },
  { key: "away", label: "Visitante" },
];

function formatPositionRange(from: number, to: number): string {
  if (from === to) return `${from}º`;
  return `${from}º–${to}º`;
}

export function StandingsLeagueTable({
  divisionName,
  seasonLabel,
  rows,
  zones,
  userClubId,
  hasSeasonStarted,
  isLiveDraftPending,
  selectedClubId,
  onInspectClub,
}: StandingsLeagueTableProps) {
  const [scope, setScope] = useState<TableScopeFilter>("overall");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeZoneId, setActiveZoneId] = useState<string | null>(null);

  const scopedRows = useMemo(
    () => buildScopedStandingView(rows, zones, scope),
    [rows, zones, scope],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const activeZoneObj = useMemo(
    () => zones.find((z) => z.id === activeZoneId) ?? null,
    [zones, activeZoneId],
  );
  const effectiveZoneId = activeZoneObj?.id ?? null;

  const filteredRows = useMemo(() => {
    return scopedRows.filter((entry) => {
      if (effectiveZoneId && entry.zone?.id !== effectiveZoneId) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        entry.row.club.name.toLowerCase().includes(normalizedQuery) ||
        entry.row.club.abbreviation.toLowerCase().includes(normalizedQuery) ||
        (entry.row.club.managerName?.toLowerCase().includes(normalizedQuery) ??
          false)
      );
    });
  }, [scopedRows, effectiveZoneId, normalizedQuery]);

  return (
    <section
      aria-label={`Tabela de classificação de ${divisionName}`}
      className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl"
    >
      {/* Barra superior da tabela: Título + Filtro Geral/Mandante/Visitante + Busca */}
      <div className="flex flex-col gap-3 border-b border-border/75 bg-card/55 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Trophy className="size-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              {divisionName}
            </h2>
            <span className="rounded-sm border border-border/75 bg-background/70 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tabular-nums text-muted-foreground">
              {rows.length} clubes
            </span>
          </div>
          <p className="font-sans text-xs text-muted-foreground">
            {seasonLabel} • Clique em qualquer clube para abrir o raio-X completo
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Filtro Geral / Mandante / Visitante */}
          <div
            role="group"
            aria-label="Recorte da tabela"
            className="inline-flex items-center rounded-lg border border-border/80 bg-background/75 p-0.5"
          >
            {SCOPE_OPTIONS.map((option) => {
              const isSelected = scope === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setScope(option.key)}
                  className={cn(
                    "cursor-pointer rounded-md px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "bg-primary/20 text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {/* Busca rápida por clube ou técnico */}
          <div className="relative w-full sm:w-52">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar clube ou técnico..."
              aria-label="Buscar clube ou técnico na tabela"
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
      </div>

      {/* Faixa de aviso de pré-temporada ou filtro de zona ativo */}
      {!hasSeasonStarted && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/65 bg-secondary/10 px-5 py-2.5 text-xs">
          <p className="font-sans text-secondary">
            <strong className="font-heading uppercase tracking-wider">
              Pré-Temporada:
            </strong>{" "}
            As zonas coloridas nas laterais já refletem as vagas oficiais da
            competição. Pontos e gols serão computados a partir da Rodada 01.
          </p>
        </div>
      )}

      {activeZoneObj && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/65 bg-background/60 px-5 py-2 text-xs">
          <div className="flex items-center gap-2">
            <Filter className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span className="font-sans text-muted-foreground">
              Filtrando zona:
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
              <span>
                {activeZoneObj.label} (
                {formatPositionRange(
                  activeZoneObj.fromPosition,
                  activeZoneObj.toPosition,
                )}
                )
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setActiveZoneId(null)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border/80 bg-card px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3" aria-hidden="true" />
            <span>Mostrar todos</span>
          </button>
        </div>
      )}

      {/* Status acessível de resultados filtrados */}
      <p className="sr-only" aria-live="polite">
        Exibindo {filteredRows.length} de {rows.length} clubes em {divisionName}.
      </p>

      {/* Tabela Principal com Barras Laterais Coloridas nas Duas Bordas */}
      {filteredRows.length === 0 ? (
        <div className="px-5 py-12 text-center">
          <p className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Nenhum clube encontrado com os filtros aplicados
          </p>
          {(searchQuery || effectiveZoneId) && (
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
          )}
        </div>
      ) : (
        <RecentFormTooltipProvider>
          <div
            role="region"
            tabIndex={0}
            aria-label={`Classificação completa de ${divisionName}`}
            className="overflow-x-auto scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border/80 bg-background/65 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <th scope="col" className="w-20 py-3 pl-4 pr-2 text-center">
                  <abbr title="Posição" className="no-underline">
                    Pos
                  </abbr>
                </th>
                <th scope="col" className="py-3 pl-2 pr-3">
                  Clube
                </th>
                <th scope="col" className="w-14 px-2 py-3 text-center text-primary">
                  <abbr title="Pontos" className="no-underline">
                    PTS
                  </abbr>
                </th>
                <th scope="col" className="w-11 px-2 py-3 text-center">
                  <abbr title="Jogos" className="no-underline">
                    J
                  </abbr>
                </th>
                <th scope="col" className="w-11 px-2 py-3 text-center">
                  <abbr title="Vitórias" className="no-underline">
                    V
                  </abbr>
                </th>
                <th scope="col" className="w-11 px-2 py-3 text-center">
                  <abbr title="Empates" className="no-underline">
                    E
                  </abbr>
                </th>
                <th scope="col" className="w-11 px-2 py-3 text-center">
                  <abbr title="Derrotas" className="no-underline">
                    D
                  </abbr>
                </th>
                <th scope="col" className="w-11 px-2 py-3 text-center">
                  <abbr title="Gols Pró" className="no-underline">
                    GP
                  </abbr>
                </th>
                <th scope="col" className="w-11 px-2 py-3 text-center">
                  <abbr title="Gols Contra" className="no-underline">
                    GC
                  </abbr>
                </th>
                <th scope="col" className="w-12 px-2 py-3 text-center">
                  <abbr title="Saldo de Gols" className="no-underline">
                    SG
                  </abbr>
                </th>
                <th scope="col" className="w-14 px-2 py-3 text-center">
                  <abbr title="Aproveitamento" className="no-underline">
                    %
                  </abbr>
                </th>
                <th scope="col" className="w-32 px-2 py-3 text-center">
                  Últ. 5
                </th>
                <th scope="col" className="w-28 py-3 pl-2 pr-4 text-right">
                  Competição
                </th>
              </tr>
            </thead>

            <tbody className="tabular-nums">
              {filteredRows.map((entry, idx) => {
                const { row, displayPosition, zone } = entry;
                const club = row.club;
                const isUserClub = userClubId === club.id;
                const isSelectedClub = selectedClubId === club.id;
                const safeLogo = getSafeImageUrl(club.logoUrl);
                const zoneClasses = zone ? ZONE_TONE_CLASSES[zone.tone] : null;
                const prevZoneId =
                  idx > 0 ? (filteredRows[idx - 1]?.zone?.id ?? null) : null;
                const isZoneBoundary =
                  idx > 0 &&
                  !normalizedQuery &&
                  !effectiveZoneId &&
                  prevZoneId !== (zone?.id ?? null);

                return (
                  <tr
                    key={club.id}
                    className={cn(
                      "relative border-b border-border/50 transition-colors hover:bg-card/75",
                      isZoneBoundary && "border-t-2 border-t-border",
                      zoneClasses && !isUserClub && zoneClasses.softRowTintClass,
                      isUserClub && "bg-primary/12 hover:bg-primary/16",
                      isSelectedClub && "bg-primary/18",
                    )}
                  >
                    {/* Lateral Esquerda: Faixa Vertical Colorida + Posição + Variação */}
                    <td className="relative py-3 pl-4 pr-2 text-center">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute inset-y-0.5 left-0 w-1.5 rounded-r-sm transition-opacity",
                          zoneClasses
                            ? cn(zoneClasses.barClass, zoneClasses.glowClass)
                            : "bg-border/40",
                        )}
                      />
                      <div className="flex items-center justify-center gap-1.5">
                        <span
                          className={cn(
                            "inline-flex min-w-6 items-center justify-center gap-0.5 rounded-sm px-1 py-0.5 font-heading text-xs font-black",
                            displayPosition === 1 && hasSeasonStarted
                              ? "bg-quaternary/18 text-quaternary"
                              : zoneClasses
                                ? zoneClasses.rankTextClass
                                : "text-muted-foreground",
                          )}
                        >
                          {displayPosition === 1 && hasSeasonStarted && (
                            <Crown
                              className="size-3 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span>{displayPosition}</span>
                        </span>

                        {scope === "overall" && hasSeasonStarted && (
                          <span
                            className="inline-flex w-5 items-center justify-center font-mono text-[10px] font-bold"
                            title={
                              row.positionDelta > 0
                                ? `Subiu ${row.positionDelta} posição(ões)`
                                : row.positionDelta < 0
                                  ? `Caiu ${Math.abs(row.positionDelta)} posição(ões)`
                                  : "Manteve a posição"
                            }
                          >
                            {row.positionDelta > 0 ? (
                              <>
                                <ArrowUp
                                  className="size-3 text-primary"
                                  aria-hidden="true"
                                />
                                <span className="sr-only">
                                  Subiu {row.positionDelta}
                                </span>
                              </>
                            ) : row.positionDelta < 0 ? (
                              <>
                                <ArrowDown
                                  className="size-3 text-tertiary"
                                  aria-hidden="true"
                                />
                                <span className="sr-only">
                                  Caiu {Math.abs(row.positionDelta)}
                                </span>
                              </>
                            ) : (
                              <>
                                <Minus
                                  className="size-2.5 text-muted-foreground"
                                  aria-hidden="true"
                                />
                                <span className="sr-only">Sem variação</span>
                              </>
                            )}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Clube + Técnico + OVR */}
                    <td className="py-3 pl-2 pr-3">
                      <button
                        type="button"
                        aria-label={`Abrir raio-X de ${club.name}`}
                        aria-haspopup="dialog"
                        aria-expanded={isSelectedClub}
                        onClick={() => onInspectClub(row)}
                        className="group/club flex w-full cursor-pointer items-center gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Avatar className="size-8 shrink-0 rounded-lg border border-border/80 bg-background shadow-xs">
                          {safeLogo && (
                            <AvatarImage
                              src={safeLogo}
                              alt={`Escudo de ${club.name}`}
                              className="object-contain p-0.5"
                            />
                          )}
                          <AvatarFallback className="rounded-lg bg-card font-heading text-[10px] font-black text-primary">
                            {club.abbreviation}
                          </AvatarFallback>
                        </Avatar>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-heading text-xs font-black uppercase tracking-wide text-foreground transition-colors group-hover/club:text-primary">
                              {club.name}
                            </span>

                            {isUserClub && (
                              <span className="shrink-0 rounded-sm border border-primary/50 bg-primary/18 px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                                Você
                              </span>
                            )}
                          </div>

                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                            {club.managerName ? (
                              <span className="truncate font-sans">
                                {club.managerName}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary">
                                {club.isEconomyFrozen && (
                                  <Snowflake
                                    className="size-3"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>Vago</span>
                              </span>
                            )}
                            {!isLiveDraftPending && club.averageOvr !== null && (
                              <span className="font-mono text-[10px] text-muted-foreground">
                                • OVR {club.averageOvr.toFixed(1)}
                              </span>
                            )}
                          </div>
                        </div>

                        <ChevronRight
                          className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover/club:translate-x-0.5 group-hover/club:text-primary motion-reduce:transition-none motion-reduce:group-hover/club:translate-x-0"
                          aria-hidden="true"
                        />
                      </button>
                    </td>

                    {/* PTS */}
                    <td className="px-2 py-3 text-center">
                      <span className="font-heading text-sm font-black text-primary">
                        {entry.points}
                      </span>
                    </td>

                    {/* J, V, E, D */}
                    <td className="px-2 py-3 text-center font-mono text-foreground/90">
                      {entry.played}
                    </td>
                    <td className="px-2 py-3 text-center font-mono text-foreground/90">
                      {entry.wins}
                    </td>
                    <td className="px-2 py-3 text-center font-mono text-muted-foreground">
                      {entry.draws}
                    </td>
                    <td className="px-2 py-3 text-center font-mono text-muted-foreground">
                      {entry.losses}
                    </td>

                    {/* GP, GC, SG */}
                    <td className="px-2 py-3 text-center font-mono text-muted-foreground">
                      {entry.goalsFor}
                    </td>
                    <td className="px-2 py-3 text-center font-mono text-muted-foreground">
                      {entry.goalsAgainst}
                    </td>
                    <td className="px-2 py-3 text-center font-mono font-bold">
                      <span
                        className={cn(
                          entry.goalDifference > 0
                            ? "text-primary"
                            : entry.goalDifference < 0
                              ? "text-tertiary"
                              : "text-muted-foreground",
                        )}
                      >
                        {entry.goalDifference > 0
                          ? `+${entry.goalDifference}`
                          : entry.goalDifference}
                      </span>
                    </td>

                    {/* Aproveitamento % */}
                    <td className="px-2 py-3 text-center font-mono text-[11px] text-muted-foreground">
                      {entry.winRate !== null ? `${entry.winRate}%` : "—"}
                    </td>

                    {/* Últimos 5 Jogos (com tooltip do resultado de cada partida) */}
                    <td className="px-2 py-3 text-center">
                      <RecentFormBadges
                        matches={entry.recentMatches}
                        size="md"
                        align="center"
                      />
                    </td>

                    {/* Lateral Direita: Badge da Competição + Faixa Vertical Colorida na Borda Direita */}
                    <td className="relative py-3 pl-2 pr-4 text-right">
                      {zone && zoneClasses ? (
                        <span
                          title={`${zone.label} — ${zone.description}`}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-heading text-[9px] font-black uppercase tracking-widest",
                            zoneClasses.badgeClass,
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-1.5 rounded-full",
                              zoneClasses.dotClass,
                            )}
                          />
                          <span>{zone.shortLabel}</span>
                        </span>
                      ) : (
                        <span className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                          —
                        </span>
                      )}

                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute inset-y-0.5 right-0 w-1.5 rounded-l-sm transition-opacity",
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
        </RecentFormTooltipProvider>
      )}

      {/* Rodapé com Legenda Interativa das Zonas de Classificação */}
      {zones.length > 0 && (
        <div className="border-t border-border/75 bg-card/45 px-5 py-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Zonas de Classificação para Competições (clique para filtrar)
            </span>
            <span className="font-sans text-[11px] text-muted-foreground">
              As faixas nas laterais esquerda e direita indicam o destino de cada
              posição
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {zones.map((zone) => {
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
                        {formatPositionRange(zone.fromPosition, zone.toPosition)}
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
                    <p className="mt-1 truncate font-heading text-xs font-bold uppercase tracking-wide text-foreground">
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
