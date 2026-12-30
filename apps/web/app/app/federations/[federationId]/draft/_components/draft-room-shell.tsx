"use client";

import { useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/ui/dialog";
import { cn } from "@repo/ui/lib/utils";
import FederationDraftLoading from "../loading";
import { DraftBalancedLivePanel } from "./draft-balanced-live-panel";
import { DraftBoardView } from "./draft-board-view";
import { DraftLiveAuctionStage } from "./draft-live-auction-stage";
import { DraftLobbyAuctionConfigDialog } from "./draft-lobby-auction-config-dialog";
import { DraftMyClubSidebar } from "./draft-my-club-sidebar";
import { DraftPickConfirmDialog } from "./draft-pick-confirm-dialog";
import { DraftPoolPanel } from "./draft-pool-panel";
import { DraftRoomHeader } from "./draft-room-header";
import { DraftAuditView, DraftRostersView } from "./draft-rosters-audit-views";
import { DraftTurnBanner } from "./draft-turn-banner";
import { useFederationDraftRoom } from "./use-federation-draft-room";

interface DraftRoomShellProps {
  federationId: string;
  initialTab?: string | null;
}

type PendingAdminConfirmation =
  | { kind: "finalize" }
  | { kind: "settle"; playerName: string; expectedLotId: string }
  | {
      kind: "timeout";
      isAuctionLot: boolean;
      expectedLotId?: string;
      expectedSlotIndex?: number;
    };

export function DraftRoomShell({
  federationId,
  initialTab = null,
}: DraftRoomShellProps) {
  const {
    isLoading,
    isNotFound,
    loadError,
    reloadRoom,
    reconnectSocket,
    syncRoomNow,
    roomState,
    federationTimezone,
    clubDrawPending,
    serverNonce,
    openingAuctionFeasibility,
    vacantClubs,
    allowVacantClubsDraft,
    setAllowVacantClubsDraft,
    activeTab,
    setActiveTab,
    canControlRoom,
    isMemberOfFederation,
    operatingClubId,
    operatingClub,
    isOperatingVacantClub,
    canManageShortlist,
    userClubSummary,
    viewerOwnClubSummary,
    clubSummaries,
    kpis,
    isUsersTurn,
    connectionState,
    isSyncStale,
    serverOffsetMs,
    pendingAction,
    feedback,
    dismissFeedback,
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
    candidateSubmitErrors,
    openPickConfirm,
    closePickConfirm,
    handleChangeLobbyMode,
    handleUpdateLobbyAuctionConfig,
    handleStartDraft,
    handlePauseDraft,
    handleResumeDraft,
    handleConfirmPick,
    handlePlaceAuctionBid,
    handleSettleAuctionLot,
    handleTimerExpired,
    handleForceTimeoutAutoPick,
    handleRerollBalanced,
    handleFinalizeDraft,
    handleToggleShortlist,
    handleMoveShortlist,
    validateUserBidDryRun,
  } = useFederationDraftRoom({
    federationId,
    initialTab,
  });

  const [adminConfirm, setAdminConfirm] =
    useState<PendingAdminConfirmation | null>(null);
  const [isLobbyAuctionConfigOpen, setIsLobbyAuctionConfigOpen] =
    useState(false);

  if (isLoading) {
    return <FederationDraftLoading />;
  }

  if (isNotFound) {
    notFound();
  }

  if (loadError || !roomState || !kpis) {
    return (
      <div
        role="alert"
        className="mx-auto mt-8 flex max-w-lg flex-col items-center justify-center rounded-2xl border border-tertiary/45 bg-bento-card px-6 py-12 text-center shadow-xl"
      >
        <AlertTriangle
          className="mb-3 size-10 text-tertiary"
          aria-hidden="true"
        />
        <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
          Não Foi Possível Carregar a Sala de Draft
        </h1>
        <p className="mt-2 font-sans text-xs leading-relaxed text-muted-foreground">
          {loadError ??
            "Os dados da Sala de Draft não puderam ser carregados no servidor."}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <Button
            type="button"
            onClick={reloadRoom}
            className="h-9 cursor-pointer gap-1.5 bg-primary px-4 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            <span>Recarregar</span>
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-xs font-bold uppercase tracking-widest text-foreground"
          >
            <Link href="/app/federations">
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Federações</span>
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const isBalancedLive =
    roomState.config.draftMode === "balanced_auto" &&
    roomState.status === "live";

  const isAdminConfirmTargetStale =
    adminConfirm !== null &&
    ((adminConfirm.kind === "settle" &&
      roomState.activeAuction?.id !== adminConfirm.expectedLotId) ||
      (adminConfirm.kind === "timeout" &&
        (adminConfirm.isAuctionLot
          ? roomState.activeAuction?.id !== adminConfirm.expectedLotId
          : Boolean(roomState.activeAuction) ||
            roomState.currentSlotIndex !== adminConfirm.expectedSlotIndex)));

  const executeAdminConfirmation = () => {
    const current = adminConfirm;
    if (!current || pendingAction !== null || isAdminConfirmTargetStale) {
      setAdminConfirm(null);
      return;
    }
    setAdminConfirm(null);
    if (current.kind === "finalize") {
      handleFinalizeDraft();
    } else if (current.kind === "settle") {
      handleSettleAuctionLot(current.expectedLotId);
    } else if (current.kind === "timeout") {
      handleForceTimeoutAutoPick({
        expectedLotId: current.expectedLotId,
        expectedSlotIndex: current.expectedSlotIndex,
      });
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-12 pt-4">
      <DraftRoomHeader
        roomState={roomState}
        kpis={kpis}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        connectionState={connectionState}
        isSyncStale={isSyncStale}
        isMemberOfFederation={isMemberOfFederation}
        onReconnectSocket={reconnectSocket}
        onSyncNow={syncRoomNow}
      />

      {/* Regiões live fixas permanentemente montadas (sem alternar role/aria-live dinamicamente) */}
      <div className="space-y-2">
        <div role="status" aria-live="polite" aria-atomic="true">
          {pendingAction && (
            <div className="flex items-center gap-2.5 rounded-xl border border-quaternary/45 bg-quaternary/12 px-4 py-2.5 text-xs text-foreground">
              <Loader2
                className="size-4 shrink-0 motion-safe:animate-spin text-quaternary"
                aria-hidden="true"
              />
              <span className="font-sans font-medium">
                {pendingAction.label}
              </span>
            </div>
          )}
        </div>

        <div role="alert" aria-live="assertive" aria-atomic="true">
          {feedback && feedback.tone === "tertiary" && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-tertiary/50 bg-tertiary/12 px-4 py-3 text-xs text-foreground">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-sans font-medium">{feedback.message}</p>
                  {feedback.details && feedback.details.length > 0 && (
                    <ul className="list-disc space-y-0.5 pl-4 font-sans text-[11px] text-muted-foreground">
                      {feedback.details.map((detail, idx) => (
                        <li key={`${feedback.id}-${idx}`}>{detail}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={dismissFeedback}
                className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div role="status" aria-live="polite" aria-atomic="true">
          {feedback && feedback.tone !== "tertiary" && (
            <div
              className={cn(
                "flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs",
                feedback.tone === "primary"
                  ? "border-primary/45 bg-primary/12 text-foreground"
                  : feedback.tone === "secondary"
                    ? "border-secondary/45 bg-secondary/12 text-foreground"
                    : "border-quaternary/45 bg-quaternary/12 text-foreground",
              )}
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className={cn(
                    "mt-0.5 size-4 shrink-0",
                    feedback.tone === "primary"
                      ? "text-primary"
                      : feedback.tone === "secondary"
                        ? "text-secondary"
                        : "text-quaternary",
                  )}
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-sans font-medium">{feedback.message}</p>
                  {feedback.details && feedback.details.length > 0 && (
                    <ul className="list-disc space-y-0.5 pl-4 font-sans text-[11px] text-muted-foreground">
                      {feedback.details.map((detail, idx) => (
                        <li key={`${feedback.id}-${idx}`}>{detail}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={dismissFeedback}
                className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Faixa de turno / lobby / concluído sempre acessível no topo */}
      <DraftTurnBanner
        federationId={federationId}
        roomState={roomState}
        kpis={kpis}
        isUsersTurn={isUsersTurn}
        isOperatingVacantClub={isOperatingVacantClub}
        canControlRoom={canControlRoom}
        clubDrawPending={clubDrawPending}
        openingAuctionFeasibility={openingAuctionFeasibility}
        vacantClubs={vacantClubs}
        allowVacantClubsDraft={allowVacantClubsDraft}
        onToggleAllowVacantClubs={setAllowVacantClubsDraft}
        serverOffsetMs={serverOffsetMs}
        pendingAction={pendingAction}
        onChangeLobbyMode={handleChangeLobbyMode}
        onOpenLobbyAuctionConfig={() => setIsLobbyAuctionConfigOpen(true)}
        onStartDraft={handleStartDraft}
        onPauseDraft={handlePauseDraft}
        onResumeDraft={handleResumeDraft}
        onTimerExpired={handleTimerExpired}
        onForceTimeoutAutoPick={() => {
          const isAuctionLot = Boolean(
            roomState.config.draftMode === "opening_auction" &&
              roomState.activeAuction,
          );
          setAdminConfirm({
            kind: "timeout",
            isAuctionLot,
            expectedLotId: isAuctionLot
              ? roomState.activeAuction?.id
              : undefined,
            expectedSlotIndex: isAuctionLot
              ? undefined
              : roomState.currentSlotIndex,
          });
        }}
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
                serverNonce={serverNonce}
                canControlRoom={canControlRoom}
                pendingAction={pendingAction}
                onReroll={handleRerollBalanced}
                onFinalize={() => setAdminConfirm({ kind: "finalize" })}
              />
            ) : (
              <>
                {roomState.config.draftMode === "opening_auction" &&
                  roomState.activeAuction && (
                    <DraftLiveAuctionStage
                      roomState={roomState}
                      userClubSummary={viewerOwnClubSummary}
                      canControlRoom={canControlRoom}
                      serverOffsetMs={serverOffsetMs}
                      pendingAction={pendingAction}
                      validateUserBidDryRun={validateUserBidDryRun}
                      onPlaceBid={handlePlaceAuctionBid}
                      onSettleLot={() => {
                        if (!roomState.activeAuction) return;
                        setAdminConfirm({
                          kind: "settle",
                          playerName: roomState.activeAuction.playerName,
                          expectedLotId: roomState.activeAuction.id,
                        });
                      }}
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
                    hasOperatingClub={Boolean(operatingClubId)}
                    canManageShortlist={canManageShortlist}
                    pendingAction={pendingAction}
                    onToggleShortlist={handleToggleShortlist}
                    onSelectCandidate={openPickConfirm}
                  />

                  <DraftMyClubSidebar
                    federationId={federationId}
                    roomState={roomState}
                    userClubSummary={userClubSummary}
                    isOperatingVacantClub={isOperatingVacantClub}
                    canManageShortlist={canManageShortlist}
                    shortlistPlayers={shortlistPlayers}
                    onToggleShortlist={handleToggleShortlist}
                    onMoveShortlist={handleMoveShortlist}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === "board" && (
          <DraftBoardView
            roomState={roomState}
            onGoToRosters={() => setActiveTab("rosters")}
          />
        )}

        {activeTab === "rosters" && (
          <DraftRostersView
            roomState={roomState}
            clubSummaries={clubSummaries}
          />
        )}

        {activeTab === "audit" && (
          <DraftAuditView
            roomState={roomState}
            federationTimezone={federationTimezone}
            serverNonce={serverNonce}
          />
        )}
      </div>

      {/* Modal de confirmação de pick / nomeação com pré-validação completa e openingBidOverride */}
      <DraftPickConfirmDialog
        roomState={roomState}
        player={candidatePlayer}
        operatingClub={operatingClub}
        operatingClubSummary={userClubSummary}
        isOperatingVacantClub={isOperatingVacantClub}
        validation={candidateValidation}
        submitErrors={candidateSubmitErrors}
        pendingAction={pendingAction}
        onClose={closePickConfirm}
        onConfirm={handleConfirmPick}
      />

      {/* Modal administrativo de ajustes do Leilão de Abertura & Orçamentos no Lobby (DRF-FIN-01) */}
      {canControlRoom && roomState.status === "lobby" && (
        <DraftLobbyAuctionConfigDialog
          open={isLobbyAuctionConfigOpen}
          onOpenChange={setIsLobbyAuctionConfigOpen}
          roomState={roomState}
          feasibility={openingAuctionFeasibility}
          pendingAction={pendingAction}
          onSave={handleUpdateLobbyAuctionConfig}
        />
      )}

      {/* Confirmação explícita para ações administrativas irreversíveis (estados-de-interface.md) */}
      <Dialog
        open={adminConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setAdminConfirm(null);
        }}
      >
        {adminConfirm && (
          <DialogContent className="border-border bg-bento-card sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
                {adminConfirm.kind === "finalize"
                  ? "Confirmar Encerramento do Draft"
                  : adminConfirm.kind === "settle"
                    ? "Confirmar Liquidação do Lote"
                    : adminConfirm.isAuctionLot
                      ? "Confirmar Liquidação Imediata"
                      : "Confirmar Auto-Pick Forçado"}
              </DialogTitle>
              <DialogDescription className="font-sans text-xs leading-relaxed text-muted-foreground">
                {isAdminConfirmTargetStale
                  ? "O turno ou lote selecionado já avançou em tempo real enquanto esta confirmação estava aberta. Feche este diálogo e confira o estado atual antes de agir."
                  : adminConfirm.kind === "finalize"
                    ? "Esta ação grava definitivamente todos os elencos sorteados, cria os 3 planos táticos PES 6 de cada clube e libera a temporada como ativa. Não será possível re-sortear após confirmar."
                    : adminConfirm.kind === "settle"
                      ? `O martelo será batido imediatamente para ${adminConfirm.playerName}: o escrow do líder será convertido em débito definitivo no ledger financeiro e o atleta será transferido ao clube vencedor.`
                      : adminConfirm.isAuctionLot
                        ? "O lote aberto atual será liquidado imediatamente no servidor, debitando o saldo real do líder atual no ledger e transferindo o atleta."
                        : "O servidor executará imediatamente um auto-pick válido para o clube da vez (priorizando a fila de prioridades), encerrando o turno atual de forma irreversível."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAdminConfirm(null)}
                className="cursor-pointer border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-wider"
              >
                {isAdminConfirmTargetStale ? "Fechar" : "Cancelar"}
              </Button>
              {!isAdminConfirmTargetStale && (
                <Button
                  type="button"
                  disabled={pendingAction !== null}
                  onClick={executeAdminConfirmation}
                  className="cursor-pointer bg-primary font-heading text-xs font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-50"
                >
                  Confirmar Ação
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
