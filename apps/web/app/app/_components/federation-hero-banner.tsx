import Link from "next/link";
import {
  BadgeCheck,
  Clock,
  Coins,
  Crown,
  Gamepad2,
  Gavel,
  Shield,
  Ticket,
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
  getFederationInitials,
  getSafeImageUrl,
} from "../federations/_components/federation-types";
import { CLUB_ASSIGNMENT_MODE_SHORT_LABELS } from "../federations/_shared/club-assignment";
import {
  MARKET_STATUS_LABELS,
  MEMBERSHIP_ROLE_LABELS,
  MEMBERSHIP_STATUS_LABELS,
  canManageFederationInvites,
  type UserFederationMembership,
} from "../federations/_shared/user-memberships";
import type { FederationOnboardingScenario } from "../federations/[federationId]/onboarding/_components/onboarding-mock-data";
import { formatCompactCurrencyAmount } from "../federations/new/finances/_components/finances-types";
import type {
  ClubFinanceBreakdown,
  FederationCatalogMetadata,
  FederationOccupancySummary,
} from "./active-federation-dashboard-utils";

interface FederationHeroBannerProps {
  membership: UserFederationMembership;
  scenario: FederationOnboardingScenario;
  metadata: FederationCatalogMetadata;
  occupancy: FederationOccupancySummary;
  finance: ClubFinanceBreakdown | null;
  winRate: number | null;
}

