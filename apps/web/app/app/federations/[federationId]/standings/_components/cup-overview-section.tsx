"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Flame,
  Goal,
  Layers,
  Scale,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Users,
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
  CUP_FORMAT_SHORT_LABELS,
  KNOCKOUT_LEGS_LABELS,
  KNOCKOUT_TIEBREAK_LABELS,
  type CupKnockoutTie,
  type CupStandingsView,
} from "./cup-engine";
import { CupGroupsGrid } from "./cup-groups-grid";
import { CupKnockoutBracket } from "./cup-knockout-bracket";
import { CupTieDetailSheet } from "./cup-tie-detail-sheet";
import {
  ZONE_TONE_CLASSES,
  type EnrichedClubStandingRow,
  type StandingNavKey,
} from "./standings-engine";
import { StandingsClubXraySheet } from "./standings-club-xray-sheet";
import { StandingsLeagueTable } from "./standings-league-table";

interface CupOverviewSectionProps {
  cupView: CupStandingsView;
  seasonLabel: string;
  userClubId: string | null;
  isLiveDraftPending: boolean;
  buildRankingHref: (target: StandingNavKey) => string;
}

type CupStageViewMode = "knockout" | "groups" | "league_phase";

export function CupOverviewSection({
  cupView,
  seasonLabel,
  userClubId,
  isLiveDraftPending,
  buildRankingHref,
}: CupOverviewSectionProps) {
  const { cup, format, summary, userClubStatus, rankings } = cupView;

  const defaultMode: CupStageViewMode =
    format === "groups_knockout"
      ? cupView.hasStarted
        ? "knockout"
        : "groups"
      : format === "league_knockout"
        ? "league_phase"
        : "knockout";

  const [viewModeSelection, setViewModeSelection] = useState<{
    cupId: string;
    mode: CupStageViewMode;
  } | null>(null);

  const viewMode: CupStageViewMode =
    viewModeSelection && viewModeSelection.cupId === cup.id
      ? viewModeSelection.mode
      : defaultMode;

  const [selectedTieId, setSelectedTieId] = useState<string | null>(null);
  const [inspectedLeagueClubId, setInspectedLeagueClubId] = useState<
    string | null
  >(null);

  const allTies = useMemo(
    () => cupView.rounds.flatMap((round) => round.ties),
    [cupView.rounds],
  );

  const selectedTie: CupKnockoutTie | null = selectedTieId
    ? (allTies.find((tie) => tie.id === selectedTieId) ?? null)
    : null;

  const inspectedLeagueRow: EnrichedClubStandingRow | null =
    inspectedLeagueClubId
      ? (cupView.leaguePhaseRows.find(
          (row) => row.club.id === inspectedLeagueClubId,
        ) ?? null)
      : null;

  const statusToneClasses = ZONE_TONE_CLASSES[userClubStatus.tone];
  const userClubLogo = userClubStatus.club
    ? getSafeImageUrl(userClubStatus.club.logoUrl)
    : null;

  const topScorer = rankings.topScorers[0] ?? null;
  const topAssister = rankings.topAssists[0] ?? null;
  const topGk = rankings.topGoalkeepers[0] ?? null;
  const topMvp = rankings.topRatings[0] ?? null;

  const cupLeaderCards = [
    {
      key: "scorers" as const,
      title: "Artilheiro da Copa",
      badge: "Gols",
      icon: Flame,
      accentText: "text-quaternary",
      accentBorder: "hover:border-quaternary/55",
      player: topScorer,
      statValue: topScorer ? `${topScorer.goals}` : "—",
      statUnit: "gols",
      subStat: topScorer
        ? `${topScorer.goalsPerMatch.toFixed(2)} g/jogo • ${topScorer.matchesPlayed}J`
        : "Aguardando início",
    },
    {
      key: "assists" as const,
      title: "Garçom da Copa",
      badge: "Assistências",
      icon: Sparkles,
      accentText: "text-secondary",
      accentBorder: "hover:border-secondary/55",
      player: topAssister,
      statValue: topAssister ? `${topAssister.assists}` : "—",
      statUnit: "assist.",
      subStat: topAssister
        ? `${topAssister.goalContributions} G+A • ${topAssister.matchesPlayed}J`
        : "Aguardando início",
    },
    {
      key: "goalkeepers" as const,
      title: "Muralha da Copa",
      badge: "Luva de Ouro",
      icon: Shield,
      accentText: "text-pos-goalkeeper",
      accentBorder: "hover:border-pos-goalkeeper/55",
      player: topGk,
      statValue: topGk ? `${topGk.cleanSheets}` : "—",
      statUnit: "sem sofrer",
      subStat: topGk
        ? `${topGk.goalsConceded} GS • ${topGk.saves} defesas`
        : "Aguardando início",
    },
    {
      key: "ratings" as const,
      title: "Craque da Copa",
      badge: "Nota PES 6",
      icon: Award,
      accentText: "text-serie-1",
      accentBorder: "hover:border-serie-1/55",
      player: topMvp,
      statValue: topMvp ? topMvp.averageRating.toFixed(2) : "—",
      statUnit: "nota média",
      subStat: topMvp
        ? `${topMvp.motmAwards}x MOTM • ${topMvp.goalContributions} G+A`
        : "Aguardando início",
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* KPIs da Copa */}
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4 tabular-nums">
        <div className="rounded-xl border border-border/80 bg-bento-card p-4">
          <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <Swords className="size-3.5 shrink-0 text-secondary" aria-hidden="true" />
            <span className="truncate">Fase Atual</span>
          </dt>
          <dd className="mt-2">
            <p className="truncate font-heading text-xl font-black uppercase text-foreground">
              {summary.currentStageLabel}
            </p>
            <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
              {CUP_FORMAT_SHORT_LABELS[format]}
            </p>
          </dd>
        </div>

        <div className="rounded-xl border border-border/80 bg-bento-card p-4">
          <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <Users className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">Clubes na Briga</span>
          </dt>
          <dd className="mt-2">
            <p className="font-heading text-2xl font-black text-primary">
              {summary.clubsRemaining}
              <span className="ml-1 font-mono text-xs font-semibold text-muted-foreground">
                / {summary.totalClubs}
              </span>
            </p>
            <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
              {summary.hasStarted
                ? `${summary.totalMatchesPlayed} partidas disputadas`
                : "Aguardando jogos iniciais"}
            </p>
          </dd>
        </div>

        <div className="rounded-xl border border-border/80 bg-bento-card p-4">
          <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <Goal className="size-3.5 shrink-0 text-quaternary" aria-hidden="true" />
            <span className="truncate">Gols na Copa</span>
          </dt>
          <dd className="mt-2">
            <p className="font-heading text-2xl font-black text-foreground">
              {summary.totalGoals}
            </p>
            <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
              {summary.hasStarted
                ? `Média de ${summary.goalsPerMatch.toFixed(2)} gols / jogo`
                : "Sem jogos registrados"}
            </p>
          </dd>
        </div>

        <div className="rounded-xl border border-border/80 bg-bento-card p-4">
          <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <Flame className="size-3.5 shrink-0 text-tertiary" aria-hidden="true" />
            <span className="truncate">Ataque da Copa</span>
          </dt>
          <dd className="mt-2">
            {summary.topAttackClub ? (
              <div className="flex items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-heading text-base font-black uppercase text-foreground">
                    {summary.topAttackClub.club.name}
                  </p>
                  <p className="font-mono text-[11px] text-quaternary">
                    {summary.topAttackClub.goalsFor} gols marcados
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="shrink-0 font-heading text-xl font-black text-quaternary"
                >
                  {summary.topAttackClub.goalsFor}
                </span>
              </div>
            ) : (
              <p className="font-heading text-base font-bold text-muted-foreground">
                —
              </p>
            )}
          </dd>
        </div>
      </dl>

      {/* Banner de Situação do Clube do Usuário na Copa */}
      <section
        aria-label="Situação do seu clube na copa"
        className="relative overflow-hidden rounded-xl border border-border/80 bg-bento-card p-4 tabular-nums"
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-0 left-0 w-1.5",
            statusToneClasses.barClass,
          )}
        />
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-0 right-0 w-1.5",
            statusToneClasses.barClass,
          )}
        />

        <div className="flex flex-col gap-3 pl-2 pr-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            {userClubStatus.club ? (
              <Avatar className="size-11 shrink-0 rounded-xl border border-border/80 bg-background">
                {userClubLogo && (
                  <AvatarImage
                    src={userClubLogo}
                    alt={`Escudo de ${userClubStatus.club.name}`}
                    className="object-contain p-1"
                  />
                )}
                <AvatarFallback className="rounded-xl bg-primary/15 font-heading text-xs font-black text-primary">
                  {userClubStatus.club.abbreviation}
                </AvatarFallback>
              </Avatar>
            ) : (
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-secondary/40 bg-secondary/12 text-secondary">
                <Trophy className="size-5" aria-hidden="true" />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center rounded-sm border px-1.5 py-0.25 font-heading text-[9px] font-black uppercase tracking-widest",
                    statusToneClasses.badgeClass,
                  )}
                >
                  {userClubStatus.stageLabel}
                </span>
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Sua Situação na Copa
                </span>
              </div>
              <p className="mt-0.5 truncate font-heading text-base font-black uppercase text-foreground">
                {userClubStatus.headline}
              </p>
              <p className="font-sans text-xs text-muted-foreground">
                {userClubStatus.detail}
              </p>
            </div>
          </div>

          {userClubStatus.activeTieId && (
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={selectedTieId === userClubStatus.activeTieId}
              onClick={() => setSelectedTieId(userClubStatus.activeTieId)}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-secondary/50 bg-secondary/15 px-3 py-2 font-heading text-[10px] font-black uppercase tracking-widest text-secondary transition-colors hover:bg-secondary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Target className="size-3.5" aria-hidden="true" />
              <span>Abrir Meu Confronto</span>
            </button>
          )}
        </div>
      </section>

      {/* Alternador interno de etapa da Copa (Fase de Grupos / Fase de Liga vs Chaveamento Mata-Mata) */}
      {(format === "groups_knockout" || format === "league_knockout") && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-bento-card px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Visualização da Copa:
            </span>
          </div>

          <div
            role="group"
            aria-label="Alternar etapa da copa"
            className="inline-flex items-center rounded-lg border border-border/80 bg-background/75 p-0.5"
          >
            <button
              type="button"
              aria-pressed={viewMode === "knockout"}
              onClick={() =>
                setViewModeSelection({ cupId: cup.id, mode: "knockout" })
              }
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                viewMode === "knockout"
                  ? "bg-secondary/20 text-secondary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Swords className="size-3.5" aria-hidden="true" />
              <span>Chaveamento (Mata-Mata)</span>
            </button>

            {format === "groups_knockout" && (
              <button
                type="button"
                aria-pressed={viewMode === "groups"}
                onClick={() =>
                  setViewModeSelection({ cupId: cup.id, mode: "groups" })
                }
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  viewMode === "groups"
                    ? "bg-primary/20 text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Layers className="size-3.5" aria-hidden="true" />
                <span>Fase de Grupos ({cupView.groups.length})</span>
              </button>
            )}

            {format === "league_knockout" && (
              <button
                type="button"
                aria-pressed={viewMode === "league_phase"}
                onClick={() =>
                  setViewModeSelection({ cupId: cup.id, mode: "league_phase" })
                }
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  viewMode === "league_phase"
                    ? "bg-primary/20 text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Trophy className="size-3.5" aria-hidden="true" />
                <span>Fase de Liga</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Conteúdo Principal da Copa conforme etapa selecionada */}
      {viewMode === "groups" && format === "groups_knockout" ? (
        <CupGroupsGrid
          cupName={cup.name}
          groups={cupView.groups}
          groupZones={cupView.groupZones}
          userClubId={userClubId}
          hasStarted={cupView.hasStarted}
        />
      ) : viewMode === "league_phase" && format === "league_knockout" ? (
        <StandingsLeagueTable
          key={`${cup.id}-league-phase`}
          divisionName={`${cup.name} — Fase de Liga`}
          seasonLabel={seasonLabel}
          rows={cupView.leaguePhaseRows}
          zones={cupView.leaguePhaseZones}
          userClubId={userClubId}
          hasSeasonStarted={cupView.hasStarted}
          isLiveDraftPending={isLiveDraftPending}
          selectedClubId={inspectedLeagueClubId}
          onInspectClub={(row) => setInspectedLeagueClubId(row.club.id)}
        />
      ) : (
        <CupKnockoutBracket
          cupName={cup.name}
          rounds={cupView.rounds}
          championClub={cupView.championClub}
          userClubId={userClubId}
          selectedTieId={selectedTieId}
          onSelectTie={(tie) => setSelectedTieId(tie.id)}
        />
      )}

      {/* Bloco Inferior: Líderes Individuais da Copa + Regulamento da Copa */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.85fr)] xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.85fr)]">
        {/* Líderes Individuais da Copa */}
        <section
          aria-label={`Líderes individuais de ${cup.name}`}
          className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
            <div className="flex items-center gap-2">
              <Trophy className="size-4 text-quaternary" aria-hidden="true" />
              <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
                Destaques Individuais — {cup.name}
              </h2>
            </div>
            <Link
              href={buildRankingHref("discipline")}
              className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Scale className="size-3.5 text-tertiary" aria-hidden="true" />
              <span>Fair Play da Copa</span>
              <ArrowRight className="size-3" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
            {cupLeaderCards.map((card) => {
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
                      <Icon
                        className={cn("size-3.5", card.accentText)}
                        aria-hidden="true"
                      />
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
                          <p className="truncate font-heading text-sm font-black uppercase text-foreground transition-colors group-hover:text-primary">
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

        {/* Regulamento & Origem das Vagas da Copa */}
        <aside className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card">
          <div className="flex items-center gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
            <ScrollText className="size-4 text-secondary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Regulamento da Copa
            </h2>
          </div>

          <div className="space-y-4 p-5">
            <dl className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg border border-border/65 bg-background/60 p-3">
                <dt className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                  Formato
                </dt>
                <dd className="mt-1 font-heading font-bold uppercase text-foreground">
                  {CUP_FORMAT_SHORT_LABELS[format]}
                </dd>
              </div>

              <div className="rounded-lg border border-border/65 bg-background/60 p-3">
                <dt className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                  Mata-Mata
                </dt>
                <dd className="mt-1 font-heading font-bold uppercase text-foreground">
                  {KNOCKOUT_LEGS_LABELS[cup.knockoutLegs]}
                </dd>
              </div>

              <div className="rounded-lg border border-border/65 bg-background/60 p-3">
                <dt className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                  Grande Final
                </dt>
                <dd className="mt-1 font-heading font-bold uppercase text-foreground">
                  {KNOCKOUT_LEGS_LABELS[cup.finalLegs]}
                </dd>
              </div>

              <div className="rounded-lg border border-border/65 bg-background/60 p-3">
                <dt className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                  Desempate
                </dt>
                <dd className="mt-1 font-heading font-bold uppercase text-foreground">
                  {KNOCKOUT_TIEBREAK_LABELS[cup.knockoutTiebreak]}
                </dd>
              </div>
            </dl>

            <div className="rounded-xl border border-border/70 bg-background/60 p-3.5 text-xs">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                Origem das Vagas
              </p>
              <p className="mt-1 font-sans leading-relaxed text-muted-foreground">
                {cup.qualificationSummary}
              </p>
              <p className="mt-2 font-mono text-[11px] text-foreground/85">
                Gol fora:{" "}
                <span className="font-bold">
                  {cup.awayGoalsRule ? "Ativado" : "Desativado"}
                </span>{" "}
                • Disputa 3º lugar:{" "}
                <span className="font-bold">
                  {cup.thirdPlaceMatch ? "Sim" : "Não"}
                </span>
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* Sheet de Detalhes do Confronto da Copa */}
      <CupTieDetailSheet
        tie={selectedTie}
        cupName={cup.name}
        onClose={() => setSelectedTieId(null)}
        buildRankingHref={buildRankingHref}
      />

      {/* Raio-X do Clube na Fase de Liga (league_knockout) */}
      {format === "league_knockout" && (
        <StandingsClubXraySheet
          row={inspectedLeagueRow}
          allRows={cupView.leaguePhaseRows}
          zones={cupView.leaguePhaseZones}
          rankings={rankings}
          isUserClub={inspectedLeagueRow?.club.id === userClubId}
          onClose={() => setInspectedLeagueClubId(null)}
          buildRankingHref={buildRankingHref}
        />
      )}
    </div>
  );
}
