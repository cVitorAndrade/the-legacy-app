"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  Check,
  ChevronsUpDown,
  Clock,
  Crown,
  Globe,
  LayoutGrid,
  Shield,
  Ticket,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@repo/ui/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@repo/ui/components/ui/sidebar";
import { cn } from "@repo/ui/lib/utils";
import {
  getFederationInitials,
  getSafeImageUrl,
} from "../app/app/federations/_components/federation-types";
import {
  MEMBERSHIP_ROLE_LABELS,
  MEMBERSHIP_STATUS_LABELS,
  type UserFederationMembership,
} from "../app/app/federations/_shared/user-memberships";
import { useActiveFederation } from "./active-federation-provider";

function renderMembershipAvatar(
  membership: UserFederationMembership,
  sizeClass: string,
) {
  if (membership.club) {
    const safeClubLogo = getSafeImageUrl(membership.club.logoUrl);
    return (
      <Avatar
        className={cn(
          sizeClass,
          "shrink-0 rounded-md border border-primary/40 bg-card",
        )}
      >
        {safeClubLogo && (
          <AvatarImage
            src={safeClubLogo}
            alt={`Escudo de ${membership.club.name}`}
            className="object-contain p-0.5"
          />
        )}
        <AvatarFallback className="rounded-md bg-primary/15 font-heading text-[10px] font-black uppercase text-primary">
          {membership.club.abbreviation}
        </AvatarFallback>
      </Avatar>
    );
  }

  const safeFedLogo = getSafeImageUrl(membership.federationLogo);
  if (safeFedLogo) {
    return (
      <Avatar
        className={cn(
          sizeClass,
          "shrink-0 rounded-md border border-secondary/40 bg-card",
        )}
      >
        <AvatarImage
          src={safeFedLogo}
          alt={`Escudo de ${membership.federationName}`}
          className="object-cover"
        />
        <AvatarFallback className="rounded-md bg-secondary/15 font-heading text-[10px] font-black uppercase text-secondary">
          {getFederationInitials(membership.federationName)}
        </AvatarFallback>
      </Avatar>
    );
  }

  const Icon =
    membership.status === "staff"
      ? Crown
      : membership.hasPendingClubPreference || membership.status === "waitlist"
        ? Clock
        : Shield;

  return (
    <div
      className={cn(
        sizeClass,
        "flex shrink-0 items-center justify-center rounded-md border border-secondary/40 bg-secondary/12 text-secondary",
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
    </div>
  );
}

export function TeamSwitcher() {
  const { isMobile } = useSidebar();
  const {
    isHydrated,
    memberships,
    activeMembership,
    selectFederation,
    openJoinInviteModal,
  } = useActiveFederation();

  // Atalho Alt + 1..9 para alternar rapidamente entre clubes/federações sem conflitar com abas do navegador
  useEffect(() => {
    if (!isHydrated || memberships.length <= 1) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const num = Number.parseInt(event.key, 10);
      if (Number.isNaN(num) || num < 1 || num > 9) return;

      const selected = memberships[num - 1];
      if (!selected) return;

      event.preventDefault();
      selectFederation(selected.federationId, {
        navigateTo: "preserve_subroute",
      });
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isHydrated, memberships, selectFederation]);

  const primaryLabel = !isHydrated
    ? "The Legacy"
    : activeMembership?.club
      ? activeMembership.club.name
      : activeMembership
        ? activeMembership.federationName
        : "Sem Clube Ativo";

  const secondaryLabel = !isHydrated
    ? "Carregando contexto..."
    : activeMembership?.club
      ? activeMembership.federationName
      : activeMembership
        ? `${MEMBERSHIP_ROLE_LABELS[activeMembership.role]} • ${MEMBERSHIP_STATUS_LABELS[activeMembership.status]}`
        : "Explorar ou usar convite";

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              aria-label={`Alternar clube e federação ativa (atual: ${primaryLabel})`}
              className="border-transparent data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground group-data-[collapsible=icon]:ml-0.5 group-data-[collapsible=icon]:hover:bg-transparent data-[state=open]:group-data-[collapsible=icon]:bg-transparent"
            >
              {isHydrated && activeMembership ? (
                renderMembershipAvatar(activeMembership, "size-8")
              ) : (
                <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <Shield className="size-4" aria-hidden="true" />
                </div>
              )}

              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-heading font-bold uppercase tracking-wide text-foreground">
                  {primaryLabel}
                </span>
                <span className="truncate font-sans text-[11px] text-muted-foreground">
                  {secondaryLabel}
                </span>
              </div>
              <ChevronsUpDown
                className="ml-auto size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </SidebarMenuButton>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            className="w-[var(--radix-dropdown-menu-trigger-width)] max-w-[calc(100vw-1rem)] min-w-72 rounded-lg border border-border bg-bento-card p-1.5 shadow-2xl"
            align="start"
            side={isMobile ? "bottom" : "right"}
            sideOffset={6}
          >
            <DropdownMenuLabel className="flex items-center justify-between px-2 py-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <span>Meus Clubes &amp; Federações</span>
              <span className="font-mono tabular-nums text-primary">
                {memberships.length}
              </span>
            </DropdownMenuLabel>

            {memberships.length === 0 ? (
              <div className="px-2 py-3 text-center font-sans text-xs text-muted-foreground">
                Você ainda não assumiu nenhum clube. Entre pelo catálogo ou por
                um convite.
              </div>
            ) : (
              <div className="max-h-72 space-y-0.5 overflow-y-auto">
                {memberships.map((membership, index) => {
                  const isActive =
                    activeMembership?.federationId === membership.federationId;

                  return (
                    <DropdownMenuItem
                      key={membership.federationId}
                      onClick={() =>
                        selectFederation(membership.federationId, {
                          navigateTo: "preserve_subroute",
                        })
                      }
                      className={cn(
                        "cursor-pointer gap-2.5 rounded-md p-2 focus:bg-card focus:text-foreground",
                        isActive && "bg-primary/10 ring-1 ring-primary/35",
                      )}
                    >
                      {renderMembershipAvatar(membership, "size-7")}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-heading text-xs font-bold uppercase tracking-wide text-foreground">
                            {membership.club
                              ? membership.club.name
                              : membership.federationName}
                          </span>
                          {isActive && (
                            <>
                              <Check
                                className="size-3.5 shrink-0 text-primary"
                                aria-hidden="true"
                              />
                              <span className="sr-only">(Ativo)</span>
                            </>
                          )}
                        </div>
                        <p className="truncate font-sans text-[11px] text-muted-foreground">
                          {membership.club
                            ? `${membership.federationName}${membership.club.divisionName ? ` • ${membership.club.divisionName}` : ""}`
                            : `${MEMBERSHIP_ROLE_LABELS[membership.role]} • ${membership.hasPendingClubPreference ? "Preferência Enviada" : MEMBERSHIP_STATUS_LABELS[membership.status]}`}
                        </p>
                      </div>

                      {index < 9 && (
                        <DropdownMenuShortcut className="font-mono text-[10px]">
                          Alt+{index + 1}
                        </DropdownMenuShortcut>
                      )}
                    </DropdownMenuItem>
                  );
                })}
              </div>
            )}

            <DropdownMenuSeparator className="my-1.5 bg-border/80" />

            <DropdownMenuItem
              asChild
              className="cursor-pointer gap-2 rounded-md p-2 focus:bg-card focus:text-foreground"
            >
              <Link href="/app/my-federations">
                <div className="flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-background">
                  <LayoutGrid
                    className="size-3.5 text-primary"
                    aria-hidden="true"
                  />
                </div>
                <span className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                  Ver Todas as Minhas Federações
                </span>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem
              asChild
              className="cursor-pointer gap-2 rounded-md p-2 focus:bg-card focus:text-foreground"
            >
              <Link href="/app/federations">
                <div className="flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-background">
                  <Globe
                    className="size-3.5 text-secondary"
                    aria-hidden="true"
                  />
                </div>
                <span className="font-sans text-xs font-medium text-muted-foreground">
                  Explorar Federações
                </span>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={openJoinInviteModal}
              className="cursor-pointer gap-2 rounded-md p-2 focus:bg-card focus:text-foreground"
            >
              <div className="flex size-6 shrink-0 items-center justify-center rounded-md border border-secondary/40 bg-secondary/10">
                <Ticket
                  className="size-3.5 text-secondary"
                  aria-hidden="true"
                />
              </div>
              <span className="font-sans text-xs font-medium text-secondary">
                Entrar com Convite
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
