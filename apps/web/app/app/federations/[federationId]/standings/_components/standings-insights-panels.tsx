"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Award,
  Flame,
  Goal,
  Home,
  ListOrdered,
  Plane,
  Scale,
  Shield,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { cn } from "@repo/ui/lib/utils";
import { getRatingTextColor } from "../../../../../../lib/utils";
import { getSafeImageUrl } from "../../../_components/federation-types";
import {
  DEFAULT_DIVISION_TIEBREAKERS,
  ZONE_TONE_CLASSES,
  type CompetitionZone,
  type DivisionIndividualRankings,
  type DivisionSummaryMetrics,
  type EnrichedClubStandingRow,
  type StandingNavKey,
} from "./standings-engine";

interface StandingsTopKpisProps {
  summary: DivisionSummaryMetrics;
  onInspectClub: (row: EnrichedClubStandingRow) => void;
}

export function StandingsTopKpis({
  summary,
  onInspectClub,
}: StandingsTopKpisProps) {
  const bestAttack = summary.bestAttack;
  const bestDefense = summary.bestDefense;

  return (
    <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4 tabular-nums">
      {/* KPI 1: Progresso da Temporada */}
      <div className="rounded-xl border border-border/80 bg-bento-card p-4">
        <dt className="flex items-center justify-between gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 truncate">
            <Activity className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">Temporada</span>
          </span>
          <span className="font-mono text-primary">
            {summary.seasonProgressPercent}%
          </span>
        </dt>
        <dd className="mt-2 space-y-2">
          <p className="font-heading text-2xl font-black text-foreground">
            {summary.hasSeasonStarted
              ? `Rodada ${summary.currentRound}`
              : "Rodada 00"}
            <span className="ml-1 font-mono text-xs font-semibold text-muted-foreground">
              /{summary.totalRounds}
            </span>
          </p>
          <div
            aria-hidden="true"
            className="h-1.5 w-full overflow-hidden rounded-full bg-card"
          >
            <div
              className="h-full w-full origin-left rounded-full bg-linear-to-r from-primary to-secondary transition-transform motion-reduce:transition-none"
              style={{
                transform: `scaleX(${summary.seasonProgressPercent / 100})`,
              }}
            />
          </div>
        </dd>
      </div>

      {/* KPI 2: Gols & Média */}
      <div className="rounded-xl border border-border/80 bg-bento-card p-4">
        <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <Goal className="size-3.5 shrink-0 text-secondary" aria-hidden="true" />
          <span className="truncate">Gols na Divisão</span>
        </dt>
        <dd className="mt-2">
          <p className="font-heading text-2xl font-black text-foreground">
            {summary.totalGoals}
          </p>
          <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
            {summary.hasSeasonStarted
              ? `Média de ${summary.goalsPerMatch.toFixed(2)} gols / jogo`
              : "Aguardando 1ª rodada"}
          </p>
        </dd>
      </div>

      {/* KPI 3: Melhor Ataque */}
      <div className="rounded-xl border border-border/80 bg-bento-card p-4">
        <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <Flame className="size-3.5 shrink-0 text-quaternary" aria-hidden="true" />
          <span className="truncate">Melhor Ataque</span>
        </dt>
        <dd className="mt-2">
          {bestAttack ? (
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={`Inspecionar ${bestAttack.club.name}, melhor ataque com ${bestAttack.goalsFor} gols pró`}
              onClick={() => onInspectClub(bestAttack)}
              className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="min-w-0">
                <p className="truncate font-heading text-base font-black uppercase text-foreground transition-colors group-hover:text-quaternary">
                  {bestAttack.club.name}
                </p>
                <p className="font-mono text-[11px] text-quaternary">
                  {bestAttack.goalsFor} gols pró
                </p>
              </div>
              <span
                aria-hidden="true"
                className="shrink-0 font-heading text-xl font-black text-quaternary"
              >
                {bestAttack.goalsFor}
              </span>
            </button>
          ) : (
            <p className="font-heading text-base font-bold text-muted-foreground">
              —
            </p>
          )}
        </dd>
      </div>

      {/* KPI 4: Melhor Defesa */}
      <div className="rounded-xl border border-border/80 bg-bento-card p-4">
        <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <Shield className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate">Melhor Defesa</span>
        </dt>
        <dd className="mt-2">
          {bestDefense ? (
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={`Inspecionar ${bestDefense.club.name}, melhor defesa com ${bestDefense.goalsAgainst} gols sofridos`}
              onClick={() => onInspectClub(bestDefense)}
              className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="min-w-0">
                <p className="truncate font-heading text-base font-black uppercase text-foreground transition-colors group-hover:text-primary">
                  {bestDefense.club.name}
                </p>
                <p className="font-mono text-[11px] text-primary">
                  {bestDefense.goalsAgainst} gols sofr.
                </p>
              </div>
              <span
                aria-hidden="true"
                className="shrink-0 font-heading text-xl font-black text-primary"
              >
                {bestDefense.goalsAgainst}
              </span>
            </button>
          ) : (
            <p className="font-heading text-base font-bold text-muted-foreground">
              —
            </p>
          )}
        </dd>
      </div>
    </dl>
  );
}

