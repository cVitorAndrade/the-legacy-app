"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Dices,
  Gamepad2,
  Gavel,
  LayoutDashboard,
  Shield,
  Ticket,
  Timer,
  Trophy,
  UserCheck,
} from "lucide-react";
import { formatCompactCurrency } from "@repo/contracts";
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
} from "../../federations/_components/federation-types";
import {
  MARKET_STATUS_SHORT_LABELS,
  MEMBERSHIP_ROLE_LABELS,
  MEMBERSHIP_STATUS_LABELS,
  canManageFederationInvites,
  type UserFederationMembership,
} from "../../federations/_shared/user-memberships";

interface MembershipClubCardProps {
  membership: UserFederationMembership;
  isActiveContext: boolean;
  onFocusInDashboard: (federationId: string) => void;
  onActivateContextOnly: (federationId: string) => void;
}

// Regra: A02-01, A02-07, A02-14, A02-19, T05-04 — card sem mocks, heading correto, saldo negativo e CTA Draft prioritário
export function MembershipClubCard({
  membership,
  isActiveContext,
  onFocusInDashboard,
  onActivateContextOnly,
}: MembershipClubCardProps) {
  const club = membership.club;
  const safeClubLogo = club ? getSafeImageUrl(club.logoUrl) : null;
  const safeFedLogo = getSafeImageUrl(membership.federationLogo);
  const isStaffOrOrganizer = membership.role !== "member";
  const canManageInvites = canManageFederationInvites(membership.role);
  const adminPendingCount = canManageInvites
    ? (membership.adminPendingActionsCount ?? 0)
    : 0;

  const draftHref = `/app/federations/${membership.federationId}/draft`;
  const marketHref = `/app/federations/${membership.federationId}/market`;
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

  const standingLabel = club?.standing
    ? `${club.standing.position}º (${club.standing.points} pts)`
    : membership.seasonStatus === "draft"
      ? "Pré-temporada"
      : "—";

  const isNegativeBalance = (club?.budget ?? 0) < 0;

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
              {club ? (
                <p className="truncate font-heading text-xs font-extrabold uppercase tracking-wide text-foreground">
                  {membership.federationName}
                </p>
              ) : (
                <h2 className="truncate font-heading text-xs font-extrabold uppercase tracking-wide text-foreground">
                  {membership.federationName}
                </h2>
              )}
              <p className="flex items-center gap-1.5 truncate font-sans text-[11px] text-muted-foreground">
                <span>{membership.seasonLabel ?? "Entre temporadas"}</span>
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
                <span>Em Foco</span>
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
            {adminPendingCount > 0 && (
              <span
                title={`${adminPendingCount} pendências administrativas abertas`}
                className="rounded-sm border border-quaternary/50 bg-quaternary/20 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-quaternary tabular-nums"
              >
                {adminPendingCount} pend.
              </span>
            )}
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
                {club.divisionName && (
                  <span className="truncate font-heading text-[10px] font-bold uppercase tracking-wider text-secondary">
                    {club.divisionName}
                  </span>
                )}
              </div>
              <h2 className="truncate font-heading text-xl font-black uppercase tracking-tight text-foreground">
                {club.name}
              </h2>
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
              ) : membership.hasPendingClubPreference ||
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
                {membership.hasPendingClubPreference
                  ? "Preferência Enviada"
                  : MEMBERSHIP_STATUS_LABELS[membership.status]}
              </span>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                {membership.status === "staff"
                  ? "Atuação administrativa/arbitragem sem ocupar vaga de clube."
                  : membership.status === "spectator"
                    ? "Membro em modo espectador/leitura. Você pode assumir um clube vago quando desejar."
                    : membership.hasPendingClubPreference
                      ? "Lista de preferências enviada — aguardando definição da comissão."
                      : membership.status === "waitlist"
                        ? `Na fila de espera na posição #${membership.waitlistPosition ?? 1}.`
                        : "Membro sem clube vinculado. Você pode assumir um clube vago quando desejar."}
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
                {standingLabel}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <Coins
                  className={cn(
                    "size-3 shrink-0",
                    isNegativeBalance ? "text-tertiary" : "text-primary",
                  )}
                  aria-hidden="true"
                />
                <span>Caixa</span>
              </dt>
              <dd
                className={cn(
                  "mt-0.5 font-heading font-bold",
                  isNegativeBalance ? "text-tertiary" : "text-primary",
                )}
              >
                {formatCompactCurrency(club.budget, club.currencySymbol)}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Plantel / OVR
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-foreground">
                {membership.isLiveDraftPending
                  ? "Draft pendente"
                  : `${club.squadCount} atl • ${club.averageOvr?.toFixed(1) ?? "—"}`}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <Timer
                  className="size-3 shrink-0 text-secondary"
                  aria-hidden="true"
                />
                <span>Janela</span>
              </dt>
              <dd className="mt-0.5 truncate font-sans text-[11px]">
                <span className={cn("font-semibold", marketPillClass)}>
                  {MARKET_STATUS_SHORT_LABELS[membership.marketStatus]}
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
            {membership.isLiveDraftPending ? (
              <Button
                asChild
                variant="default"
                size="sm"
                className="h-9 flex-1 cursor-pointer gap-1.5 bg-primary font-heading text-[11px] font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_14px_color-mix(in_srgb,var(--primary)_25%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                <Link
                  href={draftHref}
                  onClick={() => onActivateContextOnly(membership.federationId)}
                >
                  <Dices className="size-3.5" aria-hidden="true" />
                  <span>Sala de Draft</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => onFocusInDashboard(membership.federationId)}
                className="h-9 flex-1 cursor-pointer gap-1.5 bg-primary font-heading text-[11px] font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_14px_color-mix(in_srgb,var(--primary)_25%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                <LayoutDashboard className="size-3.5" aria-hidden="true" />
                <span>Abrir Painel</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {membership.isLiveDraftPending && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onFocusInDashboard(membership.federationId)}
                className="h-8 cursor-pointer gap-1 border-border/70 bg-card/60 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:border-primary/40 hover:text-primary"
              >
                <LayoutDashboard className="size-3" aria-hidden="true" />
                <span>Painel</span>
              </Button>
            )}

            {club && !membership.isLiveDraftPending && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-8 cursor-pointer gap-1 border-border/70 bg-card/60 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:border-primary/40 hover:text-primary"
              >
                <Link
                  href={marketHref}
                  onClick={() => onActivateContextOnly(membership.federationId)}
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
                onClick={() => onActivateContextOnly(membership.federationId)}
              >
                <UserCheck className="size-3" aria-hidden="true" />
                <span>
                  {club
                    ? "Meu Vínculo"
                    : adminPendingCount > 0
                      ? `Vínculos (${adminPendingCount})`
                      : "Escolher Clube"}
                </span>
              </Link>
            </Button>

            {canManageInvites && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-8 cursor-pointer gap-1 border-quaternary/40 bg-quaternary/10 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-quaternary hover:bg-quaternary/20 hover:text-quaternary"
              >
                <Link
                  href={invitesHref}
                  onClick={() => onActivateContextOnly(membership.federationId)}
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
