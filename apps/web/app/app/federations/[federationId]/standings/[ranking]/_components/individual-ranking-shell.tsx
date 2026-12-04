"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Shield, Trophy } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import type { FederationOnboardingScenario } from "../../../onboarding/_components/onboarding-mock-data";
import type { StandingRankingSlug } from "../../_components/standings-engine";
import { StandingsHeaderNav } from "../../_components/standings-header-nav";
import { useFederationStandings } from "../../_components/use-federation-standings";
import { RankingLeaderboardTable } from "./ranking-leaderboard-table";
import { RankingPodium } from "./ranking-podium";

const RANKING_HEADER_COPY: Record<
  StandingRankingSlug,
  { prefix: string; highlight: string; subtitle: string }
> = {
  scorers: {
    prefix: "Ranking de",
    highlight: "Artilharia",
    subtitle:
      "Chuteira de Ouro da competição — acompanhe os maiores goleadores, gols de pênalti, faltas e eficiência por partida.",
  },
  assists: {
    prefix: "Líderes em",
    highlight: "Assistências",
    subtitle:
      "Os grandes garçons da temporada — passes para gol, passes-chave por jogo e participação direta em gols (G+A).",
  },
  goalkeepers: {
    prefix: "Ranking",
    highlight: "Luva de Ouro",
    subtitle:
      "As muralhas da competição — jogos sem sofrer gol (clean sheets), média de gols sofridos, defesas e pênaltis pegos.",
  },
  ratings: {
    prefix: "Corrida pelo",
    highlight: "Craque (MVP)",
    subtitle:
      "Classificação pela nota média PES 6 (escala 5.0–9.0) e prêmios de Melhor em Campo (MOTM) acumulados na temporada.",
  },
  discipline: {
    prefix: "Disciplina &",
    highlight: "Fair Play",
    subtitle:
      "Controle de cartões amarelos e vermelhos, atletas pendurados ou suspensos e o ranking Fair Play oficial dos clubes.",
  },
};

interface IndividualRankingShellProps {
  federationId: string;
  ranking: StandingRankingSlug;
  initialScenario: FederationOnboardingScenario | null;
  initialCompetitionId?: string | null;
}

export function IndividualRankingShell({
  federationId,
  ranking,
  initialScenario,
  initialCompetitionId = null,
}: IndividualRankingShellProps) {
  const {
    isHydrated,
    scenario,
    competitions,
    activeCompetition,
    setSelectedCompetitionId,
    activeCupView,
    summary,
    rankings,
    userClubId,
    isMemberOfFederation,
    buildRankingHref,
  } = useFederationStandings({
    federationId,
    initialScenario,
    initialCompetitionId,
  });

  const [disciplineMode, setDisciplineMode] = useState<"players" | "clubs">(
    "players",
  );

  if (!scenario && !isHydrated) {
    return (
      <div
        aria-busy="true"
        aria-label="Carregando classificação individual"
        className="flex flex-col gap-5 pb-10 pt-4"
      >
        <div className="h-44 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
          <div className="h-36 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-36 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-36 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        </div>
        <div className="h-96 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      </div>
    );
  }

  if (!scenario || !activeCompetition) {
    return (
      <div className="mx-auto mt-8 flex max-w-lg flex-col items-center justify-center rounded-xl border border-dashed border-border bg-bento-card px-6 py-14 text-center">
        <Shield
          className="mb-3 size-10 text-muted-foreground/70"
          aria-hidden="true"
        />
        <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
          Federação Não Encontrada
        </h1>
        <p className="mt-2 font-sans text-xs leading-relaxed text-muted-foreground">
          Não localizamos os dados de estatísticas desta federação nesta sessão.
        </p>
        <Button
          asChild
          variant="default"
          className="mt-5 h-10 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
        >
          <Link href="/app/federations">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Voltar para Federações</span>
          </Link>
        </Button>
      </div>
    );
  }

  const copy = RANKING_HEADER_COPY[ranking];
  const playersForRanking =
    ranking === "scorers"
      ? rankings.topScorers
      : ranking === "assists"
        ? rankings.topAssists
        : ranking === "goalkeepers"
          ? rankings.topGoalkeepers
          : ranking === "ratings"
            ? rankings.topRatings
            : rankings.disciplinePlayers;

  const statusBadgeLabel =
    activeCompetition.kind === "cup"
      ? (activeCupView?.currentStageLabel ?? activeCompetition.statusLabel)
      : summary.hasSeasonStarted
        ? `Rodada ${String(summary.currentRound).padStart(2, "0")} de ${String(summary.totalRounds).padStart(2, "0")}`
        : "Pré-Temporada";

  return (
    <div className="flex flex-col gap-5 pb-12 pt-4">
      <StandingsHeaderNav
        scenario={scenario}
        activeSection={ranking}
        competitions={competitions}
        activeCompetition={activeCompetition}
        onSelectCompetition={setSelectedCompetitionId}
        buildRankingHref={buildRankingHref}
        isMemberOfFederation={isMemberOfFederation}
        statusBadgeLabel={statusBadgeLabel}
        titlePrefix={copy.prefix}
        titleHighlight={copy.highlight}
        subtitle={`${activeCompetition.name} • ${copy.subtitle}`}
      />

      {!rankings.hasSeasonStarted ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-bento-card px-6 py-16 text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-secondary/40 bg-secondary/12 text-secondary">
            <Trophy className="size-7" aria-hidden="true" />
          </div>
          <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
            Estatísticas Individuais em Pré-Temporada
          </h2>
          <p className="mt-2 max-w-md font-sans text-xs leading-relaxed text-muted-foreground">
            Assim que os primeiros confrontos de {activeCompetition.name} forem
            confirmados na súmula oficial, o ranking de {copy.highlight} será
            atualizado automaticamente aqui.
          </p>
          <Button
            asChild
            variant="default"
            className="mt-6 h-10 gap-2 bg-primary px-4 font-heading text-xs font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
          >
            <Link href={buildRankingHref("table")}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>
                {activeCompetition.kind === "cup"
                  ? "Voltar para Copa & Chaves"
                  : "Voltar para Tabela Geral"}
              </span>
            </Link>
          </Button>
        </section>
      ) : (
        <>
          <RankingPodium
            ranking={ranking}
            players={playersForRanking}
            fairPlayClubs={rankings.clubFairPlay}
            disciplineMode={disciplineMode}
            userClubId={userClubId}
          />

          <RankingLeaderboardTable
            key={activeCompetition.id}
            ranking={ranking}
            divisionName={activeCompetition.name}
            players={playersForRanking}
            fairPlayClubs={rankings.clubFairPlay}
            disciplineMode={disciplineMode}
            onChangeDisciplineMode={setDisciplineMode}
            userClubId={userClubId}
          />
        </>
      )}
    </div>
  );
}
