import { Gavel } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import {
  formatMarketCurrency,
  formatRelativeBidTime,
  getPlayerInitials,
  type AuctionBidRecord,
} from "./market-engine";

interface BidHistoryProps {
  bids: readonly AuctionBidRecord[];
  currencySymbol: string;
  nowMs: number;
}

export function BidHistory({ bids, currencySymbol, nowMs }: BidHistoryProps) {
  return (
    <section
      aria-label="Histórico de lances do leilão"
      className="rounded-xl border border-border/85 bg-card p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Histórico de Lances
        </h3>
        <span className="font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
          {bids.length} {bids.length === 1 ? "registro" : "registros"}
        </span>
      </div>

      {bids.length === 0 ? (
        <div className="flex items-center gap-3 rounded-lg border border-border/75 bg-background/65 p-3.5 text-xs text-muted-foreground">
          <Gavel
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <p>
            Nenhum lance registrado ainda. O primeiro lance válido inicia a
            disputa pelo valor base.
          </p>
        </div>
      ) : (
        <ol className="space-y-2">
          {bids.map((bid, index) => {
            const isTopBid = index === 0;
            const statusLabel = isTopBid
              ? "Vencendo o leilão"
              : bid.isInitialBid
                ? "Lance inicial"
                : "Lance superado";

            return (
              <li
                key={bid.id}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors",
                  isTopBid
                    ? "border-primary/40 bg-primary/10"
                    : "border-border/75 bg-background/70",
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <div
                    aria-hidden="true"
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full border font-heading text-[10px] font-black uppercase",
                      isTopBid
                        ? "border-primary/50 bg-primary/15 text-primary"
                        : bid.isCurrentUser
                          ? "border-secondary/45 bg-secondary/12 text-secondary"
                          : "border-border bg-card text-muted-foreground",
                    )}
                  >
                    {getPlayerInitials(bid.bidderClubName)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "truncate font-heading text-xs font-bold sm:text-sm",
                          isTopBid
                            ? "text-foreground"
                            : bid.isCurrentUser
                              ? "text-secondary"
                              : "text-foreground/80",
                        )}
                      >
                        {bid.bidderClubName}
                      </span>
                      {bid.isCurrentUser && (
                        <span className="shrink-0 rounded-sm border border-secondary/45 bg-secondary/12 px-1 py-0.5 font-heading text-[9px] font-black uppercase text-secondary">
                          Você
                        </span>
                      )}
                    </div>

                    <p
                      className={cn(
                        "mt-0.5 truncate font-heading text-[10px] font-bold uppercase tracking-wider",
                        isTopBid
                          ? "text-primary"
                          : bid.isInitialBid
                            ? "text-muted-foreground"
                            : "text-tertiary/90",
                      )}
                    >
                      {statusLabel} •{" "}
                      <span className="font-sans font-normal normal-case tracking-normal text-muted-foreground">
                        {bid.bidderManagerName}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end text-right tabular-nums">
                  <span
                    className={cn(
                      "font-heading text-xs font-black sm:text-sm",
                      isTopBid ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    {formatMarketCurrency(bid.amount, currencySymbol)}
                  </span>
                  <span className="mt-0.5 font-sans text-[10px] text-muted-foreground">
                    {formatRelativeBidTime(bid.createdAtMs, nowMs)}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
