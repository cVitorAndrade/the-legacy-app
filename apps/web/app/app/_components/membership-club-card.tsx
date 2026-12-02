"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Gamepad2,
  Gavel,
  Shield,
  Ticket,
  Timer,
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
import {
  getFederationInitials,
  getSafeImageUrl,
} from "../federations/_components/federation-types";
import {
  MARKET_STATUS_LABELS,
  MEMBERSHIP_ROLE_LABELS,
  MEMBERSHIP_STATUS_LABELS,
  type UserFederationMembership,
} from "../federations/_shared/user-memberships";
import { formatCompactCurrencyAmount } from "../federations/new/finances/_components/finances-types";

interface MembershipClubCardProps {
  membership: UserFederationMembership;
  isActiveContext: boolean;
  onActivateContext: (federationId: string) => void;
  onEnterFederation: (federationId: string) => void;
}

export function MembershipClubCard({
  membership,
  isActiveContext,
  onActivateContext,
  onEnterFederation,
}: MembershipClubCardProps) {
  const club = membership.club;
  const safeClubLogo = club ? getSafeImageUrl(club.logoUrl) : null;
  const safeFedLogo = getSafeImageUrl(membership.federationLogo);
  const isStaffOrOrganizer = membership.role !== "member";

  const hubHref = `/app/federations/${membership.federationId}`;
  const marketHref = `/app/league/${membership.federationId}/market`;
  const onboardingHref = `/app/federations/${membership.federationId}/onboarding`;
  const invitesHref = `/app/federations/${membership.federationId}/invites`;

  const accentBarClass =
    membership.status === "bound"
      ? "from-primary via-secondary"
      : membership.status === "staff"
        ? "from-quaternary via-secondary"
        : "from-secondary via-primary/40";

  const statusPillClass =
    membership.status === "bound"
      ? "border-primary/40 bg-primary/12 text-primary"
      : membership.status === "staff"
        ? "border-quaternary/45 bg-quaternary/12 text-quaternary"
        : "border-secondary/40 bg-secondary/12 text-secondary";

  const marketPillClass =
    membership.marketStatus === "open"
      ? "text-primary"
      : membership.marketStatus === "closing_soon"
        ? "text-quaternary"
        : "text-tertiary";

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border bg-bento-card transition-colors",
        isActiveContext
          ? "border-primary/55 shadow-[0_0_24px_color-mix(in_srgb,var(--primary)_14%,transparent)]"
          : "border-border/80 hover:border-border",
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "h-1 w-full shrink-0 bg-linear-to-r to-transparent",
          accentBarClass,
        )}
      />

      <div className="flex flex-1 flex-col gap-4 p-5">
        {/* Linha superior: federação + papel + indicador de contexto ativo */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Avatar className="size-7 shrink-0 rounded-md border border-border/80 bg-card">
              {safeFedLogo && (
                <AvatarImage
                  src={safeFedLogo}
                  alt={`Escudo de ${membership.federationName}`}
                  className="object-cover"
                />
              )}
              <AvatarFallback className="rounded-md bg-secondary/10 font-heading text-[10px] font-black uppercase text-secondary">
                {getFederationInitials(membership.federationName)}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0">
              <p className="truncate font-heading text-xs font-extrabold uppercase tracking-wide text-foreground">
                {membership.federationName}
              </p>
              <p className="flex items-center gap-1.5 truncate font-sans text-[11px] text-muted-foreground">
                <span>{membership.seasonLabel}</span>
                <span aria-hidden="true">•</span>
                <span className="inline-flex items-center gap-1 truncate">
                  <Gamepad2
                    className="size-3 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="truncate">{membership.patchLabel}</span>
                </span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
            {isActiveContext && (
              <span className="inline-flex items-center gap-1 rounded-sm border border-primary/45 bg-primary/15 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                <CheckCircle2 className="size-2.5" aria-hidden="true" />
                <span>Ativa</span>
              </span>
            )}
            <span
              className={cn(
                "rounded-sm border px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest",
                isStaffOrOrganizer
                  ? "border-quaternary/45 bg-quaternary/12 text-quaternary"
                  : "border-border/80 bg-card text-muted-foreground",
              )}
            >
              {MEMBERSHIP_ROLE_LABELS[membership.role]}
            </span>
          </div>
        </div>

        {/* Destaque do Clube sob comando OU estado pendente/staff */}
        {club ? (
          <div className="flex items-center gap-3.5 rounded-lg border border-border/70 bg-card/60 p-3.5">
            <Avatar className="size-13 shrink-0 rounded-lg border border-primary/40 bg-background shadow-md">
              {safeClubLogo && (
                <AvatarImage
                  src={safeClubLogo}
                  alt={`Escudo de ${club.name}`}
                  className="object-contain p-1.5"
                />
              )}
              <AvatarFallback className="rounded-lg bg-primary/12 font-heading text-sm font-black uppercase text-primary">
                {club.abbreviation}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={cn(
                    "rounded-sm border px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest",
                    statusPillClass,
                  )}
                >
                  {MEMBERSHIP_STATUS_LABELS[membership.status]}
                </span>
                <span className="truncate font-heading text-[10px] font-bold uppercase tracking-wider text-secondary">
                  {club.divisionName}
                </span>
              </div>
              <h3 className="truncate font-heading text-xl font-black uppercase tracking-tight text-foreground">
                {club.name}
              </h3>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-lg border border-dashed border-border/80 bg-card/40 p-3.5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-secondary/40 bg-secondary/12 text-secondary">
              {membership.status === "staff" ? (
                <Crown
                  className="size-5 text-quaternary"
                  aria-hidden="true"
                />
              ) : membership.status === "pending_request" ||
                membership.status === "waitlist" ? (
                <Clock className="size-5 text-secondary" aria-hidden="true" />
              ) : (
                <Shield className="size-5 text-secondary" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <span
                className={cn(
                  "inline-block rounded-sm border px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest",
                  statusPillClass,
                )}
              >
                {MEMBERSHIP_STATUS_LABELS[membership.status]}
              </span>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                {membership.status === "staff"
                  ? "Atuação administrativa/arbitragem sem ocupar vaga de clube."
                  : membership.status === "pending_request"
                    ? "Solicitação de clube enviada — aguardando definição da comissão."
                    : membership.status === "waitlist"
                      ? `Na fila de espera na posição #${membership.waitlistPosition ?? 1}.`
                      : "Membro em modo leitura. Você pode assumir um clube vago quando desejar."}
              </p>
            </div>
          </div>
        )}

        {/* Telemetria do clube */}
        {club && (
          <dl className="grid grid-cols-2 gap-2.5 rounded-lg border border-border/60 bg-background/55 p-3 text-xs tabular-nums">
            <div className="min-w-0">
              <dt className="flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <Trophy
                  className="size-3 shrink-0 text-secondary"
                  aria-hidden="true"
                />
                <span>Posição</span>
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-foreground">
                {club.standing
                  ? `${club.standing.position}º (${club.standing.points} pts)`
                  : "Pré-temporada"}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <Coins
                  className="size-3 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>Caixa</span>
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-primary">
                {formatCompactCurrencyAmount(club.budget, club.currencySymbol)}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Plantel / OVR
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-foreground">
                {club.squadCount} atl • {club.averageOvr?.toFixed(1) ?? "—"}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <Timer
                  className="size-3 shrink-0 text-secondary"
                  aria-hidden="true"
                />
                <span>Próximo / Janela</span>
              </dt>
              <dd className="mt-0.5 truncate font-sans text-[11px]">
                <span className={cn("font-semibold", marketPillClass)}>
                  {MARKET_STATUS_LABELS[membership.marketStatus].replace(
                    "Mercado: ",
                    "",
                  )}
                </span>
                {membership.nextMatch && (
                  <span className="text-muted-foreground">
                    {" "}
                    • vs {membership.nextMatch.opponentAbbreviation}
                  </span>
                )}
              </dd>
            </div>
          </dl>
        )}

        {/* Rodapé de ações */}
        <div className="mt-auto flex flex-col gap-2 border-t border-border/60 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              asChild
              variant="default"
              size="sm"
              className="h-9 flex-1 cursor-pointer gap-1.5 bg-primary font-heading text-[11px] font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_14px_color-mix(in_srgb,var(--primary)_25%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              <Link
                href={hubHref}
                onClick={() => onEnterFederation(membership.federationId)}
              >
                <span>Entrar na Federação</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>

            {!isActiveContext && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onActivateContext(membership.federationId)}
                className="h-9 cursor-pointer border-border/80 bg-background/70 px-3 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground hover:border-primary/45 hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                title="Fixar este clube e federação no cabeçalho e na barra lateral"
              >
                Ativar HUD
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {club && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-8 cursor-pointer gap-1 border-border/70 bg-card/60 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:border-primary/40 hover:text-primary"
              >
                <Link
                  href={marketHref}
                  onClick={() => onEnterFederation(membership.federationId)}
                >
                  <Gavel className="size-3" aria-hidden="true" />
                  <span>Mercado</span>
                </Link>
              </Button>
            )}

            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-8 cursor-pointer gap-1 border-border/70 bg-card/60 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:border-secondary/40 hover:text-secondary"
            >
              <Link
                href={onboardingHref}
                onClick={() => onEnterFederation(membership.federationId)}
              >
                <UserCheck className="size-3" aria-hidden="true" />
                <span>{club ? "Meu Vínculo" : "Escolher Clube"}</span>
              </Link>
            </Button>

            {isStaffOrOrganizer && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-8 cursor-pointer gap-1 border-quaternary/40 bg-quaternary/10 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-quaternary hover:bg-quaternary/20 hover:text-quaternary"
              >
                <Link
                  href={invitesHref}
                  onClick={() => onEnterFederation(membership.federationId)}
                >
                  <Ticket className="size-3" aria-hidden="true" />
                  <span>Convites</span>
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
