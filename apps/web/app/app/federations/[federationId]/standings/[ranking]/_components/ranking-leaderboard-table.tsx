"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Crown, Search, ShieldCheck, X } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getPositionCategory,
  getRatingTextColor,
} from "../../../../../../../lib/utils";
import { getSafeImageUrl } from "../../../../_components/federation-types";
import type {
  ClubFairPlayEntry,
  PlayerRankingEntry,
  StandingRankingSlug,
} from "../../_components/standings-engine";

interface RankingLeaderboardTableProps {
  ranking: StandingRankingSlug;
  divisionName: string;
  players: readonly PlayerRankingEntry[];
  fairPlayClubs: readonly ClubFairPlayEntry[];
  disciplineMode: "players" | "clubs";
  onChangeDisciplineMode: (mode: "players" | "clubs") => void;
  userClubId: string | null;
}

type PositionFilter = "ALL" | "FWD" | "MID" | "DEF" | "GK";

const POSITION_FILTERS: ReadonlyArray<{ key: PositionFilter; label: string }> = [
  { key: "ALL", label: "Todas" },
  { key: "FWD", label: "ATA" },
  { key: "MID", label: "MEI" },
  { key: "DEF", label: "DEF" },
  { key: "GK", label: "GOL" },
];

function getPodiumBarClass(rank: number, isFairPlayClub = false): string {
  if (isFairPlayClub) {
    if (rank === 1) return "bg-primary";
    if (rank === 2) return "bg-secondary";
    if (rank === 3) return "bg-serie-4";
    return "bg-border/35";
  }
  if (rank === 1) return "bg-quaternary";
  if (rank === 2) return "bg-serie-4";
  if (rank === 3) return "bg-serie-5";
  return "bg-border/35";
}

function getPodiumRankTextClass(rank: number, isFairPlayClub = false): string {
  if (isFairPlayClub) {
    if (rank === 1) return "bg-primary/18 text-primary";
    if (rank === 2) return "bg-secondary/18 text-secondary";
    if (rank === 3) return "bg-serie-4/18 text-serie-4";
    return "text-muted-foreground";
  }
  if (rank === 1) return "bg-quaternary/18 text-quaternary";
  if (rank === 2) return "bg-serie-4/18 text-serie-4";
  if (rank === 3) return "bg-serie-5/18 text-serie-5";
  return "text-muted-foreground";
}

