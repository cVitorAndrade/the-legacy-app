"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Check,
  ClipboardEdit,
  Crown,
  Flag,
  Scale,
  Server,
  Shield,
  Timer,
  UserCheck,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { getSafeImageUrl } from "../../../_components/federation-types";
import { MatchFixtureCard } from "./match-fixture-card";
import {
  canActorContestPendingReport,
  getClubMatchRoster,
  isPendingReportSentByActorClub,
  type MatchActionActor,
  type MatchFixture,
  type MatchesViewTab,
} from "./matches-engine";

interface MatchesMyAgendaViewProps {
  federationId: string;
  matches: readonly MatchFixture[];
  userClubId: string | null;
  actor: MatchActionActor;
  canResolveConflicts: boolean;
  onInspect: (matchId: string) => void;
  onOpenReport: (matchId: string, mode?: "report" | "contest") => void;
  onConfirmPending: (matchId: string) => void;
  onOpenSchedule: (matchId: string) => void;
  onOpenWalkover: (matchId: string) => void;
  onJumpToTab: (tab: MatchesViewTab) => void;
}

export function MatchesMyAgendaView({
  federationId,
  matches,
  userClubId,
  actor,
  canResolveConflicts,
  onInspect,
  onOpenReport,
  onConfirmPending,
  onOpenSchedule,
  onOpenWalkover,
  onJumpToTab,
}: MatchesMyAgendaViewProps) {
  if (!userClubId) {
    const isStaff = actor.role !== "member";
    const urgentFederationMatches = matches
      .filter(
        (m) =>
          m.status === "conflict" ||
          m.status === "pending_approval" ||
          m.isDeadlineExpired,
      )
      .slice(0, 4);

    return (
      <div className="flex flex-col gap-5">
        <section className="rounded-2xl border border-border/80 bg-bento-card p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-secondary/45 bg-secondary/12 text-secondary">
                {isStaff ? (
                  <Crown
                    className="size-6 text-quaternary"
                    aria-hidden="true"
                  />
                ) : (
                  <Shield className="size-6" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-1">
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                  {isStaff ? "Modo Comissão / Staff" : "Sem Clube Vinculado"}
                </span>
                <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
                  {isStaff
                    ? "Fila Prioritária de Operação da Federação"
                    : "Assuma um Clube para Destravar Sua Agenda de Jogos"}
                </h2>
                <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground">
                  {isStaff
                    ? "Você atua na gestão desta federação sem comandar clube. Acompanhe abaixo conflitos abertos, aprovações pendentes e prazos expirados, ou abra o calendário completo."
                    : "Você pode explorar todo o calendário de rodadas e resultados desta federação. Para agendar horários e enviar súmulas, vincule-se a um clube disponível."}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={() => onJumpToTab("calendar")}
                className="h-9 cursor-pointer gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90"
              >
                <CalendarDays className="size-3.5" aria-hidden="true" />
                <span>Ver Calendário Completo</span>
              </Button>
              {!isStaff && (
                <Button
                  asChild
                  variant="outline"
                  className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
                >
                  <Link href={`/app/federations/${federationId}/onboarding`}>
                    <UserCheck className="size-3.5" aria-hidden="true" />
                    <span>Assumir Clube</span>
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </section>

        {urgentFederationMatches.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Atenção Prioritária na Federação ({urgentFederationMatches.length})
              </h3>
              <button
                type="button"
                onClick={() => onJumpToTab("approvals")}
                className="inline-flex cursor-pointer items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Ver todas as pendências</span>
                <ArrowRight className="size-3" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
              {urgentFederationMatches.map((match) => (
                <MatchFixtureCard
                  key={match.id}
                  match={match}
                  userClubId={userClubId}
                  actor={actor}
                  canResolveConflicts={canResolveConflicts}
                  onInspect={onInspect}
                  onOpenReport={onOpenReport}
                  onConfirmPending={onConfirmPending}
                  onOpenSchedule={onOpenSchedule}
                  onOpenWalkover={onOpenWalkover}
                  onJumpToConflicts={() => onJumpToTab("conflicts")}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  const myMatches = matches.filter(
    (m) => m.homeClub.id === userClubId || m.awayClub.id === userClubId,
  );

  const actionRequiredMatches = myMatches.filter(
    (m) =>
      m.status === "conflict" ||
      (m.status === "pending_approval" &&
        canActorContestPendingReport(m, actor)),
  );

  const awaitingOpponentMatches = myMatches.filter(
    (m) =>
      m.status === "pending_approval" &&
      isPendingReportSentByActorClub(m, actor),
  );

  const upcomingMatches = myMatches
    .filter((m) => m.status === "scheduled")
    .sort((a, b) => a.roundNumber - b.roundNumber);

  const nextMatch = upcomingMatches[0] ?? null;
  const followingMatches = upcomingMatches.slice(1, 5);

  const recentConfirmedMatches = myMatches
    .filter((m) => m.status === "confirmed")
    .sort((a, b) => b.roundNumber - a.roundNumber)
    .slice(0, 4);

  const nextHomeLogo = nextMatch
    ? getSafeImageUrl(nextMatch.homeClub.logoUrl)
    : null;
  const nextAwayLogo = nextMatch
    ? getSafeImageUrl(nextMatch.awayClub.logoUrl)
    : null;

  const myClubInNext = nextMatch
    ? nextMatch.homeClub.id === userClubId
      ? nextMatch.homeClub
      : nextMatch.awayClub
    : null;

  const suspendedOrRiskPlayers = myClubInNext
    ? getClubMatchRoster(myClubInNext, federationId).filter(
        (p) => p.isSuspended || p.isAtCardRisk,
      )
    : [];

  return (
    <div className="flex flex-col gap-5">
      {/* Alerta imediato: Súmulas aguardando sua resposta ou conflito do seu clube */}
      {actionRequiredMatches.length > 0 && (
        <section
          aria-label="Ações urgentes do seu clube"
          className="overflow-hidden rounded-2xl border border-quaternary/55 bg-bento-card shadow-lg"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-quaternary/35 bg-quaternary/10 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <AlertTriangle
                className="size-4 text-quaternary"
                aria-hidden="true"
              />
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-quaternary">
                Ação Imediata Necessária ({actionRequiredMatches.length})
              </h2>
            </div>
            <span className="font-sans text-[11px] text-muted-foreground">
              Confirme o placar enviado pelo adversário ou abra contestação com
              print.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3.5 p-5 xl:grid-cols-2 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
            {actionRequiredMatches.map((match) => (
              <MatchFixtureCard
                key={match.id}
                match={match}
                userClubId={userClubId}
                actor={actor}
                canResolveConflicts={canResolveConflicts}
                onInspect={onInspect}
                onOpenReport={onOpenReport}
                onConfirmPending={onConfirmPending}
                onOpenSchedule={onOpenSchedule}
                onOpenWalkover={onOpenWalkover}
                onJumpToConflicts={() => onJumpToTab("conflicts")}
              />
            ))}
          </div>
        </section>
      )}

      {/* Hero Spotlight: Próximo Confronto do Seu Clube */}
      {nextMatch ? (
        <section
          aria-label="Próximo confronto em destaque"
          className="relative overflow-hidden rounded-2xl border border-primary/45 bg-bento-card shadow-2xl"
        >
          <div
            aria-hidden="true"
            className="h-1 w-full bg-linear-to-r from-primary via-secondary to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 size-60 rounded-full bg-primary/10 blur-3xl"
          />

          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/45 bg-primary/15 px-2 py-0.5 font-heading text-[10px] font-black uppercase tracking-widest text-primary">
                  <Timer className="size-3" aria-hidden="true" />
                  <span>Próximo Confronto</span>
                </span>
                <span className="font-mono text-[11px] font-bold uppercase text-secondary">
                  {nextMatch.competitionName} • {nextMatch.stageLabel}
                </span>
              </div>

              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tabular-nums",
                  nextMatch.isDeadlineExpired
                    ? "border-tertiary/50 bg-tertiary/15 text-tertiary"
                    : nextMatch.isDeadlineUrgent
                      ? "border-quaternary/50 bg-quaternary/12 text-quaternary"
                      : "border-border/80 bg-background/70 text-muted-foreground",
                )}
              >
                <CalendarClock className="size-3" aria-hidden="true" />
                <span>{nextMatch.deadlineLabel}</span>
              </span>
            </div>

            {/* Matchup Grande */}
            <div className="grid grid-cols-1 items-center gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:p-6 tabular-nums">
              {/* Home */}
              <div className="flex min-w-0 items-center gap-3.5">
                <Avatar
                  className={cn(
                    "size-14 shrink-0 rounded-xl border-2 bg-background shadow-md sm:size-16",
                    nextMatch.homeClub.id === userClubId
                      ? "border-primary/65"
                      : "border-border/80",
                  )}
                >
                  {nextHomeLogo && (
                    <AvatarImage
                      src={nextHomeLogo}
                      alt={`Escudo de ${nextMatch.homeClub.name}`}
                      className="object-contain p-1.5"
                    />
                  )}
                  <AvatarFallback className="rounded-xl bg-primary/15 font-heading text-sm font-black text-primary">
                    {nextMatch.homeClub.abbreviation}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    {nextMatch.homeClub.id === userClubId && (
                      <span className="rounded-sm border border-primary/45 bg-primary/15 px-1.5 py-0.25 font-heading text-[9px] font-black uppercase tracking-widest text-primary">
                        Você
                      </span>
                    )}
                    <span className="font-mono text-[10px] font-semibold uppercase text-muted-foreground">
                      {nextMatch.homeClub.standing
                        ? `${nextMatch.homeClub.standing.position}º`
                        : "—"}{" "}
                      • OVR {nextMatch.homeClub.averageOvr?.toFixed(1) ?? "—"}
                    </span>
                  </div>
                  <p className="truncate font-heading text-lg font-black uppercase tracking-tight text-foreground sm:text-2xl">
                    {nextMatch.homeClub.name}
                  </p>
                  <p className="truncate font-sans text-xs text-muted-foreground">
                    Mandante • {nextMatch.homeClub.managerName ?? "Clube vago"}
                  </p>
                </div>
              </div>

              {/* Bloco Central: Horário & Sala */}
              <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-border/80 bg-background/80 px-5 py-3 text-center">
                <span className="font-heading text-xl font-black uppercase tracking-widest text-primary">
                  VS
                </span>
                <span className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                  {nextMatch.kickoffLabel}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[9px] font-bold uppercase",
                    nextMatch.schedule.status === "agreed"
                      ? "border-primary/40 bg-primary/12 text-primary"
                      : nextMatch.schedule.status === "proposed"
                        ? "border-quaternary/45 bg-quaternary/12 text-quaternary"
                        : "border-border/80 bg-card text-muted-foreground",
                  )}
                >
                  {nextMatch.schedule.status === "agreed" ? (
                    <>
                      <Check className="size-2.5" aria-hidden="true" />
                      <span>Horário Confirmado</span>
                    </>
                  ) : nextMatch.schedule.status === "proposed" ? (
                    <span>Proposta Pendente</span>
                  ) : (
                    <span>Horário a Combinar</span>
                  )}
                </span>
                {nextMatch.schedule.serverRoom && (
                  <span className="inline-flex items-center gap-1 font-sans text-[10px] text-muted-foreground">
                    <Server className="size-3 text-secondary" aria-hidden="true" />
                    <span>{nextMatch.schedule.serverRoom}</span>
                  </span>
                )}
              </div>

              {/* Away */}
              <div className="flex min-w-0 flex-row-reverse items-center gap-3.5 text-right">
                <Avatar
                  className={cn(
                    "size-14 shrink-0 rounded-xl border-2 bg-background shadow-md sm:size-16",
                    nextMatch.awayClub.id === userClubId
                      ? "border-primary/65"
                      : "border-border/80",
                  )}
                >
                  {nextAwayLogo && (
                    <AvatarImage
                      src={nextAwayLogo}
                      alt={`Escudo de ${nextMatch.awayClub.name}`}
                      className="object-contain p-1.5"
                    />
                  )}
                  <AvatarFallback className="rounded-xl bg-card font-heading text-sm font-black text-primary">
                    {nextMatch.awayClub.abbreviation}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center justify-end gap-1.5">
                    <span className="font-mono text-[10px] font-semibold uppercase text-muted-foreground">
                      {nextMatch.awayClub.standing
                        ? `${nextMatch.awayClub.standing.position}º`
                        : "—"}{" "}
                      • OVR {nextMatch.awayClub.averageOvr?.toFixed(1) ?? "—"}
                    </span>
                    {nextMatch.awayClub.id === userClubId && (
                      <span className="rounded-sm border border-primary/45 bg-primary/15 px-1.5 py-0.25 font-heading text-[9px] font-black uppercase tracking-widest text-primary">
                        Você
                      </span>
                    )}
                  </div>
                  <p className="truncate font-heading text-lg font-black uppercase tracking-tight text-foreground sm:text-2xl">
                    {nextMatch.awayClub.name}
                  </p>
                  <p className="truncate font-sans text-xs text-muted-foreground">
                    Visitante • {nextMatch.awayClub.managerName ?? "Clube vago"}
                  </p>
                </div>
              </div>
            </div>

            {/* Alerta de disciplina (suspensos / pendurados) + Botões de Operação */}
            <div className="flex flex-col gap-3 border-t border-border/70 bg-background/55 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {suspendedOrRiskPlayers.length > 0 ? (
                  <>
                    <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      Boletim Disciplinar:
                    </span>
                    {suspendedOrRiskPlayers.slice(0, 3).map((player) => (
                      <span
                        key={player.id}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[10px] font-bold",
                          player.isSuspended
                            ? "border-tertiary/50 bg-tertiary/15 text-tertiary"
                            : "border-quaternary/45 bg-quaternary/12 text-quaternary",
                        )}
                      >
                        <span>{player.name}</span>
                        <span>
                          {player.isSuspended ? "SUSPENSO" : "2 CA (Pendurado)"}
                        </span>
                      </span>
                    ))}
                  </>
                ) : (
                  <span className="font-sans text-xs text-muted-foreground">
                    Elenco 100% liberado de suspensões para este confronto.
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  onClick={() => onOpenReport(nextMatch.id, "report")}
                  className="h-9 cursor-pointer gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_25%,transparent)] hover:bg-primary/90"
                >
                  <ClipboardEdit className="size-3.5" aria-hidden="true" />
                  <span>Registrar Placar</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenSchedule(nextMatch.id)}
                  className="h-9 cursor-pointer gap-1.5 border-secondary/45 bg-secondary/10 px-3.5 font-heading text-[11px] font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary"
                >
                  <CalendarClock className="size-3.5" aria-hidden="true" />
                  <span>Combinar Horário</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenWalkover(nextMatch.id)}
                  className="h-9 cursor-pointer gap-1.5 border-tertiary/40 bg-tertiary/10 px-3 font-heading text-[11px] font-bold uppercase tracking-widest text-tertiary hover:bg-tertiary/20 hover:text-tertiary"
                >
                  <Flag className="size-3.5" aria-hidden="true" />
                  <span>Solicitar W.O.</span>
                </Button>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-border bg-bento-card p-8 text-center">
          <CalendarDays
            className="mx-auto mb-2.5 size-8 text-muted-foreground/60"
            aria-hidden="true"
          />
          <h2 className="font-heading text-lg font-black uppercase text-foreground">
            Sem Confrontos Agendados Neste Recorte
          </h2>
          <p className="mt-1 font-sans text-xs text-muted-foreground">
            Todos os jogos do seu clube nesta competição já foram registrados ou
            aguardam abertura da próxima fase.
          </p>
        </section>
      )}

      {/* Aguardando confirmação do adversário */}
      {awaitingOpponentMatches.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-heading text-xs font-black uppercase tracking-widest text-muted-foreground">
            Enviados por Você — Aguardando Adversário (
            {awaitingOpponentMatches.length})
          </h2>
          <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
            {awaitingOpponentMatches.map((match) => (
              <MatchFixtureCard
                key={match.id}
                match={match}
                userClubId={userClubId}
                actor={actor}
                canResolveConflicts={canResolveConflicts}
                onInspect={onInspect}
                onOpenReport={onOpenReport}
                onConfirmPending={onConfirmPending}
                onOpenSchedule={onOpenSchedule}
                onOpenWalkover={onOpenWalkover}
                onJumpToConflicts={() => onJumpToTab("conflicts")}
              />
            ))}
          </div>
        </section>
      )}

      {/* Grade 2 colunas: Próximos Jogos + Últimos Resultados */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
        {/* Próxima Sequência */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
              Próxima Sequência ({followingMatches.length})
            </h2>
            <button
              type="button"
              onClick={() => onJumpToTab("calendar")}
              className="inline-flex cursor-pointer items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Calendário Completo</span>
              <ArrowRight className="size-3" aria-hidden="true" />
            </button>
          </div>

          {followingMatches.length > 0 ? (
            <div className="flex flex-col gap-3">
              {followingMatches.map((match) => (
                <MatchFixtureCard
                  key={match.id}
                  match={match}
                  userClubId={userClubId}
                  actor={actor}
                  canResolveConflicts={canResolveConflicts}
                  onInspect={onInspect}
                  onOpenReport={onOpenReport}
                  onConfirmPending={onConfirmPending}
                  onOpenSchedule={onOpenSchedule}
                  onOpenWalkover={onOpenWalkover}
                  compact
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-border/75 bg-bento-card p-6 text-center font-sans text-xs text-muted-foreground">
              Nenhuma rodada futura aberta além do próximo confronto.
            </div>
          )}
        </section>

        {/* Últimos Resultados do Clube */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
              Últimos Resultados Homologados ({recentConfirmedMatches.length})
            </h2>
            <button
              type="button"
              onClick={() => onJumpToTab("conflicts")}
              className="inline-flex cursor-pointer items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Scale className="size-3 text-tertiary" aria-hidden="true" />
              <span>Arbitragem</span>
            </button>
          </div>

          {recentConfirmedMatches.length > 0 ? (
            <div className="flex flex-col gap-3">
              {recentConfirmedMatches.map((match) => (
                <MatchFixtureCard
                  key={match.id}
                  match={match}
                  userClubId={userClubId}
                  actor={actor}
                  canResolveConflicts={canResolveConflicts}
                  onInspect={onInspect}
                  onOpenReport={onOpenReport}
                  onConfirmPending={onConfirmPending}
                  onOpenSchedule={onOpenSchedule}
                  onOpenWalkover={onOpenWalkover}
                  compact
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-border/75 bg-bento-card p-6 text-center font-sans text-xs text-muted-foreground">
              Nenhum resultado homologado registrado ainda nesta temporada.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