interface UserClubSituationBannerProps {
  userRow: EnrichedClubStandingRow;
  allRows: readonly EnrichedClubStandingRow[];
  zones: readonly CompetitionZone[];
  onInspect: (row: EnrichedClubStandingRow) => void;
}

export function UserClubSituationBanner({
  userRow,
  allRows,
  zones,
  onInspect,
}: UserClubSituationBannerProps) {
  const club = userRow.club;
  const safeLogo = getSafeImageUrl(club.logoUrl);
  const zoneClasses = userRow.zone ? ZONE_TONE_CLASSES[userRow.zone.tone] : null;
  const leaderPoints = allRows[0]?.points ?? userRow.points;
  const gapToLeader = Math.max(0, leaderPoints - userRow.points);

  const relegationZone = zones.find((z) => z.kind === "relegation");
  const isInRelegationZone =
    relegationZone !== undefined &&
    userRow.position >= relegationZone.fromPosition;
  const relegationCutoffPoints = relegationZone
    ? (allRows[relegationZone.fromPosition - 1]?.points ?? 0)
    : null;
  const safetyMargin =
    relegationCutoffPoints !== null
      ? userRow.points - relegationCutoffPoints
      : null;

  return (
    <section
      aria-label="Situação do seu clube na tabela"
      className="relative overflow-hidden rounded-xl border border-primary/40 bg-bento-card p-4 tabular-nums"
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 left-0 w-1.5",
          zoneClasses ? zoneClasses.barClass : "bg-primary",
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 right-0 w-1.5",
          zoneClasses ? zoneClasses.barClass : "bg-primary",
        )}
      />

      <div className="flex flex-col gap-3 pl-2 pr-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-11 shrink-0 rounded-xl border border-primary/50 bg-background">
            {safeLogo && (
              <AvatarImage
                src={safeLogo}
                alt={`Escudo de ${club.name}`}
                className="object-contain p-1"
              />
            )}
            <AvatarFallback className="rounded-xl bg-primary/15 font-heading text-xs font-black text-primary">
              {club.abbreviation}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                Sua Situação • {userRow.position}º Lugar
              </span>
              {userRow.zone && zoneClasses && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.25 font-heading text-[9px] font-black uppercase tracking-widest",
                    zoneClasses.badgeClass,
                  )}
                >
                  {userRow.zone.label}
                </span>
              )}
            </div>

            <p className="mt-0.5 truncate font-heading text-base font-black uppercase text-foreground">
              {club.name}{" "}
              <span className="font-mono text-xs font-bold text-primary">
                ({userRow.points} pts • SG{" "}
                {userRow.goalDifference >= 0
                  ? `+${userRow.goalDifference}`
                  : userRow.goalDifference}
                )
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 tabular-nums">
          {userRow.played > 0 && (
            <div className="flex items-center gap-3 rounded-lg border border-border/75 bg-background/70 px-3 py-1.5 text-xs">
              <div>
                <span className="block font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                  P/ Líder
                </span>
                <span className="font-heading font-black text-foreground">
                  {userRow.position === 1 ? "Líder" : `-${gapToLeader} pts`}
                </span>
              </div>
              {safetyMargin !== null && (
                <>
                  <div className="h-6 w-px bg-border/80" aria-hidden="true" />
                  <div>
                    <span className="block font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                      P/ Descenso
                    </span>
                    <span
                      className={cn(
                        "font-heading font-black",
                        isInRelegationZone
                          ? "text-tertiary"
                          : safetyMargin > 0
                            ? "text-primary"
                            : "text-quaternary",
                      )}
                    >
                      {isInRelegationZone
                        ? "No Z"
                        : safetyMargin > 0
                          ? `+${safetyMargin} pt${safetyMargin === 1 ? "" : "s"}`
                          : "0 pts (crit.)"}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => onInspect(userRow)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-primary/45 bg-primary/15 px-3 py-2 font-heading text-[10px] font-black uppercase tracking-widest text-primary transition-colors hover:bg-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Target className="size-3.5" aria-hidden="true" />
            <span>Raio-X do Clube</span>
          </button>
        </div>
      </div>
    </section>
  );
}

interface StandingsBottomInsightsProps {
  rankings: DivisionIndividualRankings;
  summary: DivisionSummaryMetrics;
  buildRankingHref: (target: StandingNavKey) => string;
}

export function StandingsBottomInsights({
  rankings,
  summary,
  buildRankingHref,
}: StandingsBottomInsightsProps) {
  const topScorer = rankings.topScorers[0] ?? null;
  const topAssister = rankings.topAssists[0] ?? null;
  const topGk = rankings.topGoalkeepers[0] ?? null;
  const topMvp = rankings.topRatings[0] ?? null;
  const fairPlayLeader = rankings.clubFairPlay[0] ?? null;

  const leaderCards = [
    {
      key: "scorers" as const,
      title: "Artilharia",
      badge: "Chuteira de Ouro",
      icon: Flame,
      accentText: "text-quaternary",
      accentBorder: "hover:border-quaternary/55",
      player: topScorer,
      statValue: topScorer ? `${topScorer.goals}` : "—",
      statUnit: "gols",
      subStat: topScorer
        ? `${topScorer.goalsPerMatch.toFixed(2)} g/jogo • ${topScorer.penalties} pen.`
        : "Aguardando rodada 01",
    },
    {
      key: "assists" as const,
      title: "Assistências",
      badge: "Rei dos Passes",
      icon: Sparkles,
      accentText: "text-secondary",
      accentBorder: "hover:border-secondary/55",
      player: topAssister,
      statValue: topAssister ? `${topAssister.assists}` : "—",
      statUnit: "assist.",
      subStat: topAssister
        ? `${topAssister.goalContributions} G+A • ${topAssister.keyPassesPerMatch} passes-chave/j`
        : "Aguardando rodada 01",
    },
    {
      key: "goalkeepers" as const,
      title: "Luva de Ouro",
      badge: "Muralha",
      icon: Shield,
      accentText: "text-pos-goalkeeper",
      accentBorder: "hover:border-pos-goalkeeper/55",
      player: topGk,
      statValue: topGk ? `${topGk.cleanSheets}` : "—",
      statUnit: "sem sofrer",
      subStat: topGk
        ? `${topGk.goalsConcededPerMatch.toFixed(2)} GS/j • ${topGk.saves} defesas`
        : "Aguardando rodada 01",
    },
    {
      key: "ratings" as const,
      title: "Craque (MVP)",
      badge: "Maior Nota PES 6",
      icon: Award,
      accentText: "text-serie-1",
      accentBorder: "hover:border-serie-1/55",
      player: topMvp,
      statValue: topMvp ? topMvp.averageRating.toFixed(2) : "—",
      statUnit: "nota média",
      subStat: topMvp
        ? `${topMvp.motmAwards}x Melhor em Campo • ${topMvp.goalContributions} G+A`
        : "Aguardando rodada 01",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.85fr)] xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.85fr)]">
      {/* Bloco Esquerdo: Destaques Individuais (Cliques levam direto às classificações individuais) */}
      <section
        aria-label="Líderes das classificações individuais"
        className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
          <div className="flex items-center gap-2">
            <Trophy className="size-4 text-quaternary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Líderes Individuais da Divisão
            </h2>
          </div>
          <Link
            href={buildRankingHref("discipline")}
            className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Scale className="size-3.5 text-tertiary" aria-hidden="true" />
            <span>Ver Fair Play &amp; Cartões</span>
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
          {leaderCards.map((card) => {
            const Icon = card.icon;
            const safeClubLogo = card.player
              ? getSafeImageUrl(card.player.clubLogoUrl)
              : null;

            return (
              <Link
                key={card.key}
                href={buildRankingHref(card.key)}
                className={cn(
                  "group flex flex-col justify-between gap-3 rounded-xl border border-border/75 bg-background/65 p-4 transition-all hover:bg-card/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  card.accentBorder,
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    <Icon className={cn("size-3.5", card.accentText)} aria-hidden="true" />
                    <span>{card.title}</span>
                  </span>
                  <span className="rounded-sm border border-border/75 bg-card/80 px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                    {card.badge}
                  </span>
                </div>

                {card.player ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar className="size-10 shrink-0 rounded-lg border border-border/80 bg-card">
                        {safeClubLogo && (
                          <AvatarImage
                            src={safeClubLogo}
                            alt={`Escudo de ${card.player.clubName}`}
                            className="object-contain p-1"
                          />
                        )}
                        <AvatarFallback className="rounded-lg bg-card font-heading text-[10px] font-black text-primary">
                          {card.player.clubAbbreviation}
                        </AvatarFallback>
                      </Avatar>

                      <div className="min-w-0">
                        <p className="truncate font-heading text-sm font-black uppercase text-foreground group-hover:text-primary transition-colors">
                          {card.player.name}
                        </p>
                        <p className="truncate font-sans text-[11px] text-muted-foreground">
                          {card.player.clubName} •{" "}
                          <span
                            className={cn(
                              "font-mono font-bold",
                              getRatingTextColor(card.player.overall),
                            )}
                          >
                            OVR {card.player.overall}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <p
                        className={cn(
                          "font-heading text-2xl font-black leading-none",
                          card.accentText,
                        )}
                      >
                        {card.statValue}
                      </p>
                      <p className="mt-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                        {card.statUnit}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="py-2 font-sans text-xs text-muted-foreground">
                    Sem estatísticas computadas ainda.
                  </p>
                )}

                <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-[11px]">
                  <span className="truncate font-mono text-muted-foreground">
                    {card.subStat}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                    <span>Ranking</span>
                    <ArrowRight
                      className="size-3 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Bloco Direito: Termômetro da Divisão + Critérios de Desempate */}
      <aside className="flex min-w-0 flex-col gap-5">
        {/* Termômetro: Melhor Mandante, Melhor Visitante, Fair Play */}
        <section className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card">
          <div className="flex items-center gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
            <Activity className="size-4 text-secondary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Termômetro da Divisão
            </h2>
          </div>

          <div className="space-y-2.5 p-5 tabular-nums">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/65 p-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <Home className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                    Melhor Mandante
                  </p>
                  <p className="truncate font-heading text-xs font-black uppercase text-foreground">
                    {summary.bestHome?.club.name ?? "—"}
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-xs font-bold text-primary">
                {summary.bestHome
                  ? `${summary.bestHome.home.points} pts`
                  : "—"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/65 p-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <Plane
                  className="size-4 shrink-0 text-secondary"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                    Melhor Visitante
                  </p>
                  <p className="truncate font-heading text-xs font-black uppercase text-foreground">
                    {summary.bestAway?.club.name ?? "—"}
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-xs font-bold text-secondary">
                {summary.bestAway
                  ? `${summary.bestAway.away.points} pts`
                  : "—"}
              </span>
            </div>

            <Link
              href={buildRankingHref("discipline")}
              className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/65 p-3 transition-colors hover:border-primary/45 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Scale
                  className="size-4 shrink-0 text-quaternary"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                    Líder Fair Play
                  </p>
                  <p className="truncate font-heading text-xs font-black uppercase text-foreground">
                    {fairPlayLeader?.clubName ?? "—"}
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-xs font-bold text-quaternary">
                {fairPlayLeader
                  ? `Nota ${fairPlayLeader.fairPlayScore.toFixed(1)}`
                  : "—"}
              </span>
            </Link>
          </div>
        </section>

        {/* Critérios de Desempate da Divisão */}
        <section className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card">
          <div className="flex items-center gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
            <ListOrdered
              className="size-4 text-primary"
              aria-hidden="true"
            />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Critérios de Desempate
            </h2>
          </div>

          <ol className="divide-y divide-border/50 px-5 py-2">
            {DEFAULT_DIVISION_TIEBREAKERS.map((criterion, index) => (
              <li
                key={criterion.id}
                className="flex items-start gap-3 py-2.5 text-xs"
              >
                <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-sm border border-border/80 bg-background font-mono text-[10px] font-bold text-primary">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-heading text-[11px] font-bold uppercase tracking-wide text-foreground">
                    {criterion.title}
                  </p>
                  <p className="font-sans text-[11px] leading-snug text-muted-foreground">
                    {criterion.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </aside>
    </div>
  );
}
