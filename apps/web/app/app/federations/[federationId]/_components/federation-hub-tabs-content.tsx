"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Coins,
  Crown,
  Dices,
  Gavel,
  History,
  Landmark,
  Lock,
  Shield,
  Shirt,
  Snowflake,
  Star,
  Ticket,
  Timer,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../lib/utils";
import { getSafeImageUrl } from "../../_components/federation-types";
import type {
  ClubBindingAuditEntry,
  OnboardingClub,
  OnboardingDivision,
} from "../../_shared/club-assignment";
import {
  MARKET_STATUS_LABELS,
  MEMBERSHIP_ROLE_LABELS,
  MEMBERSHIP_STATUS_LABELS,
  type UserFederationMembership,
} from "../../_shared/user-memberships";
import { formatCompactCurrencyAmount } from "../../new/finances/_components/finances-types";
import type { FederationOnboardingScenario } from "../onboarding/_components/onboarding-mock-data";

export type FederationHubTabKey =
  | "overview"
  | "squad"
  | "matches"
  | "competitions"
  | "finances";

interface FederationHubTabContentProps {
  activeTab: FederationHubTabKey;
  federationId: string;
  scenario: FederationOnboardingScenario;
  liveClubs: readonly OnboardingClub[];
  membership: UserFederationMembership | null;
  auditLog: readonly ClubBindingAuditEntry[];
  onSwitchTab: (tab: FederationHubTabKey) => void;
}

function formatDeterministicAuditDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const parts = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Sao_Paulo",
  }).formatToParts(date);
  const day = parts.find((part) => part.type === "day")?.value ?? "00";
  const month = parts.find((part) => part.type === "month")?.value ?? "00";
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${day}/${month} ${hour}:${minute}`;
}

function buildFixturesPreview(
  club: OnboardingClub,
  allClubs: readonly OnboardingClub[],
): Array<{
  id: string;
  roundLabel: string;
  opponent: OnboardingClub;
  isHome: boolean;
  kickoffLabel: string;
  status: "next" | "scheduled";
}> {
  const rivals = allClubs.filter(
    (candidate) =>
      candidate.id !== club.id && candidate.divisionId === club.divisionId,
  );
  const pool =
    rivals.length > 0
      ? rivals
      : allClubs.filter((candidate) => candidate.id !== club.id);

  const slots = [
    "Hoje • 21:00",
    "Qui • 20:30",
    "Sáb • 19:00",
    "Dom • 21:30",
    "Ter • 22:00",
  ] as const;

  const baseRound = (club.standing?.played ?? 0) + 1;

  return pool.slice(0, 5).map((opponent, index) => ({
    id: `fix-${club.id}-${opponent.id}`,
    roundLabel: `Rodada ${String(baseRound + index).padStart(2, "0")}`,
    opponent,
    isHome: index % 2 === 0,
    kickoffLabel: slots[index % slots.length] ?? "Em breve",
    status: index === 0 ? "next" : "scheduled",
  }));
}

function NoClubNotice({
  federationId,
  membership,
  title,
  description,
}: {
  federationId: string;
  membership: UserFederationMembership | null;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-bento-card px-6 py-14 text-center">
      <Shield
        className="mb-3 size-10 text-muted-foreground/60"
        aria-hidden="true"
      />
      <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
        {title}
      </h2>
      <p className="mt-2 max-w-md font-sans text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Button
          asChild
          variant="default"
          className="h-10 gap-2 bg-primary px-5 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
        >
          <Link href={`/app/federations/${federationId}/onboarding`}>
            <UserCheck className="size-4" aria-hidden="true" />
            <span>
              {membership?.status === "pending_request"
                ? "Ver Minha Solicitação"
                : membership?.status === "waitlist"
                  ? "Ver Fila de Espera"
                  : "Assumir um Clube"}
            </span>
          </Link>
        </Button>
      </div>
    </div>
  );
}

function renderDivisionOccupancyCard(
  division: OnboardingDivision,
  liveClubs: readonly OnboardingClub[],
) {
  const divClubs = liveClubs.filter((club) => club.divisionId === division.id);
  const occupied = divClubs.filter((club) => club.managerId !== null).length;
  const total = divClubs.length;
  const pct = total > 0 ? Math.round((occupied / total) * 100) : 0;

  return (
    <div
      key={division.id}
      className="rounded-lg border border-border/70 bg-card/55 p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
          {division.name}
        </span>
        <span className="font-mono text-xs font-semibold tabular-nums text-primary">
          {occupied}/{total} ocupados
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={`Ocupação de ${division.name}`}
        aria-valuenow={occupied}
        aria-valuemin={0}
        aria-valuemax={total}
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-background/80"
      >
        <div
          className="h-full w-full origin-left rounded-full bg-primary transition-transform motion-reduce:transition-none"
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      </div>
    </div>
  );
}

export function FederationHubTabsContent({
  activeTab,
  federationId,
  scenario,
  liveClubs,
  membership,
  auditLog,
  onSwitchTab,
}: FederationHubTabContentProps) {
  const club = membership?.club ?? null;
  const safeClubLogoUrl = club ? getSafeImageUrl(club.logoUrl) : null;
  const marketHref = `/app/league/${federationId}/market`;
  const onboardingHref = `/app/federations/${federationId}/onboarding`;
  const invitesHref = `/app/federations/${federationId}/invites`;

  if (activeTab === "overview") {
    return (
      <div className="space-y-5">
        {/* Card do Clube sob comando OU banner de status sem clube */}
        {club ? (
          <section
            aria-label="Resumo do seu clube nesta federação"
            className="overflow-hidden rounded-xl border border-primary/40 bg-bento-card shadow-xl"
          >
            <div
              aria-hidden="true"
              className="h-1 w-full bg-linear-to-r from-primary via-secondary to-transparent"
            />
            <div className="space-y-5 p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <Avatar className="size-16 shrink-0 rounded-xl border-2 border-primary/45 bg-card shadow-lg">
                    {safeClubLogoUrl && (
                      <AvatarImage
                        src={safeClubLogoUrl}
                        alt={`Escudo de ${club.name}`}
                        className="object-contain p-1.5"
                      />
                    )}
                    <AvatarFallback className="rounded-xl bg-primary/15 font-heading text-base font-black uppercase text-primary">
                      {club.abbreviation}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-primary/15 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                        <CheckCircle2 className="size-3" aria-hidden="true" />
                        <span>Seu Clube Ativo</span>
                      </span>
                      <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                        {club.divisionName}
                      </span>
                    </div>
                    <h2 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
                      {club.name}
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    asChild
                    variant="default"
                    size="sm"
                    className="h-9 gap-1.5 bg-primary px-4 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                  >
                    <Link href={marketHref}>
                      <Gavel className="size-3.5" aria-hidden="true" />
                      <span>Abrir Mercado</span>
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onSwitchTab("squad")}
                    className="h-9 cursor-pointer gap-1.5 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
                  >
                    <Shirt className="size-3.5" aria-hidden="true" />
                    <span>Ver Elenco</span>
                  </Button>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 tabular-nums">
                <div className="rounded-lg border border-border/70 bg-card/55 p-3.5">
                  <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    <Trophy
                      className="size-3.5 text-secondary"
                      aria-hidden="true"
                    />
                    <span>Classificação</span>
                  </dt>
                  <dd className="mt-1 font-heading text-lg font-black text-foreground">
                    {club.standing
                      ? `${club.standing.position}º (${club.standing.points} pts)`
                      : "Pré-temporada"}
                  </dd>
                </div>

                <div className="rounded-lg border border-border/70 bg-card/55 p-3.5">
                  <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    <Coins
                      className="size-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>Caixa Disponível</span>
                  </dt>
                  <dd className="mt-1 font-heading text-lg font-black text-primary">
                    {formatCompactCurrencyAmount(
                      club.budget,
                      club.currencySymbol,
                    )}
                  </dd>
                </div>

                <div className="rounded-lg border border-border/70 bg-card/55 p-3.5">
                  <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    <Users
                      className="size-3.5 text-secondary"
                      aria-hidden="true"
                    />
                    <span>Elenco / OVR</span>
                  </dt>
                  <dd className="mt-1 font-heading text-lg font-black text-foreground">
                    {scenario.isLiveDraftPending
                      ? "Draft pendente"
                      : `${club.squadCount} • ${club.averageOvr?.toFixed(1) ?? "—"}`}
                  </dd>
                </div>

                <div className="rounded-lg border border-border/70 bg-card/55 p-3.5">
                  <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    <Timer
                      className="size-3.5 text-quaternary"
                      aria-hidden="true"
                    />
                    <span>Próximo Jogo</span>
                  </dt>
                  <dd className="mt-1 truncate font-heading text-sm font-black uppercase text-foreground">
                    {membership?.nextMatch
                      ? `vs ${membership.nextMatch.opponentAbbreviation} • ${membership.nextMatch.kickoffLabel}`
                      : "A definir"}
                  </dd>
                </div>
              </dl>
            </div>
          </section>
        ) : (
          <section className="flex flex-col gap-4 rounded-xl border border-secondary/40 bg-bento-card p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-quaternary/45 bg-quaternary/12 text-quaternary">
                {membership?.status === "staff" ? (
                  <Crown className="size-5" aria-hidden="true" />
                ) : (
                  <UserCheck
                    className="size-5 text-secondary"
                    aria-hidden="true"
                  />
                )}
              </div>
              <div className="space-y-1">
                <p className="font-heading text-xs font-bold uppercase tracking-widest text-secondary">
                  {membership
                    ? `${MEMBERSHIP_ROLE_LABELS[membership.role]} • ${MEMBERSHIP_STATUS_LABELS[membership.status]}`
                    : "Visitante na Federação"}
                </p>
                <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
                  {membership?.status === "staff"
                    ? "Atuação de Staff / Organização (Sem Clube)"
                    : "Você Ainda Não Comanda um Clube Aqui"}
                </h2>
                <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                  {membership?.status === "staff"
                    ? "Você pode gerenciar convites, acompanhar a tabela e administrar vínculos sem ocupar nenhuma vaga de clube."
                    : "Acesse o lobby de vínculo para escolher um clube livre, enviar preferências ou confirmar presença no sorteio."}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {membership && membership.role !== "member" && (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5 border-quaternary/45 bg-quaternary/10 font-heading text-xs font-bold uppercase tracking-widest text-quaternary hover:bg-quaternary/20 hover:text-quaternary"
                >
                  <Link href={invitesHref}>
                    <Ticket className="size-3.5" aria-hidden="true" />
                    <span>Convites</span>
                  </Link>
                </Button>
              )}
              <Button
                asChild
                variant="default"
                size="sm"
                className="h-9 gap-1.5 bg-primary px-4 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              >
                <Link href={onboardingHref}>
                  <UserCheck className="size-3.5" aria-hidden="true" />
                  <span>Ir para Vínculo de Clube</span>
                </Link>
              </Button>
            </div>
          </section>
        )}

        {/* Grade 2 colunas: Destaques + Divisões vs Atividade Recente */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px] xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-5">
            {/* Destaques do elenco */}
            {club && !scenario.isLiveDraftPending && club.highlightPlayers.length > 0 && (
              <section className="space-y-3 rounded-xl border border-border/70 bg-bento-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 font-heading text-xs font-black uppercase tracking-widest text-foreground">
                    <Star
                      className="size-3.5 text-quaternary"
                      aria-hidden="true"
                    />
                    <span>Destaques de {club.name}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => onSwitchTab("squad")}
                    className="inline-flex cursor-pointer items-center gap-1 font-heading text-[11px] font-bold uppercase tracking-wider text-secondary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>Ver elenco</span>
                    <ArrowRight className="size-3" aria-hidden="true" />
                  </button>
                </div>

                <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-3 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
                  {club.highlightPlayers.map((player) => {
                    const posStyle = getPlayerPositionStyle(player.position);
                    return (
                      <li
                        key={player.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/65 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-heading text-xs font-bold text-foreground">
                            {player.name}
                          </p>
                          <span
                            className={cn(
                              "mt-1 inline-block rounded-sm border px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase",
                              posStyle.bg,
                              posStyle.border,
                              posStyle.text,
                            )}
                          >
                            {player.position}
                          </span>
                        </div>
                        <span
                          className={cn(
                            "font-heading text-lg font-black tabular-nums",
                            getRatingTextColor(player.overall),
                          )}
                        >
                          {player.overall}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {/* Divisões da Federação */}
            <section className="space-y-3 rounded-xl border border-border/70 bg-bento-card p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 font-heading text-xs font-black uppercase tracking-widest text-foreground">
                  <Trophy
                    className="size-3.5 text-secondary"
                    aria-hidden="true"
                  />
                  <span>Divisões &amp; Ocupação</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onSwitchTab("competitions")}
                  className="inline-flex cursor-pointer items-center gap-1 font-heading text-[11px] font-bold uppercase tracking-wider text-secondary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>Ver clubes e tabela</span>
                  <ArrowRight className="size-3" aria-hidden="true" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {scenario.divisions.map((division) =>
                  renderDivisionOccupancyCard(division, liveClubs),
                )}
              </div>
            </section>
          </div>

          {/* Atividade Recente */}
          <aside className="min-w-0">
            <section className="rounded-xl border border-border/70 bg-bento-card p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 font-heading text-xs font-black uppercase tracking-widest text-foreground">
                  <History
                    className="size-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span>Atividade Recente</span>
                </h3>
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                  {auditLog.length}
                </span>
              </div>

              {auditLog.length === 0 ? (
                <p className="mt-3 font-sans text-xs text-muted-foreground">
                  Nenhum evento registrado nesta sessão.
                </p>
              ) : (
                <ol className="mt-3 space-y-2.5">
                  {auditLog.slice(0, 8).map((entry) => (
                    <li
                      key={entry.id}
                      className="rounded-lg border border-border/60 bg-background/55 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="truncate font-heading font-bold uppercase tracking-wider text-primary">
                          {entry.actorName}
                        </span>
                        <span className="shrink-0 font-mono tabular-nums text-muted-foreground">
                          {formatDeterministicAuditDate(entry.timestampIso)}
                        </span>
                      </div>
                      <p className="mt-1 font-sans text-[11px] leading-relaxed text-muted-foreground">
                        {entry.summary}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </aside>
        </div>
      </div>
    );
  }

  if (activeTab === "squad") {
    if (!club) {
      return (
        <NoClubNotice
          federationId={federationId}
          membership={membership}
          title="Nenhum Elenco Vinculado"
          description="Você precisa assumir um clube nesta federação para visualizar o plantel, gerenciar titulares e negociar atletas."
        />
      );
    }

    return (
      <section className="space-y-5 rounded-xl border border-border/70 bg-bento-card p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
              Elenco de {club.name}
            </h2>
            <p className="font-sans text-xs text-muted-foreground">
              {scenario.isLiveDraftPending
                ? "Elenco aguardando realização da Sala de Draft desta temporada."
                : `${club.squadCount} atletas registrados • Média OVR ${club.averageOvr?.toFixed(1) ?? "—"} • Base ${scenario.patchLabel}`}
            </p>
          </div>
          <Button
            asChild
            variant="default"
            size="sm"
            className="h-9 gap-1.5 bg-primary px-4 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
          >
            <Link href={marketHref}>
              <Gavel className="size-3.5" aria-hidden="true" />
              <span>Reforçar no Mercado</span>
            </Link>
          </Button>
        </div>

        {scenario.isLiveDraftPending ? (
          <div className="flex items-start gap-3 rounded-lg border border-secondary/40 bg-secondary/10 p-4 text-xs text-secondary">
            <Dices className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <p className="font-sans leading-relaxed">
              Esta federação utiliza draft pós-deploy. Seu clube{" "}
              <strong className="text-foreground">{club.name}</strong> já está
              garantido — os jogadores aparecerão aqui assim que as escolhas do
              draft forem concluídas.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <h3 className="font-heading text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              Jogadores em Destaque (Prévia do Option File)
            </h3>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {club.highlightPlayers.map((player) => {
                const posStyle = getPlayerPositionStyle(player.position);
                return (
                  <li
                    key={player.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-card/55 p-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="truncate font-heading text-sm font-bold text-foreground">
                        {player.name}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase",
                            posStyle.bg,
                            posStyle.border,
                            posStyle.text,
                          )}
                        >
                          {player.position}
                        </span>
                        {player.isPreAllocated && (
                          <span className="font-heading text-[10px] font-bold uppercase text-quaternary">
                            Estrela Base
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={cn(
                        "font-heading text-2xl font-black tabular-nums",
                        getRatingTextColor(player.overall),
                      )}
                    >
                      {player.overall}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    );
  }

  if (activeTab === "matches") {
    if (!club) {
      return (
        <NoClubNotice
          federationId={federationId}
          membership={membership}
          title="Central de Jogos Indisponível Sem Clube"
          description="Assuma um clube nesta federação para visualizar suas rodadas, agendamentos e placares da temporada."
        />
      );
    }

    const fixtures = buildFixturesPreview(club, liveClubs);

    return (
      <section className="space-y-4 rounded-xl border border-border/70 bg-bento-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
              Agenda de Jogos — {club.name}
            </h2>
            <p className="font-sans text-xs text-muted-foreground">
              {club.divisionName} • {scenario.seasonLabel}
            </p>
          </div>
          <span className="rounded-sm border border-border/70 bg-background/60 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Calendário em prévia local
          </span>
        </div>

        <ul className="space-y-2.5">
          {fixtures.map((fixture) => (
            <li
              key={fixture.id}
              className={cn(
                "flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between",
                fixture.status === "next"
                  ? "border-primary/45 bg-primary/8"
                  : "border-border/70 bg-card/50",
              )}
            >
              <div className="flex items-center gap-3">
                <CalendarDays
                  className={cn(
                    "size-4 shrink-0",
                    fixture.status === "next"
                      ? "text-primary"
                      : "text-muted-foreground",
                  )}
                  aria-hidden="true"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[10px] font-bold uppercase text-secondary">
                      {fixture.roundLabel}
                    </span>
                    {fixture.status === "next" && (
                      <span className="rounded-sm border border-primary/40 bg-primary/15 px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                        Próximo Confronto
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-heading text-sm font-black uppercase tracking-wide text-foreground">
                    {fixture.isHome
                      ? `${club.name} (C) vs ${fixture.opponent.name}`
                      : `${fixture.opponent.name} vs ${club.name} (F)`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:justify-end sm:gap-3">
                <span className="font-mono font-semibold text-muted-foreground">
                  {fixture.opponent.managerName
                    ? `Téc.: ${fixture.opponent.managerName}`
                    : "Clube Vago"}
                </span>
                <span className="rounded-md border border-border/70 bg-background/70 px-2.5 py-1 font-heading text-[11px] font-bold uppercase tracking-wider text-foreground tabular-nums">
                  {fixture.kickoffLabel}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (activeTab === "competitions") {
    return (
      <section className="space-y-4 rounded-xl border border-border/70 bg-bento-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
              Clubes &amp; Classificação da Federação
            </h2>
            <p className="font-sans text-xs text-muted-foreground">
              {liveClubs.length} clubes em {scenario.divisions.length}{" "}
              divisão(ões) • {scenario.seasonLabel}
            </p>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
          >
            <Link href={onboardingHref}>
              <UserCheck className="size-3.5" aria-hidden="true" />
              <span>Lobby de Vínculos</span>
            </Link>
          </Button>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border/70">
          <table className="w-full min-w-[680px] text-left text-xs">
            <caption className="sr-only">
              Clubes e classificação da federação
            </caption>
            <thead>
              <tr className="border-b border-border/70 bg-card/60 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <th scope="col" className="px-4 py-3">
                  Clube
                </th>
                <th scope="col" className="px-4 py-3">
                  Divisão
                </th>
                <th scope="col" className="px-4 py-3">
                  Técnico
                </th>
                <th scope="col" className="px-4 py-3">
                  Posição / Pts
                </th>
                <th scope="col" className="px-4 py-3">
                  OVR
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Caixa
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 tabular-nums">
              {liveClubs.map((item) => {
                const isUserClub = club?.id === item.id;
                const safeItemLogo = getSafeImageUrl(item.logoUrl);
                return (
                  <tr
                    key={item.id}
                    className={cn(
                      "transition-colors hover:bg-card/45",
                      isUserClub && "bg-primary/10",
                    )}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-7 shrink-0 rounded-md border border-border/80 bg-background">
                          {safeItemLogo && (
                            <AvatarImage
                              src={safeItemLogo}
                              alt={`Escudo de ${item.name}`}
                              className="object-contain p-0.5"
                            />
                          )}
                          <AvatarFallback className="rounded-md bg-card font-heading text-[9px] font-black text-primary">
                            {item.abbreviation}
                          </AvatarFallback>
                        </Avatar>
                        <span className="font-heading font-bold uppercase text-foreground">
                          {item.name}
                        </span>
                        {isUserClub && (
                          <span className="rounded-sm border border-primary/45 bg-primary/15 px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                            Você
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-sans text-muted-foreground">
                      {item.divisionName}
                    </td>
                    <td className="px-4 py-3">
                      {item.managerName ? (
                        <span className="font-sans text-foreground">
                          {item.managerName}{" "}
                          <span className="text-muted-foreground">
                            @{item.managerUsername}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary">
                          {item.isEconomyFrozen && (
                            <Snowflake
                              className="size-3"
                              aria-hidden="true"
                            />
                          )}
                          <span>Vago</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-heading font-bold text-foreground">
                      {item.standing
                        ? `${item.standing.position}º (${item.standing.points} pts)`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 font-heading font-bold text-foreground">
                      {item.averageOvr?.toFixed(1) ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-heading font-bold text-primary">
                      {formatCompactCurrencyAmount(
                        item.budget,
                        item.currencySymbol,
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  // activeTab === "finances"
  if (!club) {
    return (
      <NoClubNotice
        federationId={federationId}
        membership={membership}
        title="Tesouraria Disponível Após Vínculo"
        description="Assuma um clube nesta federação para acompanhar o saldo, folha salarial e lançamentos do ledger imutável."
      />
    );
  }

  const estimatedPayroll = Math.round(club.budget * 0.18);
  const transferMargin = Math.max(0, club.budget - estimatedPayroll);

  return (
    <section className="space-y-5 rounded-xl border border-border/70 bg-bento-card p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
            Financeiro — {club.name}
          </h2>
          <p className="font-sans text-xs text-muted-foreground">
            Economia isolada desta federação •{" "}
            {MARKET_STATUS_LABELS[membership?.marketStatus ?? "open"]}
          </p>
        </div>
        <Button
          asChild
          variant="default"
          size="sm"
          className="h-9 gap-1.5 bg-primary px-4 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
        >
          <Link href={marketHref}>
            <Gavel className="size-3.5" aria-hidden="true" />
            <span>Ir para Mercado &amp; Leilões</span>
          </Link>
        </Button>
      </div>

      <dl className="grid grid-cols-1 gap-3 md:grid-cols-3 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3 tabular-nums">
        <div className="rounded-lg border border-border/70 bg-card/55 p-4">
          <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <Coins className="size-3.5 text-primary" aria-hidden="true" />
            <span>Saldo Atual do Clube</span>
          </dt>
          <dd className="mt-1 font-heading text-2xl font-black text-primary">
            {formatCompactCurrencyAmount(club.budget, club.currencySymbol)}
          </dd>
        </div>

        <div className="rounded-lg border border-border/70 bg-card/55 p-4">
          <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <Landmark className="size-3.5 text-secondary" aria-hidden="true" />
            <span>Reserva Salarial Estimada</span>
          </dt>
          <dd className="mt-1 font-heading text-2xl font-black text-foreground">
            {formatCompactCurrencyAmount(estimatedPayroll, club.currencySymbol)}
          </dd>
        </div>

        <div className="rounded-lg border border-border/70 bg-card/55 p-4">
          <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <Gavel className="size-3.5 text-quaternary" aria-hidden="true" />
            <span>Margem Livre p/ Lances</span>
          </dt>
          <dd className="mt-1 font-heading text-2xl font-black text-secondary">
            {formatCompactCurrencyAmount(transferMargin, club.currencySymbol)}
          </dd>
        </div>
      </dl>

      <div className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-background/60 p-4 text-xs text-muted-foreground">
        <Lock
          className="mt-0.5 size-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <p className="font-sans leading-relaxed">
          <strong className="font-heading uppercase text-foreground">
            Livro financeiro imutável (somente registros e estornos):
          </strong>{" "}
          assim que o backend financeiro for conectado, cada lance vencedor,
          salário, premiação e multa deste clube será exibido aqui em extrato
          auditável isolado de outros clubes que você comanda em outras
          federações.
        </p>
      </div>
    </section>
  );
}
