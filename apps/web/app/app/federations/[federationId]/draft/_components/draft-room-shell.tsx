"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Shield,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import { DraftBalancedLivePanel } from "./draft-balanced-live-panel";
import { DraftBoardView } from "./draft-board-view";
import { DraftLiveAuctionStage } from "./draft-live-auction-stage";
import { DraftMyClubSidebar } from "./draft-my-club-sidebar";
import { DraftPickConfirmDialog } from "./draft-pick-confirm-dialog";
import { DraftPoolPanel } from "./draft-pool-panel";
import { DraftRoomHeader } from "./draft-room-header";
import { DraftAuditView, DraftRostersView } from "./draft-rosters-audit-views";
import { DraftTurnBanner } from "./draft-turn-banner";
import { useFederationDraftRoom } from "./use-federation-draft-room";

interface DraftRoomShellProps {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialTab?: string | null;
}

export function DraftRoomShell({
  federationId,
  initialScenario,
  initialTab = null,
}: DraftRoomShellProps) {
  const {
    isHydrated,
    scenario,
    roomState,
    activeTab,
    setActiveTab,
    isStaffOrAdmin,
    isMemberOfFederation,
    userClubId,
    userClubSummary,
    clubSummaries,
    kpis,
    isUsersTurn,
    connectionState,
    serverOffsetMs,
    pendingAction,
    feedback,
    dismissFeedback,
    autoAdvanceRivals,
    setAutoAdvanceRivals,
    searchQuery,
    setSearchQuery,
    sectorFilter,
    setSectorFilter,
    onlyEligible,
    setOnlyEligible,
    sortKey,
    setSortKey,
    filteredPool,
    shortlistPlayers,
    sectorAvailableCounts,
    eligiblePoolCount,
    candidatePlayer,
    candidateValidation,
    candidateSubmitError,
    openPickConfirm,
    closePickConfirm,
    handleChangeLobbyMode,
    handleStartDraft,
    handlePauseDraft,
    handleResumeDraft,
    handleConfirmPick,
    handlePlaceAuctionBid,
    handleSettleAuctionLot,
    handleForceTimeoutAutoPick,
    handleSimulateSingleRivalTurn,
    handleRerollBalanced,
    handleFinalizeDraft,
    handleResetToLivePreview,
    handleToggleShortlist,
    handleMoveShortlist,
    validateUserBidDryRun,
  } = useFederationDraftRoom({
    federationId,
    initialScenario,
    initialTab,
  });

  if (!isHydrated) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Carregando Sala de Draft"
        className="flex flex-col gap-5 pb-10 pt-4"
      >
        <div className="h-52 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="h-28 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.85fr)]">
          <div className="h-96 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-96 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        </div>
      </div>
    );
  }

  if (!scenario || !roomState || !kpis) {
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
          Não localizamos a Sala de Draft desta federação nesta sessão. Volte ao
          catálogo ou escolha uma federação ativa na sidebar.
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

  const isBalancedLive =
    roomState.config.draftMode === "balanced_auto" &&
    roomState.status === "live";

  return (
    <div className="flex flex-col gap-5 pb-12 pt-4">
      <DraftRoomHeader
        scenario={scenario}
        roomState={roomState}
        kpis={kpis}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        connectionState={connectionState}
        isMemberOfFederation={isMemberOfFederation}
      />

      {/* Estado pendente (sem UI otimista) + feedback reativo acessível sem gap fantasma */}
      {(pendingAction || feedback) && (
        <div className="space-y-2">
          {pendingAction && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 rounded-xl border border-quaternary/45 bg-quaternary/12 px-4 py-2.5 text-xs text-foreground"
            >
              <Loader2
                className="size-4 shrink-0 motion-safe:animate-spin text-quaternary"
                aria-hidden="true"
              />
              <span className="font-sans font-medium">
                {pendingAction.label}
              </span>
            </div>
          )}

          {feedback && (
            <div
              key={feedback.id}
              role={feedback.tone === "tertiary" ? "alert" : "status"}
              aria-live={feedback.tone === "tertiary" ? "assertive" : "polite"}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs",
                feedback.tone === "primary"
                  ? "border-primary/45 bg-primary/12 text-foreground"
                  : feedback.tone === "secondary"
                    ? "border-secondary/45 bg-secondary/12 text-foreground"
                    : feedback.tone === "quaternary"
                      ? "border-quaternary/45 bg-quaternary/12 text-foreground"
                      : "border-tertiary/50 bg-tertiary/12 text-foreground",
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
                <p className="font-sans font-medium">{feedback.message}</p>
              </div>
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={dismissFeedback}
                className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Faixa de turno / lobby / concluído sempre acessível no topo */}
      <DraftTurnBanner
        federationId={federationId}
        roomState={roomState}
        kpis={kpis}
        isUsersTurn={isUsersTurn}
        isStaffOrAdmin={isStaffOrAdmin}
        serverOffsetMs={serverOffsetMs}
        pendingAction={pendingAction}
        autoAdvanceRivals={autoAdvanceRivals}
        onToggleAutoAdvanceRivals={setAutoAdvanceRivals}
        onChangeLobbyMode={handleChangeLobbyMode}
        onStartDraft={handleStartDraft}
        onPauseDraft={handlePauseDraft}
        onResumeDraft={handleResumeDraft}
        onForceTimeoutAutoPick={handleForceTimeoutAutoPick}
        onSimulateSingleRivalTurn={handleSimulateSingleRivalTurn}
        onFinalizeDraft={handleFinalizeDraft}
        onResetToLivePreview={handleResetToLivePreview}
      />

      {/* Painel ativo conforme a aba selecionada */}
      <div
        id={`draft-tabpanel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`draft-tab-${activeTab}`}
      >
        {activeTab === "live" && (
          <div className="flex flex-col gap-5">
            {isBalancedLive ? (
              <DraftBalancedLivePanel
                roomState={roomState}
                isStaffOrAdmin={isStaffOrAdmin}
                pendingAction={pendingAction}
                onReroll={handleRerollBalanced}
                onFinalize={handleFinalizeDraft}
              />
            ) : (
              <>
                {roomState.config.draftMode === "opening_auction" &&
                  roomState.activeAuction && (
                    <DraftLiveAuctionStage
                      roomState={roomState}
                      userClubSummary={userClubSummary}
                      isStaffOrAdmin={isStaffOrAdmin}
                      serverOffsetMs={serverOffsetMs}
                      pendingAction={pendingAction}
                      validateUserBidDryRun={validateUserBidDryRun}
                      onPlaceBid={handlePlaceAuctionBid}
                      onSettleLot={handleSettleAuctionLot}
                      onSimulateRivalBid={handleSimulateSingleRivalTurn}
                    />
                  )}

                <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.85fr)] xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.85fr)]">
                  <DraftPoolPanel
                    roomState={roomState}
                    filteredPool={filteredPool}
                    sectorAvailableCounts={sectorAvailableCounts}
                    eligiblePoolCount={eligiblePoolCount}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    sectorFilter={sectorFilter}
                    onSectorChange={setSectorFilter}
                    onlyEligible={onlyEligible}
                    onOnlyEligibleChange={setOnlyEligible}
                    sortKey={sortKey}
                    onSortChange={setSortKey}
                    isUsersTurn={isUsersTurn}
                    hasUserClub={Boolean(userClubId)}
                    pendingAction={pendingAction}
                    onToggleShortlist={handleToggleShortlist}
                    onSelectCandidate={openPickConfirm}
                  />

                  <DraftMyClubSidebar
                    federationId={federationId}
                    roomState={roomState}
                    userClubSummary={userClubSummary}
                    shortlistPlayers={shortlistPlayers}
                    onToggleShortlist={handleToggleShortlist}
                    onMoveShortlist={handleMoveShortlist}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === "board" && <DraftBoardView roomState={roomState} />}

        {activeTab === "rosters" && (
          <DraftRostersView
            roomState={roomState}
            clubSummaries={clubSummaries}
          />
        )}

        {activeTab === "audit" && <DraftAuditView roomState={roomState} />}
      </div>

      {/* Modal de confirmação de pick / nomeação com pré-validação completa */}
      <DraftPickConfirmDialog
        roomState={roomState}
        player={candidatePlayer}
        validation={candidateValidation}
        submitError={candidateSubmitError}
        pendingAction={pendingAction}
        onClose={closePickConfirm}
        onConfirm={handleConfirmPick}
      />
    </div>
  );
}
