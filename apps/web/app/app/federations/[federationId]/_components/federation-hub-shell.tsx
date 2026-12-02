"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Gamepad2,
  Gavel,
  Landmark,
  LayoutDashboard,
  Shield,
  Shirt,
  Ticket,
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
import { useActiveFederation } from "../../../../../components/active-federation-provider";
import {
  getFederationInitials,
  getSafeImageUrl,
} from "../../_components/federation-types";
import {
  CLUB_ASSIGNMENT_MODE_SHORT_LABELS,
  type ClubBindingAuditEntry,
  type OnboardingClub,
} from "../../_shared/club-assignment";
import {
  loadStoredOnboardingPatch,
  resolveFederationScenarioClient,
} from "../../_shared/federation-invites-store";
import {
  MEMBERSHIP_ROLE_LABELS,
  buildMembershipFromScenarioAndPatch,
  type UserFederationMembership,
} from "../../_shared/user-memberships";
import type { FederationOnboardingScenario } from "../onboarding/_components/onboarding-mock-data";
import {
  FederationHubTabsContent,
  type FederationHubTabKey,
} from "./federation-hub-tabs-content";

interface FederationHubShellProps {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialTab: FederationHubTabKey;
}

const HUB_TABS: ReadonlyArray<{
  key: FederationHubTabKey;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { key: "overview", label: "Visão Geral", icon: LayoutDashboard },
  { key: "squad", label: "Meu Elenco", icon: Shirt },
  { key: "matches", label: "Central de Jogos", icon: CalendarDays },
  { key: "competitions", label: "Competições & Clubes", icon: Trophy },
  { key: "finances", label: "Financeiro", icon: Landmark },
];

function normalizeTabParam(raw: string | null): FederationHubTabKey {
  if (
    raw === "squad" ||
    raw === "matches" ||
    raw === "competitions" ||
    raw === "finances"
  ) {
    return raw;
  }
  return "overview";
}

interface ResolvedHubState {
  isHydrated: boolean;
  scenario: FederationOnboardingScenario | null;
  liveClubs: OnboardingClub[];
  membership: UserFederationMembership | null;
  auditLog: ClubBindingAuditEntry[];
}

