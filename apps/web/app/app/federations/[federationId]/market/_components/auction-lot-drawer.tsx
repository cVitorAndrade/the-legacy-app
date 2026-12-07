"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Gavel,
  Loader2,
  ShieldAlert,
  Tag,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@repo/ui/components/ui/drawer";
import { ScrollArea } from "@repo/ui/components/ui/scroll-area";
import { cn } from "@repo/ui/lib/utils";
import { CurrencyAmountInput } from "../../../../federations/new/_shared/currency-amount-input";
import { AuctionCountdown } from "./auction-countdown";
import { AuctionPlayerDetails } from "./auction-player-details";
import { BidHistory } from "./bid-history";
import {
  computeMinNextBid,
  formatMarketCompactCurrency,
  formatMarketCurrency,
  getLotEffectiveStatus,
  getLotUserRelation,
  MARKET_MAX_BID_AMOUNT,
  type BidActionResult,
  type MarketAuctionLot,
  type MarketPolicy,
} from "./market-engine";
import { PlayerAttributes } from "./player-attributes";
import { PlayerSkillStars } from "./player-skill-stars";
import type { MarketConnectionState } from "./use-federation-market";

interface AuctionLotDrawerProps {
  lot: MarketAuctionLot | null;
  policy: MarketPolicy;
  userClubId: string | null;
  availableBudget: number;
  serverOffsetMs: number;
  serverNowMs: number;
  connectionState: MarketConnectionState;
  watchlistIds: ReadonlySet<string>;
  isPendingBid: boolean;
  onClose: () => void;
  onToggleWatchlist: (lotId: string) => void;
  onSubmitBid: (lotId: string, amount: number) => Promise<BidActionResult>;
  onLotExpired: () => void;
}

export function AuctionLotDrawer({
  lot,
  policy,
  userClubId,
  availableBudget,
  serverOffsetMs,
  serverNowMs,
  connectionState,
  watchlistIds,
  isPendingBid,
  onClose,
  onToggleWatchlist,
  onSubmitBid,
  onLotExpired,
}: AuctionLotDrawerProps) {
  const [cachedLot, setCachedLot] = useState<MarketAuctionLot | null>(lot);

  if (lot && lot !== cachedLot) {
    setCachedLot(lot);
  }

  const displayedLot = lot ?? cachedLot;

  return (
    <Drawer
      open={Boolean(lot)}
      shouldScaleBackground={false}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      position="right"
    >
      <DrawerContent
        className="market-drawer-fast flex h-full w-full flex-col border-l border-border bg-popover py-0 pr-0 pl-5 md:w-xl"
        aria-describedby="auction-drawer-description"
      >
        {displayedLot && (
          <AuctionLotDrawerBody
            key={displayedLot.id}
            lot={displayedLot}
            policy={policy}
            userClubId={userClubId}
            availableBudget={availableBudget}
            serverOffsetMs={serverOffsetMs}
            serverNowMs={serverNowMs}
            connectionState={connectionState}
            isWatched={watchlistIds.has(displayedLot.id)}
            isPendingBid={isPendingBid}
            onToggleWatchlist={onToggleWatchlist}
            onSubmitBid={onSubmitBid}
            onLotExpired={onLotExpired}
          />
        )}
      </DrawerContent>
    </Drawer>
  );
}

interface AuctionLotDrawerBodyProps {
  lot: MarketAuctionLot;
  policy: MarketPolicy;
  userClubId: string | null;
  availableBudget: number;
  serverOffsetMs: number;
  serverNowMs: number;
  connectionState: MarketConnectionState;
  isWatched: boolean;
  isPendingBid: boolean;
  onToggleWatchlist: (lotId: string) => void;
  onSubmitBid: (lotId: string, amount: number) => Promise<BidActionResult>;
  onLotExpired: () => void;
}

