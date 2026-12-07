"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Coins, Crown, Shield, Timer, UserCheck } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Separator } from "@repo/ui/components/ui/separator";
import { cn } from "@repo/ui/lib/utils";
import { getSafeImageUrl } from "../app/app/federations/_components/federation-types";
import {
  MARKET_STATUS_LABELS,
  MEMBERSHIP_ROLE_LABELS,
  MEMBERSHIP_STATUS_LABELS,
} from "../app/app/federations/_shared/user-memberships";
import { formatCompactCurrencyAmount } from "../app/app/federations/new/finances/_components/finances-types";
import {
  CLUB_FINANCES_UPDATED_EVENT,
  loadLiveClubFinanceSnapshot,
} from "../app/app/federations/[federationId]/finances/_components/finance-store";
import { useActiveFederation } from "./active-federation-provider";
import { UserNotifications } from "./user-notifications";

export function AppHeaderHud() {
  const { isHydrated, activeMembership } = useActiveFederation();
  const [financeRevision, setFinanceRevision] = useState(0);

  useEffect(() => {
    const onFinanceUpdated = () => {
      setFinanceRevision((prev) => prev + 1);
    };
    window.addEventListener(CLUB_FINANCES_UPDATED_EVENT, onFinanceUpdated);
    return () => {
      window.removeEventListener(CLUB_FINANCES_UPDATED_EVENT, onFinanceUpdated);
    };
  }, []);

  if (!isHydrated) {
    return (
      <div className="flex flex-1 items-center justify-end gap-2">
        <UserNotifications />
      </div>
    );
  }

  if (!activeMembership) {
    return (
      <div className="flex flex-1 items-center justify-between gap-2">
        <Link
          href="/app/federations"
          className="hidden items-center gap-2 rounded-md border border-border/70 bg-card/60 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
        >
          <Shield className="size-3.5 text-primary" aria-hidden="true" />
          <span className="font-heading text-[11px] font-bold uppercase tracking-wider">
            Nenhuma federação ativa — Explorar catálogo
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <UserNotifications />
        </div>
      </div>
    );
  }

  const club = activeMembership.club;
  const safeClubLogo = club ? getSafeImageUrl(club.logoUrl) : null;
  const onboardingHref = `/app/federations/${activeMembership.federationId}/onboarding`;
  const standingsHref = `/app/federations/${activeMembership.federationId}/standings`;
  const matchesHref = `/app/federations/${activeMembership.federationId}/matches`;
  const financesHref = `/app/federations/${activeMembership.federationId}/finances`;
  const marketHref = `/app/federations/${activeMembership.federationId}/market`;

  // Re-lê saldo atualizado do ledger quando houver alteração na sessão
  void financeRevision;
  const liveFinanceSnapshot = club
    ? loadLiveClubFinanceSnapshot(activeMembership.federationId, club.id)
    : null;
  const displayedBudget = liveFinanceSnapshot
    ? liveFinanceSnapshot.accountingBalance
    : (club?.budget ?? 0);

  const marketDotClass =
    activeMembership.marketStatus === "open"
      ? "bg-primary motion-safe:animate-pulse"
      : activeMembership.marketStatus === "closing_soon"
        ? "bg-quaternary motion-safe:animate-pulse"
        : "bg-tertiary";

  const marketTextClass =
    activeMembership.marketStatus === "open"
      ? "text-primary"
      : activeMembership.marketStatus === "closing_soon"
        ? "text-quaternary"
        : "text-tertiary";

  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
      {/* Pílula compacta no mobile (<640px) */}
      <Link
        href="/app"
        aria-label={`Abrir painel de ${club ? club.name : activeMembership.federationName}`}
        className="inline-flex min-w-0 items-center gap-1.5 rounded-md border border-border/70 bg-card/60 px-2 py-1 text-xs transition-colors hover:border-primary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
      >
        {club ? (
          <span className="font-heading text-[11px] font-black uppercase text-primary">
            {club.abbreviation}
          </span>
        ) : (
          <Crown className="size-3.5 text-quaternary" aria-hidden="true" />
        )}
        <span className="max-w-20 truncate font-sans text-[11px] text-muted-foreground">
          {activeMembership.federationName}
        </span>
      </Link>

      {/* Pílula completa do contexto ativo (sm+) */}
      <Link
        href="/app"
        className="hidden min-w-0 items-center gap-2.5 rounded-md border border-border/70 bg-card/60 px-2.5 py-1.5 transition-colors hover:border-primary/45 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex sm:max-w-52 xl:max-w-56"
      >
        {club ? (
          <Avatar className="size-6 shrink-0 rounded-sm border border-primary/40 bg-background">
            {safeClubLogo && (
              <AvatarImage
                src={safeClubLogo}
                alt={`Escudo de ${club.name}`}
                className="object-contain p-0.5"
              />
            )}
            <AvatarFallback className="rounded-sm bg-primary/15 font-heading text-[9px] font-black text-primary">
              {club.abbreviation}
            </AvatarFallback>
          </Avatar>
        ) : (
          <Crown
            className="size-4 shrink-0 text-quaternary"
            aria-hidden="true"
          />
        )}
        <div className="min-w-0">
          <p className="truncate font-heading text-[11px] font-bold uppercase leading-none tracking-wider text-foreground">
            {club ? club.name : activeMembership.federationName}
          </p>
          <p className="mt-0.5 truncate font-sans text-[10px] leading-none text-muted-foreground">
            {club
              ? activeMembership.federationName
              : `${MEMBERSHIP_ROLE_LABELS[activeMembership.role]} • ${MEMBERSHIP_STATUS_LABELS[activeMembership.status]}`}
          </p>
        </div>
      </Link>

      {/* Telemetria central do clube ativo */}
      {club ? (
        <div className="hidden shrink-0 items-center gap-2.5 xl:group-data-[state=collapsed]/sidebar-wrapper:flex 2xl:flex">
          <Link
            href={standingsHref}
            className="flex shrink-0 flex-col items-end whitespace-nowrap rounded-md px-1.5 py-0.5 transition-colors hover:bg-card/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="mb-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Posição Atual
            </span>
            <span className="font-heading text-sm font-bold leading-none text-primary tabular-nums">
              {club.standing ? `${club.standing.position}º LUGAR` : "PRÉ-TEMP."}
            </span>
          </Link>

          {activeMembership.nextMatch && (
            <>
              <Separator orientation="vertical" className="h-6" />
              <Link
                href={matchesHref}
                className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-md border border-border bg-muted/50 px-3 py-1.5 transition-colors hover:border-secondary/50 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="sr-only">
                  Abrir Central de Jogos — próxima partida contra{" "}
                  {activeMembership.nextMatch.opponentName} —{" "}
                  {activeMembership.nextMatch.kickoffLabel}
                </span>
                <Timer
                  className="size-4 shrink-0 text-secondary"
                  aria-hidden="true"
                />
                <div className="flex flex-col" aria-hidden="true">
                  <span className="mb-0.5 font-heading text-[10px] font-medium uppercase leading-none tracking-widest text-muted-foreground">
                    VS {activeMembership.nextMatch.opponentAbbreviation}
                  </span>
                  <span className="font-heading text-xs font-bold leading-none tabular-nums text-foreground">
                    {activeMembership.nextMatch.kickoffLabel}
                  </span>
                </div>
              </Link>
            </>
          )}

          <Separator orientation="vertical" className="h-6" />

          <Link
            href={marketHref}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-border/70 bg-background/60 px-3 py-1.5 transition-colors hover:border-primary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className={cn("size-2 rounded-full", marketDotClass)}
              aria-hidden="true"
            />
            <span
              className={cn(
                "font-heading text-[10px] font-bold uppercase tracking-widest",
                marketTextClass,
              )}
            >
              {MARKET_STATUS_LABELS[activeMembership.marketStatus]}
            </span>
          </Link>
        </div>
      ) : (
        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href={onboardingHref}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-secondary/40 bg-secondary/10 px-3 py-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary transition-colors hover:bg-secondary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <UserCheck className="size-3.5" aria-hidden="true" />
            <span>
              {activeMembership.status === "staff"
                ? "Painel sem clube (Staff)"
                : "Completar Vínculo de Clube"}
            </span>
          </Link>
        </div>
      )}

      {/* Caixa + Notificações */}
      <div className="ml-auto flex shrink-0 items-center gap-2 xl:group-data-[state=collapsed]/sidebar-wrapper:ml-0 2xl:ml-0">
        {club && (
          <Link
            href={financesHref}
            className="flex w-fit items-center gap-1.5 whitespace-nowrap rounded-md border border-border/70 bg-background/60 px-2 py-1 transition-colors hover:border-primary/50 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-2 sm:px-3 sm:py-1.5"
            title={`Abrir Gestão Financeira — Caixa de ${club.name}`}
          >
            <span className="sr-only">
              Abrir Gestão Financeira — Caixa disponível de {club.name}:{" "}
              {formatCompactCurrencyAmount(displayedBudget, club.currencySymbol)}
            </span>
            <Coins
              className="size-3.5 text-primary sm:size-4"
              aria-hidden="true"
            />
            <span
              aria-hidden="true"
              className="font-heading text-xs font-bold tracking-wide tabular-nums text-primary sm:text-base"
            >
              {formatCompactCurrencyAmount(displayedBudget, club.currencySymbol)}
            </span>
          </Link>
        )}

        <UserNotifications />
      </div>
    </div>
  );
}
