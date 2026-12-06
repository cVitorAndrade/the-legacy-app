import {
  AlertTriangle,
  Award,
  Crown,
  Flame,
  Scale,
  Shield,
  Sparkles,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../../lib/utils";
import { getSafeImageUrl } from "../../../../_components/federation-types";
import type {
  ClubFairPlayEntry,
  PlayerRankingEntry,
  StandingRankingSlug,
} from "../../_components/standings-engine";

interface RankingPodiumProps {
  ranking: StandingRankingSlug;
  players: readonly PlayerRankingEntry[];
  fairPlayClubs?: readonly ClubFairPlayEntry[];
  disciplineMode?: "players" | "clubs";
  userClubId: string | null;
}

const PODIUM_STYLES = [
  {
    rankLabel: "1º Lugar",
    barClass: "bg-quaternary",
    borderClass: "border-quaternary/45",
    badgeClass: "border-quaternary/50 bg-quaternary/15 text-quaternary",
    valueClass: "text-quaternary",
    glowClass:
      "shadow-[0_0_24px_color-mix(in_srgb,var(--quaternary)_16%,transparent)]",
  },
  {
    rankLabel: "2º Lugar",
    barClass: "bg-serie-4",
    borderClass: "border-serie-4/35",
    badgeClass: "border-serie-4/45 bg-serie-4/15 text-serie-4",
    valueClass: "text-serie-4",
    glowClass: "",
  },
  {
    rankLabel: "3º Lugar",
    barClass: "bg-serie-5",
    borderClass: "border-serie-5/40",
    badgeClass: "border-serie-5/45 bg-serie-5/15 text-serie-5",
    valueClass: "text-serie-5",
    glowClass: "",
  },
] as const;

const DISCIPLINE_ALERT_STYLES = [
  {
    rankLabel: "1º em Infrações",
    barClass: "bg-tertiary",
    borderClass: "border-tertiary/50",
    badgeClass: "border-tertiary/50 bg-tertiary/15 text-tertiary",
    valueClass: "text-tertiary",
    glowClass:
      "shadow-[0_0_24px_color-mix(in_srgb,var(--tertiary)_16%,transparent)]",
  },
  {
    rankLabel: "2º em Infrações",
    barClass: "bg-serie-5",
    borderClass: "border-serie-5/45",
    badgeClass: "border-serie-5/45 bg-serie-5/15 text-serie-5",
    valueClass: "text-serie-5",
    glowClass: "",
  },
  {
    rankLabel: "3º em Infrações",
    barClass: "bg-quaternary",
    borderClass: "border-quaternary/45",
    badgeClass: "border-quaternary/45 bg-quaternary/15 text-quaternary",
    valueClass: "text-quaternary",
    glowClass: "",
  },
] as const;

const FAIR_PLAY_PODIUM_STYLES = [
  {
    rankLabel: "1º Fair Play",
    barClass: "bg-primary",
    borderClass: "border-primary/45",
    badgeClass: "border-primary/50 bg-primary/15 text-primary",
    valueClass: "text-primary",
    glowClass:
      "shadow-[0_0_24px_color-mix(in_srgb,var(--primary)_16%,transparent)]",
  },
  {
    rankLabel: "2º Fair Play",
    barClass: "bg-secondary",
    borderClass: "border-secondary/40",
    badgeClass: "border-secondary/45 bg-secondary/15 text-secondary",
    valueClass: "text-secondary",
    glowClass: "",
  },
  {
    rankLabel: "3º Fair Play",
    barClass: "bg-serie-4",
    borderClass: "border-serie-4/35",
    badgeClass: "border-serie-4/45 bg-serie-4/15 text-serie-4",
    valueClass: "text-serie-4",
    glowClass: "",
  },
] as const;

function getPrimaryMetricForPlayer(
  ranking: StandingRankingSlug,
  player: PlayerRankingEntry,
): { value: string; unit: string; detail: string; Icon: typeof Flame } {
  switch (ranking) {
    case "scorers":
      return {
        value: String(player.goals),
        unit: "gols",
        detail: `${player.goalsPerMatch.toFixed(2)} g/j • ${player.penalties} pen. • ${player.assists} assist.`,
        Icon: Flame,
      };
    case "assists":
      return {
        value: String(player.assists),
        unit: "assist.",
        detail: `${player.goalContributions} G+A • ${player.keyPassesPerMatch} passes-chave/j`,
        Icon: Sparkles,
      };
    case "goalkeepers":
      return {
        value: String(player.cleanSheets),
        unit: "sem sofrer",
        detail: `${player.goalsConceded} GS (${player.goalsConcededPerMatch.toFixed(2)}/j) • ${player.saves} defesas`,
        Icon: Shield,
      };
    case "ratings":
      return {
        value: player.averageRating.toFixed(2),
        unit: "nota PES 6",
        detail: `${player.motmAwards}x MOTM • ${player.goals}G ${player.assists}A`,
        Icon: Award,
      };
    case "discipline":
      return {
        value: String(player.disciplinePoints),
        unit: "pts infraç.",
        detail: `${player.yellowCards} CA • ${player.redCards} CV • ${player.foulsCommitted} faltas`,
        Icon: Scale,
      };
  }
}

export function RankingPodium({
  ranking,
  players,
  fairPlayClubs = [],
  disciplineMode = "players",
  userClubId,
}: RankingPodiumProps) {
  if (ranking === "discipline" && disciplineMode === "clubs") {
    const topClubs = fairPlayClubs.slice(0, 3);
    if (topClubs.length === 0) return null;

    return (
      <section aria-label="Pódio Fair Play de Clubes">
        <h2 className="sr-only">Pódio Fair Play de Clubes</h2>
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
          {topClubs.map((club, index) => {
            const style = FAIR_PLAY_PODIUM_STYLES[index] ?? FAIR_PLAY_PODIUM_STYLES[2];
            const safeLogo = getSafeImageUrl(club.clubLogoUrl);
            const isUser = userClubId === club.clubId;

            return (
              <article
                key={club.clubId}
                className={cn(
                  "relative overflow-hidden rounded-2xl border bg-bento-card p-5 tabular-nums",
                  style.borderClass,
                  style.glowClass,
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn("absolute inset-y-0 left-0 w-1.5", style.barClass)}
                />
                <span
                  aria-hidden="true"
                  className={cn("absolute inset-y-0 right-0 w-1.5", style.barClass)}
                />

                <div className="flex items-center justify-between gap-2 pl-1 pr-1">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-black uppercase tracking-widest",
                      style.badgeClass,
                    )}
                  >
                    {index === 0 && <Crown className="size-3" aria-hidden="true" />}
                    <span>{style.rankLabel}</span>
                  </span>
                  {isUser && (
                    <span className="rounded-sm border border-primary/50 bg-primary/15 px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                      Seu Clube
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 pl-1 pr-1">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar className="size-12 shrink-0 rounded-xl border border-border/80 bg-background">
                      {safeLogo && (
                        <AvatarImage
                          src={safeLogo}
                          alt={`Escudo de ${club.clubName}`}
                          className="object-contain p-1"
                        />
                      )}
                      <AvatarFallback className="rounded-xl bg-card font-heading text-xs font-black text-primary">
                        {club.clubAbbreviation}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <h3 className="truncate font-heading text-base font-black uppercase text-foreground">
                        {club.clubName}
                      </h3>
                      <p className="truncate font-sans text-xs text-muted-foreground">
                        {club.managerName ?? "Clube vago"}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p
                      className={cn(
                        "font-heading text-3xl font-black leading-none",
                        style.valueClass,
                      )}
                    >
                      {club.fairPlayScore.toFixed(1)}
                    </p>
                    <p className="mt-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                      índice
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 pl-1 pr-1 font-mono text-[11px] text-muted-foreground">
                  <span>
                    {club.yellowCards} CA • {club.redCards} CV
                  </span>
                  <span>{club.cardsPerMatch.toFixed(2)} cart./j</span>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    );
  }

  const topThree = players.slice(0, 3);
  if (topThree.length === 0) return null;

  const isDisciplinePlayers =
    ranking === "discipline" && disciplineMode === "players";
  const sectionLabel = isDisciplinePlayers
    ? "Atletas com mais infrações"
    : "Pódio dos 3 melhores";
  const palette = isDisciplinePlayers ? DISCIPLINE_ALERT_STYLES : PODIUM_STYLES;

  return (
    <section aria-label={sectionLabel}>
      <h2 className="sr-only">{sectionLabel}</h2>
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
        {topThree.map((player, index) => {
          const style = palette[index] ?? palette[2];
          const metric = getPrimaryMetricForPlayer(ranking, player);
          const posStyle = getPlayerPositionStyle(player.position);
          const safeLogo = getSafeImageUrl(player.clubLogoUrl);
          const isUserClubPlayer = userClubId === player.clubId;

          return (
            <article
              key={player.id}
              className={cn(
                "relative overflow-hidden rounded-2xl border bg-bento-card p-5 tabular-nums",
                style.borderClass,
                style.glowClass,
              )}
            >
              {/* Barras laterais coloridas */}
              <span
                aria-hidden="true"
                className={cn("absolute inset-y-0 left-0 w-1.5", style.barClass)}
              />
              <span
                aria-hidden="true"
                className={cn("absolute inset-y-0 right-0 w-1.5", style.barClass)}
              />

              <div className="flex items-center justify-between gap-2 pl-1 pr-1">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-black uppercase tracking-widest",
                    style.badgeClass,
                  )}
                >
                  {isDisciplinePlayers ? (
                    <AlertTriangle className="size-3" aria-hidden="true" />
                  ) : (
                    index === 0 && (
                      <Crown className="size-3" aria-hidden="true" />
                    )
                  )}
                  <span>{style.rankLabel}</span>
                </span>

                <div className="flex items-center gap-1.5">
                  {isUserClubPlayer && (
                    <span className="rounded-sm border border-primary/50 bg-primary/15 px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                      Seu Clube
                    </span>
                  )}
                  <span
                    className={cn(
                      "rounded-xs border px-1.5 py-0.25 font-mono text-[10px] font-bold",
                      posStyle.bg,
                      posStyle.border,
                      posStyle.text,
                    )}
                  >
                    {player.position}
                  </span>
                  <span
                    className={cn(
                      "font-mono text-xs font-black",
                      getRatingTextColor(player.overall),
                    )}
                  >
                    {player.overall}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 pl-1 pr-1">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar className="size-12 shrink-0 rounded-xl border border-border/80 bg-background">
                    {safeLogo && (
                      <AvatarImage
                        src={safeLogo}
                        alt={`Escudo de ${player.clubName}`}
                        className="object-contain p-1"
                      />
                    )}
                    <AvatarFallback className="rounded-xl bg-card font-heading text-xs font-black text-primary">
                      {player.clubAbbreviation}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0">
                    <h3 className="truncate font-heading text-base font-black uppercase text-foreground">
                      {player.name}
                    </h3>
                    <p className="truncate font-sans text-xs text-muted-foreground">
                      {player.clubName}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p
                    className={cn(
                      "font-heading text-3xl font-black leading-none",
                      style.valueClass,
                    )}
                  >
                    {metric.value}
                  </p>
                  <p className="mt-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                    {metric.unit}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 pl-1 pr-1 font-mono text-[11px] text-muted-foreground">
                <span className="truncate">{metric.detail}</span>
                <span className="shrink-0 font-bold text-foreground/80">
                  {player.matchesPlayed}J
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
