"use client";

import { useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { Globe, Plus, RotateCcw, SearchX, Ticket } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { useActiveFederation } from "../../../../components/active-federation-provider";
import type { UserFederationMembership } from "../_shared/user-memberships";
import type { FederationBanner } from "./federation-banners-data";
import { FederationCard } from "./federation-card";
import type { FederationFilterState } from "./federation-catalog-utils";
import { FederationDetailsModal } from "./federation-details-modal";
import { FederationFiltersBar } from "./federation-filters-bar";
import { FederationHighlightsCarousel } from "./federation-highlights-carousel";
import { FederationPagination } from "./federation-pagination";
import {
  getEffectiveFederationStatus,
  type Federation,
} from "./federation-types";
import { useFederationsCatalog } from "./use-federations-catalog";

function resolveOnboardingHref(federation: Federation): string | undefined {
  const effectiveStatus = getEffectiveFederationStatus(federation);
  if (effectiveStatus === "closed") {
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

interface FederationsCatalogProps {
  federations: Federation[];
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
  federations,
  banners = [],
}: FederationsCatalogProps) {
  const catalogSectionRef = useRef<HTMLElement | null>(null);
  const { isHydrated, memberships, selectFederation, openJoinInviteModal } =
    useActiveFederation();

  const membershipByFederationId = useMemo<
    Map<string, UserFederationMembership>
  >(() => {
    if (!isHydrated) return new Map<string, UserFederationMembership>();
    return new Map<string, UserFederationMembership>(
      memberships.map((item) => [item.federationId, item] as const),
    );
  }, [isHydrated, memberships]);

  const {
    filters,
    filterOptions,
    filteredFederations,
    activeFilterCount,
    pagination,
    selectedFederation,
    isModalOpen,
    setIsModalOpen,
    updateFilter,
    applyFilterPreset,
    resetFilters,
    setPage,
    setPageSize,
    openFederationDetails,
    openFederationById,
  } = useFederationsCatalog(federations);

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
        className="flex scroll-mt-6 flex-col gap-5"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center lg:group-data-[state=expanded]/sidebar-wrapper:flex-col lg:group-data-[state=expanded]/sidebar-wrapper:items-start xl:group-data-[state=expanded]/sidebar-wrapper:flex-row xl:group-data-[state=expanded]/sidebar-wrapper:items-center">
          <h2 className="flex items-baseline gap-2 font-heading text-xl font-bold uppercase tracking-tight text-foreground">
            <span>Federações Disponíveis</span>
            <span className="font-normal text-muted-foreground tabular-nums">
              {hasActiveFilters
                ? `(${filteredFederations.length} de ${federations.length})`
                : `(${federations.length})`}
            </span>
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

        {federations.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-bento-card/60 px-6 py-14 text-center">
            <div className="mb-3 flex size-12 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
              <Globe className="size-5" aria-hidden="true" />
            </div>
            <h3 className="font-heading text-base font-black uppercase tracking-tight text-foreground">
              Nenhuma federação encontrada
            </h3>
            <p className="mt-1 max-w-md font-sans text-xs text-muted-foreground">
              Ainda não há federações disponíveis no catálogo. Crie a sua
              primeira comunidade de PES 6 e convide os técnicos da liga.
            </p>
          </div>
        ) : (
          <>
            <FederationFiltersBar
              filters={filters}
              options={filterOptions}
              totalCount={federations.length}
              filteredCount={filteredFederations.length}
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
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
                  {pagination.items.map((federation) => {
                    const userMembership = membershipByFederationId.get(
                      federation.id,
                    );
                    const isActiveMember =
                      userMembership &&
                      (userMembership.status === "bound" ||
                        userMembership.status === "staff");
                    const memberBadgeLabel =
                      userMembership?.status === "bound" && userMembership.club
                        ? `Seu Clube: ${userMembership.club.abbreviation}`
                        : userMembership?.status === "staff"
                          ? "Staff Ativo"
                          : undefined;

                    return (
                      <FederationCard
                        key={federation.id}
                        federation={federation}
                        primaryHref={
                          isActiveMember
                            ? undefined
                            : resolveOnboardingHref(federation)
                        }
                        onPrimaryAction={
                          isActiveMember
                            ? (fed) =>
                                selectFederation(fed.id, {
                                  navigateTo: "dashboard",
                                })
                            : undefined
                        }
                        primaryLabelOverride={
                          isActiveMember ? "Abrir Painel" : undefined
                        }
                        memberBadgeLabel={memberBadgeLabel}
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
        const selectedMembership = selectedFederation
          ? membershipByFederationId.get(selectedFederation.id)
          : undefined;
        const isSelectedActiveMember = Boolean(
          selectedMembership &&
            (selectedMembership.status === "bound" ||
              selectedMembership.status === "staff"),
        );
        return (
          <FederationDetailsModal
            federation={selectedFederation}
            open={isModalOpen}
            onOpenChange={setIsModalOpen}
            isAlreadyMember={isSelectedActiveMember}
            primaryLabelOverride={
              isSelectedActiveMember ? "Abrir Painel" : undefined
            }
            primaryHref={
              selectedFederation && !isSelectedActiveMember
                ? resolveOnboardingHref(selectedFederation)
                : undefined
            }
            onPrimaryAction={
              selectedFederation && isSelectedActiveMember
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
