"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Gavel,
  Pause,
  Play,
  Shield,
  Shirt,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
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
import type { DraftVacantClubApi } from "../../../../../../types/draft";
import { getSafeImageUrl } from "../../../_components/federation-types";
import {
  DRAFT_MODE_LABELS,
  POSITION_CATEGORY_LABELS,
  formatDraftCurrency,
  type DraftMode,
  type DraftRoomKpiSummary,
  type DraftRoomState,
  type OpeningAuctionFinancialFeasibilityResult,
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
  isOperatingVacantClub: boolean;
  canControlRoom: boolean;
  clubDrawPending?: boolean;
  openingAuctionFeasibility?: OpeningAuctionFinancialFeasibilityResult | null;
  vacantClubs: DraftVacantClubApi[];
  allowVacantClubsDraft: boolean;
  onToggleAllowVacantClubs: (allow: boolean) => void;
  serverOffsetMs: number;
  pendingAction: PendingDraftAction | null;
  onChangeLobbyMode: (mode: DraftMode) => void;
  onOpenLobbyAuctionConfig?: () => void;
  onStartDraft: () => void;
  onPauseDraft: () => void;
  onResumeDraft: () => void;
  onTimerExpired: () => void;
  onForceTimeoutAutoPick: () => void;
}

export function DraftTurnBanner({
  federationId,
  roomState,
  kpis,
  isUsersTurn,
  isOperatingVacantClub,
  canControlRoom,
  clubDrawPending = false,
  openingAuctionFeasibility = null,
  vacantClubs,
  allowVacantClubsDraft,
  onToggleAllowVacantClubs,
  serverOffsetMs,
  pendingAction,
  onChangeLobbyMode,
  onOpenLobbyAuctionConfig,
  onStartDraft,
  onPauseDraft,
  onResumeDraft,
  onTimerExpired,
  onForceTimeoutAutoPick,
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
                Os plantéis e planos táticos PES 6 foram sincronizados no
                servidor com seed{" "}
                <strong className="font-mono text-foreground">
                  {roomState.config.seed}
                </strong>
                . A prancheta tática, treinos e tesouraria já estão liberados.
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
          </div>
        </div>
      </section>
    );
  }

  // 2. Estado Lobby (antes do snapshot travar)
  if (roomState.status === "lobby") {
    const hasVacantClubs = vacantClubs.length > 0;
    const isAuctionMode = roomState.config.draftMode === "opening_auction";
    const isAuctionInfeasible =
      isAuctionMode &&
      openingAuctionFeasibility !== null &&
      !openingAuctionFeasibility.feasible;
    const startBlockedByVacant = hasVacantClubs && !allowVacantClubsDraft;
    const startBlockedByClubDraw = clubDrawPending && !allowVacantClubsDraft;
    const startBlocked =
      startBlockedByVacant || startBlockedByClubDraw || isAuctionInfeasible;
    const clubNameById = new Map(
      roomState.clubs.map((club) => [club.id, club]),
    );
    const symbol = roomState.config.currencySymbol;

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
                torna-se imutável e o relógio oficial do servidor entra em
                vigor.
              </p>
            </div>
          </div>

          {canControlRoom && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {isAuctionMode && onOpenLobbyAuctionConfig && (
                <Button
                  type="button"
                  variant={isAuctionInfeasible ? "default" : "outline"}
                  disabled={isBusy}
                  onClick={onOpenLobbyAuctionConfig}
                  className={cn(
                    "h-10 cursor-pointer gap-2 px-4 font-heading text-[11px] font-black uppercase tracking-widest",
                    isAuctionInfeasible
                      ? "bg-quaternary text-quaternary-foreground hover:bg-quaternary/90 hover:text-quaternary-foreground"
                      : "border-border/80 bg-card text-foreground hover:border-primary/50 hover:text-primary",
                  )}
                >
                  <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                  <span>Ajustar Leilão / Orçamentos</span>
                </Button>
              )}

              <Button
                type="button"
                disabled={isBusy || startBlocked}
                onClick={onStartDraft}
                className="h-10 cursor-pointer gap-2 bg-primary px-5 font-heading text-xs font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_28%,transparent)] hover:bg-primary/90 hover:text-primary-foreground disabled:cursor-not-allowed"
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

        {/* Regra: DRF-FIN-01 (A14-02) — diagnóstico de déficit por clube no Leilão de Abertura */}
        {isAuctionInfeasible && openingAuctionFeasibility && (
          <div
            role="alert"
            className="mt-4 flex flex-col gap-3 rounded-xl border border-tertiary/55 bg-tertiary/10 p-3.5"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-2.5 text-xs">
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-heading text-[11px] font-black uppercase tracking-wider text-tertiary">
                    Leilão de Abertura Inviável Financeiramente (DRF-FIN-01)
                  </p>
                  <p className="mt-0.5 font-sans text-[11px] text-foreground/90">
                    {openingAuctionFeasibility.clubDeficits.length > 0
                      ? `${openingAuctionFeasibility.clubDeficits.length} clube(s) não possuem caixa suficiente para preencher as cotas mínimas com o piso atual (${formatDraftCurrency(openingAuctionFeasibility.effectiveFloorPerSlot, symbol)}/vaga).`
                      : "A combinação atual de orçamentos, piso de lance e tabela OVR impede fechar todos os elencos da sala."}
                  </p>
                </div>
              </div>

              {canControlRoom && onOpenLobbyAuctionConfig && (
                <Button
                  type="button"
                  size="sm"
                  disabled={isBusy}
                  onClick={onOpenLobbyAuctionConfig}
                  className="h-8 shrink-0 cursor-pointer gap-1.5 bg-tertiary px-3 font-heading text-[10px] font-black uppercase tracking-wider text-tertiary-foreground hover:bg-tertiary/90 hover:text-tertiary-foreground"
                >
                  <SlidersHorizontal className="size-3" aria-hidden="true" />
                  <span>Corrigir no Lobby</span>
                </Button>
              )}
            </div>

            {openingAuctionFeasibility.clubDeficits.length > 0 && (
              <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3 tabular-nums">
                {openingAuctionFeasibility.clubDeficits.map((item) => {
                  const club = clubNameById.get(item.clubId);
                  return (
                    <li
                      key={item.clubId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-tertiary/35 bg-background/70 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="truncate font-heading font-bold uppercase text-foreground">
                        {club?.name ?? item.clubId}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-tertiary">
                        -{formatDraftCurrency(item.deficit, symbol)} (mín.{" "}
                        {formatDraftCurrency(item.minRequiredBudget, symbol)})
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* Regra: FED-MEM-05 / FED-MEM-08 (A13-12, A14-11) — alerta de sorteio de clubes pendente */}
        {clubDrawPending && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-tertiary/45 bg-tertiary/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-xs">
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-tertiary"
                aria-hidden="true"
              />
              <div>
                <p className="font-heading text-[11px] font-black uppercase tracking-wider text-foreground">
                  Sorteio de Clubes (club_draw) Ainda Não Travado
                </p>
                <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                  Esta federação usa sorteio de clubes por potes. Trave ao menos
                  1 rodada no Onboarding antes de abrir a Sala de Draft
                  {canControlRoom
                    ? " — ou habilite explicitamente a opção de iniciar com clubes vagos."
                    : "."}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 border-primary/50 bg-primary/10 px-3 font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/20 hover:text-primary"
              >
                <Link href={`/app/federations/${federationId}/onboarding`}>
                  <UserCheck className="size-3.5" aria-hidden="true" />
                  <span>Ir para Onboarding</span>
                </Link>
              </Button>

              {canControlRoom && !hasVacantClubs && (
                <div className="flex items-center gap-2.5 rounded-lg border border-border/80 bg-background/70 px-3 py-1.5 text-xs text-foreground">
                  <Switch
                    id="draft-allow-vacant-clubs"
                    checked={allowVacantClubsDraft}
                    onCheckedChange={onToggleAllowVacantClubs}
                  />
                  <label
                    htmlFor="draft-allow-vacant-clubs"
                    className="cursor-pointer font-sans font-medium"
                  >
                    Incluir clubes vagos
                  </label>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Regra: FED-MEM-08 (A14-17) — escolha explícita sobre clubes sem técnico + atalho /onboarding */}
        {hasVacantClubs && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-quaternary/45 bg-quaternary/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-xs">
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-quaternary"
                aria-hidden="true"
              />
              <div>
                <p className="font-heading text-[11px] font-black uppercase tracking-wider text-foreground">
                  {vacantClubs.length} clube(s) ainda sem técnico vinculado
                </p>
                <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                  {vacantClubs.map((c) => c.name).join(", ")}.{" "}
                  {canControlRoom
                    ? "Você pode aguardar os vínculos no Onboarding ou habilitar a abertura com clubes vagos (admin ou auto-pick escolhem por eles)."
                    : "O organizador pode aguardar todos os vínculos no Onboarding ou abrir o draft incluindo clubes vagos."}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 border-border/80 bg-background/70 px-3 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <Link href={`/app/federations/${federationId}/onboarding`}>
                  <UserCheck className="size-3.5" aria-hidden="true" />
                  <span>Onboarding</span>
                </Link>
              </Button>

              {canControlRoom && (
                <div className="flex items-center gap-2.5 rounded-lg border border-border/80 bg-background/70 px-3 py-1.5 text-xs text-foreground">
                  <Switch
                    id="draft-allow-vacant-clubs"
                    checked={allowVacantClubsDraft}
                    onCheckedChange={onToggleAllowVacantClubs}
                  />
                  <label
                    htmlFor="draft-allow-vacant-clubs"
                    className="cursor-pointer font-sans font-medium"
                  >
                    Incluir clubes vagos
                  </label>
                </div>
              )}
            </div>
          </div>
        )}

        {canControlRoom && (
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
                    : isOperatingVacantClub
                      ? "Clube Vago • Ação Admin"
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
                  ? `${activeClub.name}${activeClub.isUserClub ? " (Seu Clube)" : activeClub.managerId === null ? " (Clube Vago)" : ""}`
                  : "Aguardando próximo turno"}
            </h2>
            <p className="font-sans text-xs text-muted-foreground">
              {isAuctionLotOpen
                ? "Qualquer clube com vaga e orçamento pode cobrir o lance antes do cronômetro oficial zerar."
                : isOperatingVacantClub
                  ? "Este clube está sem técnico. Você pode escolher manualmente abaixo ou aguardar/forçar o auto-pick."
                  : isUsersTurn
                    ? roomState.config.draftMode === "opening_auction"
                      ? "Selecione um atleta da pool abaixo para nomear e abrir os lances na mesa."
                      : "Escolha um atleta elegível na pool abaixo antes que o relógio oficial encerre."
                    : `Comandado por ${activeClub?.managerName ?? "Sem técnico (vago)"} • Aguardando confirmação em tempo real.`}
            </p>
          </div>
        </div>

        {/* Relógio isolado + Controles administrativos (owner/admin) */}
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
              onExpired={onTimerExpired}
              className="text-2xl"
            />
          </div>

          {canControlRoom && (
            <div className="flex flex-wrap items-center gap-2">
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
                <span>
                  {isAuctionLotOpen ? "Liquidar Lote" : "Forçar Auto-Pick"}
                </span>
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Esteira horizontal de próximos picks */}
      <div className="mt-4 border-t border-border/70 pt-3.5">
        <ScrollArea className="-mb-2 w-full">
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
      </div>
    </section>
  );
}
