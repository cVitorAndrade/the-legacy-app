"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Gamepad2, UserCheck } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import {
  getFederationInitials,
  getSafeImageUrl,
} from "../../../_components/federation-types";
import { CLUB_ASSIGNMENT_MODE_SHORT_LABELS } from "../../../_shared/club-assignment";
import { FederationInvitesManager } from "./federation-invites-manager";
import type { InvitesFederationHeader } from "./use-federation-invites";

interface FederationInvitesShellProps {
  federationId: string;
}

export function FederationInvitesShell({
  federationId,
}: FederationInvitesShellProps) {
  const { selectFederation } = useActiveFederation();
  const [headerInfo, setHeaderInfo] = useState<InvitesFederationHeader | null>(
    null,
  );
  // Regra: A12-13 — se a tela de convites carregou o cabeçalho autenticado, o usuário é membro autorizado (owner/admin)
  const isMemberOfFederation = headerInfo !== null;

  const handleFederationLoaded = useCallback(
    (federation: InvitesFederationHeader) => {
      setHeaderInfo(federation);
    },
    [],
  );

  const safeLogoUrl = headerInfo ? getSafeImageUrl(headerInfo.logo) : null;

  return (
    <div className="flex flex-col gap-5 pb-10 pt-4">
      {/* Breadcrumb e links rápidos */}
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
          {headerInfo && isMemberOfFederation ? (
            <button
              type="button"
              onClick={() =>
                selectFederation(headerInfo.federationId, {
                  navigateTo: "dashboard",
                })
              }
              className="cursor-pointer font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {headerInfo.federationName}
            </button>
          ) : (
            <span className="font-heading font-bold uppercase tracking-wider text-muted-foreground">
              Federação
            </span>
          )}
          <span aria-hidden="true">/</span>
          <span className="font-heading font-bold uppercase tracking-wider text-primary">
            Convites
          </span>
        </div>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-9 border-border/80 bg-bento-card font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground"
        >
          <Link href={`/app/federations/${federationId}/onboarding`}>
            <UserCheck className="size-3.5 text-secondary" aria-hidden="true" />
            <span>Ir para Vínculo de Clubes</span>
          </Link>
        </Button>
      </nav>

      {/* Cabeçalho da Federação */}
      {headerInfo && (
        <header className="flex flex-col gap-4 rounded-xl border border-border/80 bg-bento-card p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar className="size-14 shrink-0 rounded-xl border border-primary/35 bg-card">
              {safeLogoUrl && (
                <AvatarImage
                  src={safeLogoUrl}
                  alt={`Escudo de ${headerInfo.federationName}`}
                  className="object-cover"
                />
              )}
              <AvatarFallback className="rounded-xl bg-primary/10 font-heading text-base font-black uppercase text-primary">
                {getFederationInitials(headerInfo.federationName)}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 space-y-1">
              <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
                {headerInfo.federationName}
              </h1>
              <div className="flex flex-wrap items-center gap-2 font-sans text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Gamepad2
                    className="size-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span>{headerInfo.patchLabel}</span>
                </span>
                <span aria-hidden="true">•</span>
                <span>{headerInfo.seasonLabel}</span>
                <span aria-hidden="true">•</span>
                <span className="text-secondary">
                  {CLUB_ASSIGNMENT_MODE_SHORT_LABELS[headerInfo.policy.mode]}
                </span>
              </div>
            </div>
          </div>
        </header>
      )}

      <FederationInvitesManager
        federationId={federationId}
        variant="standalone"
        onFederationLoaded={handleFederationLoaded}
      />
    </div>
  );
}
