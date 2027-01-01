"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Info, LayoutDashboard, Trophy } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  FederationBridgeNoticeCard,
  FederationRouteErrorCard,
} from "../../../../../../../components/federation-route-feedback";
import {
  PLAYER_RATINGS_MODE_LABELS,
  RESULT_DETAIL_LABELS,
} from "../../../../../../../lib/formatters";
import type { StandingRankingSlug } from "../../../../../../../types/standings";
import { StandingsHeaderNav } from "../../_components/standings-header-nav";
import { useFederationStandings } from "../../_components/use-federation-standings";
import FederationStandingRankingLoading from "../loading";

const RANKING_HEADER_COPY: Record<
  StandingRankingSlug,
  { prefix: string; highlight: string; subtitle: string }
> = {
  scorers: {
    prefix: "Ranking de",
    highlight: "Artilharia",
    subtitle:
      "Chuteira de Ouro da competição — maiores goleadores, gols de pênalti, faltas e eficiência por partida.",
  },
  assists: {
    prefix: "Líderes em",
    highlight: "Assistências",
    subtitle:
      "Os grandes garçons da temporada — passes para gol e participação direta em gols (G+A).",
  },
  goalkeepers: {
    prefix: "Ranking",
    highlight: "Luva de Ouro",
    subtitle:
      "As muralhas da competição — jogos sem sofrer gol (clean sheets) e média de gols sofridos.",
  },
  ratings: {
    prefix: "Corrida pelo",
    highlight: "Craque (MVP)",
    subtitle:
      "Prêmios de Melhor em Campo (MOTM) e nota média PES 6 acumulados na temporada.",
  },
  discipline: {
    prefix: "Disciplina &",
    highlight: "Fair Play",
    subtitle:
      "Controle de cartões amarelos, 2º amarelo e vermelhos, suspensões ativas e ranking Fair Play oficial dos clubes.",
  },
};

interface IndividualRankingShellProps {
  federationId: string;
  ranking: StandingRankingSlug;
}

export function IndividualRankingShell({
  federationId,
  ranking,
}: IndividualRankingShellProps) {
  const {
    isLoading,
    isNotFound,
    loadError,
    retry,
    scenario,
    competitions,
    activeCompetition,
    setSelectedCompetitionId,
    isMemberOfFederation,
    hasActiveSeason,
    isDraftLocked,
    isSeasonFinished,
    operationsSummary,
    buildRankingHref,
  } = useFederationStandings({
    federationId,
  });

  if (isLoading) {
    return <FederationStandingRankingLoading />;
  }

  if (isNotFound) {
    notFound();
  }

  if (loadError || !scenario) {
    return (
      <FederationRouteErrorCard
        title="Não Foi Possível Carregar o Ranking"
        description={
          loadError?.message ??
          "Não foi possível obter os dados de estatísticas desta federação."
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
              ? "Nenhuma Competição Disponível para Rankings"
              : "Federação Entre Temporadas"
          }
          icon={<Trophy className="size-6" aria-hidden="true" />}
          description={
            hasActiveSeason
              ? "Esta temporada ainda não possui competições configuradas para rankings individuais."
              : "Ainda não há uma temporada ativa nesta federação. Os rankings individuais serão habilitados assim que uma temporada for aberta."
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

  const copy = RANKING_HEADER_COPY[ranking];
  const { resultDetailLevel, playerRatingsMode } =
    operationsSummary.matchReporting;

  // Regra: MAT-RPT-01 — ratings exige full_with_cards E playerRatingsMode !== "off"
  const isDisabledByDetailLevel =
    (ranking === "scorers" && resultDetailLevel === "score_only") ||
    (ranking === "assists" && resultDetailLevel !== "full_with_cards") ||
    (ranking === "discipline" && resultDetailLevel !== "full_with_cards") ||
    (ranking === "ratings" &&
      (resultDetailLevel !== "full_with_cards" || playerRatingsMode === "off"));

  const statusBadgeLabel = isDraftLocked
    ? "Pré-Temporada • Aguardando Draft"
    : isSeasonFinished
      ? "Temporada Encerrada"
      : "Pré-Temporada • Sem Jogos Homologados";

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

      <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-bento-card px-6 py-16 text-center">
        <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-secondary/40 bg-secondary/12 text-secondary">
          {isDisabledByDetailLevel ? (
            <Info className="size-7" aria-hidden="true" />
          ) : (
            <Trophy className="size-7" aria-hidden="true" />
          )}
        </div>
        <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
          {isDisabledByDetailLevel
            ? `${copy.highlight} Não Coletado Neste Modo de Súmula`
            : "Estatísticas Individuais em Pré-Temporada"}
        </h2>
        <p className="mt-2 max-w-lg font-sans text-xs leading-relaxed text-muted-foreground">
          {isDisabledByDetailLevel ? (
            <>
              Esta temporada utiliza o modo de súmula{" "}
              <strong className="text-foreground">
                {RESULT_DETAIL_LABELS[resultDetailLevel]}
              </strong>{" "}
              (Notas PES 6:{" "}
              <strong className="text-foreground">
                {PLAYER_RATINGS_MODE_LABELS[playerRatingsMode]}
              </strong>
              ), portanto este ranking individual permanece inativo conforme o
              regulamento da federação.
            </>
          ) : (
            <>
              Assim que as primeiras partidas oficiais de{" "}
              <strong className="text-foreground">
                {activeCompetition.name}
              </strong>{" "}
              forem homologadas na Fase 5 (modo{" "}
              <strong className="text-foreground">
                {RESULT_DETAIL_LABELS[resultDetailLevel]}
              </strong>
              ), o ranking de {copy.highlight} será atualizado automaticamente
              aqui sem dados fictícios.
            </>
          )}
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
                ? "Voltar para Visão da Copa"
                : "Voltar para Tabela Geral"}
            </span>
          </Link>
        </Button>
      </section>
    </div>
  );
}
