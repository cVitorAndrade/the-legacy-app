import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Crown,
  Dices,
  Ticket,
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
import { getSafeImageUrl } from "../federations/_components/federation-types";
import type { OnboardingClub } from "../federations/_shared/club-assignment";
import type { UserFederationMembership } from "../federations/_shared/user-memberships";
import type { UpcomingFixtureItem } from "./active-federation-dashboard-utils";

interface FederationMatchdayCardProps {
  federationId: string;
  membership: UserFederationMembership;
  fixtures: readonly UpcomingFixtureItem[];
  isLiveDraftPending: boolean;
}

function MatchTeamSide({
  club,
  isUserClub,
  align,
}: {
  club: OnboardingClub;
  isUserClub: boolean;
  align: "left" | "right";
}) {
  const safeLogo = getSafeImageUrl(club.logoUrl);

  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-3",
        align === "right" && "flex-row-reverse text-right",
      )}
    >
      <Avatar
        className={cn(
          "size-14 shrink-0 rounded-xl border bg-background shadow-md",
          isUserClub ? "border-primary/55" : "border-border/80",
        )}
      >
        {safeLogo && (
          <AvatarImage
            src={safeLogo}
            alt={`Escudo de ${club.name}`}
            className="object-contain p-1.5"
          />
        )}
        <AvatarFallback
          className={cn(
            "rounded-xl font-heading text-sm font-black uppercase",
            isUserClub
              ? "bg-primary/15 text-primary"
              : "bg-card text-muted-foreground",
          )}
        >
          {club.abbreviation}
        </AvatarFallback>
      </Avatar>

      <div className="min-w-0 space-y-0.5">
        <div
          className={cn(
            "flex items-center gap-1.5",
            align === "right" && "justify-end",
          )}
        >
          {isUserClub && (
            <span className="rounded-sm border border-primary/40 bg-primary/15 px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
              Você
            </span>
          )}
          <span className="font-mono text-[10px] font-semibold uppercase text-muted-foreground tabular-nums">
            {club.standing ? `${club.standing.position}º` : "—"} • OVR{" "}
            {club.averageOvr?.toFixed(1) ?? "—"}
          </span>
        </div>
        <p className="truncate font-heading text-base font-black uppercase tracking-tight text-foreground sm:text-lg">
          {club.name}
        </p>
        <p className="truncate font-sans text-[11px] text-muted-foreground">
          {club.managerName ? `Téc.: ${club.managerName}` : "Clube Vago"}
        </p>
      </div>
    </div>
  );
}

