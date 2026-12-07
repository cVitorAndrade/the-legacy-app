"use client";

import { Crown, Globe, ShieldCheck, Sparkles } from "lucide-react";
import { Separator } from "@repo/ui/components/ui/separator";
import { cn } from "@repo/ui/lib/utils";
import {
  formatMarketCurrency,
  formatRelativeBidTime,
  getEffectiveLotPrice,
  getWinningBid,
  type AuctionUserRelation,
  type MarketAuctionLot,
} from "./market-engine";
import { PlayerCardCrest } from "./player-card-crest";
import {
  getPlayerRarityTier,
  getPositionVisuals,
  getTacticalRoleLabel,
} from "./position-visuals";

interface AuctionPlayerDetailsProps {
  lot: MarketAuctionLot;
  relation: AuctionUserRelation;
  currencySymbol: string;
  nowMs: number;
}

export function AuctionPlayerDetails({
  lot,
  relation,
  currencySymbol,
  nowMs,
}: AuctionPlayerDetailsProps) {
  const posVisuals = getPositionVisuals(lot.positionCategory);
  const rarity = getPlayerRarityTier(lot.overall);
  const winningBid = getWinningBid(lot);
  const effectivePrice = getEffectiveLotPrice(lot);

  const leaderBannerTone =
    relation === "leading"
      ? {
          container: "border-foreground/30 bg-background/85",
          dot: null,
          icon: <Crown className="size-3.5 shrink-0 text-foreground" aria-hidden="true" />,
          label: "text-foreground",
          title: "Você lidera a disputa",
        }
      : relation === "outbid"
        ? {
            container: "border-tertiary/55 bg-tertiary/10",
            dot: "bg-tertiary motion-safe:animate-pulse",
            icon: null,
            label: "text-tertiary",
            title: "Seu lance foi superado",
          }
        : {
            container: "border-border/90 bg-background/75",
            dot: "bg-foreground/75 motion-safe:animate-pulse",
            icon: null,
            label: "text-muted-foreground",
            title: "Maior lance atual",
          };

  return (
    <section
      aria-label="Resumo do atleta em leilão"
      className="relative overflow-hidden rounded-xl border border-border/85 bg-card"
    >
      {/* Brilho sutil na cor exclusiva da posição do atleta */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage: `radial-gradient(circle at 14% 16%, color-mix(in srgb, ${posVisuals.cssVar} 28%, transparent) 0%, transparent 52%)`,
        }}
      />

      <div
        aria-hidden="true"
        className={cn("relative z-10 h-[2px] w-full", posVisuals.topBeamClass)}
      />

      <div className="relative z-10 flex flex-col gap-4 p-4">
        {/* Identidade do Jogador com Camisa Tática PES 6 */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <PlayerCardCrest
              shirtNumber={lot.shirtNumber}
              category={lot.positionCategory}
              isElite={rarity.isFoil}
              size="sm"
            />

            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  title={getTacticalRoleLabel(lot.primaryPosition)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-heading text-[11px] font-black uppercase tracking-wider",
                    posVisuals.badgeClass,
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn("size-1.5 rounded-full", posVisuals.dotClass)}
                  />
                  <span>{lot.primaryPosition}</span>
                </span>

                <span className="font-sans text-[11px] font-medium text-muted-foreground">
                  {getTacticalRoleLabel(lot.primaryPosition)}
                </span>

                {lot.secondaryPositions.map((secPos) => (
                  <span
                    key={secPos}
                    title={getTacticalRoleLabel(secPos)}
                    className="rounded-md border border-border/80 bg-background/80 px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase text-muted-foreground"
                  >
                    {secPos}
                  </span>
                ))}
              </div>

              <h2 className="break-words font-heading text-lg font-black uppercase leading-tight tracking-tight text-foreground sm:text-2xl sm:leading-none">
                {lot.playerName}
              </h2>

              <p className="font-sans text-xs text-muted-foreground">
                Origem:{" "}
                <strong className="font-semibold text-foreground">
                  {lot.sellerClubName}
                </strong>{" "}
                • {lot.bids.length}{" "}
                {lot.bids.length === 1
                  ? "lance registrado"
                  : "lances registrados"}
              </p>
            </div>
          </div>

          {/* OVR em branco AAA + selo de raridade (sem conflito com cor da posição) */}
          <div className="flex shrink-0 flex-col items-center rounded-xl border border-border/85 bg-background/95 px-3.5 py-2 tabular-nums">
            <span className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {rarity.isFoil && (
                <Sparkles
                  className={cn("size-2.5", posVisuals.jerseyAccentClass)}
                  aria-hidden="true"
                />
              )}
              <span>{rarity.label}</span>
            </span>
            <span className="mt-0.5 font-heading text-3xl font-black leading-none text-foreground">
              {lot.overall}
            </span>
          </div>
        </div>

        {/* Ficha Física / Biometria responsiva */}
        <dl className="grid grid-cols-2 gap-y-3 rounded-lg border border-border/80 bg-background/70 py-3 text-center sm:grid-cols-4 sm:gap-y-0 sm:divide-x sm:divide-border/70">
          <div className="px-2">
            <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Idade
            </dt>
            <dd className="mt-1 font-heading text-xs font-black text-foreground tabular-nums sm:text-sm">
              {lot.age}a
            </dd>
          </div>
          <div className="px-2">
            <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Altura
            </dt>
            <dd className="mt-1 font-heading text-xs font-black text-foreground tabular-nums sm:text-sm">
              {lot.heightCm}cm
            </dd>
          </div>
          <div className="px-2">
            <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Pé
            </dt>
            <dd className="mt-1 font-heading text-xs font-black uppercase text-foreground sm:text-sm">
              {lot.preferredFoot === "left" ? "Canhoto" : "Destro"}
            </dd>
          </div>
          <div className="px-2">
            <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              País
            </dt>
            <dd className="mt-1 inline-flex items-center justify-center gap-1 font-heading text-xs font-black uppercase text-foreground sm:text-sm">
              <Globe
                className="size-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              <span>{lot.nationalityCode}</span>
            </dd>
          </div>
        </dl>

        <Separator className="bg-border/70" />

        {/* Liderança & Valor Atual (monocromático de alto contraste — zero mistura com cor da posição) */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {winningBid ? (
            <div
              className={cn(
                "flex min-w-0 items-center gap-2.5 rounded-lg border px-3 py-2",
                leaderBannerTone.container,
              )}
            >
              {leaderBannerTone.icon}
              {leaderBannerTone.dot && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    leaderBannerTone.dot,
                  )}
                />
              )}
              <div className="min-w-0">
                <p
                  className={cn(
                    "font-heading text-[10px] font-bold uppercase tracking-widest",
                    leaderBannerTone.label,
                  )}
                >
                  {leaderBannerTone.title}
                </p>
                <p className="truncate font-heading text-xs font-bold text-foreground">
                  {winningBid.bidderClubName} ({winningBid.bidderManagerName}) •{" "}
                  <span className="font-sans font-normal text-muted-foreground">
                    {formatRelativeBidTime(winningBid.createdAtMs, nowMs)}
                  </span>
                </p>
              </div>
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-2.5 rounded-lg border border-border/80 bg-background/70 px-3 py-2">
              <ShieldCheck
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-foreground">
                  Sem lances ainda
                </p>
                <p className="font-sans text-xs text-muted-foreground">
                  Seja o primeiro a abrir disputa pelo valor inicial.
                </p>
              </div>
            </div>
          )}

          <div className="flex shrink-0 flex-col sm:items-end">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {winningBid ? "Lance Atual" : "Lance Inicial"}
            </span>
            <p className="font-heading text-2xl font-black tracking-tight text-foreground tabular-nums">
              {formatMarketCurrency(effectivePrice, currencySymbol)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