function AuctionLotDrawerBody({
  lot,
  policy,
  userClubId,
  availableBudget,
  serverOffsetMs,
  serverNowMs,
  connectionState,
  isWatched,
  isPendingBid,
  onToggleWatchlist,
  onSubmitBid,
  onLotExpired,
}: AuctionLotDrawerBodyProps) {
  const minNextBid = computeMinNextBid(lot, policy);
  const [bidAmount, setBidAmount] = useState<number>(minNextBid);
  const [inlineError, setInlineError] = useState<string | null>(null);

  // Mantém scroll, accordions e foco preservados quando outro lance chega:
  // eleva o valor sugerido apenas se ficar abaixo do novo mínimo.
  useEffect(() => {
    setBidAmount((prev) => (prev < minNextBid ? minNextBid : prev));
  }, [minNextBid]);

  const status = getLotEffectiveStatus(lot, serverNowMs);
  const isFinished = status === "finished";
  const relation = getLotUserRelation(lot, userClubId);
  const symbol = policy.currencySymbol;
  const isConnectionBlocked =
    connectionState === "reconnecting" || connectionState === "disconnected";

  const canPlaceBid =
    !isFinished &&
    policy.windowStatus !== "closed" &&
    relation !== "leading" &&
    relation !== "selling";

  const quickIncrements = [
    { label: "Mínimo", target: minNextBid },
    { label: "+500K", target: minNextBid + 500_000 },
    { label: "+2M", target: minNextBid + 2_000_000 },
    { label: "+5M", target: minNextBid + 5_000_000 },
  ];

  const handleBidSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setInlineError(null);

    if (isConnectionBlocked) {
      setInlineError(
        "Sem conexão estável com o servidor de leilões. Aguarde a reconexão.",
      );
      return;
    }

    const integerAmount = Math.trunc(bidAmount);
    if (integerAmount < minNextBid) {
      setInlineError(
        `O lance mínimo para este atleta é ${formatMarketCurrency(minNextBid, symbol)}.`,
      );
      return;
    }

    if (integerAmount > availableBudget) {
      setInlineError(
        `Valor acima do seu saldo livre (${formatMarketCurrency(availableBudget, symbol)}).`,
      );
      return;
    }

    const result = await onSubmitBid(lot.id, integerAmount);
    if (!result.ok) {
      setInlineError(result.message);
    }
  };

  const statusPill = (() => {
    if (isFinished) {
      return {
        label: "Leilão Encerrado",
        className: "border-border bg-muted text-muted-foreground",
        dotClass: "bg-muted-foreground",
      };
    }
    if (relation === "leading") {
      return {
        label: "Você está vencendo",
        className: "border-primary/50 bg-primary/12 text-primary",
        dotClass: "bg-primary motion-safe:animate-pulse",
      };
    }
    if (relation === "outbid") {
      return {
        label: "Lance Superado",
        className: "border-tertiary/55 bg-tertiary/12 text-tertiary",
        dotClass: "bg-tertiary motion-safe:animate-pulse",
      };
    }
    if (relation === "selling") {
      return {
        label: "Atleta listado por você",
        className: "border-quaternary/50 bg-quaternary/12 text-quaternary",
        dotClass: "bg-quaternary",
      };
    }
    return {
      label: "Disputa Aberta",
      className: "border-secondary/50 bg-secondary/12 text-secondary",
      dotClass: "bg-secondary motion-safe:animate-pulse",
    };
  })();

  return (
    <>
      <DrawerHeader className="flex flex-row items-center justify-between gap-2 border-b border-border/80 px-5 py-3.5 text-left">
        <div className="min-w-0">
          <DrawerTitle className="truncate font-heading text-sm font-black uppercase tracking-widest text-foreground">
            Sala de Disputa • {lot.playerName}
          </DrawerTitle>
          <DrawerDescription
            id="auction-drawer-description"
            className="mt-0.5 font-sans text-xs text-muted-foreground"
          >
            Lote #{lot.sequence} • Anti-sniping +
            {Math.round(lot.antiSnipingExtensionSec / 60)} min nos últimos{" "}
            {Math.round(lot.antiSnipingWindowSec / 60)} min
          </DrawerDescription>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-pressed={isWatched}
            aria-label={
              isWatched
                ? "Remover da Lista de Observação"
                : "Salvar na Lista de Observação"
            }
            onClick={() => onToggleWatchlist(lot.id)}
            className={cn(
              "size-8 cursor-pointer border-border/80",
              isWatched
                ? "border-quaternary/55 bg-quaternary/15 text-quaternary"
                : "text-muted-foreground hover:text-quaternary",
            )}
          >
            <Bookmark
              className="size-4"
              fill={isWatched ? "currentColor" : "none"}
              aria-hidden="true"
            />
          </Button>

          <DrawerClose asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Fechar sala de disputa"
              className="size-8 cursor-pointer border-border/80 text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </DrawerClose>
        </div>
      </DrawerHeader>

      <ScrollArea className="min-h-0 flex-1 px-5 py-4">
        <div className="flex flex-col gap-4 pb-2">
          <AuctionPlayerDetails
            lot={lot}
            relation={relation}
            currencySymbol={symbol}
            nowMs={serverNowMs}
          />

          <PlayerAttributes
            attributes={lot.attributes}
            positionCategory={lot.positionCategory}
          />

          <PlayerSkillStars skills={lot.specialSkills} />

          <BidHistory
            bids={lot.bids}
            currencySymbol={symbol}
            nowMs={serverNowMs}
          />
        </div>
      </ScrollArea>

      {/* Rodapé Fixo: Único Relógio Oficial + Controle de Lance Não-Otimista */}
      <DrawerFooter className="gap-3 border-t border-border/85 bg-bento-card px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Andamento
            </span>
            <div
              className={cn(
                "inline-flex w-fit items-center gap-1.5 rounded-md border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-widest",
                statusPill.className,
              )}
            >
              <span
                aria-hidden="true"
                className={cn("size-1.5 rounded-full", statusPill.dotClass)}
              />
              <span>{statusPill.label}</span>
            </div>
          </div>

          <div className="text-right">
            <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Tempo Restante
            </p>
            <div className="mt-0.5 flex justify-end">
              <AuctionCountdown
                endsAtMs={lot.endsAtMs}
                serverOffsetMs={serverOffsetMs}
                urgentThresholdSec={lot.antiSnipingWindowSec}
                showIcon
                onExpired={onLotExpired}
                className="text-xl font-black"
              />
            </div>
          </div>
        </div>

        {canPlaceBid ? (
          <form onSubmit={handleBidSubmit} className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
              <span className="text-muted-foreground">
                Lance mín.:{" "}
                <strong className="font-heading font-bold text-foreground">
                  {formatMarketCurrency(minNextBid, symbol)}
                </strong>
              </span>
              <span className="text-muted-foreground">
                Saldo livre:{" "}
                <strong
                  className={cn(
                    "font-heading font-bold",
                    availableBudget >= minNextBid
                      ? "text-primary"
                      : "text-tertiary",
                  )}
                >
                  {formatMarketCompactCurrency(availableBudget, symbol)}
                </strong>
              </span>
            </div>

            <CurrencyAmountInput
              id="auction-bid-amount"
              ariaLabel="Valor do seu lance"
              currencySymbol={symbol}
              value={bidAmount}
              max={MARKET_MAX_BID_AMOUNT}
              disabled={isPendingBid || isConnectionBlocked}
              invalid={Boolean(inlineError)}
              describedBy={inlineError ? "auction-bid-error" : undefined}
              tone={inlineError ? "destructive" : "primary"}
              onChange={(val) => {
                setBidAmount(val);
                if (inlineError) setInlineError(null);
              }}
            />

            <div className="grid grid-cols-4 gap-2">
              {quickIncrements.map((preset) => (
                <Button
                  key={preset.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    isPendingBid ||
                    isConnectionBlocked ||
                    preset.target > availableBudget
                  }
                  onClick={() => {
                    setBidAmount(preset.target);
                    setInlineError(null);
                  }}
                  className="h-8 cursor-pointer border-border/80 bg-card px-2 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground hover:border-primary/50 hover:text-primary disabled:opacity-45"
                >
                  {preset.label}
                </Button>
              ))}
            </div>

            {inlineError && (
              <div
                id="auction-bid-error"
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-tertiary/50 bg-tertiary/12 px-3 py-2 text-xs text-foreground"
              >
                <AlertTriangle
                  className="mt-0.5 size-3.5 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
                <span>{inlineError}</span>
              </div>
            )}

            <Button
              type="submit"
              aria-busy={isPendingBid || undefined}
              disabled={
                isPendingBid ||
                isConnectionBlocked ||
                availableBudget < minNextBid
              }
              className="mt-1 flex h-11 w-full cursor-pointer items-center justify-center gap-2 bg-primary font-heading text-xs font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_25%,transparent)] hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-50"
            >
              {isPendingBid ? (
                <>
                  <Loader2
                    className="size-4 motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                  <span>Validando lance no servidor...</span>
                </>
              ) : (
                <>
                  <Gavel className="size-4" aria-hidden="true" />
                  <span className="tabular-nums">
                    Confirmar Lance ({formatMarketCurrency(bidAmount, symbol)})
                  </span>
                </>
              )}
            </Button>
          </form>
        ) : (
          <div className="flex items-center gap-2.5 rounded-lg border border-border/80 bg-background/75 px-3.5 py-3 text-xs text-muted-foreground">
            {relation === "leading" ? (
              <>
                <CheckCircle2
                  className="size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>
                  Seu clube já lidera este leilão. O valor fica reservado em
                  escrow até o encerramento ou até ser superado.
                </span>
              </>
            ) : relation === "selling" ? (
              <>
                <Tag
                  className="size-4 shrink-0 text-quaternary"
                  aria-hidden="true"
                />
                <span>
                  Este atleta foi listado pelo seu clube. Acompanhe o histórico
                  de ofertas em tempo real.
                </span>
              </>
            ) : (
              <>
                <ShieldAlert
                  className="size-4 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
                <span>
                  {isFinished
                    ? "Este leilão foi encerrado e aguarda liquidação oficial."
                    : "A janela de transferências está fechada para novos lances."}
                </span>
              </>
            )}
          </div>
        )}
      </DrawerFooter>
    </>
  );
}
