"use client";

import { useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarDays,
  Dices,
  Landmark,
  LayoutDashboard,
  Shirt,
  Trophy,
  UserCheck,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  FederationBridgeNoticeCard,
  FederationRouteErrorCard,
} from "../../../../../../components/federation-route-feedback";
import {
  CUP_CATEGORY_LABELS,
  CUP_FORMAT_LABELS,
  LEAGUE_FORMAT_LABELS,
  LEAGUE_MATCH_FORMAT_LABELS,
} from "../../../../../../lib/formatters";
import type { EnrichedClubStandingRow } from "../../../../../../types/standings";
import FederationStandingsLoading from "../loading";
import { StandingsClubXraySheet } from "./standings-club-xray-sheet";
import { StandingsHeaderNav } from "./standings-header-nav";
import { StandingsLeagueTable } from "./standings-league-table";
import { useFederationStandings } from "./use-federation-standings";

interface StandingsPageShellProps {
  federationId: string;
}

export function StandingsPageShell({
  federationId,
}: StandingsPageShellProps) {
  const {
    isLoading,
    isNotFound,
    loadError,
    retry,
    scenario,
    competitions,
    activeCompetition,
    setSelectedCompetitionId,
    activeDivision,
    activeCupSummary,
    rows,
    zones,
    summary,
    rankings,
    userClubId,
    isMemberOfFederation,
    hasActiveSeason,
    isDraftLocked,
    isSeasonFinished,
    buildRankingHref,
  } = useFederationStandings({
    federationId,
  });

  const [inspectedClubId, setInspectedClubId] = useState<string | null>(null);
  const inspectedRow: EnrichedClubStandingRow | null = inspectedClubId
    ? (rows.find((row) => row.club.id === inspectedClubId) ?? null)
    : null;

  const handleSelectCompetition = (competitionId: string) => {
    setInspectedClubId(null);
    setSelectedCompetitionId(competitionId);
  };

  if (isLoading) {
    return <FederationStandingsLoading />;
  }

  if (isNotFound) {
    notFound();
  }

  if (loadError || !scenario) {
    return (
      <FederationRouteErrorCard
        title="Não Foi Possível Carregar a Classificação"
        description={
          loadError?.message ??
          "Não foi possível obter os dados das competições desta federação."
        }
        errorCode={loadError?.code}
        onRetry={retry}
      />
    );
  }

  if (!activeCompetition) {
    return (
      <div className="flex flex-col gap-5 pb-12 pt-4">
        <FederationBridgeNoticeCard
          tone="secondary"
          headingAs="h1"
          eyebrow={
            hasActiveSeason
              ? `${scenario.federationName} • ${scenario.seasonLabel}`
              : `${scenario.federationName} • Entre Temporadas`
          }
          title={
            hasActiveSeason
              ? "Nenhuma Competição Provisionada Nesta Temporada"
              : "Federação Entre Temporadas"
          }
          icon={<Trophy className="size-6" aria-hidden="true" />}
          description={
            hasActiveSeason
              ? "Esta temporada ainda não possui divisões ou copas ativas configuradas para exibição na classificação."
              : "Ainda não há uma temporada ativa configurada nesta federação. Assim que uma nova temporada for aberta pela comissão, a classificação aparecerá aqui."
          }
          actions={
            <Button
              asChild
              className="h-9 gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link href="/app">
                <LayoutDashboard className="size-3.5" aria-hidden="true" />
                <span>Voltar ao Painel</span>
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  const isCup = activeCompetition.kind === "cup";
  const statusBadgeLabel = isDraftLocked
    ? "Pré-Temporada • Aguardando Draft"
    : isSeasonFinished
      ? "Temporada Encerrada"
      : "Pré-Temporada • Sem Rodadas Homologadas";

  const divisionFormatLabel =
    activeDivision?.format === "points_knockout"
      ? LEAGUE_FORMAT_LABELS.points_knockout
      : LEAGUE_FORMAT_LABELS.points;
  const divisionMatchFormatLabel =
    activeDivision?.matchFormat === "single"
      ? LEAGUE_MATCH_FORMAT_LABELS.single
      : LEAGUE_MATCH_FORMAT_LABELS.round_trip;

  const cupCategoryLabel =
    activeCupSummary && activeCupSummary.category in CUP_CATEGORY_LABELS
      ? CUP_CATEGORY_LABELS[
          activeCupSummary.category as keyof typeof CUP_CATEGORY_LABELS
        ]
      : "Copa";
  const cupFormatLabel =
    activeCupSummary && activeCupSummary.format in CUP_FORMAT_LABELS
      ? CUP_FORMAT_LABELS[
          activeCupSummary.format as keyof typeof CUP_FORMAT_LABELS
        ]
      : "Mata-Mata";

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
            ? `Estrutura oficial de ${activeCompetition.name} sincronizada à temporada ${scenario.seasonLabel}. Chaves e confrontos são gerados a partir das partidas homologadas.`
            : `Tabela oficial de ${scenario.federationName} sincronizada aos clubes, elencos e zonas configuradas para ${activeCompetition.name}.`
        }
      />

      {isDraftLocked && (
        <FederationBridgeNoticeCard
          tone="secondary"
          eyebrow="Pré-Temporada • Aguardando Sala de Draft"
          title="Competição Sincronizada — Aguardando Conclusão do Draft"
          icon={<Dices className="size-6" aria-hidden="true" />}
          description={
            <>
              Os clubes e as regras oficiais de{" "}
              <strong className="text-foreground">
                {activeCompetition.name}
              </strong>{" "}
              já estão ativos. Pontos, rodadas e estatísticas começam a ser
              computados após a conclusão da Sala de Draft e das partidas da
              Fase 5.
            </>
          }
          actions={
            <>
              <Button
                asChild
                className="h-9 gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              >
                <Link href={`/app/federations/${federationId}/draft`}>
                  <Dices className="size-3.5" aria-hidden="true" />
                  <span>Abrir Sala de Draft</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <Link href={`/app/federations/${federationId}/onboarding`}>
                  <UserCheck className="size-3.5" aria-hidden="true" />
                  <span>Vínculo &amp; Lobby</span>
                </Link>
              </Button>
            </>
          }
        />
      )}

      {isCup && activeCupSummary ? (
        <FederationBridgeNoticeCard
          tone="secondary"
          eyebrow={`${cupCategoryLabel} • Módulo de Competições Vivas (Fase 5)`}
          title={`${activeCupSummary.name} em Pré-Temporada`}
          icon={<Trophy className="size-6" aria-hidden="true" />}
          description={
            <>
              A copa{" "}
              <strong className="text-foreground">
                {activeCupSummary.name} ({activeCupSummary.acronym})
              </strong>{" "}
              está provisionada na federação e aguardando a geração oficial de
              participantes e chaves pelo motor de competições da Fase 5. Nenhum
              grupo ou placar fictício é exibido antes dos jogos reais.
            </>
          }
          actions={
            <>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
              >
                <Link href={`/app/federations/${federationId}/squad`}>
                  <Shirt className="size-3.5" aria-hidden="true" />
                  <span>Meu Elenco</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <Link href={`/app/federations/${federationId}/finances`}>
                  <Landmark className="size-3.5" aria-hidden="true" />
                  <span>Tesouraria</span>
                </Link>
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Formato Oficial
              </span>
              <p className="mt-1 font-heading text-sm font-black uppercase text-foreground">
                {cupFormatLabel}
              </p>
            </div>
            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Vagas Configuradas
              </span>
              <p className="mt-1 font-heading text-sm font-black uppercase tabular-nums text-foreground">
                {activeCupSummary.clubsCount} clubes
              </p>
            </div>
            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Categoria
              </span>
              <p className="mt-1 font-heading text-sm font-black uppercase text-foreground">
                {cupCategoryLabel}
              </p>
            </div>
          </div>
        </FederationBridgeNoticeCard>
      ) : activeDivision ? (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <div className="rounded-xl border border-border/80 bg-bento-card p-4">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Formato da Liga
              </span>
              <p className="mt-1 font-heading text-sm font-black uppercase text-foreground">
                {divisionFormatLabel}
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                {divisionMatchFormatLabel}
              </p>
            </div>
            <div className="rounded-xl border border-border/80 bg-bento-card p-4">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Rodadas Previstas
              </span>
              <p className="mt-1 font-heading text-lg font-black uppercase tabular-nums text-primary">
                0 / {summary.totalRounds}
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                Aguardando início da Fase 5
              </p>
            </div>
            <div className="rounded-xl border border-border/80 bg-bento-card p-4">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Clubes na Divisão
              </span>
              <p className="mt-1 font-heading text-lg font-black uppercase tabular-nums text-foreground">
                {rows.length}
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                {rows.filter((row) => row.club.managerId !== null).length}{" "}
                ocupados •{" "}
                {rows.filter((row) => row.club.managerId === null).length} vagos
              </p>
            </div>
            <div className="rounded-xl border border-border/80 bg-bento-card p-4">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Zonas Configuradas
              </span>
              <p className="mt-1 font-heading text-lg font-black uppercase tabular-nums text-secondary">
                {zones.length}
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                {zones.length > 0
                  ? zones.map((zone) => zone.shortLabel).join(" • ")
                  : "Tabela única sem zonas"}
              </p>
            </div>
          </div>

          <StandingsLeagueTable
            key={activeDivision.id}
            divisionName={activeDivision.name}
            seasonLabel={scenario.seasonLabel}
            rows={rows}
            zones={zones}
            userClubId={userClubId}
            hasSeasonStarted={false}
            isLiveDraftPending={scenario.isLiveDraftPending}
            selectedClubId={inspectedClubId}
            onInspectClub={(row) => setInspectedClubId(row.club.id)}
          />

          <FederationBridgeNoticeCard
            tone="primary"
            eyebrow="Motor de Competições & Partidas • Fase 5 em Implantação"
            title="Tabela Sincronizada em Modo Pré-Temporada"
            icon={<CalendarDays className="size-6" aria-hidden="true" />}
            description="Todos os clubes, divisões, técnicos e zonas acima refletem o banco de dados real da sua federação. Assim que o motor de rodadas e súmulas da Fase 5 for ativado, pontuação, saldo de gols, forma recente e rankings individuais serão alimentados automaticamente pelos jogos homologados."
            actions={
              <>
                <Button
                  asChild
                  variant="outline"
                  className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
                >
                  <Link href={`/app/federations/${federationId}/squad`}>
                    <Shirt className="size-3.5" aria-hidden="true" />
                    <span>Gerir Elenco</span>
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
                >
                  <Link href={`/app/federations/${federationId}/finances`}>
                    <Landmark className="size-3.5" aria-hidden="true" />
                    <span>Ver Tesouraria</span>
                  </Link>
                </Button>
              </>
            }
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