export function FederationHubShell({
  federationId,
  initialScenario,
  initialTab,
}: FederationHubShellProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { memberships, selectFederation } = useActiveFederation();

  const tabFromUrl = normalizeTabParam(searchParams.get("tab") ?? initialTab);
  const [activeTab, setActiveTab] = useState<FederationHubTabKey>(tabFromUrl);

  useEffect(() => {
    setActiveTab(tabFromUrl);
  }, [tabFromUrl]);

  const [resolved, setResolved] = useState<ResolvedHubState>(() => {
    if (!initialScenario) {
      return {
        isHydrated: false,
        scenario: null,
        liveClubs: [],
        membership: null,
        auditLog: [],
      };
    }
    return {
      isHydrated: false,
      scenario: initialScenario,
      liveClubs: initialScenario.clubs,
      membership: buildMembershipFromScenarioAndPatch({
        scenario: initialScenario,
        patch: null,
      }),
      auditLog: initialScenario.auditLog,
    };
  });

  useEffect(() => {
    const { scenario, primaryInviteCodeOverride } =
      resolveFederationScenarioClient(federationId, initialScenario);

    if (!scenario) {
      setResolved({
        isHydrated: true,
        scenario: null,
        liveClubs: [],
        membership: null,
        auditLog: [],
      });
      return;
    }

    const patch = loadStoredOnboardingPatch(scenario.federationId);
    const liveClubs =
      patch && patch.clubs.length > 0 ? patch.clubs : scenario.clubs;
    const isDeployedFromWizard = Boolean(
      primaryInviteCodeOverride && !initialScenario,
    );

    const membership = buildMembershipFromScenarioAndPatch({
      scenario,
      patch,
      isDeployedFromWizard,
    });

    setResolved({
      isHydrated: true,
      scenario,
      liveClubs,
      membership,
      auditLog: patch?.auditLog ?? scenario.auditLog,
    });
  }, [federationId, initialScenario, memberships]);

  const handleSelectTab = (nextTab: FederationHubTabKey) => {
    setActiveTab(nextTab);
    const nextUrl =
      nextTab === "overview"
        ? `/app/federations/${federationId}`
        : `/app/federations/${federationId}?tab=${nextTab}`;
    router.replace(nextUrl, { scroll: false });
  };

  if (!resolved.scenario && !resolved.isHydrated) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-border/70 bg-bento-card px-6 py-16 text-center">
        <p className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Carregando painel da federação...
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
          Não localizamos o painel desta federação nesta sessão. Volte para
          Minhas Federações ou explore o catálogo.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button
            asChild
            variant="default"
            className="h-10 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
          >
            <Link href="/app/my-federations">
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Minhas Federações</span>
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-10 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground"
          >
            <Link href="/app/federations">Explorar Catálogo</Link>
          </Button>
        </div>
      </div>
    );
  }

  const { scenario, liveClubs, membership, auditLog } = resolved;
  const safeLogoUrl = getSafeImageUrl(scenario.logo);
  const otherMemberships = memberships.filter(
    (item) => item.federationId !== scenario.federationId,
  );

  return (
    <div className="flex flex-col gap-5 pb-12 pt-4">
      {/* Navegação superior + Atalho rápido para alternar entre outros clubes */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav
          aria-label="Navegação da federação"
          className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
        >
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Painel da Federação</span>
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            href="/app/my-federations"
            className="font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Minhas Federações
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-heading font-bold uppercase tracking-wider text-foreground">
            {scenario.federationName}
          </span>
        </nav>

        {otherMemberships.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Alternar:
            </span>
            {otherMemberships.slice(0, 4).map((item) => (
              <button
                key={item.federationId}
                type="button"
                onClick={() =>
                  selectFederation(item.federationId, { navigateTo: "hub" })
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border/80 bg-bento-card px-2.5 py-1 text-[11px] transition-colors hover:border-primary/50 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="font-heading font-bold uppercase text-primary">
                  {item.club ? item.club.abbreviation : "FED"}
                </span>
                <span className="max-w-32 truncate font-sans text-muted-foreground">
                  {item.federationName}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Hero da Federação */}
      <header className="overflow-hidden rounded-xl border border-border/80 bg-bento-card shadow-xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-linear-to-r from-primary via-secondary to-transparent"
        />

        <div className="flex flex-col gap-4 p-5 sm:p-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-4">
            <Avatar className="size-16 shrink-0 rounded-xl border border-primary/35 bg-card shadow-lg">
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
              <div className="flex flex-wrap items-center gap-1.5">
                {membership && (
                  <span className="rounded-sm border border-primary/40 bg-primary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                    {MEMBERSHIP_ROLE_LABELS[membership.role]}
                  </span>
                )}
                <span className="rounded-sm border border-border/70 bg-card px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  {scenario.seasonLabel}
                </span>
                <span className="inline-flex items-center gap-1 rounded-sm border border-border/70 bg-card px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Gamepad2
                    className="size-3 text-primary"
                    aria-hidden="true"
                  />
                  <span>{scenario.patchLabel}</span>
                </span>
                <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                  {CLUB_ASSIGNMENT_MODE_SHORT_LABELS[scenario.policy.mode]}
                </span>
              </div>

              <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
                {scenario.federationName}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 border-border/80 bg-background/70 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:bg-card hover:text-secondary"
            >
              <Link href={`/app/federations/${scenario.federationId}/onboarding`}>
                <UserCheck className="size-3.5" aria-hidden="true" />
                <span>{membership?.club ? "Meu Vínculo" : "Vínculo de Clube"}</span>
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 border-secondary/45 bg-secondary/10 font-heading text-[11px] font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary"
            >
              <Link href={`/app/federations/${scenario.federationId}/invites`}>
                <Ticket className="size-3.5" aria-hidden="true" />
                <span>Convites</span>
              </Link>
            </Button>

            <Button
              asChild
              variant="default"
              size="sm"
              className="h-9 gap-1.5 bg-primary px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link href={`/app/league/${scenario.federationId}/market`}>
                <Gavel className="size-3.5" aria-hidden="true" />
                <span>Mercado</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Navegação por abas internas da federação */}
      <div
        role="tablist"
        aria-label="Seções da federação"
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border/70 bg-bento-card p-2"
      >
        {HUB_TABS.map((tab, index) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              id={`federation-hub-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={
                isSelected ? `federation-hub-panel-${tab.key}` : undefined
              }
              tabIndex={isSelected ? 0 : -1}
              onClick={() => handleSelectTab(tab.key)}
              onKeyDown={(event) => {
                let nextIndex: number | null = null;
                if (event.key === "ArrowRight") {
                  nextIndex = (index + 1) % HUB_TABS.length;
                } else if (event.key === "ArrowLeft") {
                  nextIndex = (index - 1 + HUB_TABS.length) % HUB_TABS.length;
                } else if (event.key === "Home") {
                  nextIndex = 0;
                } else if (event.key === "End") {
                  nextIndex = HUB_TABS.length - 1;
                }
                if (nextIndex === null) return;
                event.preventDefault();
                const nextTab = HUB_TABS[nextIndex];
                if (!nextTab) return;
                handleSelectTab(nextTab.key);
                document
                  .getElementById(`federation-hub-tab-${nextTab.key}`)
                  ?.focus();
              }}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 font-heading text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isSelected
                  ? "bg-primary/15 text-primary ring-1 ring-primary/40"
                  : "text-muted-foreground hover:bg-card hover:text-foreground",
              )}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Conteúdo da aba ativa */}
      <div
        id={`federation-hub-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`federation-hub-tab-${activeTab}`}
      >
        <FederationHubTabsContent
          activeTab={activeTab}
          federationId={scenario.federationId}
          scenario={scenario}
          liveClubs={liveClubs}
          membership={membership}
          auditLog={auditLog}
          onSwitchTab={handleSelectTab}
        />
      </div>
    </div>
  );
}
