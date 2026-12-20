"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Gavel,
  Hammer,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { ScrollArea } from "@repo/ui/components/ui/scroll-area";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import {
  formatDraftCurrency,
  formatDraftRuleViolation,
  type ClubDraftRoomSummary,
  type DraftPickValidationResult,
  type DraftRoomState,
} from "./draft-room-engine";
import { DraftTurnCountdown } from "./draft-turn-countdown";
import type { PendingDraftAction } from "./use-federation-draft-room";

const integerNumberFormat = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 0,
});

interface DraftLiveAuctionStageProps {
  roomState: DraftRoomState;
  userClubSummary: ClubDraftRoomSummary | null;
  canControlRoom: boolean;
  serverOffsetMs: number;
  pendingAction: PendingDraftAction | null;
  validateUserBidDryRun: (amount: number) => DraftPickValidationResult | null;
  onPlaceBid: (amount: number) => void;
  onSettleLot: () => void;
}

export function DraftLiveAuctionStage({
  roomState,
  userClubSummary,
  canControlRoom,
  serverOffsetMs,
  pendingAction,
  validateUserBidDryRun,
  onPlaceBid,
  onSettleLot,
}: DraftLiveAuctionStageProps) {
  const lot = roomState.activeAuction;
  const minNextBid = lot ? lot.currentBid + lot.minIncrement : 0;
  const [bidAmount, setBidAmount] = useState<number>(minNextBid);
  const lastLotIdRef = useRef<string | null>(lot?.id ?? null);

  useEffect(() => {
    const nextLotId = lot?.id ?? null;
    if (nextLotId !== lastLotIdRef.current) {
      lastLotIdRef.current = nextLotId;
      setBidAmount(minNextBid);
      return;
    }
    // Preserva valor maior digitado pelo técnico, ajustando apenas se ficou abaixo do mínimo
    setBidAmount((prev) => (prev < minNextBid ? minNextBid : prev));
  }, [minNextBid, lot?.id]);

  if (!lot) return null;

  const isBusy = pendingAction !== null;
  const isPaused = roomState.status === "paused";
  const leadingClub = roomState.clubs.find((c) => c.id === lot.leadingClubId);
  const isUserLeading =
    userClubSummary !== null && lot.leadingClubId === userClubSummary.club.id;
  const posStyle = getPlayerPositionStyle(lot.playerPosition);
  const symbol = roomState.config.currencySymbol;
  const dryRun = userClubSummary ? validateUserBidDryRun(bidAmount) : null;
  const hasBidErrors = Boolean(dryRun && !dryRun.valid && !isUserLeading);
  const formattedInputValue =
    bidAmount > 0 ? integerNumberFormat.format(bidAmount) : "";

  const handleIntegerBidInputChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, "");
    if (!digitsOnly) {
      setBidAmount(0);
      return;
    }
    const parsed = Number.parseInt(digitsOnly, 10);
    if (Number.isSafeInteger(parsed)) {
      setBidAmount(parsed);
    }
  };

  return (
    <section
      aria-label={`Leilão de abertura ativo para ${lot.playerName}`}
      className="relative overflow-hidden rounded-2xl border border-quaternary/55 bg-bento-card p-5 shadow-2xl"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-quaternary via-primary to-secondary"
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.95fr)] lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.95fr)]">
        {/* Esquerda: Atleta + Controle de Lances */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl border border-quaternary/45 bg-background/80 tabular-nums">
                <span
                  className={cn(
                    "font-heading text-2xl font-black leading-none",
                    getRatingTextColor(lot.overall),
                  )}
                >
                  {lot.overall}
                </span>
                <span className="mt-0.5 font-mono text-[9px] uppercase text-muted-foreground">
                  OVR
                </span>
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-sm border border-quaternary/45 bg-quaternary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
                    <Gavel className="size-3" aria-hidden="true" />
                    <span>
                      Leilão de Abertura • Pick #{lot.overallPickNumber}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase",
                      posStyle.bg,
                      posStyle.border,
                      posStyle.text,
                    )}
                  >
                    {lot.playerPosition}
                  </span>
                </div>
                <h3 className="truncate font-heading text-2xl font-black uppercase tracking-tight text-foreground">
                  {lot.playerName}
                </h3>
                <p className="font-sans text-xs text-muted-foreground">
                  {lot.nationality} • {lot.originalClub} • Anti-sniping +
                  {roomState.config.auctionAntiSnipingExtensionSec}s
                </p>
              </div>
            </div>

            {/* Exibição visual isolada (expiração centralizada em DraftTurnBanner para não disparar duplicado) */}
            <div className="rounded-xl border border-border/80 bg-background/80 px-3.5 py-2 text-right">
              <span className="block font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                Martelo em
              </span>
              <DraftTurnCountdown
                endsAtMs={lot.endsAtMs}
                serverOffsetMs={serverOffsetMs}
                isPaused={isPaused}
                pausedRemainingMs={roomState.pausedRemainingMs}
                urgentThresholdSec={roomState.config.auctionAntiSnipingWindowSec}
                className="text-xl"
              />
            </div>
          </div>

          {/* Lance Atual + Líder */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 tabular-nums">
            <div className="rounded-xl border border-primary/40 bg-primary/10 p-3.5">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                Lance Confirmado Atual
              </span>
              <p className="mt-1 font-heading text-2xl font-black text-foreground">
                {formatDraftCurrency(lot.currentBid, symbol)}
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                Incremento mínimo: +
                {formatDraftCurrency(lot.minIncrement, symbol)}
              </p>
            </div>

            <div className="rounded-xl border border-border/80 bg-background/70 p-3.5">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Clube na Liderança
              </span>
              <p className="mt-1 truncate font-heading text-lg font-black uppercase text-foreground">
                {leadingClub?.name ?? lot.leadingClubId}
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                {isUserLeading ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-primary">
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                    <span>Você lidera este lote!</span>
                  </span>
                ) : (
                  `Aberto por ${formatDraftCurrency(lot.openingBid, symbol)}`
                )}
              </p>
            </div>
          </div>

          {/* Controles de Lance do Usuário (valor estritamente inteiro com moeda dinâmica) */}
          {userClubSummary && !isPaused && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  isBusy ||
                  isUserLeading ||
                  (dryRun !== null && !dryRun.valid)
                ) {
                  return;
                }
                onPlaceBid(bidAmount);
              }}
              className="space-y-3 rounded-xl border border-border/75 bg-background/65 p-4"
            >
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <label
                    htmlFor="draft-auction-bid-input"
                    className="block font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                  >
                    Seu Lance Inteiro (teto seguro:{" "}
                    {formatDraftCurrency(userClubSummary.maxAllowedBid, symbol)})
                  </label>
                  <div className="relative w-full">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-heading text-xs font-black text-primary"
                    >
                      {symbol}
                    </span>
                    <Input
                      id="draft-auction-bid-input"
                      type="text"
                      inputMode="numeric"
                      value={formattedInputValue}
                      onChange={(e) =>
                        handleIntegerBidInputChange(e.target.value)
                      }
                      disabled={isBusy || isUserLeading}
                      aria-invalid={hasBidErrors || undefined}
                      aria-describedby={
                        hasBidErrors ? "draft-auction-bid-errors" : undefined
                      }
                      placeholder={integerNumberFormat.format(minNextBid)}
                      className="h-10 border-border/80 bg-card pl-10 font-mono text-sm font-bold tabular-nums text-foreground"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={
                    isBusy ||
                    isUserLeading ||
                    (dryRun !== null && !dryRun.valid)
                  }
                  className="h-10 cursor-pointer gap-2 bg-primary px-5 font-heading text-xs font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                >
                  <Gavel className="size-4" aria-hidden="true" />
                  <span>
                    {pendingAction?.kind === "bid"
                      ? "Confirmando Lance..."
                      : isUserLeading
                        ? "Você Lidera"
                        : "Dar Lance"}
                  </span>
                </Button>
              </div>

              {/* Atalhos rápidos de incremento */}
              {!isUserLeading && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {[1, 2, 4].map((multiplier) => {
                    const target =
                      lot.currentBid + lot.minIncrement * multiplier;
                    return (
                      <Button
                        key={multiplier}
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => setBidAmount(target)}
                        className="h-7 cursor-pointer border-border/80 bg-card px-2.5 font-mono text-[10px] font-bold tabular-nums text-foreground hover:border-primary/50 hover:text-primary"
                      >
                        +
                        {formatDraftCurrency(
                          lot.minIncrement * multiplier,
                          symbol,
                        )}{" "}
                        ({formatDraftCurrency(target, symbol)})
                      </Button>
                    );
                  })}
                </div>
              )}

              {/* Exibe todas as violações caso o lance esteja bloqueado */}
              {hasBidErrors && dryRun && (
                <ul
                  id="draft-auction-bid-errors"
                  role="alert"
                  className="space-y-1.5 rounded-lg border border-tertiary/45 bg-tertiary/10 p-3"
                >
                  {dryRun.errors.map((violation, idx) => {
                    const msg = formatDraftRuleViolation(violation);
                    return (
                      <li
                        key={`${violation.code}-${violation.path ?? idx}`}
                        className="flex items-start gap-2 text-[11px] text-tertiary"
                      >
                        <AlertCircle
                          className="mt-0.5 size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          <strong className="font-semibold">
                            {msg.title}:
                          </strong>{" "}
                          {msg.detail}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </form>
          )}

          {/* Controle administrativo para bater o martelo */}
          {canControlRoom && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy || isPaused}
                onClick={onSettleLot}
                className="h-8 cursor-pointer gap-1.5 border-quaternary/50 bg-quaternary/10 px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary hover:bg-quaternary/20 hover:text-quaternary"
              >
                <Hammer className="size-3.5" aria-hidden="true" />
                <span>
                  {pendingAction?.kind === "settle"
                    ? "Liquidando..."
                    : "Encerrar & Bater Martelo"}
                </span>
              </Button>
            </div>
          )}
        </div>

        {/* Direita: Histórico de Lances do Lote */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-border/80 bg-background/70">
          <div className="flex items-center justify-between border-b border-border/70 bg-card/60 px-3.5 py-2.5">
            <span className="font-heading text-[10px] font-black uppercase tracking-widest text-foreground">
              Histórico de Lances
            </span>
            <span className="font-mono text-[10px] font-bold text-primary tabular-nums">
              {lot.bids.length} lance(s)
            </span>
          </div>

          <ScrollArea className="w-full [&>[data-radix-scroll-area-viewport]]:max-h-64 [&>[data-radix-scroll-area-viewport]>div]:block!">
            <ol
              aria-label="Lista cronológica de lances do lote atual"
              className="space-y-1.5 p-3 pr-3.5"
            >
              {lot.bids.map((bid, idx) => (
                <li
                  key={bid.id}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs",
                    idx === 0
                      ? "border-primary/45 bg-primary/10"
                      : "border-border/60 bg-card/50",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate font-heading text-[11px] font-bold uppercase text-foreground">
                      {bid.clubName}
                      {bid.isInitialNomination && (
                        <span className="ml-1.5 rounded bg-muted px-1 py-0.5 font-mono text-[9px] text-muted-foreground">
                          Nomeação
                        </span>
                      )}
                    </p>
                    <p className="truncate font-sans text-[10px] text-muted-foreground">
                      {bid.bidderName}
                    </p>
                  </div>
                  <span className="shrink-0 font-heading text-xs font-black text-primary tabular-nums">
                    {formatDraftCurrency(bid.amount, symbol)}
                  </span>
                </li>
              ))}
            </ol>
          </ScrollArea>

          <div className="mt-auto flex items-center gap-1.5 border-t border-border/60 bg-card/40 px-3.5 py-2 text-[10px] text-muted-foreground">
            <ShieldAlert
              className="size-3.5 shrink-0 text-secondary"
              aria-hidden="true"
            />
            <span>
              Liquidação atômica no servidor: atleta + débito integral do caixa.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
