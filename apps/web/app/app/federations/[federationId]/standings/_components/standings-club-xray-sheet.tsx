"use client";

import Link from "next/link";
import {
  ArrowRight,
  Flame,
  Home,
  Plane,
  Shield,
  Sparkles,
  Trophy,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/ui/sheet";
import { cn } from "@repo/ui/lib/utils";
import { getPlayerPositionStyle, getRatingTextColor } from "../../../../../../lib/utils";
import { getSafeImageUrl } from "../../../../../../lib/formatters";
import {
  ZONE_TONE_CLASSES,
  type CompetitionZone,
  type DivisionIndividualRankings,
  type EnrichedClubStandingRow,
  type StandingNavKey,
} from "./standings-engine";

interface StandingsClubXraySheetProps {
  row: EnrichedClubStandingRow | null;
  allRows: readonly EnrichedClubStandingRow[];
  zones: readonly CompetitionZone[];
  rankings: DivisionIndividualRankings;
  isUserClub: boolean;
  onClose: () => void;
  buildRankingHref: (target: StandingNavKey) => string;
}

export function StandingsClubXraySheet({
  row,
  allRows,
  zones,
  rankings,
  isUserClub,
  onClose,
  buildRankingHref,
}: StandingsClubXraySheetProps) {
  if (!row) {
    return (
      <Sheet open={false} onOpenChange={(open) => !open && onClose()}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetTitle className="sr-only">Detalhes do clube</SheetTitle>
        </SheetContent>
      </Sheet>
    );
  }

  const club = row.club;
  const safeLogo = getSafeImageUrl(club.logoUrl);
  const zoneClasses = row.zone ? ZONE_TONE_CLASSES[row.zone.tone] : null;
  const leaderPoints = allRows[0]?.points ?? row.points;
  const isTiedAtTop = allRows.length > 1 && allRows[1]?.points === row.points;
  const pointsToLeader = Math.max(0, leaderPoints - row.points);

  const primaryZone = zones.find(
    (z) => z.kind === "primary_cup" || z.kind === "promotion",
  );
  const relegationZone = zones.find((z) => z.kind === "relegation");

  const primaryCutoffRow = primaryZone
    ? allRows[primaryZone.toPosition - 1]
    : null;
  const relegationCutoffRow = relegationZone
    ? allRows[relegationZone.fromPosition - 1]
    : null;

  const clubTopScorer =
    rankings.topScorers.find((player) => player.clubId === club.id) ?? null;
  const clubTopAssister =
    rankings.topAssists.find((player) => player.clubId === club.id) ?? null;
  const clubGoalkeeper =
    rankings.topGoalkeepers.find((player) => player.clubId === club.id) ?? null;

  const goalsForPerMatch =
    row.played > 0 ? (row.goalsFor / row.played).toFixed(2) : "0.00";
  const goalsAgainstPerMatch =
    row.played > 0 ? (row.goalsAgainst / row.played).toFixed(2) : "0.00";

  return (
    <Sheet open={Boolean(row)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-y-auto border-l border-border bg-bento-card p-0 scrollbar-thin sm:max-w-md"
      >
        {/* Faixa de cor da zona no topo do Raio-X */}
        <div
          aria-hidden="true"
          className={cn(
            "h-1.5 w-full shrink-0",
            zoneClasses ? zoneClasses.barClass : "bg-border",
          )}
        />

        <SheetHeader className="border-b border-border/75 bg-card/60 px-5 py-4 text-left">
          <div className="flex items-center gap-3.5 pr-6">
            <Avatar className="size-14 shrink-0 rounded-xl border border-border/80 bg-background">
              {safeLogo && (
                <AvatarImage
                  src={safeLogo}
                  alt={`Escudo de ${club.name}`}
                  className="object-contain p-1"
                />
              )}
              <AvatarFallback className="rounded-xl bg-primary/15 font-heading text-sm font-black text-primary">
                {club.abbreviation}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  {row.position}º lugar • {club.divisionName}
                </span>
                {isUserClub && (
                  <span className="rounded-sm border border-primary/50 bg-primary/15 px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                    Seu Clube
                  </span>
                )}
              </div>
              <SheetTitle className="truncate font-heading text-xl font-black uppercase tracking-tight text-foreground">
                {club.name}
              </SheetTitle>
              <SheetDescription className="truncate font-sans text-xs text-muted-foreground">
                Técnico: {club.managerName ?? "Vago (Clube sem comando)"}
              </SheetDescription>
            </div>
          </div>

          {row.zone && zoneClasses && (
            <div
              className={cn(
                "mt-3 flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs",
                zoneClasses.legendBorderClass,
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "mt-1 size-2 shrink-0 rounded-full",
                  zoneClasses.dotClass,
                )}
              />
              <div>
                <p
                  className={cn(
                    "font-heading text-[10px] font-black uppercase tracking-widest",
                    zoneClasses.rankTextClass,
                  )}
                >
                  {row.zone.label}
                </p>
                <p className="mt-0.5 font-sans text-[11px] leading-snug text-foreground/85">
                  {row.zone.description}
                </p>
              </div>
            </div>
          )}
        </SheetHeader>

        <div className="flex flex-col gap-5 p-5 tabular-nums">
          {/* Resumo Geral + Distâncias */}
          <dl className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-border/70 bg-background/70 p-3 text-center">
              <dt className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                Pontos
              </dt>
              <dd className="mt-1">
                <span className="block font-heading text-2xl font-black text-primary">
                  {row.points}
                </span>
                <span className="block font-mono text-[10px] text-muted-foreground">
                  {row.winRate !== null ? `${row.winRate}% aprov.` : "—"}
                </span>
              </dd>
            </div>

            <div className="rounded-xl border border-border/70 bg-background/70 p-3 text-center">
              <dt className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                Média GP
              </dt>
              <dd className="mt-1">
                <span className="block font-heading text-2xl font-black text-foreground">
                  {goalsForPerMatch}
                </span>
                <span className="block font-mono text-[10px] text-muted-foreground">
                  {row.goalsFor} gols
                </span>
              </dd>
            </div>

            <div className="rounded-xl border border-border/70 bg-background/70 p-3 text-center">
              <dt className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                Média GC
              </dt>
              <dd className="mt-1">
                <span className="block font-heading text-2xl font-black text-foreground">
                  {goalsAgainstPerMatch}
                </span>
                <span className="block font-mono text-[10px] text-muted-foreground">
                  {row.goalsAgainst} sofr.
                </span>
              </dd>
            </div>
          </dl>

          {/* Distâncias Táticas na Tabela */}
          {row.played > 0 && (
            <div className="space-y-2 rounded-xl border border-border/75 bg-card/50 p-3.5">
              <div className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <Trophy className="size-3.5 text-quaternary" aria-hidden="true" />
                <span>Cenário na Tabela</span>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-muted-foreground">
                    Distância para o líder
                  </span>
                  <span className="font-heading font-bold text-foreground">
                    {row.position === 1
                      ? isTiedAtTop
                        ? "Líder nos critérios"
                        : "Líder isolado"
                      : pointsToLeader === 0
                        ? "Empatado nos critérios"
                        : `${pointsToLeader} pt${pointsToLeader === 1 ? "" : "s"}`}
                  </span>
                </div>

                {primaryZone && primaryCutoffRow && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-sans text-muted-foreground">
                      Corte {primaryZone.shortLabel} ({primaryZone.toPosition}º)
                    </span>
                    <span
                      className={cn(
                        "font-heading font-bold",
                        row.position <= primaryZone.toPosition
                          ? "text-primary"
                          : "text-secondary",
                      )}
                    >
                      {row.position <= primaryZone.toPosition
                        ? "Dentro da zona"
                        : primaryCutoffRow.points - row.points <= 0
                          ? "Nos critérios"
                          : `A ${primaryCutoffRow.points - row.points} pt${primaryCutoffRow.points - row.points === 1 ? "" : "s"}`}
                    </span>
                  </div>
                )}

                {relegationZone && relegationCutoffRow && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-sans text-muted-foreground">
                      Margem sobre {relegationZone.shortLabel}
                    </span>
                    <span
                      className={cn(
                        "font-heading font-bold",
                        row.position >= relegationZone.fromPosition
                          ? "text-tertiary"
                          : row.points - relegationCutoffRow.points === 0
                            ? "text-quaternary"
                            : "text-primary",
                      )}
                    >
                      {row.position >= relegationZone.fromPosition
                        ? "Na zona de descenso"
                        : row.points - relegationCutoffRow.points === 0
                          ? "0 pts (nos critérios)"
                          : `+${row.points - relegationCutoffRow.points} pt${row.points - relegationCutoffRow.points === 1 ? "" : "s"}`}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mandante vs Visitante */}
          <div className="space-y-2.5">
            <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Desempenho Mandante vs Visitante
            </h3>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-border/70 bg-background/65 p-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-wider text-primary">
                    <Home className="size-3" aria-hidden="true" />
                    <span>Mandante</span>
                  </span>
                  <span className="font-heading text-sm font-black text-foreground">
                    {row.home.points} pts
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-xs text-muted-foreground">
                  {row.home.wins}V {row.home.draws}E {row.home.losses}D
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  Gols: {row.home.goalsFor}:{row.home.goalsAgainst} (
                  {row.home.goalDifference >= 0
                    ? `+${row.home.goalDifference}`
                    : row.home.goalDifference}
                  )
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-background/65 p-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary">
                    <Plane className="size-3" aria-hidden="true" />
                    <span>Visitante</span>
                  </span>
                  <span className="font-heading text-sm font-black text-foreground">
                    {row.away.points} pts
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-xs text-muted-foreground">
                  {row.away.wins}V {row.away.draws}E {row.away.losses}D
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  Gols: {row.away.goalsFor}:{row.away.goalsAgainst} (
                  {row.away.goalDifference >= 0
                    ? `+${row.away.goalDifference}`
                    : row.away.goalDifference}
                  )
                </p>
              </div>
            </div>
          </div>

          {/* Destaques Individuais do Clube */}
          {rankings.hasSeasonStarted && (
            <div className="space-y-2.5">
              <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Líderes do Clube na Divisão
              </h3>

              <div className="space-y-2">
                {clubTopScorer && (
                  <Link
                    href={buildRankingHref("scorers")}
                    onClick={onClose}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/65 p-3 transition-colors hover:border-quaternary/50 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Flame
                        className="size-4 shrink-0 text-quaternary"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                          Artilheiro
                        </p>
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-heading text-xs font-bold uppercase text-foreground">
                            {clubTopScorer.name}
                          </span>
                          <span
                            className={cn(
                              "rounded-xs border px-1 font-mono text-[9px] font-bold",
                              getPlayerPositionStyle(clubTopScorer.position).bg,
                              getPlayerPositionStyle(clubTopScorer.position).border,
                              getPlayerPositionStyle(clubTopScorer.position).text,
                            )}
                          >
                            {clubTopScorer.position}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-heading text-sm font-black text-quaternary">
                        {clubTopScorer.goals} gols
                      </span>
                      <ArrowRight
                        className="size-3.5 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                )}

                {clubTopAssister && (
                  <Link
                    href={buildRankingHref("assists")}
                    onClick={onClose}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/65 p-3 transition-colors hover:border-secondary/50 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Sparkles
                        className="size-4 shrink-0 text-secondary"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                          Garçom
                        </p>
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-heading text-xs font-bold uppercase text-foreground">
                            {clubTopAssister.name}
                          </span>
                          <span
                            className={cn(
                              "font-mono text-[10px] font-bold",
                              getRatingTextColor(clubTopAssister.overall),
                            )}
                          >
                            {clubTopAssister.overall}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-heading text-sm font-black text-secondary">
                        {clubTopAssister.assists} assist.
                      </span>
                      <ArrowRight
                        className="size-3.5 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                )}

                {clubGoalkeeper && (
                  <Link
                    href={buildRankingHref("goalkeepers")}
                    onClick={onClose}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/65 p-3 transition-colors hover:border-pos-goalkeeper/50 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Shield
                        className="size-4 shrink-0 text-pos-goalkeeper"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                          Goleiro Titular
                        </p>
                        <span className="truncate font-heading text-xs font-bold uppercase text-foreground">
                          {clubGoalkeeper.name}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-heading text-sm font-black text-pos-goalkeeper">
                        {clubGoalkeeper.cleanSheets} sem sofrer
                      </span>
                      <ArrowRight
                        className="size-3.5 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* Disciplina do Clube */}
          <div className="flex items-center justify-between rounded-xl border border-border/70 bg-background/60 px-3.5 py-2.5 text-xs">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Disciplina na Temporada
            </span>
            <div className="flex items-center gap-3 font-mono font-bold">
              <span className="text-quaternary" title="Cartões amarelos">
                {row.yellowCards} CA
              </span>
              <span className="text-tertiary" title="Cartões vermelhos">
                {row.redCards} CV
              </span>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