export function RankingLeaderboardTable({
  ranking,
  divisionName,
  players,
  fairPlayClubs,
  disciplineMode,
  onChangeDisciplineMode,
  userClubId,
}: RankingLeaderboardTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [positionFilter, setPositionFilter] = useState<PositionFilter>("ALL");
  const [onlyUserClub, setOnlyUserClub] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isClubDisciplineView =
    ranking === "discipline" && disciplineMode === "clubs";
  const showPositionFilters =
    ranking !== "goalkeepers" && !isClubDisciplineView;

  const hasUserClubInDivision = useMemo(() => {
    if (!userClubId) return false;
    return (
      players.some((player) => player.clubId === userClubId) ||
      fairPlayClubs.some((club) => club.clubId === userClubId)
    );
  }, [userClubId, players, fairPlayClubs]);

  const effectiveOnlyUserClub = onlyUserClub && hasUserClubInDivision;

  const filteredPlayers = useMemo(() => {
    return players
      .map((player, index) => ({ player, rank: index + 1 }))
      .filter(({ player }) => {
        if (effectiveOnlyUserClub && userClubId && player.clubId !== userClubId) {
          return false;
        }
        if (
          showPositionFilters &&
          positionFilter !== "ALL" &&
          getPositionCategory(player.position) !== positionFilter
        ) {
          return false;
        }
        if (!normalizedQuery) return true;
        return (
          player.name.toLowerCase().includes(normalizedQuery) ||
          player.clubName.toLowerCase().includes(normalizedQuery) ||
          player.clubAbbreviation.toLowerCase().includes(normalizedQuery)
        );
      });
  }, [
    players,
    effectiveOnlyUserClub,
    userClubId,
    showPositionFilters,
    positionFilter,
    normalizedQuery,
  ]);

  const filteredClubs = useMemo(() => {
    return fairPlayClubs
      .map((club, index) => ({ club, rank: index + 1 }))
      .filter(({ club }) => {
        if (effectiveOnlyUserClub && userClubId && club.clubId !== userClubId) {
          return false;
        }
        if (!normalizedQuery) return true;
        return (
          club.clubName.toLowerCase().includes(normalizedQuery) ||
          club.clubAbbreviation.toLowerCase().includes(normalizedQuery) ||
          (club.managerName?.toLowerCase().includes(normalizedQuery) ?? false)
        );
      });
  }, [fairPlayClubs, effectiveOnlyUserClub, userClubId, normalizedQuery]);

  const hasActiveFilters =
    Boolean(normalizedQuery) ||
    effectiveOnlyUserClub ||
    (showPositionFilters && positionFilter !== "ALL");

  const clearAllFilters = () => {
    setSearchQuery("");
    setPositionFilter("ALL");
    setOnlyUserClub(false);
  };

  return (
    <section
      aria-label={`Ranking detalhado de ${divisionName}`}
      className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl"
    >
      <h2 className="sr-only">Tabela completa de {divisionName}</h2>
      <p className="sr-only" aria-live="polite">
        {isClubDisciplineView
          ? `Exibindo ${filteredClubs.length} de ${fairPlayClubs.length} clubes.`
          : `Exibindo ${filteredPlayers.length} de ${players.length} atletas.`}
      </p>
      {/* Controles de Filtro */}
      <div className="flex flex-col gap-3 border-b border-border/75 bg-card/55 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {ranking === "discipline" && (
            <div
              role="group"
              aria-label="Alternar visão de disciplina"
              className="inline-flex items-center rounded-lg border border-border/80 bg-background/75 p-0.5"
            >
              <button
                type="button"
                aria-pressed={disciplineMode === "players"}
                onClick={() => onChangeDisciplineMode("players")}
                className={cn(
                  "cursor-pointer rounded-md px-3 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  disciplineMode === "players"
                    ? "bg-tertiary/20 text-tertiary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Cartões por Atleta
              </button>
              <button
                type="button"
                aria-pressed={disciplineMode === "clubs"}
                onClick={() => onChangeDisciplineMode("clubs")}
                className={cn(
                  "cursor-pointer rounded-md px-3 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  disciplineMode === "clubs"
                    ? "bg-primary/20 text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Fair Play de Clubes
              </button>
            </div>
          )}

          {showPositionFilters && (
            <div
              role="group"
              aria-label="Filtrar por posição"
              className="inline-flex flex-wrap items-center rounded-lg border border-border/80 bg-background/75 p-0.5"
            >
              {POSITION_FILTERS.filter(
                (item) =>
                  item.key !== "GK" ||
                  ranking === "ratings" ||
                  ranking === "discipline",
              ).map((option) => {
                const isSelected = positionFilter === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setPositionFilter(option.key)}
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
          )}

          {hasUserClubInDivision && (
            <button
              type="button"
              aria-pressed={effectiveOnlyUserClub}
              onClick={() => setOnlyUserClub((prev) => !prev)}
              className={cn(
                "cursor-pointer rounded-lg border px-2.5 py-1.5 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                effectiveOnlyUserClub
                  ? "border-primary/60 bg-primary/15 text-primary"
                  : "border-border/80 bg-background/70 text-muted-foreground hover:text-foreground",
              )}
            >
              Apenas Meu Clube
            </button>
          )}
        </div>

        {/* Busca */}
        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={
              isClubDisciplineView
                ? "Buscar clube ou técnico..."
                : "Buscar jogador ou clube..."
            }
            aria-label="Buscar na classificação"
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

      {/* Tabela Fair Play de Clubes */}
      {isClubDisciplineView ? (
        filteredClubs.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Nenhum clube encontrado com os filtros atuais.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-primary/45 bg-primary/12 px-3 py-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Limpar filtros
              </button>
            )}
          </div>
        ) : (
          <div
            role="region"
            tabIndex={0}
            aria-label={`Ranking Fair Play de clubes de ${divisionName}`}
            className="overflow-x-auto scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border/80 bg-background/65 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <th scope="col" className="w-16 py-3 pl-4 pr-2 text-center">
                    Pos
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Clube
                  </th>
                  <th scope="col" className="px-3 py-3 text-center">
                    J
                  </th>
                  <th scope="col" className="px-3 py-3 text-center text-quaternary">
                    Amarelos
                  </th>
                  <th scope="col" className="px-3 py-3 text-center text-tertiary">
                    Vermelhos
                  </th>
                  <th scope="col" className="px-3 py-3 text-center">
                    Cart./J
                  </th>
                  <th scope="col" className="px-3 py-3 text-center">
                    Pts Infraç.
                  </th>
                  <th scope="col" className="py-3 pl-3 pr-5 text-right text-primary">
                    Fair Play
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50 tabular-nums">
                {filteredClubs.map(({ club, rank }) => {
                  const safeLogo = getSafeImageUrl(club.clubLogoUrl);
                  const isUser = userClubId === club.clubId;
                  const isHighRisk = rank >= Math.max(4, fairPlayClubs.length - 1);
                  const lateralBar = isHighRisk
                    ? "bg-tertiary"
                    : getPodiumBarClass(rank, true);

                  return (
                    <tr
                      key={club.clubId}
                      className={cn(
                        "transition-colors hover:bg-card/65",
                        isUser && "bg-primary/10",
                      )}
                    >
                      <td className="relative py-3 pl-4 pr-2 text-center">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute inset-y-0.5 left-0 w-1.5 rounded-r-sm",
                            lateralBar,
                          )}
                        />
                        <span
                          className={cn(
                            "inline-flex size-6 items-center justify-center rounded-sm font-heading text-xs font-black",
                            getPodiumRankTextClass(rank, true),
                          )}
                        >
                          {rank}
                        </span>
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-8 shrink-0 rounded-lg border border-border/80 bg-background">
                            {safeLogo && (
                              <AvatarImage
                                src={safeLogo}
                                alt={`Escudo de ${club.clubName}`}
                                className="object-contain p-0.5"
                              />
                            )}
                            <AvatarFallback className="rounded-lg bg-card font-heading text-[10px] font-black text-primary">
                              {club.clubAbbreviation}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-heading font-bold uppercase text-foreground">
                                {club.clubName}
                              </span>
                              {isUser && (
                                <span className="rounded-sm border border-primary/45 bg-primary/15 px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                                  Você
                                </span>
                              )}
                            </div>
                            <p className="truncate font-sans text-[11px] text-muted-foreground">
                              {club.managerName ?? "Clube vago"} •{" "}
                              {club.positionInLeague}º na competição
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 text-center font-mono text-muted-foreground">
                        {club.played}
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-bold text-quaternary">
                        {club.yellowCards}
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-bold text-tertiary">
                        {club.redCards}
                      </td>
                      <td className="px-3 py-3 text-center font-mono text-muted-foreground">
                        {club.cardsPerMatch.toFixed(2)}
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-bold text-foreground">
                        {club.disciplinePoints}
                      </td>
                      <td className="relative py-3 pl-3 pr-5 text-right">
                        <span className="inline-flex items-center gap-1 font-heading text-sm font-black text-primary">
                          {rank === 1 && (
                            <ShieldCheck className="size-3.5" aria-hidden="true" />
                          )}
                          <span>{club.fairPlayScore.toFixed(1)}</span>
                        </span>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute inset-y-0.5 right-0 w-1.5 rounded-l-sm",
                            lateralBar,
                          )}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : filteredPlayers.length === 0 ? (
        <div className="px-5 py-12 text-center">
          <p className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Nenhum atleta encontrado com os filtros aplicados.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-primary/45 bg-primary/12 px-3 py-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Limpar filtros
            </button>
          )}
        </div>
      ) : (
        <div
          role="region"
          tabIndex={0}
          aria-label={`Ranking individual de ${divisionName}`}
          className="overflow-x-auto scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border/80 bg-background/65 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <th scope="col" className="w-16 py-3 pl-4 pr-2 text-center">
                  Pos
                </th>
                <th scope="col" className="px-3 py-3">
                  Jogador
                </th>
                <th scope="col" className="px-3 py-3">
                  Clube
                </th>
                <th scope="col" className="px-2 py-3 text-center">
                  J
                </th>

                {ranking === "scorers" && (
                  <>
                    <th scope="col" className="px-2 py-3 text-center text-quaternary">
                      Gols
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      G/J
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      Pên.
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      Falta
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      Assist.
                    </th>
                    <th scope="col" className="py-3 pl-2 pr-5 text-right text-primary">
                      G+A
                    </th>
                  </>
                )}

                {ranking === "assists" && (
                  <>
                    <th scope="col" className="px-2 py-3 text-center text-secondary">
                      Assist.
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      A/J
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      Passes-Chave/J
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      Gols
                    </th>
                    <th scope="col" className="py-3 pl-2 pr-5 text-right text-primary">
                      G+A
                    </th>
                  </>
                )}

                {ranking === "goalkeepers" && (
                  <>
                    <th
                      scope="col"
                      className="px-2 py-3 text-center text-pos-goalkeeper"
                    >
                      Sem Sofrer
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      Gols Sofr.
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      GS/J
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      Defesas
                    </th>
                    <th scope="col" className="py-3 pl-2 pr-5 text-right">
                      Pên. Def.
                    </th>
                  </>
                )}

                {ranking === "ratings" && (
                  <>
                    <th scope="col" className="px-2 py-3 text-center text-serie-1">
                      Nota PES 6
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      MOTM
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      Gols
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      Assist.
                    </th>
                    <th scope="col" className="py-3 pl-2 pr-5 text-right text-primary">
                      G+A
                    </th>
                  </>
                )}

                {ranking === "discipline" && (
                  <>
                    <th scope="col" className="px-2 py-3 text-center text-quaternary">
                      Amarelos
                    </th>
                    <th scope="col" className="px-2 py-3 text-center text-tertiary">
                      Vermelhos
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      Faltas
                    </th>
                    <th scope="col" className="px-2 py-3 text-center">
                      Infraç.
                    </th>
                    <th scope="col" className="py-3 pl-2 pr-5 text-right">
                      Situação
                    </th>
                  </>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-border/50 tabular-nums">
              {filteredPlayers.map(({ player, rank }) => {
                const posStyle = getPlayerPositionStyle(player.position);
                const safeLogo = getSafeImageUrl(player.clubLogoUrl);
                const isUserClubPlayer = userClubId === player.clubId;
                const lateralBar =
                  ranking === "discipline"
                    ? player.isSuspendedNextMatch
                      ? "bg-tertiary"
                      : player.isAtCardRisk
                        ? "bg-quaternary"
                        : "bg-border/35"
                    : getPodiumBarClass(rank);

                return (
                  <tr
                    key={player.id}
                    className={cn(
                      "transition-colors hover:bg-card/65",
                      isUserClubPlayer && "bg-primary/10",
                    )}
                  >
                    <td className="relative py-3 pl-4 pr-2 text-center">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute inset-y-0.5 left-0 w-1.5 rounded-r-sm",
                          lateralBar,
                        )}
                      />
                      <span
                        className={cn(
                          "inline-flex size-6 items-center justify-center gap-0.5 rounded-sm font-heading text-xs font-black",
                          ranking === "discipline"
                            ? "text-muted-foreground"
                            : getPodiumRankTextClass(rank),
                        )}
                      >
                        {rank === 1 && ranking !== "discipline" && (
                          <Crown className="size-3 shrink-0" aria-hidden="true" />
                        )}
                        <span>{rank}</span>
                      </span>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex w-9 shrink-0 items-center justify-center rounded-xs border py-0.5 font-mono text-[10px] font-bold",
                            posStyle.bg,
                            posStyle.border,
                            posStyle.text,
                          )}
                        >
                          {player.position}
                        </span>
                        <span className="truncate font-heading font-bold uppercase text-foreground">
                          {player.name}
                        </span>
                        <span
                          className={cn(
                            "font-mono text-[11px] font-black",
                            getRatingTextColor(player.overall),
                          )}
                        >
                          {player.overall}
                        </span>
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <Avatar className="size-6 shrink-0 rounded-md border border-border/80 bg-background">
                          {safeLogo && (
                            <AvatarImage
                              src={safeLogo}
                              alt={`Escudo de ${player.clubName}`}
                              className="object-contain p-0.5"
                            />
                          )}
                          <AvatarFallback className="rounded-md bg-card font-heading text-[8px] font-black text-primary">
                            {player.clubAbbreviation}
                          </AvatarFallback>
                        </Avatar>
                        <span className="truncate font-sans text-muted-foreground">
                          {player.clubName}
                        </span>
                        {isUserClubPlayer && (
                          <span className="shrink-0 rounded-sm border border-primary/45 bg-primary/15 px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                            Seu Clube
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-2 py-3 text-center font-mono text-muted-foreground">
                      {player.matchesPlayed}
                    </td>

                    {ranking === "scorers" && (
                      <>
                        <td className="px-2 py-3 text-center font-heading text-sm font-black text-quaternary">
                          {player.goals}
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-foreground/90">
                          {player.goalsPerMatch.toFixed(2)}
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-muted-foreground">
                          {player.penalties}
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-muted-foreground">
                          {player.freeKicks}
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-secondary">
                          {player.assists}
                        </td>
                        <td className="relative py-3 pl-2 pr-5 text-right font-heading text-sm font-black text-primary">
                          {player.goalContributions}
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute inset-y-0.5 right-0 w-1.5 rounded-l-sm",
                              lateralBar,
                            )}
                          />
                        </td>
                      </>
                    )}

                    {ranking === "assists" && (
                      <>
                        <td className="px-2 py-3 text-center font-heading text-sm font-black text-secondary">
                          {player.assists}
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-foreground/90">
                          {player.assistsPerMatch.toFixed(2)}
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-muted-foreground">
                          {player.keyPassesPerMatch.toFixed(1)}
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-quaternary">
                          {player.goals}
                        </td>
                        <td className="relative py-3 pl-2 pr-5 text-right font-heading text-sm font-black text-primary">
                          {player.goalContributions}
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute inset-y-0.5 right-0 w-1.5 rounded-l-sm",
                              lateralBar,
                            )}
                          />
                        </td>
                      </>
                    )}

                    {ranking === "goalkeepers" && (
                      <>
                        <td className="px-2 py-3 text-center font-heading text-sm font-black text-pos-goalkeeper">
                          {player.cleanSheets}
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-muted-foreground">
                          {player.goalsConceded}
                        </td>
                        <td className="px-2 py-3 text-center font-mono font-bold text-foreground">
                          {player.goalsConcededPerMatch.toFixed(2)}
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-secondary">
                          {player.saves}
                        </td>
                        <td className="relative py-3 pl-2 pr-5 text-right font-mono font-bold text-primary">
                          {player.penaltiesSaved}
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute inset-y-0.5 right-0 w-1.5 rounded-l-sm",
                              lateralBar,
                            )}
                          />
                        </td>
                      </>
                    )}

                    {ranking === "ratings" && (
                      <>
                        <td className="px-2 py-3 text-center font-heading text-sm font-black text-serie-1">
                          {player.averageRating.toFixed(2)}
                        </td>
                        <td className="px-2 py-3 text-center font-mono font-bold text-quaternary">
                          {player.motmAwards}
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-foreground/90">
                          {player.goals}
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-secondary">
                          {player.assists}
                        </td>
                        <td className="relative py-3 pl-2 pr-5 text-right font-heading text-sm font-black text-primary">
                          {player.goalContributions}
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute inset-y-0.5 right-0 w-1.5 rounded-l-sm",
                              lateralBar,
                            )}
                          />
                        </td>
                      </>
                    )}

                    {ranking === "discipline" && (
                      <>
                        <td className="px-2 py-3 text-center font-mono font-bold text-quaternary">
                          {player.yellowCards}
                        </td>
                        <td className="px-2 py-3 text-center font-mono font-bold text-tertiary">
                          {player.redCards}
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-muted-foreground">
                          {player.foulsCommitted}
                        </td>
                        <td className="px-2 py-3 text-center font-mono font-bold text-foreground">
                          {player.disciplinePoints}
                        </td>
                        <td className="relative py-3 pl-2 pr-5 text-right">
                          {player.isSuspendedNextMatch ? (
                            <span className="inline-flex items-center gap-1 rounded-sm border border-tertiary/50 bg-tertiary/15 px-2 py-0.5 font-heading text-[9px] font-black uppercase tracking-widest text-tertiary">
                              <AlertTriangle
                                className="size-3"
                                aria-hidden="true"
                              />
                              <span>Suspenso</span>
                            </span>
                          ) : player.isAtCardRisk ? (
                            <span className="inline-flex items-center gap-1 rounded-sm border border-quaternary/50 bg-quaternary/15 px-2 py-0.5 font-heading text-[9px] font-black uppercase tracking-widest text-quaternary">
                              <span>Pendurado</span>
                            </span>
                          ) : (
                            <span className="font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              Regular
                            </span>
                          )}
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute inset-y-0.5 right-0 w-1.5 rounded-l-sm",
                              lateralBar,
                            )}
                          />
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
