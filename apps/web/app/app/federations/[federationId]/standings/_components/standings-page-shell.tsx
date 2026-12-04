"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import { CupOverviewSection } from "./cup-overview-section";
import { StandingsClubXraySheet } from "./standings-club-xray-sheet";
import type { EnrichedClubStandingRow } from "./standings-engine";
import { StandingsHeaderNav } from "./standings-header-nav";
import {
  StandingsBottomInsights,
  StandingsTopKpis,
  UserClubSituationBanner,
} from "./standings-insights-panels";
import { StandingsLeagueTable } from "./standings-league-table";
import { useFederationStandings } from "./use-federation-standings";

interface StandingsPageShellProps {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialCompetitionId?: string | null;
}

export function StandingsPageShell({
  federationId,
  initialScenario,
  initialCompetitionId = null,
}: StandingsPageShellProps) {
  const {
    isHydrated,
    scenario,
    competitions,
    activeCompetition,
    setSelectedCompetitionId,
    activeDivision,
    activeCupView,
    rows,
    zones,
    summary,
    rankings,
    userClubId,
    userClubRow,
    isMemberOfFederation,
    buildRankingHref,
  } = useFederationStandings({
    federationId,
    initialScenario,
    initialCompetitionId,
  });

  const [inspectedClubId, setInspectedClubId] = useState<string | null>(null);
  const inspectedRow: EnrichedClubStandingRow | null = inspectedClubId
    ? (rows.find((row) => row.club.id === inspectedClubId) ?? null)
    : null;

  const handleSelectCompetition = (competitionId: string) => {
    setInspectedClubId(null);
    setSelectedCompetitionId(competitionId);
  };

  if (!scenario && !isHydrated) {
    return (
      <div
        aria-busy="true"
        aria-label="Carregando classificação da federação"
        className="flex flex-col gap-5 pb-10 pt-4"
      >
        <div className="h-44 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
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
          Não localizamos a tabela de classificação desta federação nesta
          sessão. Volte ao catálogo ou escolha uma federação ativa na sidebar.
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

  const isCup = activeCompetition.kind === "cup" && activeCupView !== null;

  const statusBadgeLabel = isCup
    ? activeCupView.currentStageLabel
    : summary.hasSeasonStarted
      ? `Rodada ${String(summary.currentRound).padStart(2, "0")} de ${String(summary.totalRounds).padStart(2, "0")}`
      : "Pré-Temporada";

  return (
    <div className="flex flex-col gap-5 pb-12 pt-4">
      <StandingsHeaderNav
        scenario={scenario}
        activeSection="table"
        competitions={competitions}
        activeCompetition={activeCompetition}
        onSelectCompetition={handleSelectCompetition}
        buildRankingHref={buildRankingHref}
        isMemberOfFederation={isMemberOfFederation}
        statusBadgeLabel={statusBadgeLabel}
        titlePrefix={isCup ? "Copa" : "Classificação"}
        titleHighlight={activeCompetition.name}
        subtitle={
          isCup
            ? `Acompanhe a situação completa de ${activeCompetition.name}: fase de grupos, chaveamento eliminatório, placares agregados e destaques individuais.`
            : `Tabela oficial de ${scenario.federationName} com faixas laterais indicando vagas para copas, acessos, playoffs e rebaixamento.`
        }
      />

      {isCup ? (
        <CupOverviewSection
          key={activeCupView.cup.id}
          cupView={activeCupView}
          seasonLabel={scenario.seasonLabel}
          userClubId={userClubId}
          isLiveDraftPending={scenario.isLiveDraftPending}
          buildRankingHref={buildRankingHref}
        />
      ) : activeDivision ? (
        <>
          <StandingsTopKpis
            summary={summary}
            onInspectClub={(row) => setInspectedClubId(row.club.id)}
          />

          {userClubRow && (
            <UserClubSituationBanner
              userRow={userClubRow}
              allRows={rows}
              zones={zones}
              onInspect={(row) => setInspectedClubId(row.club.id)}
            />
          )}

          <StandingsLeagueTable
            key={activeDivision.id}
            divisionName={activeDivision.name}
            seasonLabel={scenario.seasonLabel}
            rows={rows}
            zones={zones}
            userClubId={userClubId}
            hasSeasonStarted={summary.hasSeasonStarted}
            isLiveDraftPending={scenario.isLiveDraftPending}
            selectedClubId={inspectedClubId}
            onInspectClub={(row) => setInspectedClubId(row.club.id)}
          />

          <StandingsBottomInsights
            rankings={rankings}
            summary={summary}
            buildRankingHref={buildRankingHref}
          />

          <StandingsClubXraySheet
            row={inspectedRow}
            allRows={rows}
            zones={zones}
            rankings={rankings}
            isUserClub={inspectedRow?.club.id === userClubId}
            onClose={() => setInspectedClubId(null)}
            buildRankingHref={buildRankingHref}
          />
        </>
      ) : null}
    </div>
  );
}
