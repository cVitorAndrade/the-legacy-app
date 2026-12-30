"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Clock,
  Coins,
  Crown,
  Dices,
  Gavel,
  Globe,
  LayoutDashboard,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Ticket,
  Trophy,
} from "lucide-react";
import { formatCompactCurrency } from "@repo/contracts";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";
import { useActiveFederation } from "../../../../components/active-federation-provider";
import {
  getFederationInitials,
  getSafeImageUrl,
} from "../../federations/_components/federation-types";
import {
  MARKET_STATUS_SHORT_LABELS,
  MEMBERSHIP_ROLE_LABELS,
  MEMBERSHIP_STATUS_LABELS,
  canManageFederationInvites,
  computePortfolioSummary,
  filterUserMemberships,
  type MembershipFilterKey,
} from "../../federations/_shared/user-memberships";
import { MembershipClubCard } from "./membership-club-card";

const FILTER_OPTIONS: ReadonlyArray<{
  key: MembershipFilterKey;
  label: string;
}> = [
  { key: "all", label: "Todas" },
  { key: "bound", label: "Com Clube" },
  { key: "staff_or_admin", label: "Staff / Gestão" },
  { key: "pending", label: "Pendentes / Fila" },
];

const VALID_FILTERS = new Set<string>(FILTER_OPTIONS.map((opt) => opt.key));

function MyFederationsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Carregando suas federações e clubes"
      className="flex flex-col gap-6 pb-10 pt-5"
    >
      <div className="h-36 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse"
          />
        ))}
      </div>
      <div className="h-14 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="h-80 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}

