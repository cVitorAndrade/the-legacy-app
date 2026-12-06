"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Gamepad2, Shield, UserCheck } from "lucide-react";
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
import { resolveFederationScenarioClient } from "../../../_shared/federation-invites-store";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import { FederationInvitesManager } from "./federation-invites-manager";

interface FederationInvitesShellProps {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
}

export function FederationInvitesShell({
  federationId,
  initialScenario,
}: FederationInvitesShellProps) {
  const { memberships, selectFederation } = useActiveFederation();
  const isMemberOfFederation = memberships.some(
    (item) => item.federationId === federationId,
  );
  const [resolved, setResolved] = useState<{
    isHydrated: boolean;
    scenario: FederationOnboardingScenario | null;
  }>({
    isHydrated: Boolean(initialScenario),
    scenario: initialScenario,
  });

  useEffect(() => {
    const { scenario } = resolveFederationScenarioClient(
      federationId,
      initialScenario,
    );
    setResolved({ isHydrated: true, scenario });
  }, [federationId, initialScenario]);

  if (!resolved.scenario && !resolved.isHydrated) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-border/70 bg-bento-card px-6 py-16 text-center">
        <p className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Carregando gestão de convites...
        </p>
      </div>
    );
  }

  if (!resolved.scenario) {
    return (
      <div className="mx-auto mt-8 flex max-w-lg flex-col items-center justify-center rounded-xl border border-dashed border-border bg-bento-card px-6 py-14 text-center">
        <Shield
          className="mb-3 size-10 text-muted-foreground/70"
          aria-hidden="true"
        />
        <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
          Federação Não Encontrada
        </h1>
        <p className="mt-2 font-sans text-xs leading-relaxed text-muted-foreground">
          Não localizamos os convites desta federação nesta sessão. Volte ao
          catálogo para selecionar uma federação ativa.
        </p>
        <Button
          asChild
          variant="default"
          className="mt-5 h-10 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
        >
          <Link href="/app/federations">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Voltar para Federações</span>
          </Link>
        </Button>
      </div>
    );
  }

  const scenario = resolved.scenario;
  const safeLogoUrl = getSafeImageUrl(scenario.logo);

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
          {isMemberOfFederation ? (
            <button
              type="button"
              onClick={() =>
                selectFederation(scenario.federationId, {
                  navigateTo: "dashboard",
                })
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
          <Link href={`/app/federations/${scenario.federationId}/onboarding`}>
            <UserCheck className="size-3.5 text-secondary" aria-hidden="true" />
            <span>Ir para Vínculo de Clubes</span>
          </Link>
        </Button>
      </nav>

      {/* Cabeçalho da Federação */}
      <header className="flex flex-col gap-4 rounded-xl border border-border/80 bg-bento-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar className="size-14 shrink-0 rounded-xl border border-primary/35 bg-card">
            {safeLogoUrl && (
              <AvatarImage
                src={safeLogoUrl}
                alt={`Escudo de ${scenario.federationName}`}
                className="object-cover"
              />
            )}
            <AvatarFallback className="rounded-xl bg-primary/10 font-heading text-base font-black uppercase text-primary">
              {getFederationInitials(scenario.federationName)}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 space-y-1">
            <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
              {scenario.federationName}
            </h1>
            <div className="flex flex-wrap items-center gap-2 font-sans text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Gamepad2
                  className="size-3.5 text-primary"
                  aria-hidden="true"
                />
                <span>{scenario.patchLabel}</span>
              </span>
              <span aria-hidden="true">•</span>
              <span>{scenario.seasonLabel}</span>
              <span aria-hidden="true">•</span>
              <span className="text-secondary">
                {CLUB_ASSIGNMENT_MODE_SHORT_LABELS[scenario.policy.mode]}
              </span>
            </div>
          </div>
        </div>
      </header>

      <FederationInvitesManager
        federationId={scenario.federationId}
        initialScenario={scenario}
        variant="standalone"
      />
    </div>
  );
}