export function FederationMatchdayCard({
  federationId,
  membership,
  fixtures,
  isLiveDraftPending,
}: FederationMatchdayCardProps) {
  const club = membership.club;
  const onboardingHref = `/app/federations/${federationId}/onboarding`;
  const invitesHref = `/app/federations/${federationId}/invites`;
  const matchesHref = `/app/federations/${federationId}/matches`;

  if (!club) {
    return (
      <section className="rounded-2xl border border-border/80 bg-bento-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-secondary/40 bg-secondary/12 text-secondary">
              {membership.status === "staff" ? (
                <Crown className="size-5 text-quaternary" aria-hidden="true" />
              ) : (
                <CalendarDays className="size-5" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                {membership.status === "staff"
                  ? "Operação da Comissão"
                  : "Central de Jogos"}
              </p>
              <h2 className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
                {membership.status === "staff"
                  ? "Acompanhe a Temporada e Gerencie Convites"
                  : "Assuma um Clube para Desbloquear Sua Agenda"}
              </h2>
              <p className="max-w-xl font-sans text-xs leading-relaxed text-muted-foreground">
                {membership.status === "staff"
                  ? "Você atua sem clube nesta federação. Use a tabela abaixo para monitorar vagas, aprovar vínculos no lobby ou emitir novos convites."
                  : "Assim que seu clube for confirmado, seus próximos confrontos, mandos de campo e horários aparecerão aqui em destaque."}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {membership.role !== "member" && (
              <>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5 border-primary/45 bg-primary/10 font-heading text-[11px] font-bold uppercase tracking-widest text-primary hover:bg-primary/20 hover:text-primary"
                >
                  <Link href={matchesHref}>
                    <CalendarDays className="size-3.5" aria-hidden="true" />
                    <span>Central de Jogos</span>
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5 border-quaternary/45 bg-quaternary/10 font-heading text-[11px] font-bold uppercase tracking-widest text-quaternary hover:bg-quaternary/20 hover:text-quaternary"
                >
                  <Link href={invitesHref}>
                    <Ticket className="size-3.5" aria-hidden="true" />
                    <span>Convites</span>
                  </Link>
                </Button>
              </>
            )}
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 border-border/80 bg-background/75 px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
            >
              <Link href={onboardingHref}>
                <UserCheck className="size-3.5" aria-hidden="true" />
                <span>Lobby de Vínculos</span>
              </Link>
            </Button>
          </div>
        </div>
      </section>
    );
  }

  if (isLiveDraftPending) {
    return (
      <section className="rounded-2xl border border-secondary/40 bg-bento-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-secondary/40 bg-secondary/12 text-secondary">
              <Dices className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                Pré-Temporada • Draft Pendente
              </p>
              <h2 className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
                Calendário Liberado Após a Sala de Draft
              </h2>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                Os confrontos e o OVR oficial de{" "}
                <strong className="text-foreground">{club.name}</strong> serão
                definidos assim que a distribuição de jogadores da temporada for
                concluída.
              </p>
            </div>
          </div>

          <Button
            asChild
            size="sm"
            className="h-9 shrink-0 gap-1.5 bg-primary px-4 font-heading text-[10px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
          >
            <Link href={`/app/federations/${federationId}/draft`}>
              <Dices className="size-3.5" aria-hidden="true" />
              <span>Abrir Sala de Draft</span>
            </Link>
          </Button>
        </div>
      </section>
    );
  }

  const nextFixture = fixtures[0] ?? null;
  const followingFixtures = fixtures.slice(1, 4);

  if (!nextFixture) {
    return (
      <section className="rounded-2xl border border-border/80 bg-bento-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-heading text-xs font-black uppercase tracking-widest text-foreground">
            <CalendarDays
              className="size-4 text-secondary"
              aria-hidden="true"
            />
            <span>Próximo Confronto</span>
          </h2>
          <Link
            href={matchesHref}
            className="inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-primary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>Central de Jogos</span>
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>
        <p className="mt-3 font-sans text-xs text-muted-foreground">
          Nenhum confronto agendado para {club.name} no momento.
        </p>
      </section>
    );
  }

  const homeClub = nextFixture.isHome ? club : nextFixture.opponent;
  const awayClub = nextFixture.isHome ? nextFixture.opponent : club;

  return (
    <section
      aria-label="Próximo confronto do seu clube"
      className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="inline-flex items-center gap-1.5 rounded-sm border border-primary/40 bg-primary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
            <Timer className="size-3" aria-hidden="true" />
            <span>Próximo Confronto</span>
          </h2>
          <span className="font-mono text-[11px] font-bold uppercase text-secondary">
            {nextFixture.roundLabel}
          </span>
          <span aria-hidden="true" className="text-muted-foreground/50">
            •
          </span>
          <span className="font-sans text-xs text-muted-foreground">
            {nextFixture.competitionName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-sm border border-border/70 bg-background/60 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            {nextFixture.isHome ? "Mandante" : "Visitante"}
          </span>
          <Link
            href={matchesHref}
            className="inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-primary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>Central de Jogos</span>
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Placar / Matchup Principal */}
      <div className="grid grid-cols-1 items-center gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:p-6">
        <MatchTeamSide
          club={homeClub}
          isUserClub={homeClub.id === club.id}
          align="left"
        />

        <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-border/70 bg-background/70 px-4 py-2.5 text-center">
          <span className="font-heading text-lg font-black uppercase tracking-widest text-primary">
            VS
          </span>
          <span className="font-heading text-xs font-bold uppercase tracking-wider text-foreground tabular-nums">
            {nextFixture.kickoffLabel}
          </span>
          <span className="rounded-sm border border-border/70 bg-card px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
            {nextFixture.isHome ? "Você em Casa" : "Você Fora"}
          </span>
        </div>

        <MatchTeamSide
          club={awayClub}
          isUserClub={awayClub.id === club.id}
          align="right"
        />
      </div>

      {/* Sequência dos próximos jogos */}
      {followingFixtures.length > 0 && (
        <div className="border-t border-border/70 bg-background/45 px-5 py-3.5">
          <p className="mb-2.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Sequência da Temporada
          </p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
            {followingFixtures.map((fixture) => (
              <li
                key={fixture.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-card/55 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono text-[10px] font-semibold uppercase text-secondary">
                    {fixture.roundLabel}
                  </span>
                  <p className="truncate font-heading text-xs font-bold uppercase text-foreground">
                    {fixture.isHome ? "C" : "F"} • vs{" "}
                    {fixture.opponent.abbreviation}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                  {fixture.kickoffLabel}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