// Regra: A02-01, A02-07, A02-08, A02-14, A02-15, A02-19 — estado na URL, erro explícito, pedidos pendentes e badges admin
export function MyFederationsWorkspace() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const {
    isHydrated,
    memberships,
    pendingJoinRequests,
    membershipsError,
    activeMembership,
    selectFederation,
    refreshMemberships,
    openJoinInviteModal,
  } = useActiveFederation();

  const rawFilter = searchParams.get("filter");
  const filter: MembershipFilterKey =
    rawFilter && VALID_FILTERS.has(rawFilter)
      ? (rawFilter as MembershipFilterKey)
      : "all";
  const urlSearchQuery = searchParams.get("q") ?? "";
  const viewMode: "grid" | "table" =
    searchParams.get("view") === "table" ? "table" : "grid";

  const [searchDraft, setSearchDraft] = useState(urlSearchQuery);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPushedQueryRef = useRef(urlSearchQuery.trim());

  useEffect(() => {
    const normalizedUrl = urlSearchQuery.trim();
    if (normalizedUrl !== lastPushedQueryRef.current) {
      lastPushedQueryRef.current = normalizedUrl;
      setSearchDraft(urlSearchQuery);
    }
  }, [urlSearchQuery]);

  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, []);

  const updateUrlParam = useCallback(
    (key: string, value: string | null) => {
      const nextParams = new URLSearchParams(searchParams.toString());
      if (!value || value.trim().length === 0) {
        nextParams.delete(key);
      } else {
        nextParams.set(key, value.trim());
      }
      const query = nextParams.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  const handleSearchChange = useCallback(
    (nextValue: string) => {
      setSearchDraft(nextValue);
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
      searchDebounceRef.current = setTimeout(() => {
        lastPushedQueryRef.current = nextValue.trim();
        updateUrlParam("q", nextValue);
      }, 250);
    },
    [updateUrlParam],
  );

  const handleResetFilters = useCallback(() => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }
    setSearchDraft("");
    lastPushedQueryRef.current = "";
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("filter");
    nextParams.delete("q");
    const query = nextParams.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }, [pathname, router, searchParams]);

  const summary = useMemo(
    () => computePortfolioSummary(memberships, pendingJoinRequests.length),
    [memberships, pendingJoinRequests.length],
  );

  const filteredMemberships = useMemo(
    () => filterUserMemberships(memberships, filter, searchDraft),
    [memberships, filter, searchDraft],
  );

  const handleFocusInDashboard = (federationId: string) => {
    selectFederation(federationId, { navigateTo: "dashboard" });
  };

  const handleActivateContextOnly = (federationId: string) => {
    selectFederation(federationId, { navigateTo: "none" });
  };

  if (!isHydrated) {
    return <MyFederationsSkeleton />;
  }

  return (
    <div className="flex flex-col gap-6 pb-10 pt-5">
      {/* Atalho de retorno para o painel focado da federação ativa */}
      {activeMembership && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>
              Voltar ao Painel de{" "}
              <span className="text-foreground">
                {activeMembership.federationName}
              </span>
            </span>
          </Link>

          {memberships.length > 1 && (
            <span className="rounded-sm border border-border/70 bg-bento-card px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
              Atalho global: Alt+1–9 na Sidebar
            </span>
          )}
        </div>
      )}

      {/* Cabeçalho / Visão Consolidada Multi-Federação */}
      <header className="relative overflow-hidden rounded-xl border border-border/80 bg-bento-card p-5 shadow-xl sm:p-6">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-primary via-secondary to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 size-56 rounded-full bg-primary/8 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/40 bg-primary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                <Trophy className="size-3" aria-hidden="true" />
                <span>Visão Consolidada • Carreira Global</span>
              </span>
            </div>

            <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
              Todas as Minhas Federações
            </h1>
            <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground sm:text-sm">
              Compare todos os clubes que você comanda e acompanhe pendências de
              vínculo em um só panorama. Escolha qualquer federação para abrir a
              visualização completa em foco no seu painel principal.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={openJoinInviteModal}
              className="h-9 cursor-pointer gap-1.5 border-secondary/45 bg-secondary/10 font-heading text-xs font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              <Ticket className="size-3.5" aria-hidden="true" />
              <span>Entrar com Convite</span>
            </Button>

            <Button
              asChild
              variant="outline"
              className="h-9 gap-1.5 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-primary/45 hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Link href="/app/federations">
                <Globe className="size-3.5 text-primary" aria-hidden="true" />
                <span>Explorar</span>
              </Link>
            </Button>

            <Button
              asChild
              variant="default"
              className="h-9 gap-1.5 bg-primary px-4 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_25%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              <Link href="/app/federations/new">
                <Plus className="size-4" aria-hidden="true" />
                <span>Nova Federação</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Banner explícito de erro de API (A02-08) */}
      {membershipsError && (
        <section
          role="alert"
          aria-label="Erro ao carregar suas federações"
          className="relative overflow-hidden rounded-xl border border-destructive/45 bg-bento-card p-5 shadow-lg"
        >
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-destructive"
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-destructive/35 bg-destructive/10 text-destructive">
                <AlertTriangle className="size-4" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <h2 className="font-heading text-sm font-black uppercase tracking-tight text-foreground">
                  Não foi possível carregar suas federações
                </h2>
                <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                  {membershipsError}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void refreshMemberships();
              }}
              className="h-9 shrink-0 cursor-pointer gap-1.5 border-destructive/40 bg-card px-3.5 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>Tentar novamente</span>
            </Button>
          </div>
        </section>
      )}

      {/* KPIs do portfólio multi-clube */}
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4 tabular-nums">
        <div className="rounded-xl border border-border/70 bg-bento-card p-4">
          <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <Globe className="size-3.5 text-secondary" aria-hidden="true" />
            <span>Federações Ativas</span>
          </dt>
          <dd className="mt-1 font-heading text-2xl font-black text-foreground">
            {summary.totalFederations}
          </dd>
        </div>

        <div className="rounded-xl border border-border/70 bg-bento-card p-4">
          <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <Shield className="size-3.5 text-primary" aria-hidden="true" />
            <span>Clubes sob Comando</span>
          </dt>
          <dd className="mt-1 flex items-baseline gap-2 font-heading text-2xl font-black text-primary">
            <span>{summary.boundClubsCount}</span>
            {summary.averageOverall !== null && (
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                OVR médio {summary.averageOverall.toFixed(1)}
              </span>
            )}
          </dd>
        </div>

        <div className="rounded-xl border border-border/70 bg-bento-card p-4">
          <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <Coins className="size-3.5 text-primary" aria-hidden="true" />
            <span>Caixa por Moeda</span>
          </dt>
          <dd className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 font-heading text-2xl font-black text-foreground">
            {summary.budgetsByCurrency.length > 0 ? (
              summary.budgetsByCurrency.map((item) => (
                <span
                  key={item.currencySymbol}
                  className={cn(
                    item.totalBudget < 0 ? "text-tertiary" : "text-foreground",
                  )}
                >
                  {formatCompactCurrency(item.totalBudget, item.currencySymbol)}
                </span>
              ))
            ) : (
              <span>—</span>
            )}
          </dd>
        </div>

        <div className="rounded-xl border border-border/70 bg-bento-card p-4">
          <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <Crown className="size-3.5 text-quaternary" aria-hidden="true" />
            <span>Gestão &amp; Pendências</span>
          </dt>
          <dd className="mt-1 flex flex-wrap items-baseline gap-2 font-heading text-2xl font-black text-quaternary">
            <span>{summary.staffOrOrganizerCount}</span>
            <span className="font-sans text-xs font-medium text-muted-foreground">
              staff • {summary.pendingCount} pend.
              {summary.adminPendingActionsTotal > 0
                ? ` • ${summary.adminPendingActionsTotal} admin`
                : ""}
            </span>
          </dd>
        </div>
      </dl>

      {/* Pedidos de entrada enviados aguardando aprovação (A02-07) */}
      {pendingJoinRequests.length > 0 && (
        <section
          aria-label="Pedidos de entrada aguardando aprovação"
          className="rounded-xl border border-secondary/40 bg-bento-card p-4 sm:p-5"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-secondary" aria-hidden="true" />
              <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
                Pedidos de Entrada Enviados ({pendingJoinRequests.length})
              </h2>
            </div>
            <span className="rounded-sm border border-secondary/40 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
              Aguardando Comissão
            </span>
          </div>

          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {pendingJoinRequests.map((req) => {
              const safeLogo = getSafeImageUrl(req.federationLogo);
              return (
                <li
                  key={req.requestId}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/65 p-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar className="size-9 shrink-0 rounded-md border border-secondary/40 bg-card">
                      {safeLogo && (
                        <AvatarImage
                          src={safeLogo}
                          alt={`Escudo de ${req.federationName}`}
                          className="object-cover"
                        />
                      )}
                      <AvatarFallback className="rounded-md bg-secondary/12 font-heading text-[10px] font-black uppercase text-secondary">
                        {getFederationInitials(req.federationName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate font-heading text-xs font-black uppercase tracking-wide text-foreground">
                        {req.federationName}
                      </p>
                      <p className="truncate font-sans text-[11px] text-muted-foreground">
                        Org.: {req.organizerName} • {req.patchLabel}
                      </p>
                    </div>
                  </div>

                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-8 shrink-0 gap-1 border-secondary/45 bg-secondary/10 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary hover:bg-secondary/20 hover:text-secondary"
                  >
                    <Link href={`/app/federations/${req.federationId}/onboarding`}>
                      <span>Acompanhar</span>
                      <ArrowRight className="size-3" aria-hidden="true" />
                    </Link>
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Estado vazio total (somente quando não há erro nem filiações) */}
      {memberships.length === 0 && !membershipsError ? (
        <section className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-bento-card px-6 py-16 text-center">
          <Shield
            className="mb-3 size-11 text-muted-foreground/60"
            aria-hidden="true"
          />
          <h2 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
            Você Ainda Não Participa de Nenhuma Federação
          </h2>
          <p className="mt-2 max-w-md font-sans text-xs leading-relaxed text-muted-foreground">
            Explore o catálogo público, resgate um código de convite recebido no
            Discord/WhatsApp ou crie a sua própria federação de PES 6.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={openJoinInviteModal}
              className="h-10 cursor-pointer gap-2 border-secondary/45 bg-secondary/10 font-heading text-xs font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary"
            >
              <Ticket className="size-4" aria-hidden="true" />
              <span>Entrar com Convite</span>
            </Button>

            <Button
              asChild
              variant="default"
              className="h-10 gap-2 bg-primary px-5 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link href="/app/federations">
                <Globe className="size-4" aria-hidden="true" />
                <span>Explorar Federações</span>
              </Link>
            </Button>
          </div>
        </section>
      ) : memberships.length > 0 ? (
        <>
          {/* Barra de filtros, busca e alternância Grade / Tabela (sincronizados na URL — A02-15) */}
          <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-bento-card p-3.5 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="group"
              aria-label="Filtrar minhas federações"
              className="flex flex-wrap items-center gap-1.5"
            >
              {FILTER_OPTIONS.map((option) => {
                const active = filter === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      updateUrlParam(
                        "filter",
                        option.key === "all" ? null : option.key,
                      )
                    }
                    className={cn(
                      "cursor-pointer rounded-md border px-2.5 py-1.5 font-heading text-[11px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "border-primary/60 bg-primary/15 text-primary"
                        : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={searchDraft}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  placeholder="Buscar clube, federação ou patch..."
                  aria-label="Buscar clube, federação ou patch"
                  className="h-9 border-border/80 bg-background/80 pl-8 text-base text-foreground placeholder:text-muted-foreground/85 md:text-sm"
                />
              </div>

              <div
                role="group"
                aria-label="Modo de visualização"
                className="inline-flex w-fit rounded-md border border-border/80 bg-background/70 p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === "grid"}
                  onClick={() => updateUrlParam("view", null)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-2.5 py-1.5 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    viewMode === "grid"
                      ? "bg-card text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <LayoutGrid className="size-3.5" aria-hidden="true" />
                  <span>Grade</span>
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "table"}
                  onClick={() => updateUrlParam("view", "table")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-2.5 py-1.5 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    viewMode === "table"
                      ? "bg-card text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <List className="size-3.5" aria-hidden="true" />
                  <span>Comparativo</span>
                </button>
              </div>
            </div>
          </div>

          {filteredMemberships.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-bento-card px-6 py-12 text-center">
              <p className="font-heading text-sm font-bold uppercase tracking-wider text-foreground">
                Nenhuma federação corresponde ao filtro atual
              </p>
              <p className="mt-1 font-sans text-xs text-muted-foreground">
                Limpe a busca ou altere o filtro para ver todos os seus clubes.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
                className="mt-4 h-8 cursor-pointer border-border/80 bg-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
              >
                Limpar filtros
              </Button>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
              {filteredMemberships.map((membership) => (
                <MembershipClubCard
                  key={membership.federationId}
                  membership={membership}
                  isActiveContext={
                    activeMembership?.federationId === membership.federationId
                  }
                  onFocusInDashboard={handleFocusInDashboard}
                  onActivateContextOnly={handleActivateContextOnly}
                />
              ))}
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border/80 bg-bento-card">
              <div
                role="region"
                tabIndex={0}
                aria-label="Tabela comparativa das minhas federações"
                className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border/70 bg-card/60 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      <th scope="col" className="px-4 py-3">
                        Clube
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Federação / Patch
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Cargo &amp; Status
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Posição
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Caixa
                      </th>
                      <th scope="col" className="px-4 py-3">
                        OVR
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Mercado
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Ações
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 tabular-nums">
                    {filteredMemberships.map((membership) => {
                      const club = membership.club;
                      const safeClubLogo = club
                        ? getSafeImageUrl(club.logoUrl)
                        : null;
                      const isActive =
                        activeMembership?.federationId ===
                        membership.federationId;
                      const adminPendingCount = canManageFederationInvites(
                        membership.role,
                      )
                        ? (membership.adminPendingActionsCount ?? 0)
                        : 0;

                      return (
                        <tr
                          key={membership.federationId}
                          className={cn(
                            "transition-colors hover:bg-card/45",
                            isActive && "bg-primary/5",
                          )}
                        >
                          <td className="px-4 py-3">
                            {club ? (
                              <div className="flex items-center gap-2.5">
                                <Avatar className="size-8 shrink-0 rounded-md border border-primary/40 bg-background">
                                  {safeClubLogo && (
                                    <AvatarImage
                                      src={safeClubLogo}
                                      alt={`Escudo de ${club.name}`}
                                      className="object-contain p-0.5"
                                    />
                                  )}
                                  <AvatarFallback className="rounded-md bg-primary/12 font-heading text-[10px] font-black text-primary">
                                    {club.abbreviation}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                  <p className="font-heading font-bold uppercase text-foreground">
                                    {club.name}
                                  </p>
                                  <p className="font-sans text-[11px] text-secondary">
                                    {club.divisionName ?? "Sem divisão"}
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <span className="font-sans text-muted-foreground">
                                Sem clube vinculado
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3">
                            <p className="font-heading font-bold uppercase text-foreground">
                              {membership.federationName}
                            </p>
                            <p className="font-sans text-[11px] text-muted-foreground">
                              {membership.seasonLabel ?? "Entre temporadas"} •{" "}
                              {membership.patchLabel}
                            </p>
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="inline-block rounded-sm border border-border/80 bg-card px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground">
                                {MEMBERSHIP_ROLE_LABELS[membership.role]}
                              </span>
                              {adminPendingCount > 0 && (
                                <span className="inline-block rounded-sm border border-quaternary/45 bg-quaternary/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-quaternary">
                                  {adminPendingCount} pend.
                                </span>
                              )}
                            </div>
                            <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                              {membership.hasPendingClubPreference
                                ? "Preferência Enviada"
                                : MEMBERSHIP_STATUS_LABELS[membership.status]}
                            </p>
                          </td>

                          <td className="px-4 py-3 font-heading font-bold text-foreground">
                            {club?.standing
                              ? `${club.standing.position}º (${club.standing.points} pts)`
                              : membership.seasonStatus === "draft"
                                ? "Pré-temporada"
                                : "—"}
                          </td>

                          <td
                            className={cn(
                              "px-4 py-3 font-heading font-bold",
                              (club?.budget ?? 0) < 0
                                ? "text-tertiary"
                                : "text-primary",
                            )}
                          >
                            {club
                              ? formatCompactCurrency(
                                  club.budget,
                                  club.currencySymbol,
                                )
                              : "—"}
                          </td>

                          <td className="px-4 py-3 font-heading font-bold text-foreground">
                            {membership.isLiveDraftPending
                              ? "Draft"
                              : (club?.averageOvr?.toFixed(1) ?? "—")}
                          </td>

                          <td className="px-4 py-3 font-heading text-[10px] font-bold uppercase tracking-wider">
                            <span
                              className={cn(
                                membership.marketStatus === "open"
                                  ? "text-primary"
                                  : membership.marketStatus === "closing_soon"
                                    ? "text-quaternary"
                                    : "text-tertiary",
                              )}
                            >
                              {MARKET_STATUS_SHORT_LABELS[membership.marketStatus]}
                            </span>
                          </td>

                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {membership.isLiveDraftPending ? (
                                <Button
                                  asChild
                                  variant="outline"
                                  size="sm"
                                  className="h-8 gap-1 border-primary/45 bg-primary/10 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/20 hover:text-primary"
                                >
                                  <Link
                                    href={`/app/federations/${membership.federationId}/draft`}
                                    onClick={() =>
                                      handleActivateContextOnly(
                                        membership.federationId,
                                      )
                                    }
                                  >
                                    <Dices
                                      className="size-3"
                                      aria-hidden="true"
                                    />
                                    <span>Draft</span>
                                  </Link>
                                </Button>
                              ) : club ? (
                                <Button
                                  asChild
                                  variant="outline"
                                  size="sm"
                                  className="h-8 gap-1 border-border/80 bg-background/70 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground hover:border-primary/45 hover:text-primary"
                                >
                                  <Link
                                    href={`/app/federations/${membership.federationId}/market`}
                                    onClick={() =>
                                      handleActivateContextOnly(
                                        membership.federationId,
                                      )
                                    }
                                  >
                                    <Gavel
                                      className="size-3"
                                      aria-hidden="true"
                                    />
                                    <span>Mercado</span>
                                  </Link>
                                </Button>
                              ) : null}
                              <Button
                                type="button"
                                variant="default"
                                size="sm"
                                onClick={() =>
                                  handleFocusInDashboard(
                                    membership.federationId,
                                  )
                                }
                                className="h-8 cursor-pointer gap-1 bg-primary px-3 font-heading text-[10px] font-bold uppercase tracking-wider text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                              >
                                <LayoutDashboard
                                  className="size-3"
                                  aria-hidden="true"
                                />
                                <span>Painel</span>
                                <ArrowRight
                                  className="size-3"
                                  aria-hidden="true"
                                />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
