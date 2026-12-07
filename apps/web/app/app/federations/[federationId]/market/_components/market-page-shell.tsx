"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Gavel,
  RotateCcw,
  SearchX,
  Tag,
  X,
} from "lucide-react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "motion/react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import type { FederationOnboardingScenario } from "../../../../federations/[federationId]/onboarding/_components/onboarding-mock-data";
import { AuctionLotDrawer } from "./auction-lot-drawer";
import { MarketHeader } from "./market-header";
import { MarketToolbar } from "./market-toolbar";
import { PlayerAuctionCard } from "./player-auction-card";
import { useFederationMarket } from "./use-federation-market";

interface MarketPageShellProps {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialTab?: string | null;
}

const MARKET_GRID_CLASSES =
  "grid w-full grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-4";

function MarketLoadingSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando Mercado e Leilões"
      className="flex flex-col gap-5 pb-10"
    >
      <div className="h-56 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className={MARKET_GRID_CLASSES}>
        {[1, 2, 3, 4].map((index) => (
          <div
            key={index}
            className="h-80 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}

export function MarketPageShell({
  federationId: routeFederationId,
  initialScenario,
  initialTab = null,
}: MarketPageShellProps) {
  const shouldReduceMotion = useReducedMotion();
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const {
    isHydrated,
    federationId,
    federationName,
    seasonLabel,
    patchLabel,
    logoUrl,
    activeClub,
    effectiveUserClubId,
    isMemberOfFederation,
    connectionState,
    serverOffsetMs,
    serverNowMs,
    policy,
    activeTab,
    setActiveTab,
    sortKey,
    setSortKey,
    filters,
    activeAdvancedFilterCount,
    hasAnyActiveFilter,
    updateSearchQuery,
    updateSectorFilter,
    toggleOnlyAffordable,
    applyAdvancedFilters,
    resetAllFilters,
    filteredLots,
    sectorCounts,
    kpiSummary,
    watchlistIds,
    toggleWatchlist,
    selectedLot,
    openLotDrawer,
    closeLotDrawer,
    pendingBidLotId,
    submitBid,
    feedback,
    dismissFeedback,
    handleLotExpired,
    handleWindowExpired,
  } = useFederationMarket({
    federationId: routeFederationId,
    initialScenario,
    initialTab,
  });

  // Pausa rotação GPU dos cards fora da viewport sem provocar re-renders no scroll
  useEffect(() => {
    const gridEl = gridRef.current;
    if (!isHydrated || !gridEl || typeof IntersectionObserver === "undefined") {
      return;
    }

    const cards = gridEl.querySelectorAll<HTMLElement>("[data-shield-card]");
    if (cards.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          entry.target.setAttribute(
            "data-in-view",
            entry.isIntersecting ? "true" : "false",
          );
        }
      },
      { rootMargin: "80px 0px", threshold: 0.01 },
    );

    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [isHydrated, activeTab, filteredLots]);

  const isAnyModalOpen = Boolean(selectedLot) || isFiltersOpen;

  if (!isHydrated) {
    return <MarketLoadingSkeleton />;
  }

  const emptyStateConfig = (() => {
    if (hasAnyActiveFilter) {
      return {
        icon: (
          <SearchX
            className="size-7 text-muted-foreground"
            aria-hidden="true"
          />
        ),
        title: "Nenhum leilão corresponde aos filtros",
        description:
          "Ajuste a busca, amplie a faixa de overall/preço ou desative os filtros ativos para visualizar mais jogadores disponíveis.",
        actionLabel: "Limpar filtros",
        onAction: resetAllFilters,
      };
    }

    switch (activeTab) {
      case "my_bids":
        return {
          icon: <Gavel className="size-7 text-secondary" aria-hidden="true" />,
          title: "Você ainda não participou de disputas",
          description:
            "Explore o Mercado Aberto e faça seu primeiro lance para acompanhar sua liderança e reservas em tempo real.",
          actionLabel: "Explorar Mercado Aberto",
          onAction: () => setActiveTab("open"),
        };
      case "my_sales":
        return {
          icon: <Tag className="size-7 text-quaternary" aria-hidden="true" />,
          title: "Nenhum atleta listado para venda",
          description:
            "Quando você disponibilizar jogadores do seu elenco para leilão, todas as ofertas recebidas aparecerão aqui.",
          actionLabel: "Voltar ao Mercado Aberto",
          onAction: () => setActiveTab("open"),
        };
      case "watchlist":
        return {
          icon: (
            <Bookmark className="size-7 text-quaternary" aria-hidden="true" />
          ),
          title: "Sua Lista de Observação está vazia",
          description:
            "Salve atletas de interesse clicando no marcador no topo dos cards para monitorar o fechamento sem perder o timing.",
          actionLabel: "Explorar Mercado Aberto",
          onAction: () => setActiveTab("open"),
        };
      case "open":
        return {
          icon: (
            <Gavel
              className="size-7 text-muted-foreground"
              aria-hidden="true"
            />
          ),
          title: "Nenhum leilão ativo nesta janela",
          description:
            "Assim que novos jogadores forem listados pelo organizador ou pelos clubes da federação, eles aparecerão nesta vitrine.",
          actionLabel: null,
          onAction: null,
        };
    }
  })();

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-5 pb-12">
      <MarketHeader
        federationId={federationId}
        federationName={federationName}
        seasonLabel={seasonLabel}
        patchLabel={patchLabel}
        logoUrl={logoUrl}
        activeClub={activeClub}
        isMemberOfFederation={isMemberOfFederation}
        connectionState={connectionState}
        serverOffsetMs={serverOffsetMs}
        policy={policy}
        kpiSummary={kpiSummary}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onWindowExpired={handleWindowExpired}
      />

      {/* Região acessível para eventos do leilão e feedback de ações */}
      <div role="status" aria-live="polite" aria-atomic="true">
        <AnimatePresence mode="wait">
          {feedback && (
            <motion.div
              key={feedback.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs",
                feedback.tone === "primary"
                  ? "border-primary/45 bg-primary/12 text-foreground"
                  : feedback.tone === "secondary"
                    ? "border-secondary/45 bg-secondary/12 text-foreground"
                    : feedback.tone === "quaternary"
                      ? "border-quaternary/45 bg-quaternary/12 text-foreground"
                      : "border-tertiary/55 bg-tertiary/12 text-foreground",
              )}
            >
              <div className="flex items-center gap-2.5">
                {feedback.tone === "tertiary" ? (
                  <AlertTriangle
                    className="size-4 shrink-0 text-tertiary"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle2
                    className={cn(
                      "size-4 shrink-0",
                      feedback.tone === "primary"
                        ? "text-primary"
                        : feedback.tone === "secondary"
                          ? "text-secondary"
                          : "text-quaternary",
                    )}
                    aria-hidden="true"
                  />
                )}
                <p className="font-sans text-xs font-medium leading-snug">
                  {feedback.message}
                </p>
              </div>

              <button
                type="button"
                aria-label="Fechar notificação"
                onClick={dismissFeedback}
                className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Painel ativo da aba selecionada */}
      <div
        id={`market-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`market-tab-${activeTab}`}
        className="flex flex-col gap-5 overflow-x-clip px-1 py-1"
      >
        <h2 className="sr-only">Lotes em leilão</h2>
        <MarketToolbar
          filters={filters}
          sortKey={sortKey}
          currencySymbol={policy.currencySymbol}
          sectorCounts={sectorCounts}
          totalShown={filteredLots.length}
          activeAdvancedFilterCount={activeAdvancedFilterCount}
          hasAnyActiveFilter={hasAnyActiveFilter}
          onSearchChange={updateSearchQuery}
          onSectorChange={updateSectorFilter}
          onToggleOnlyAffordable={toggleOnlyAffordable}
          onSortChange={setSortKey}
          onApplyAdvancedFilters={applyAdvancedFilters}
          onResetAllFilters={resetAllFilters}
          onFiltersOpenChange={setIsFiltersOpen}
        />

        {filteredLots.length === 0 ? (
          <motion.div
            key={`empty-${activeTab}-${hasAnyActiveFilter ? "filtered" : "base"}`}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="flex flex-col items-center justify-center rounded-2xl border border-border/80 bg-bento-card px-6 py-14 text-center"
          >
            <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-border/80 bg-background/80">
              {emptyStateConfig.icon}
            </div>
            <h2 className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
              {emptyStateConfig.title}
            </h2>
            <p className="mt-1.5 max-w-md font-sans text-xs leading-relaxed text-muted-foreground">
              {emptyStateConfig.description}
            </p>
            {emptyStateConfig.actionLabel && emptyStateConfig.onAction && (
              <Button
                type="button"
                variant="outline"
                onClick={emptyStateConfig.onAction}
                className="mt-5 h-9 cursor-pointer gap-2 border-primary/50 bg-primary/12 px-4 font-heading text-xs font-bold uppercase tracking-widest text-primary hover:bg-primary hover:text-primary-foreground"
              >
                {hasAnyActiveFilter && (
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                )}
                <span>{emptyStateConfig.actionLabel}</span>
              </Button>
            )}
          </motion.div>
        ) : (
          <div
            ref={gridRef}
            key={activeTab}
            data-market-paused={isAnyModalOpen ? "true" : undefined}
            className={MARKET_GRID_CLASSES}
          >
            {filteredLots.map((lot, idx) => (
              <PlayerAuctionCard
                key={lot.id}
                lot={lot}
                index={idx}
                policy={policy}
                userClubId={effectiveUserClubId}
                availableBudget={kpiSummary.availableBudget}
                serverOffsetMs={serverOffsetMs}
                serverNowMs={serverNowMs}
                isWatched={watchlistIds.has(lot.id)}
                isPendingBid={pendingBidLotId === lot.id}
                onToggleWatchlist={toggleWatchlist}
                onOpenDetails={openLotDrawer}
                onLotExpired={handleLotExpired}
              />
            ))}
          </div>
        )}
      </div>

      {/* Gaveta única compartilhada de detalhes e disputa de lances */}
      <AuctionLotDrawer
        lot={selectedLot}
        policy={policy}
        userClubId={effectiveUserClubId}
        availableBudget={kpiSummary.availableBudget}
        serverOffsetMs={serverOffsetMs}
        serverNowMs={serverNowMs}
        connectionState={connectionState}
        watchlistIds={watchlistIds}
        isPendingBid={
          selectedLot ? pendingBidLotId === selectedLot.id : false
        }
        onClose={closeLotDrawer}
        onToggleWatchlist={toggleWatchlist}
        onSubmitBid={submitBid}
        onLotExpired={handleLotExpired}
      />
      </div>
    </MotionConfig>
  );
}
