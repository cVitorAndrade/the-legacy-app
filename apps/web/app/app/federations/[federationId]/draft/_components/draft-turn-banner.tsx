"use client";

import Link from "next/link";
import {
  CheckCircle2,
  FastForward,
  Flag,
  Gavel,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Shirt,
  SkipForward,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { ScrollArea, ScrollBar } from "@repo/ui/components/ui/scroll-area";
import { Switch } from "@repo/ui/components/ui/switch";
import { cn } from "@repo/ui/lib/utils";
import { getSafeImageUrl } from "../../../_components/federation-types";
import {
  DRAFT_MODE_LABELS,
  type DraftMode,
} from "../../../new/draft/_components/draft-types";
import {
  POSITION_CATEGORY_LABELS,
  type DraftRoomKpiSummary,
  type DraftRoomState,
} from "./draft-room-engine";
import { DraftTurnCountdown } from "./draft-turn-countdown";
import type { PendingDraftAction } from "./use-federation-draft-room";

const ALL_MODES: readonly DraftMode[] = [
  "snake",
  "position_snake",
  "opening_auction",
  "balanced_auto",
];

interface DraftTurnBannerProps {
  federationId: string;
  roomState: DraftRoomState;
  kpis: DraftRoomKpiSummary;
  isUsersTurn: boolean;
  isStaffOrAdmin: boolean;
  serverOffsetMs: number;
  pendingAction: PendingDraftAction | null;
  autoAdvanceRivals: boolean;
  onToggleAutoAdvanceRivals: (enabled: boolean) => void;
  onChangeLobbyMode: (mode: DraftMode) => void;
  onStartDraft: () => void;
  onPauseDraft: () => void;
  onResumeDraft: () => void;
  onForceTimeoutAutoPick: () => void;
  onSimulateSingleRivalTurn: () => void;
  onFinalizeDraft: () => void;
  onResetToLivePreview: () => void;
}

export function DraftTurnBanner({
  federationId,
  roomState,
  kpis,
  isUsersTurn,
  isStaffOrAdmin,
  serverOffsetMs,
  pendingAction,
  autoAdvanceRivals,
  onToggleAutoAdvanceRivals,
  onChangeLobbyMode,
  onStartDraft,
  onPauseDraft,
  onResumeDraft,
  onForceTimeoutAutoPick,
  onSimulateSingleRivalTurn,
  onFinalizeDraft,
  onResetToLivePreview,
}: DraftTurnBannerProps) {
  const isBusy = pendingAction !== null;

  // 1. Estado Concluído
  if (roomState.status === "completed") {
    return (
      <section className="rounded-2xl border border-primary/45 bg-bento-card p-5 shadow-lg">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-primary/45 bg-primary/14 text-primary">
              <CheckCircle2 className="size-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                Draft Oficial Encerrado • Temporada Liberada
              </span>
              <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
                Elencos Definidos e Auditados ({roomState.picks.length} Atletas)
              </h2>
              <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground">
                Os plantéis foram sincronizados para todos os clubes com seed{" "}
                <strong className="font-mono text-foreground">
                  {roomState.config.seed}
                </strong>
                . A prancheta tática, treinos, calendário e tesouraria já estão
                desbloqueados.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              asChild
              className="h-9 gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link href={`/app/federations/${federationId}/squad`}>
                <Shirt className="size-3.5" aria-hidden="true" />
                <span>Montar Escalação</span>
              </Link>
            </Button>

            {isStaffOrAdmin && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onResetToLivePreview}
                className="h-9 cursor-pointer gap-1.5 border-border/80 bg-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Testar Nova Sala</span>
              </Button>
            )}
          </div>
        </div>
      </section>
    );
  }

  // 2. Estado Lobby (antes do snapshot travar)
  if (roomState.status === "lobby") {
    return (
      <section className="rounded-2xl border border-secondary/45 bg-bento-card p-5 shadow-lg">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-secondary/45 bg-secondary/14 text-secondary">
              <Sparkles className="size-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                Lobby de Pré-Temporada • Pronto para Abertura
              </span>
              <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
                Aguardando o Organizador Abrir a Sala de Draft
              </h2>
              <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground">
                Você já pode montar sua{" "}
                <strong className="text-foreground">Fila de Prioridades</strong>{" "}
                na pool abaixo. Ao abrir a sala, o snapshot{" "}
                <span className="font-mono text-foreground">
                  v{roomState.config.configVersion}
                </span>{" "}
                torna-se imutável e o relógio do turno #1 entra em vigor.
              </p>
            </div>
          </div>

          {isStaffOrAdmin && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                type="button"
                disabled={isBusy}
                onClick={onStartDraft}
                className="h-10 cursor-pointer gap-2 bg-primary px-5 font-heading text-xs font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_28%,transparent)] hover:bg-primary/90 hover:text-primary-foreground"
              >
                <Play className="size-4" aria-hidden="true" />
                <span>
                  {pendingAction?.kind === "start"
                    ? "Abrindo Sala..."
                    : "Iniciar Draft Agora"}
                </span>
              </Button>
            </div>
          )}
        </div>

        {isStaffOrAdmin && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3.5">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Formato da Sala (ajustável antes de abrir):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ALL_MODES.map((mode) => {
                const isSelected = roomState.config.draftMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isBusy}
                    onClick={() => onChangeLobbyMode(mode)}
                    className={cn(
                      "cursor-pointer rounded-md border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? "border-primary/60 bg-primary/15 text-primary"
                        : "border-border/80 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                    )}
                  >
                    {DRAFT_MODE_LABELS[mode]}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    );
  }

  // 3. Estado Live / Paused (Modos Interativos: Snake, Snake Posicional, Leilão de Abertura)
  if (roomState.config.draftMode === "balanced_auto") {
    return null;
  }

  const activeSlot = kpis.activeSlot;
  const activeClub = kpis.activeClub;
  const isPaused = roomState.status === "paused";
  const isAuctionLotOpen =
    roomState.config.draftMode === "opening_auction" &&
    roomState.activeAuction !== null;

  const upcomingSlots = roomState.schedule.slice(
    roomState.currentSlotIndex,
    roomState.currentSlotIndex + 7,
  );
  const clubById = new Map(roomState.clubs.map((club) => [club.id, club]));
  const safeActiveLogo = activeClub ? getSafeImageUrl(activeClub.logoUrl) : null;

  const turnAnnouncement = isPaused
    ? "Relógio oficial do draft pausado."
    : isAuctionLotOpen && roomState.activeAuction
      ? `Leilão aberto para ${roomState.activeAuction.playerName}, pick número ${roomState.activeAuction.overallPickNumber}.`
      : activeSlot && activeClub
        ? `Pick número ${activeSlot.overallPickNumber}, rodada ${activeSlot.roundNumber}: vez de ${activeClub.name}${activeClub.isUserClub ? ", seu clube" : ""}.`
        : "";

  return (
    <section
      aria-label="Turno atual do draft"
      className={cn(
        "relative overflow-hidden rounded-2xl border bg-bento-card p-5 shadow-xl transition-colors",
        isUsersTurn
          ? "border-primary/65 shadow-[0_0_24px_color-mix(in_srgb,var(--primary)_16%,transparent)]"
          : isPaused
            ? "border-quaternary/55"
            : "border-border/85",
      )}
    >
      {/* Região live discreta: anuncia apenas mudanças de turno/lote/pausa (nunca ticks de 1s) */}
      <p
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {turnAnnouncement}
      </p>
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        {/* Bloco On The Clock */}
        <div className="flex min-w-0 items-center gap-3.5">
          <Avatar
            className={cn(
              "size-12 shrink-0 rounded-xl border bg-card sm:size-14",
              isUsersTurn ? "border-primary/60" : "border-border",
            )}
          >
            {safeActiveLogo && (
              <AvatarImage
                src={safeActiveLogo}
                alt={`Escudo de ${activeClub?.name ?? "Clube"}`}
                className="object-contain p-1.5"
              />
            )}
            <AvatarFallback className="rounded-xl bg-primary/14 font-heading text-sm font-black uppercase text-primary">
              {activeClub?.abbreviation ?? (
                <Shield className="size-5" aria-hidden="true" />
              )}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-black uppercase tracking-widest",
                  isUsersTurn
                    ? "border-primary/50 bg-primary/18 text-primary"
                    : "border-secondary/45 bg-secondary/12 text-secondary",
                )}
              >
                {isAuctionLotOpen ? (
                  <Gavel className="size-3" aria-hidden="true" />
                ) : (
                  <Zap className="size-3" aria-hidden="true" />
                )}
                <span>
                  {isAuctionLotOpen
                    ? "Lote em Disputa"
                    : isUsersTurn
                      ? "Sua Vez de Escolher!"
                      : "Na Vez (On the Clock)"}
                </span>
              </span>

              {activeSlot && (
                <span className="rounded-sm border border-border/80 bg-background/70 px-2 py-0.5 font-mono text-[10px] font-bold text-foreground tabular-nums">
                  Pick #{activeSlot.overallPickNumber} • Rodada{" "}
                  {activeSlot.roundNumber}
                </span>
              )}

              {activeSlot?.requiredCategory && (
                <span className="rounded-sm border border-quaternary/45 bg-quaternary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
                  Obrigatório:{" "}
                  {POSITION_CATEGORY_LABELS[activeSlot.requiredCategory]}
                </span>
              )}
            </div>

            <h2 className="truncate font-heading text-xl font-black uppercase tracking-tight text-foreground sm:text-2xl">
              {isAuctionLotOpen && roomState.activeAuction
                ? `Leilão Aberto: ${roomState.activeAuction.playerName}`
                : activeClub
                  ? `${activeClub.name}${activeClub.isUserClub ? " (Seu Clube)" : ""}`
                  : "Aguardando próximo turno"}
            </h2>
            <p className="font-sans text-xs text-muted-foreground">
              {isAuctionLotOpen
                ? "Qualquer clube com vaga e orçamento pode cobrir o lance antes do cronômetro zerar."
                : isUsersTurn
                  ? roomState.config.draftMode === "opening_auction"
                    ? "Selecione um atleta da pool abaixo para nomear e abrir os lances na mesa."
                    : "Escolha um atleta elegível na pool abaixo antes que o relógio oficial encerre."
                  : `Comandado por ${activeClub?.managerName ?? "Técnico"} • Aguardando confirmação do servidor.`}
            </p>
          </div>
        </div>

        {/* Relógio isolado + Controles de turno */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-col items-end rounded-xl border border-border/80 bg-background/75 px-4 py-2">
            <span className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
              {isPaused
                ? "Timer Pausado"
                : isAuctionLotOpen
                  ? "Encerramento do Lote"
                  : "Relógio do Turno"}
            </span>
            <DraftTurnCountdown
              endsAtMs={
                isAuctionLotOpen
                  ? (roomState.activeAuction?.endsAtMs ?? null)
                  : roomState.turnEndsAtMs
              }
              serverOffsetMs={serverOffsetMs}
              isPaused={isPaused}
              pausedRemainingMs={roomState.pausedRemainingMs}
              urgentThresholdSec={
                isAuctionLotOpen
                  ? roomState.config.auctionAntiSnipingWindowSec
                  : 15
              }
              onExpired={onForceTimeoutAutoPick}
              className="text-2xl"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isUsersTurn && !isPaused && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={onSimulateSingleRivalTurn}
                className="h-9 cursor-pointer gap-1.5 border-secondary/45 bg-secondary/10 px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary"
              >
                <FastForward className="size-3.5" aria-hidden="true" />
                <span>
                  {isAuctionLotOpen ? "Simular Lance Rival" : "Avançar Rival"}
                </span>
              </Button>
            )}

            {isStaffOrAdmin && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={isPaused ? onResumeDraft : onPauseDraft}
                  className="h-9 cursor-pointer gap-1.5 border-border/80 bg-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-quaternary/50 hover:text-quaternary"
                >
                  {isPaused ? (
                    <>
                      <Play className="size-3.5" aria-hidden="true" />
                      <span>Retomar</span>
                    </>
                  ) : (
                    <>
                      <Pause className="size-3.5" aria-hidden="true" />
                      <span>Pausar</span>
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy || isPaused}
                  onClick={onForceTimeoutAutoPick}
                  className="h-9 cursor-pointer gap-1.5 border-border/80 bg-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/45 hover:text-primary"
                >
                  <SkipForward className="size-3.5" aria-hidden="true" />
                  <span>Forçar Auto-Pick</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={onFinalizeDraft}
                  className="h-9 cursor-pointer gap-1.5 border-primary/45 bg-primary/10 px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-primary hover:bg-primary/20 hover:text-primary"
                >
                  <Flag className="size-3.5" aria-hidden="true" />
                  <span>Concluir Draft</span>
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Esteira horizontal de próximos picks + switch de ritmo dos rivais */}
      <div className="mt-4 flex flex-col gap-3 border-t border-border/70 pt-3.5 lg:flex-row lg:items-center lg:justify-between">
        <ScrollArea className="-mb-2 min-w-0 flex-1">
          <div className="flex w-max items-center gap-1.5 pb-2.5">
            <span className="mr-1 shrink-0 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Ordem:
            </span>
            {upcomingSlots.map((slot, idx) => {
              const club = clubById.get(slot.clubId);
              const isCurrent = idx === 0;
              return (
                <div
                  key={slot.slotIndex}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[10px] font-bold tabular-nums",
                    isCurrent
                      ? "border-primary/60 bg-primary/16 text-primary"
                      : club?.isUserClub
                        ? "border-secondary/45 bg-secondary/10 text-secondary"
                        : "border-border/75 bg-background/60 text-muted-foreground",
                  )}
                >
                  <span>#{slot.overallPickNumber}</span>
                  <span className="font-heading uppercase">
                    {club?.abbreviation ?? slot.clubId}
                  </span>
                  {slot.requiredCategory && (
                    <span className="rounded bg-card px-1 text-[9px] text-quaternary">
                      {slot.requiredCategory}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>

        <label className="flex shrink-0 cursor-pointer items-center gap-2 text-[11px] text-muted-foreground">
          <Switch
            checked={autoAdvanceRivals}
            onCheckedChange={onToggleAutoAdvanceRivals}
            aria-label="Avançar turnos de clubes rivais automaticamente"
          />
          <span className="font-sans">Rivais automáticos</span>
        </label>
      </div>
    </section>
  );
}
