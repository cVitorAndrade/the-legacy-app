"use client";

import { useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Globe,
  Plus,
  RefreshCw,
  RotateCcw,
  SearchX,
  Ticket,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { useActiveFederation } from "../../../../components/active-federation-provider";
import type {
  FederationBanner,
  PublicFederationsCatalogApiResponse,
} from "../../../../types/federation-catalog";
import type {
  UserFederationMembership,
  UserPendingJoinRequest,
} from "../_shared/user-memberships";
import { FederationCard } from "./federation-card";
import type { FederationFilterState } from "./federation-catalog-utils";
import { FederationDetailsModal } from "./federation-details-modal";
import { FederationFiltersBar } from "./federation-filters-bar";
import { FederationHighlightsCarousel } from "./federation-highlights-carousel";
import { FederationPagination } from "./federation-pagination";
import {
  getEffectiveFederationStatus,
  getFederationOccupancy,
  type Federation,
} from "./federation-types";
import { useFederationsCatalog } from "./use-federations-catalog";

function resolveOnboardingHref(federation: Federation): string | undefined {
  const effectiveStatus = getEffectiveFederationStatus(federation);
  const occupancy = getFederationOccupancy(federation.participants);
  if (effectiveStatus === "closed") {
    return undefined;
  }
  // Regra: A02-19 — bloqueia entrada quando max === 0 (capacidade indisponível)
  if (occupancy.max === 0) {
    return undefined;
  }
  if (
    effectiveStatus === "full" &&
    !federation.clubAssignment?.allowWaitlistWhenFull
  ) {
    return undefined;
  }
  return `/app/federations/${federation.id}/onboarding`;
}

interface ViewerRelationVisual {
  isAlreadyMember: boolean;
  hasPendingJoinRequest: boolean;
  memberBadgeLabel?: string;
  personalStatusBadgeLabel?: string;
  primaryLabelOverride?: string;
  primaryHref?: string;
  useDashboardAction: boolean;
}

// Regra: A02-02, A02-07 — reflete todos os estados pessoais do usuário sem misturar com o status global da federação
function resolveViewerRelation(
  federation: Federation,
  membership: UserFederationMembership | undefined,
  pendingJoinRequest: UserPendingJoinRequest | undefined,
): ViewerRelationVisual {
  if (membership) {
    const onboardingHref = `/app/federations/${federation.id}/onboarding`;
    if (membership.status === "bound" && membership.club) {
      return {
        isAlreadyMember: true,
        hasPendingJoinRequest: false,
        memberBadgeLabel: `Seu Clube: ${membership.club.abbreviation}`,
        primaryLabelOverride: "Abrir Painel",
        useDashboardAction: true,
      };
    }
    if (membership.status === "staff") {
      return {
        isAlreadyMember: true,
        hasPendingJoinRequest: false,
        memberBadgeLabel: "Staff Ativo",
        primaryLabelOverride: "Abrir Painel",
        useDashboardAction: true,
      };
    }
    if (membership.status === "waitlist") {
      return {
        isAlreadyMember: true,
        hasPendingJoinRequest: false,
        memberBadgeLabel: `Fila #${membership.waitlistPosition ?? 1}`,
        primaryLabelOverride: "Ver Fila de Espera",
        primaryHref: onboardingHref,
        useDashboardAction: false,
      };
    }
    if (membership.status === "spectator") {
      return {
        isAlreadyMember: true,
        hasPendingJoinRequest: false,
        memberBadgeLabel: "Espectador",
        primaryLabelOverride: "Abrir Painel",
        useDashboardAction: true,
      };
    }
    return {
      isAlreadyMember: true,
      hasPendingJoinRequest: false,
      memberBadgeLabel: membership.hasPendingClubPreference
        ? "Preferência Enviada"
        : "Membro sem Clube",
      primaryLabelOverride: membership.hasPendingClubPreference
        ? "Ver Preferências"
        : "Escolher Clube",
      primaryHref: onboardingHref,
      useDashboardAction: false,
    };
  }

  if (pendingJoinRequest) {
    return {
      isAlreadyMember: false,
      hasPendingJoinRequest: true,
      personalStatusBadgeLabel: "Pedido Enviado",
      primaryLabelOverride: "Ver Solicitação",
      primaryHref: `/app/federations/${federation.id}/onboarding`,
      useDashboardAction: false,
    };
  }

  return {
    isAlreadyMember: false,
    hasPendingJoinRequest: false,
    primaryHref: resolveOnboardingHref(federation),
    useDashboardAction: false,
  };
}

interface FederationsCatalogProps {
  initialCatalog: PublicFederationsCatalogApiResponse | null;
  initialError: string | null;
  initialFilters: FederationFilterState;
  initialPage: number;
  initialPageSize: number;
  banners?: FederationBanner[];
}

function scrollElementIntoViewSafely(element: HTMLElement | null) {
  if (!element || typeof window === "undefined") {
    return;
  }

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  element.scrollIntoView({
    behavior: prefersReducedMotion ? "auto" : "smooth",
    block: "start",
  });
}

export function FederationsCatalog({
  initialCatalog,
  initialError,
  initialFilters,
  initialPage,
  initialPageSize,
  banners = [],
}: FederationsCatalogProps) {
  const catalogSectionRef = useRef<HTMLElement | null>(null);
  const {
    isHydrated,
    memberships,
    pendingJoinRequests,
    selectFederation,
    openJoinInviteModal,
  } = useActiveFederation();

  const membershipByFederationId = useMemo<
    Map<string, UserFederationMembership>
  >(() => {
    if (!isHydrated) return new Map<string, UserFederationMembership>();
    return new Map<string, UserFederationMembership>(
      memberships.map((item) => [item.federationId, item] as const),
    );
  }, [isHydrated, memberships]);

  const pendingJoinByFederationId = useMemo<
    Map<string, UserPendingJoinRequest>
  >(() => {
    if (!isHydrated) return new Map<string, UserPendingJoinRequest>();
    return new Map<string, UserPendingJoinRequest>(
      pendingJoinRequests.map((item) => [item.federationId, item] as const),
    );
  }, [isHydrated, pendingJoinRequests]);

  const {
    filters,
    filterOptions,
    totalCatalogCount,
    filteredCount,
    activeFilterCount,
    pagination,
    isPending,
    selectedFederation,
    isModalOpen,
    setIsModalOpen,
    updateFilter,
    applyFilterPreset,
    resetFilters,
    setPage,
    setPageSize,
    retryCatalog,
    openFederationDetails,
    openFederationById,
  } = useFederationsCatalog({
    initialCatalog,
    initialFilters,
    initialPage,
    initialPageSize,
  });

  const handleBannerApplyFilter = useCallback(
    (preset: Partial<FederationFilterState>) => {
      applyFilterPreset(preset);
      scrollElementIntoViewSafely(catalogSectionRef.current);
    },
    [applyFilterPreset],
  );

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setPage(nextPage);
      scrollElementIntoViewSafely(catalogSectionRef.current);
    },
    [setPage],
  );

  const hasActiveFilters = activeFilterCount > 0;

  return (
    <div className="flex flex-col gap-6">
      {banners.length > 0 && (
        <FederationHighlightsCarousel
          banners={banners}
          onSelectFederation={openFederationById}
          onApplyFilter={handleBannerApplyFilter}
        />
      )}

      <section
        ref={catalogSectionRef}
        aria-label="Catálogo de federações"
        aria-busy={isPending}
        className="flex scroll-mt-6 flex-col gap-5"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center lg:group-data-[state=expanded]/sidebar-wrapper:flex-col lg:group-data-[state=expanded]/sidebar-wrapper:items-start xl:group-data-[state=expanded]/sidebar-wrapper:flex-row xl:group-data-[state=expanded]/sidebar-wrapper:items-center">
          <h2 className="flex items-baseline gap-2 font-heading text-xl font-bold uppercase tracking-tight text-foreground">
            <span>Federações Disponíveis</span>
            {!initialError && (
              <span className="font-normal text-muted-foreground tabular-nums">
                {hasActiveFilters
                  ? `(${filteredCount} de ${totalCatalogCount})`
                  : `(${totalCatalogCount})`}
              </span>
            )}
          </h2>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <Button
              type="button"
              variant="outline"
              onClick={openJoinInviteModal}
              className="h-9 w-full cursor-pointer gap-2 border-secondary/45 bg-secondary/10 font-heading text-xs font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-fit"
            >
              <Ticket className="size-4" aria-hidden="true" />
              <span>Entrar com Convite</span>
            </Button>

            <Button
              asChild
              variant="default"
              className="h-9 w-full gap-2 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_22%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-fit"
            >
              <Link href="/app/federations/new">
                <Plus className="size-4" aria-hidden="true" />
                <span>Nova Federação</span>
              </Link>
            </Button>
          </div>
        </div>

        {/* Estado de erro explícito (A02-08) */}
        {initialError ? (
          <div
            role="alert"
            aria-label="Erro ao carregar catálogo de federações"
            className="relative overflow-hidden rounded-xl border border-destructive/45 bg-bento-card p-6 shadow-lg"
          >
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-destructive"
            />
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-destructive/35 bg-destructive/10 text-destructive">
                  <AlertTriangle className="size-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-heading text-base font-black uppercase tracking-tight text-foreground">
                    Erro ao carregar federações
                  </h3>
                  <p className="max-w-xl font-sans text-xs leading-relaxed text-muted-foreground">
                    {initialError}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={retryCatalog}
                className="h-9 shrink-0 cursor-pointer gap-2 border-destructive/40 bg-card px-4 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
              >
                <RefreshCw
                  className={cn(
                    "size-3.5",
                    isPending && "motion-safe:animate-spin",
                  )}
                  aria-hidden="true"
                />
                <span>{isPending ? "Recarregando..." : "Tentar novamente"}</span>
              </Button>
            </div>
          </div>
        ) : totalCatalogCount === 0 && !hasActiveFilters ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-bento-card/60 px-6 py-14 text-center">
            <div className="mb-3 flex size-12 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
              <Globe className="size-5" aria-hidden="true" />
            </div>
            <h3 className="font-heading text-base font-black uppercase tracking-tight text-foreground">
              Nenhuma federação encontrada
            </h3>
            <p className="mt-1 max-w-md font-sans text-xs text-muted-foreground">
              Ainda não há federações disponíveis no catálogo. Crie a sua
              primeira federação de PES 6 e convide os técnicos da liga.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={openJoinInviteModal}
                className="h-9 cursor-pointer gap-1.5 border-secondary/45 bg-secondary/10 px-4 font-heading text-xs font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary"
              >
                <Ticket className="size-3.5" aria-hidden="true" />
                <span>Entrar com Convite</span>
              </Button>
              <Button
                asChild
                variant="default"
                className="h-9 gap-1.5 bg-primary px-4 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              >
                <Link href="/app/federations/new">
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>Nova Federação</span>
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <FederationFiltersBar
              filters={filters}
              options={filterOptions}
              totalCount={totalCatalogCount}
              filteredCount={filteredCount}
              activeFilterCount={activeFilterCount}
              onFilterChange={updateFilter}
              onResetFilters={resetFilters}
            />

            {pagination.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-bento-card/60 px-6 py-14 text-center">
                <div className="mb-3 flex size-12 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
                  <SearchX className="size-5" aria-hidden="true" />
                </div>
                <h3 className="font-heading text-base font-black uppercase tracking-tight text-foreground">
                  Nenhuma liga encontrada com esses filtros
                </h3>
                <p className="mt-1 max-w-md font-sans text-xs text-muted-foreground">
                  Tente ajustar o termo de busca, o patch ou o status
                  selecionado para descobrir outras federações ativas.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetFilters}
                  className="mt-4 h-9 cursor-pointer gap-2 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>Limpar filtros</span>
                </Button>
              </div>
            ) : (
              <>
                <div
                  className={cn(
                    "grid grid-cols-1 gap-5 transition-opacity md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3",
                    isPending && "opacity-70",
                  )}
                >
                  {pagination.items.map((federation) => {
                    const relation = resolveViewerRelation(
                      federation,
                      membershipByFederationId.get(federation.id),
                      pendingJoinByFederationId.get(federation.id),
                    );

                    return (
                      <FederationCard
                        key={federation.id}
                        federation={federation}
                        primaryHref={relation.primaryHref}
                        onPrimaryAction={
                          relation.useDashboardAction
                            ? (fed) =>
                                selectFederation(fed.id, {
                                  navigateTo: "dashboard",
                                })
                            : undefined
                        }
                        primaryLabelOverride={relation.primaryLabelOverride}
                        memberBadgeLabel={relation.memberBadgeLabel}
                        personalStatusBadgeLabel={
                          relation.personalStatusBadgeLabel
                        }
                        onViewDetails={openFederationDetails}
                      />
                    );
                  })}
                </div>

                <FederationPagination
                  currentPage={pagination.currentPage}
                  totalPages={pagination.totalPages}
                  pageSize={pagination.pageSize}
                  totalItems={pagination.totalItems}
                  startItem={pagination.startItem}
                  endItem={pagination.endItem}
                  hasPreviousPage={pagination.hasPreviousPage}
                  hasNextPage={pagination.hasNextPage}
                  onPageChange={handlePageChange}
                  onPageSizeChange={setPageSize}
                />
              </>
            )}
          </>
        )}
      </section>

      {(() => {
        if (!selectedFederation) {
          return (
            <FederationDetailsModal
              federation={null}
              open={false}
              onOpenChange={setIsModalOpen}
            />
          );
        }
        const selectedRelation = resolveViewerRelation(
          selectedFederation,
          membershipByFederationId.get(selectedFederation.id),
          pendingJoinByFederationId.get(selectedFederation.id),
        );
        return (
          <FederationDetailsModal
            federation={selectedFederation}
            open={isModalOpen}
            onOpenChange={setIsModalOpen}
            isAlreadyMember={selectedRelation.isAlreadyMember}
            hasPendingJoinRequest={selectedRelation.hasPendingJoinRequest}
            primaryLabelOverride={selectedRelation.primaryLabelOverride}
            primaryHref={selectedRelation.primaryHref}
            onPrimaryAction={
              selectedRelation.useDashboardAction
                ? (fed) => {
                    setIsModalOpen(false);
                    selectFederation(fed.id, { navigateTo: "dashboard" });
                  }
                : undefined
            }
          />
        );
      })()}
    </div>
  );
}