export function FederationHeroBanner({
  membership,
  scenario,
  metadata,
  occupancy,
  finance,
  winRate,
}: FederationHeroBannerProps) {
  const club = membership.club;
  const safeFedLogo = getSafeImageUrl(scenario.logo);
  const safeCoverImage = getSafeImageUrl(scenario.coverImage);
  const safeClubLogo = club ? getSafeImageUrl(club.logoUrl) : null;

  const fedId = scenario.federationId;
  const marketHref = `/app/federations/${fedId}/market`;
  const onboardingHref = `/app/federations/${fedId}/onboarding`;
  const invitesHref = `/app/federations/${fedId}/invites`;

  const isStaffOrOrganizer = membership.role !== "member";
  const canManageInvites = canManageFederationInvites(membership.role);
  const isStaffOnly = membership.status === "staff" && !club;

  const marketDotClass =
    membership.marketStatus === "open"
      ? "bg-primary motion-safe:animate-pulse shadow-[0_0_8px_var(--primary)]"
      : membership.marketStatus === "closing_soon"
        ? "bg-quaternary motion-safe:animate-pulse"
        : "bg-tertiary";

  const marketBadgeClass =
    membership.marketStatus === "open"
      ? "border-primary/40 bg-primary/12 text-primary"
      : membership.marketStatus === "closing_soon"
        ? "border-quaternary/45 bg-quaternary/12 text-quaternary"
        : "border-tertiary/45 bg-tertiary/12 text-tertiary";

  const nonClubPrimaryCtaLabel =
    membership.status === "pending_request"
      ? "Ver Solicitação"
      : membership.status === "waitlist"
        ? "Ver Fila de Espera"
        : "Assumir Clube";

  return (
    <header className="relative overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
      {/* Backdrop com capa da federação + camada tática escura */}
      {safeCoverImage && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={safeCoverImage}
            alt=""
            className="size-full object-cover opacity-18"
          />
          <div className="absolute inset-0 bg-linear-to-r from-bento-card via-bento-card/92 to-bento-card/70" />
          <div className="absolute inset-0 bg-linear-to-t from-bento-card via-bento-card/30 to-transparent" />
        </div>
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 size-72 rounded-full bg-primary/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="relative z-10 h-1 w-full bg-linear-to-r from-primary via-secondary to-transparent"
      />

      <div className="relative z-10 flex flex-col gap-6 p-5 sm:p-7">
        {/* Linha principal: Identidade da Federação + Clube + CTAs */}
        <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0 flex-1 space-y-4">
            {/* Badges de contexto da federação */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest",
                  marketBadgeClass,
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn("size-1.5 rounded-full", marketDotClass)}
                />
                <span>{MARKET_STATUS_LABELS[membership.marketStatus]}</span>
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

              <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                {CLUB_ASSIGNMENT_MODE_SHORT_LABELS[scenario.policy.mode]}
              </span>

              <span
                className={cn(
                  "rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest",
                  isStaffOrOrganizer
                    ? "border-quaternary/45 bg-quaternary/12 text-quaternary"
                    : "border-border/80 bg-card text-muted-foreground",
                )}
              >
                {MEMBERSHIP_ROLE_LABELS[membership.role]}
              </span>
            </div>

            {/* Escudo da federação + Título grande + Descrição */}
            <div className="flex items-start gap-4">
              <Avatar className="size-16 shrink-0 rounded-xl border border-primary/40 bg-card shadow-lg sm:size-20">
                {safeFedLogo && (
                  <AvatarImage
                    src={safeFedLogo}
                    alt={`Escudo da federação ${scenario.federationName}`}
                    className="object-cover"
                  />
                )}
                <AvatarFallback className="rounded-xl bg-primary/12 font-heading text-lg font-black uppercase text-primary">
                  {getFederationInitials(scenario.federationName)}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-heading text-3xl font-black uppercase leading-none tracking-tighter text-foreground sm:text-4xl lg:text-5xl">
                    {scenario.federationName}
                  </h1>
                  {metadata.verified && (
                    <span className="inline-flex items-center">
                      <BadgeCheck
                        className="size-5 shrink-0 text-secondary sm:size-6"
                        aria-hidden="true"
                      />
                      <span className="sr-only">Federação verificada</span>
                    </span>
                  )}
                </div>

                <p className="max-w-3xl font-sans text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {metadata.description ??
                    `Temporada oficial de PES 6 (${scenario.patchLabel}) organizada por ${scenario.organizerName}.`}
                </p>
              </div>
            </div>

            {/* Cartão tático do seu Clube Ativo (ou Status sem Clube) integrado ao Hero */}
            {club ? (
              <div className="flex flex-col gap-3 rounded-xl border border-primary/35 bg-background/75 p-4 backdrop-blur-xs sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3.5">
                  <Avatar className="size-14 shrink-0 rounded-xl border-2 border-primary/50 bg-card shadow-md">
                    {safeClubLogo && (
                      <AvatarImage
                        src={safeClubLogo}
                        alt={`Escudo de ${club.name}`}
                        className="object-contain p-1.5"
                      />
                    )}
                    <AvatarFallback className="rounded-xl bg-primary/15 font-heading text-sm font-black uppercase text-primary">
                      {club.abbreviation}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                        Seu Clube sob Comando
                      </span>
                      <span
                        aria-hidden="true"
                        className="text-muted-foreground/60"
                      >
                        •
                      </span>
                      <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                        {club.divisionName}
                      </span>
                    </div>
                    <p className="truncate font-heading text-xl font-black uppercase tracking-tight text-foreground sm:text-2xl">
                      {club.name}
                    </p>
                  </div>
                </div>

                {club.standing && (
                  <div className="flex shrink-0 items-center gap-3 rounded-lg border border-border/70 bg-card/70 px-3.5 py-2 tabular-nums">
                    <div className="text-right">
                      <p className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                        Campanha
                      </p>
                      <p className="font-mono text-xs font-bold text-foreground">
                        {club.standing.wins}V {club.standing.draws}E{" "}
                        {club.standing.losses}D
                      </p>
                    </div>
                    <div className="h-6 w-px bg-border/80" aria-hidden="true" />
                    <div className="text-right">
                      <p className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                        Pontos
                      </p>
                      <p className="font-heading text-base font-black leading-none text-primary">
                        {club.standing.points}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-xl border border-dashed border-secondary/45 bg-background/70 p-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-quaternary/45 bg-quaternary/12 text-quaternary">
                  {membership.status === "staff" ? (
                    <Crown className="size-5" aria-hidden="true" />
                  ) : membership.status === "pending_request" ||
                    membership.status === "waitlist" ? (
                    <Clock
                      className="size-5 text-secondary"
                      aria-hidden="true"
                    />
                  ) : (
                    <Shield
                      className="size-5 text-secondary"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <div className="min-w-0 space-y-0.5">
                  <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                    {MEMBERSHIP_STATUS_LABELS[membership.status]}
                  </p>
                  <p className="font-heading text-base font-black uppercase tracking-tight text-foreground">
                    {membership.status === "staff"
                      ? "Modo Organização / Staff sem Clube"
                      : membership.status === "spectator"
                        ? "Modo Espectador (Leitura)"
                        : membership.status === "pending_request"
                          ? "Solicitação de Clube em Análise"
                          : membership.status === "waitlist"
                            ? `Fila de Espera — Posição #${membership.waitlistPosition ?? 1}`
                            : "Nenhum Clube Vinculado Nesta Temporada"}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Coluna de ações principais da federação (sem duplicidade de destino) */}
          <div className="flex shrink-0 flex-wrap items-center gap-2 xl:w-52 xl:flex-col xl:items-stretch">
            {club ? (
              <>
                <Button
                  asChild
                  variant="default"
                  className="h-10 gap-2 bg-primary px-4 font-heading text-xs font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_20px_color-mix(in_srgb,var(--primary)_28%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
                >
                  <Link href={marketHref}>
                    <Gavel className="size-4" aria-hidden="true" />
                    <span>Mercado &amp; Leilões</span>
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  className="h-9 gap-1.5 border-border/80 bg-background/80 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:bg-card hover:text-secondary"
                >
                  <Link href={onboardingHref}>
                    <UserCheck className="size-3.5" aria-hidden="true" />
                    <span>Meu Vínculo</span>
                  </Link>
                </Button>

                {canManageInvites && (
                  <Button
                    asChild
                    variant="outline"
                    className="h-9 gap-1.5 border-quaternary/45 bg-quaternary/10 font-heading text-[11px] font-bold uppercase tracking-widest text-quaternary hover:bg-quaternary/20 hover:text-quaternary"
                  >
                    <Link href={invitesHref}>
                      <Ticket className="size-3.5" aria-hidden="true" />
                      <span>Convites</span>
                    </Link>
                  </Button>
                )}
              </>
            ) : isStaffOnly && canManageInvites ? (
              <>
                <Button
                  asChild
                  variant="default"
                  className="h-10 gap-2 bg-primary px-4 font-heading text-xs font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_20px_color-mix(in_srgb,var(--primary)_28%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
                >
                  <Link href={invitesHref}>
                    <Ticket className="size-4" aria-hidden="true" />
                    <span>Central de Convites</span>
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  className="h-9 gap-1.5 border-border/80 bg-background/80 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:bg-card hover:text-secondary"
                >
                  <Link href={onboardingHref}>
                    <UserCheck className="size-3.5" aria-hidden="true" />
                    <span>Lobby de Vínculos</span>
                  </Link>
                </Button>
              </>
            ) : (
              <>
                <Button
                  asChild
                  variant="default"
                  className="h-10 gap-2 bg-primary px-4 font-heading text-xs font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_20px_color-mix(in_srgb,var(--primary)_28%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
                >
                  <Link href={onboardingHref}>
                    <UserCheck className="size-4" aria-hidden="true" />
                    <span>
                      {isStaffOnly ? "Lobby de Vínculos" : nonClubPrimaryCtaLabel}
                    </span>
                  </Link>
                </Button>

                {canManageInvites && (
                  <Button
                    asChild
                    variant="outline"
                    className="h-9 gap-1.5 border-quaternary/45 bg-quaternary/10 font-heading text-[11px] font-bold uppercase tracking-widest text-quaternary hover:bg-quaternary/20 hover:text-quaternary"
                  >
                    <Link href={invitesHref}>
                      <Ticket className="size-3.5" aria-hidden="true" />
                      <span>Convites</span>
                    </Link>
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Faixa de Telemetria / KPIs integrados ao Hero (marcação <dl> semanticamente válida) */}
        <dl className="grid grid-cols-2 gap-3 border-t border-border/70 pt-5 xl:grid-cols-4 tabular-nums">
          {club ? (
            <>
              <div className="min-w-0 rounded-xl border border-border/70 bg-background/70 p-3.5">
                <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Trophy
                    className="size-3.5 shrink-0 text-secondary"
                    aria-hidden="true"
                  />
                  <span className="truncate">Classificação</span>
                </dt>
                <dd className="mt-1.5 space-y-1">
                  <div className="flex items-baseline gap-2">
                    <span className="font-heading text-2xl font-black text-foreground">
                      {club.standing ? `${club.standing.position}º` : "—"}
                    </span>
                    <span className="truncate font-mono text-xs font-semibold text-secondary">
                      {club.standing
                        ? `${club.standing.points} pts`
                        : "Pré-temporada"}
                    </span>
                  </div>
                  <p className="truncate font-sans text-[11px] text-muted-foreground">
                    {club.standing
                      ? `${club.standing.wins}V ${club.standing.draws}E ${club.standing.losses}D${winRate !== null ? ` • ${winRate}% aprov.` : ""}`
                      : club.divisionName}
                  </p>
                </dd>
              </div>

              <div className="min-w-0 rounded-xl border border-border/70 bg-background/70 p-3.5">
                <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Coins
                    className="size-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="truncate">Caixa do Clube</span>
                </dt>
                <dd className="mt-1.5 space-y-1">
                  <span className="block font-heading text-2xl font-black text-primary">
                    {formatCompactCurrencyAmount(
                      finance ? finance.totalBudget : club.budget,
                      club.currencySymbol,
                    )}
                  </span>
                  <p className="truncate font-sans text-[11px] text-muted-foreground">
                    {finance
                      ? `Margem livre ${formatCompactCurrencyAmount(finance.transferMargin, club.currencySymbol)}`
                      : "Economia isolada da liga"}
                  </p>
                </dd>
              </div>

              <div className="min-w-0 rounded-xl border border-border/70 bg-background/70 p-3.5">
                <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Users
                    className="size-3.5 shrink-0 text-quaternary"
                    aria-hidden="true"
                  />
                  <span className="truncate">Força do Elenco</span>
                </dt>
                <dd className="mt-1.5 space-y-1">
                  <div className="flex items-baseline gap-2">
                    <span className="font-heading text-2xl font-black text-foreground">
                      {scenario.isLiveDraftPending
                        ? "Draft"
                        : (club.averageOvr?.toFixed(1) ?? "—")}
                    </span>
                    {!scenario.isLiveDraftPending && (
                      <span className="truncate font-mono text-xs font-semibold text-quaternary">
                        OVR médio
                      </span>
                    )}
                  </div>
                  <p className="truncate font-sans text-[11px] text-muted-foreground">
                    {scenario.isLiveDraftPending
                      ? "Aguardando sala de draft"
                      : `${club.squadCount} atletas • ${scenario.patchLabel}`}
                  </p>
                </dd>
              </div>
            </>
          ) : (
            <>
              <div className="min-w-0 rounded-xl border border-border/70 bg-background/70 p-3.5">
                <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Trophy
                    className="size-3.5 shrink-0 text-secondary"
                    aria-hidden="true"
                  />
                  <span className="truncate">Divisões</span>
                </dt>
                <dd className="mt-1.5 space-y-1">
                  <span className="block font-heading text-2xl font-black text-foreground">
                    {scenario.divisions.length}
                  </span>
                  <p className="truncate font-sans text-[11px] text-muted-foreground">
                    {scenario.divisions.map((div) => div.acronym).join(" • ")}
                  </p>
                </dd>
              </div>

              <div className="min-w-0 rounded-xl border border-border/70 bg-background/70 p-3.5">
                <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Shield
                    className="size-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="truncate">Vagas Livres</span>
                </dt>
                <dd className="mt-1.5 space-y-1">
                  <span className="block font-heading text-2xl font-black text-primary">
                    {occupancy.vacantClubs}
                  </span>
                  <p className="truncate font-sans text-[11px] text-muted-foreground">
                    {occupancy.vacantClubs > 0
                      ? "Clubes disponíveis"
                      : "Federação completa"}
                  </p>
                </dd>
              </div>

              <div className="min-w-0 rounded-xl border border-border/70 bg-background/70 p-3.5">
                <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Crown
                    className="size-3.5 shrink-0 text-quaternary"
                    aria-hidden="true"
                  />
                  <span className="truncate">Seu Papel</span>
                </dt>
                <dd className="mt-1.5 space-y-1">
                  <span className="block truncate font-heading text-base font-black uppercase text-quaternary sm:text-xl">
                    {MEMBERSHIP_ROLE_LABELS[membership.role]}
                  </span>
                  <p className="truncate font-sans text-[11px] text-muted-foreground">
                    {MEMBERSHIP_STATUS_LABELS[membership.status]}
                  </p>
                </dd>
              </div>
            </>
          )}

          {/* 4º KPI sempre presente: Ocupação da Federação */}
          <div className="min-w-0 rounded-xl border border-border/70 bg-background/70 p-3.5">
            <dt className="flex items-center justify-between gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <span className="truncate">Ocupação da Liga</span>
              <span className="shrink-0 font-mono text-primary">
                {occupancy.occupancyPercent}%
              </span>
            </dt>
            <dd className="mt-1.5 space-y-2">
              <div className="flex items-baseline gap-2">
                <span className="font-heading text-2xl font-black text-foreground">
                  {occupancy.occupiedClubs}/{occupancy.totalClubs}
                </span>
                <span className="truncate font-sans text-xs text-muted-foreground">
                  técnicos
                </span>
              </div>
              <div
                aria-hidden="true"
                className="h-1.5 w-full overflow-hidden rounded-full bg-card"
              >
                <div
                  className="h-full w-full origin-left rounded-full bg-linear-to-r from-primary to-secondary transition-transform motion-reduce:transition-none"
                  style={{
                    transform: `scaleX(${occupancy.occupancyPercent / 100})`,
                  }}
                />
              </div>
            </dd>
          </div>
        </dl>
      </div>
    </header>
  );
}
