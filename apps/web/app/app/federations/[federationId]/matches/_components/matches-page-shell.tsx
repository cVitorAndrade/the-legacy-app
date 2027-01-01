"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  Dices,
  Gamepad2,
  Landmark,
  Layers,
  LayoutDashboard,
  Scale,
  ShieldCheck,
  Shirt,
  Swords,
  Trophy,
  UserCheck,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import {
  FederationBridgeNoticeCard,
  FederationRouteErrorCard,
} from "../../../../../../components/federation-route-feedback";
import {
  CARD_COUNT_SCOPE_LABELS,
  CONFLICT_RESOLVER_LABELS,
  EXPIRE_ACTION_LABELS,
  PLAYER_RATINGS_MODE_LABELS,
  RESULT_APPROVAL_MODE_LABELS,
  RESULT_DETAIL_LABELS,
  RESULT_REGISTER_MODE_LABELS,
  formatCompactCurrencyAmount,
  getFederationInitials,
  getSafeImageUrl,
} from "../../../../../../lib/formatters";
import FederationMatchesLoading from "../loading";
import { useFederationMatches } from "./use-federation-matches";

interface MatchesPageShellProps {
  federationId: string;
}

export function MatchesPageShell({ federationId }: MatchesPageShellProps) {
  const { selectFederation } = useActiveFederation();
  const {
    isLoading,
    isNotFound,
    loadError,
    retry,
    scenario,
    competitions,
    selectedCompetitionId,
    activeCompetition,
    setSelectedCompetitionId,
    policy,
    operationsSummary,
    hasActiveSeason,
    isDraftLocked,
    isSeasonFinished,
    isMemberOfFederation,
  } = useFederationMatches({
    federationId,
  });

  if (isLoading) {
    return <FederationMatchesLoading />;
  }

  if (isNotFound) {
    notFound();
  }

  if (loadError || !scenario) {
    return (
      <FederationRouteErrorCard
        title="Não Foi Possível Carregar a Central de Jogos"
        description={
          loadError?.message ??
          "Não foi possível obter os dados de competições e partidas desta federação."
        }
        errorCode={loadError?.code}
        onRetry={retry}
      />
    );
  }

  const safeFedLogo = getSafeImageUrl(scenario.logo);
  const { matchReporting } = operationsSummary;
  const standingsHref = activeCompetition
    ? `/app/federations/${federationId}/standings?competition=${encodeURIComponent(activeCompetition.id)}`
    : `/app/federations/${federationId}/standings`;

  const statusBadgeLabel = !hasActiveSeason
    ? "Entre Temporadas"
    : isDraftLocked
      ? "Pré-Temporada • Aguardando Draft"
      : isSeasonFinished
        ? "Temporada Encerrada"
        : "Pré-Temporada • Fase 5 em Implantação";

  return (
    <div className="flex flex-col gap-5 pb-12 pt-4">
      <nav
        aria-label="Navegação da federação"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Link
            href="/app/federations"
            className="inline-flex items-center gap-1.5 font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Federações</span>
          </Link>
          <span aria-hidden="true">/</span>
          {isMemberOfFederation ? (
            <button
              type="button"
              onClick={() =>
                selectFederation(federationId, { navigateTo: "dashboard" })
              }
              className="cursor-pointer font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {scenario.federationName}
            </button>
          ) : (
            <span className="font-heading font-bold uppercase tracking-wider text-muted-foreground">
              {scenario.federationName}
            </span>
          )}
          <span aria-hidden="true">/</span>
          <span
            aria-current="page"
            className="font-heading font-bold uppercase tracking-wider text-primary"
          >
            Central de Jogos
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:bg-card hover:text-secondary"
          >
            <Link href={standingsHref}>
              <Trophy className="size-3.5 text-secondary" aria-hidden="true" />
              <span>Classificação</span>
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              selectFederation(federationId, { navigateTo: "dashboard" })
            }
            className="h-8 cursor-pointer gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/45 hover:bg-card hover:text-primary"
          >
            <LayoutDashboard
              className="size-3.5 text-primary"
              aria-hidden="true"
            />
            <span>Painel</span>
          </Button>
        </div>
      </nav>

      <header className="relative overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-linear-to-r from-primary via-secondary to-quaternary/70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 size-64 rounded-full bg-primary/10 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
              <Avatar className="size-14 shrink-0 rounded-xl border border-primary/40 bg-card shadow-lg sm:size-16">
                {safeFedLogo && (
                  <AvatarImage
                    src={safeFedLogo}
                    alt={`Escudo de ${scenario.federationName}`}
                    className="object-cover"
                  />
                )}
                <AvatarFallback className="rounded-xl bg-primary/12 font-heading text-base font-black uppercase text-primary">
                  {getFederationInitials(scenario.federationName)}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-sm border border-secondary/45 bg-secondary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full bg-secondary motion-safe:animate-pulse"
                    />
                    <span>{statusBadgeLabel}</span>
                  </span>
                  <span className="rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground">
                    {scenario.seasonLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    <Gamepad2
                      className="size-3 text-primary"
                      aria-hidden="true"
                    />
                    <span>{scenario.patchLabel}</span>
                  </span>
                </div>

                <h1 className="font-heading text-2xl font-black uppercase tracking-tighter text-foreground sm:text-3xl">
                  Central de{" "}
                  <span className="text-accent-foreground drop-shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_55%,transparent)]">
                    Jogos
                  </span>
                </h1>
                <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground">
                  {activeCompetition
                    ? `Regras de súmula, prazos, disciplina e calendário oficial de ${activeCompetition.name} (${scenario.federationName}).`
                    : `Regras oficiais de súmula, prints, arbitragem e rodadas configuradas para ${scenario.federationName}.`}
                </p>
              </div>
            </div>

            {hasActiveSeason && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-background/75 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground">
                  <ShieldCheck
                    className="size-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span>{RESULT_DETAIL_LABELS[policy.resultDetailLevel]}</span>
                </span>
                {policy.requireScoreScreenshot && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-secondary/45 bg-secondary/12 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary">
                    <Camera className="size-3.5" aria-hidden="true" />
                    <span>Print Obrigatório</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-background/75 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <Scale
                    className="size-3.5 text-quaternary"
                    aria-hidden="true"
                  />
                  <span>
                    {CONFLICT_RESOLVER_LABELS[policy.conflictResolver]}
                  </span>
                </span>
              </div>
            )}
          </div>

          {competitions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
              <span className="inline-flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <Layers className="size-3.5" aria-hidden="true" />
                <span>Competição:</span>
              </span>
              <button
                type="button"
                aria-pressed={selectedCompetitionId === "all"}
                onClick={() => setSelectedCompetitionId("all")}
                className={cn(
                  "cursor-pointer rounded-md border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selectedCompetitionId === "all"
                    ? "border-primary/60 bg-primary/15 text-primary"
                    : "border-border/80 bg-background/60 text-muted-foreground hover:text-foreground",
                )}
              >
                Todas ({competitions.length})
              </button>
              {competitions.map((comp) => {
                const isSelected = selectedCompetitionId === comp.id;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedCompetitionId(comp.id)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? comp.kind === "cup"
                          ? "border-secondary/60 bg-secondary/15 text-secondary"
                          : "border-primary/60 bg-primary/15 text-primary"
                        : "border-border/80 bg-background/60 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {comp.kind === "cup" ? (
                      <Swords className="size-3" aria-hidden="true" />
                    ) : (
                      <Trophy className="size-3" aria-hidden="true" />
                    )}
                    <span>{comp.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {!hasActiveSeason ? (
        <FederationBridgeNoticeCard
          tone="secondary"
          eyebrow="Entre Temporadas"
          title="Nenhuma Temporada Ativa Nesta Federação"
          icon={<CalendarDays className="size-6" aria-hidden="true" />}
          description={
            <>
              A federação{" "}
              <strong className="text-foreground">
                {scenario.federationName}
              </strong>{" "}
              está entre temporadas. As regras de súmula e o calendário oficial
              aparecerão aqui assim que uma nova temporada for aberta.
            </>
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
      ) : isDraftLocked ? (
        <FederationBridgeNoticeCard
          tone="secondary"
          eyebrow="Pré-Temporada • Aguardando Sala de Draft"
          title="Calendário Oficial Será Gerado Após o Draft"
          icon={<Dices className="size-6" aria-hidden="true" />}
          description={
            <>
              Assim que a distribuição de clubes e jogadores de{" "}
              <strong className="text-foreground">
                {scenario.federationName}
              </strong>{" "}
              for concluída na Sala de Draft, as rodadas das divisões e chaves
              de copa serão preparadas para agendamento e súmulas na Fase 5.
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
      ) : (
        <FederationBridgeNoticeCard
          tone="primary"
          eyebrow="Módulo de Partidas & Súmula IA-First • Fase 5 em Implantação"
          title="Nenhuma Partida Gerada Ainda Nesta Temporada"
          icon={<CalendarDays className="size-6" aria-hidden="true" />}
          description={
            <>
              A Central de Jogos está conectada ao regulamento real de{" "}
              <strong className="text-foreground">
                {scenario.federationName}
              </strong>{" "}
              (fuso{" "}
              <strong className="text-foreground">
                {scenario.timezone ?? "America/Sao_Paulo"}
              </strong>
              ). Assim que o motor de rodadas, súmula PES 6 e disciplina da Fase
              5 for ativado, os confrontos oficiais aparecerão aqui sem dados
              simulados.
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
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Registro &amp; Súmula
              </dt>
              <dd className="mt-1 font-heading text-xs font-black uppercase text-foreground">
                {RESULT_DETAIL_LABELS[matchReporting.resultDetailLevel]}
              </dd>
              <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                Envio: {RESULT_REGISTER_MODE_LABELS[matchReporting.registerMode]}{" "}
                • Notas PES 6:{" "}
                {PLAYER_RATINGS_MODE_LABELS[matchReporting.playerRatingsMode]}
              </p>
            </div>

            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Aprovação &amp; Prazo
              </dt>
              <dd className="mt-1 font-heading text-xs font-black uppercase text-foreground">
                {RESULT_APPROVAL_MODE_LABELS[matchReporting.approvalMode]}
              </dd>
              <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                {matchReporting.approvalMode === "auto_timed"
                  ? `Janela ${matchReporting.autoApprovalHours}h • Expiração: ${EXPIRE_ACTION_LABELS[matchReporting.expireAction]}`
                  : `Expiração: ${EXPIRE_ACTION_LABELS[matchReporting.expireAction]}`}
              </p>
            </div>

            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Disciplina Oficial
              </dt>
              <dd className="mt-1 font-heading text-xs font-black uppercase text-foreground">
                {operationsSummary.yellowCardSuspensionEnabled ||
                operationsSummary.redCardSuspensionEnabled
                  ? CARD_COUNT_SCOPE_LABELS[operationsSummary.cardCountScope]
                  : "Suspensões desativadas"}
              </dd>
              <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                {operationsSummary.yellowCardSuspensionEnabled
                  ? `Amarelo: ${operationsSummary.yellowCardsThreshold} CA`
                  : "Amarelo: livre"}{" "}
                •{" "}
                {operationsSummary.redCardSuspensionEnabled
                  ? `Vermelho: ${operationsSummary.redCardSuspensionMatches} jogo(s)`
                  : "Vermelho: livre"}
              </p>
            </div>

            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                W.O. &amp; Arbitragem
              </dt>
              <dd className="mt-1 font-heading text-xs font-black uppercase tabular-nums text-foreground">
                Placar {operationsSummary.woDefaultWinnerGoals}×0
              </dd>
              <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                {operationsSummary.woFineEnabled
                  ? `Multa: ${formatCompactCurrencyAmount(operationsSummary.woFineAmount, policy.currencySymbol)}`
                  : "Sem multa financeira"}{" "}
                • {CONFLICT_RESOLVER_LABELS[operationsSummary.conflictResolver]}
              </p>
            </div>
          </dl>
        </FederationBridgeNoticeCard>
      )}
    </div>
  );
}
