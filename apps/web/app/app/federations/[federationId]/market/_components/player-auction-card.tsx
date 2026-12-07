"use client";

import { memo, useRef, useState, type PointerEvent } from "react";
import {
  AlertTriangle,
  Bookmark,
  Crown,
  Eye,
  Gavel,
  Globe,
  Loader2,
  Sparkles,
  Star,
  Tag,
} from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { AuctionCountdown } from "./auction-countdown";
import {
  computeMinNextBid,
  formatMarketCompactCurrency,
  getEffectiveLotPrice,
  getLotEffectiveStatus,
  getLotUserRelation,
  getPositionHighlightStats,
  getWinningBid,
  type AuctionUserRelation,
  type MarketAuctionLot,
  type MarketPolicy,
} from "./market-engine";
import { PlayerCardCrest } from "./player-card-crest";
import {
  getPlayerRarityTier,
  getPositionVisuals,
  getTacticalRoleLabel,
} from "./position-visuals";
import { SHIELD_CSS_CLIP_POLYGON } from "./wavy-border-geometry";
import { WavyCardFrame } from "./wavy-card-frame";

interface PlayerAuctionCardProps {
  lot: MarketAuctionLot;
  index: number;
  policy: MarketPolicy;
  userClubId: string | null;
  availableBudget: number;
  serverOffsetMs: number;
  serverNowMs: number;
  isWatched: boolean;
  isPendingBid: boolean;
  onToggleWatchlist: (lotId: string) => void;
  onOpenDetails: (lotId: string) => void;
  onLotExpired: () => void;
}

/**
 * Selos neutros de alto contraste sobre fundo escuro sólido:
 * comunicam o status da disputa SEM introduzir cores de outras posições
 * (evita misturar verde de meio-campo em cards de goleiro ou defensor).
 */
function getRelationBadge(
  relation: AuctionUserRelation,
  hasBids: boolean,
  isFinished: boolean,
) {
  if (isFinished) {
    return {
      label: "Encerrado",
      className: "border-border bg-background/95 text-muted-foreground",
      icon: null,
    };
  }

  switch (relation) {
    case "leading":
      return {
        label: "Você lidera",
        className: "border-foreground/30 bg-background/95 text-foreground",
        icon: (
          <Crown
            className="size-3 shrink-0 text-foreground"
            aria-hidden="true"
          />
        ),
      };
    case "outbid":
      return {
        label: "Superado",
        className: "border-tertiary/65 bg-background/95 text-foreground",
        icon: (
          <AlertTriangle
            className="size-3 shrink-0 text-tertiary"
            aria-hidden="true"
          />
        ),
      };
    case "selling":
      return {
        label: "Sua venda",
        className: "border-foreground/25 bg-background/95 text-foreground",
        icon: (
          <Tag
            className="size-3 shrink-0 text-foreground/80"
            aria-hidden="true"
          />
        ),
      };
    case "none":
      return hasBids
        ? {
            label: "Em disputa",
            className: "border-border/90 bg-background/95 text-foreground/90",
            icon: (
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-foreground/75"
              />
            ),
          }
        : {
            label: "Sem lances",
            className:
              "border-border/80 bg-background/90 text-muted-foreground",
            icon: null,
          };
  }
}

export const PlayerAuctionCard = memo(function PlayerAuctionCard({
  lot,
  index,
  policy,
  userClubId,
  availableBudget,
  serverOffsetMs,
  serverNowMs,
  isWatched,
  isPendingBid,
  onToggleWatchlist,
  onOpenDetails,
  onLotExpired,
}: PlayerAuctionCardProps) {
  const articleRef = useRef<HTMLElement | null>(null);
  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const rectRef = useRef<{ left: number; top: number } | null>(null);
  const [watchlistBounceTick, setWatchlistBounceTick] = useState(0);

  const posVisuals = getPositionVisuals(lot.positionCategory);
  const rarity = getPlayerRarityTier(lot.overall);
  const relation = getLotUserRelation(lot, userClubId);
  const effectiveStatus = getLotEffectiveStatus(lot, serverNowMs);
  const isFinished = effectiveStatus === "finished";
  const hasBids = lot.bids.length > 0;
  const winningBid = getWinningBid(lot);
  const displayedPrice = getEffectiveLotPrice(lot);
  const minNextBid = computeMinNextBid(lot, policy);
  const isAffordable =
    relation === "leading" ||
    relation === "selling" ||
    minNextBid <= availableBudget;

  // Detecta mudança real de preço sem efeito colateral em useEffect
  const [priceTracker, setPriceTracker] = useState({
    value: displayedPrice,
    tick: 0,
  });
  if (priceTracker.value !== displayedPrice) {
    setPriceTracker({ value: displayedPrice, tick: priceTracker.tick + 1 });
  }

  const highlightStats = getPositionHighlightStats(
    lot.positionCategory,
    lot.attributes,
  );
  const relationBadge = getRelationBadge(relation, hasBids, isFinished);

  // Cacheia rect UMA única vez no pointerenter (zero getBoundingClientRect durante mousemove!)
  const handlePointerEnter = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse" || !articleRef.current) return;
    const rect = articleRef.current.getBoundingClientRect();
    rectRef.current = { left: rect.left, top: rect.top };
  };

  const handlePointerLeave = () => {
    rectRef.current = null;
  };

  // Spotlight GPU puro via translate3d somente em mouse (zero layout query, zero re-render React)
  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse" || !spotlightRef.current) return;
    let cached = rectRef.current;
    if (!cached && articleRef.current) {
      const rect = articleRef.current.getBoundingClientRect();
      cached = { left: rect.left, top: rect.top };
      rectRef.current = cached;
    }
    if (!cached) return;
    const x = Math.round(event.clientX - cached.left - 140);
    const y = Math.round(event.clientY - cached.top - 140);
    spotlightRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  /**
   * Botão CTA instantâneo (75ms) mantendo polaridade escura em todos os estados:
   * nunca inverte fundo escuro -> branco no meio da transição e nunca exibe
   * borda default do navegador ao sair do hover ou clicar.
   */
  const ctaConfig = (() => {
    if (isFinished) {
      return {
        label: "Ver Resultado",
        className:
          "border-border/80 bg-background/80 text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
        icon: <Eye className="size-3.5" aria-hidden="true" />,
      };
    }
    if (relation === "outbid") {
      return {
        label: "Cobrir Lance",
        className:
          "border-tertiary/70 bg-tertiary/16 text-foreground hover:border-tertiary hover:bg-tertiary/28 hover:shadow-[inset_0_1px_0_color-mix(in_srgb,var(--foreground)_20%,transparent)]",
        icon: (
          <Gavel
            className="size-3.5 text-tertiary transition-transform duration-75 motion-safe:group-hover/cta:-rotate-12"
            aria-hidden="true"
          />
        ),
      };
    }
    if (relation === "leading") {
      return {
        label: "Acompanhar Disputa",
        className: cn(
          "border-border bg-background/85 text-foreground hover:bg-card",
          posVisuals.ctaHoverBorderClass,
        ),
        icon: <Crown className="size-3.5" aria-hidden="true" />,
      };
    }
    if (relation === "selling") {
      return {
        label: "Acompanhar Venda",
        className: cn(
          "border-border bg-background/85 text-foreground/90 hover:bg-card hover:text-foreground",
          posVisuals.ctaHoverBorderClass,
        ),
        icon: <Eye className="size-3.5" aria-hidden="true" />,
      };
    }
    return {
      label: hasBids ? "Dar Lance" : "Abrir Lances",
      className: cn(
        "border-foreground/20 bg-background/92 text-foreground hover:bg-card hover:shadow-[inset_0_1px_0_color-mix(in_srgb,var(--foreground)_18%,transparent)]",
        posVisuals.ctaHoverBorderClass,
      ),
      icon: (
        <Gavel
          className={cn(
            "size-3.5 transition-transform duration-75 motion-safe:group-hover/cta:-rotate-12",
            posVisuals.jerseyAccentClass,
          )}
          aria-hidden="true"
        />
      ),
    };
  })();

  const staggerDelayMs = Math.min(index, 6) * 16;

  return (
    /* Entrada rápida 100% CSS GPU (zero rAF JS do Framer Motion nos 12 cards) */
    <div
      data-shield-card=""
      data-in-view="true"
      style={{ animationDelay: `${staggerDelayMs}ms` }}
      className="market-card-enter mx-auto flex h-full w-full max-w-[380px] flex-col [contain:layout_style]"
    >
      <article
        ref={articleRef}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onPointerMove={handlePointerMove}
        onWheel={handlePointerLeave}
        aria-label={`Leilão de ${lot.playerName}, ${getTacticalRoleLabel(lot.primaryPosition)}, overall ${lot.overall}`}
        className="group relative flex flex-1 flex-col"
      >
        {/* Moldura Escudo Ampla + Raios Ondulados Trançados em 1 camada GPU */}
        <WavyCardFrame
          category={lot.positionCategory}
          isElite={rarity.isFoil}
        />

        {/* Superfície recortada via CSS clip-path: polygon() nativo na GPU */}
        <div
          style={{ clipPath: SHIELD_CSS_CLIP_POLYGON }}
          className="relative flex flex-1 flex-col overflow-hidden bg-bento-card"
        >
          {/* Spotlight GPU via translate3d somente no hover (zero layout query) */}
          <div
            ref={spotlightRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 z-10 h-[280px] w-[280px] rounded-full opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-hover:will-change-transform motion-reduce:hidden"
            style={{
              transform: "translate3d(-140px, -140px, 0)",
              background: `radial-gradient(circle, color-mix(in srgb, ${posVisuals.cssVar} 16%, transparent) 0%, transparent 65%)`,
            }}
          />

          {/* Efeito laminado holográfico diagonal (dispara no hover na GPU) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          >
            <div className="absolute -inset-y-8 left-0 w-1/3 bg-linear-to-r from-transparent via-foreground/15 to-transparent opacity-0 group-hover:will-change-transform motion-safe:group-hover:animate-[auction-foil-sheen_0.75s_ease-out_1]" />
          </div>

          {/* Palco Hero: iluminação de estádio + grade tática + gradiente fundidos em 1 único fundo */}
          <div
            className="relative overflow-hidden border-b border-border/75 bg-bento-card px-5 pb-4 pt-11"
            style={{
              backgroundImage: `radial-gradient(circle at 80% 20%, color-mix(in srgb, ${posVisuals.cssVar} 10%, transparent) 0%, transparent 56%), linear-gradient(to right, color-mix(in srgb, var(--foreground) 5%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--foreground) 5%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--card) 90%, transparent), var(--bento-card))`,
              backgroundSize: "100% 100%, 24px 24px, 24px 24px, 100% 100%",
            }}
          >
            {/* Marca d'água discreta da posição no canto */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-2 bottom-1 font-heading text-6xl font-black italic leading-none tracking-tighter text-foreground/[0.035] select-none"
            >
              {lot.primaryPosition}
            </span>

            {/* Barra superior: Status da Disputa + Favorito estável */}
            <div className="relative z-20 mb-3 flex items-center justify-between gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider",
                  relationBadge.className,
                )}
              >
                {relationBadge.icon}
                <span>{relationBadge.label}</span>
              </span>

              <button
                type="button"
                aria-pressed={isWatched}
                aria-label={
                  isWatched
                    ? `Remover ${lot.playerName} da Lista de Observação`
                    : `Adicionar ${lot.playerName} à Lista de Observação`
                }
                onClick={() => {
                  setWatchlistBounceTick((prev) => prev + 1);
                  onToggleWatchlist(lot.id);
                }}
                className={cn(
                  "inline-flex size-7 cursor-pointer items-center justify-center rounded-md border outline-none transition-colors duration-75 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isWatched
                    ? "border-foreground/55 bg-foreground text-background"
                    : "border-border/80 bg-background/90 text-muted-foreground hover:border-foreground/45 hover:text-foreground",
                )}
              >
                <span
                  key={watchlistBounceTick}
                  className={cn(
                    "inline-flex items-center justify-center",
                    watchlistBounceTick > 0 && "market-pop-scale",
                  )}
                >
                  <Bookmark
                    className="size-3.5"
                    fill={isWatched ? "currentColor" : "none"}
                    aria-hidden="true"
                  />
                </span>
              </button>
            </div>

            {/* Núcleo Visual: OVR + Posição à esquerda | Camisa Tática PES 6 à direita */}
            <div className="relative z-20 flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col items-start gap-2">
                {/* Bloco OVR + Raridade (branco puro 19:1 AAA) */}
                <div className="flex items-end gap-2 tabular-nums">
                  <span className="font-heading text-4xl font-black leading-none tracking-tighter text-foreground">
                    {lot.overall}
                  </span>
                  <div className="mb-0.5 flex flex-col">
                    <span className="inline-flex items-center gap-1 font-heading text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                      {rarity.isFoil && (
                        <Sparkles
                          className={cn(
                            "size-2.5",
                            posVisuals.jerseyAccentClass,
                          )}
                          aria-hidden="true"
                        />
                      )}
                      <span>{rarity.label}</span>
                    </span>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">
                      OVR
                    </span>
                  </div>
                </div>

                {/* Pílula de Posição Principal + Secundárias (contraste WCAG AA+ sobre #0d0e12) */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    title={getTacticalRoleLabel(lot.primaryPosition)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-heading text-[11px] font-black uppercase tracking-wider",
                      posVisuals.badgeClass,
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-1.5 rounded-full",
                        posVisuals.dotClass,
                      )}
                    />
                    <span>{lot.primaryPosition}</span>
                  </span>

                  {lot.secondaryPositions.slice(0, 2).map((secPos) => (
                    <span
                      key={secPos}
                      title={getTacticalRoleLabel(secPos)}
                      className="rounded-md border border-border/80 bg-background/85 px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase text-muted-foreground"
                    >
                      {secPos}
                    </span>
                  ))}
                </div>
              </div>

              {/* Camisa Tática PES 6 com leve destaque no hover */}
              <div className="transition-transform duration-150 motion-safe:group-hover:scale-[1.03]">
                <PlayerCardCrest
                  shirtNumber={lot.shirtNumber}
                  category={lot.positionCategory}
                  isElite={rarity.isFoil}
                />
              </div>
            </div>

            {/* Nome do Atleta + Bio (HTML semântico válido: <button> dentro de <h3>) */}
            <div className="relative z-20 mt-3 border-t border-border/60 pt-3">
              <h3 className="font-heading text-base font-black uppercase tracking-tight text-foreground">
                <button
                  type="button"
                  onClick={() => onOpenDetails(lot.id)}
                  className="block max-w-full cursor-pointer truncate rounded text-left outline-none transition-opacity duration-75 hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {lot.playerName}
                </button>
              </h3>

              <div className="mt-1 flex items-center justify-between gap-2 font-sans text-[11px] text-muted-foreground">
                <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span className="inline-flex items-center gap-1 text-foreground/85">
                    <Globe
                      className="size-3 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>{lot.nationalityCode}</span>
                  </span>
                  <span aria-hidden="true">•</span>
                  <span className="tabular-nums">{lot.age}a</span>
                  <span aria-hidden="true">•</span>
                  <span>
                    {lot.preferredFoot === "left" ? "Canhoto" : "Destro"}
                  </span>
                </div>

                {lot.specialSkills.length > 0 && (
                  <span
                    title={`${lot.specialSkills.length} estrelas especiais PES 6`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-border/80 bg-background/85 px-1.5 py-0.5 font-heading text-[10px] font-bold text-foreground tabular-nums"
                  >
                    <Star
                      className={cn("size-2.5", posVisuals.jerseyAccentClass)}
                      fill="currentColor"
                      aria-hidden="true"
                    />
                    <span>{lot.specialSkills.length}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Corpo do Card: padding confortável dentro da área útil ampla do escudo */}
          <div className="relative z-20 flex flex-1 flex-col justify-between gap-3.5 px-5 pb-10 pt-4">
            {/* 3 Atributos-chave do PES 6: números brancos AAA (19:1) + barra na cor da posição */}
            <div className="grid grid-cols-3 gap-2 text-center">
              {highlightStats.map((stat) => {
                const ratio = Math.max(0.08, Math.min(1, stat.value / 99));
                return (
                  <div
                    key={stat.key}
                    title={`${stat.label}: ${stat.value}`}
                    className="rounded-lg border border-border/75 bg-background/75 px-2 py-2"
                  >
                    <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      {stat.shortLabel}
                    </p>
                    <p className="mt-0.5 font-heading text-lg font-black leading-none text-foreground tabular-nums">
                      {stat.value}
                    </p>
                    <div
                      aria-hidden="true"
                      className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted/90"
                    >
                      <div
                        style={{ transform: `scaleX(${ratio})` }}
                        className={cn(
                          "h-full w-full origin-left rounded-full opacity-90",
                          posVisuals.statBarClass,
                        )}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bloco Financeiro & Tempo Restante */}
            <div className="space-y-2 rounded-xl border border-border/80 bg-background/75 p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  {hasBids ? "Lance Atual" : "Lance Inicial"}
                </span>
                <span
                  key={priceTracker.tick}
                  className={cn(
                    "font-heading text-lg font-black text-foreground tabular-nums",
                    priceTracker.tick > 0 && "market-price-tick",
                  )}
                >
                  {formatMarketCompactCurrency(
                    displayedPrice,
                    policy.currencySymbol,
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border/65 pt-2 text-[11px]">
                <span className="truncate text-muted-foreground">
                  {winningBid ? (
                    <>
                      Líder:{" "}
                      <strong className="font-semibold text-foreground">
                        {winningBid.isCurrentUser
                          ? "Você"
                          : winningBid.bidderClubName}
                      </strong>
                    </>
                  ) : (
                    <span className="truncate">{lot.sellerClubName}</span>
                  )}
                </span>

                <AuctionCountdown
                  endsAtMs={lot.endsAtMs}
                  serverOffsetMs={serverOffsetMs}
                  urgentThresholdSec={lot.antiSnipingWindowSec}
                  showIcon
                  onExpired={onLotExpired}
                  className="shrink-0 text-xs"
                />
              </div>

              {!isFinished && !isAffordable && (
                <p className="border-t border-border/65 pt-1.5 font-sans text-[10px] font-medium text-muted-foreground">
                  Mín. próximo lance (
                  <span className="tabular-nums text-foreground">
                    {formatMarketCompactCurrency(
                      minNextBid,
                      policy.currencySymbol,
                    )}
                  </span>
                  ) acima do seu saldo livre.
                </p>
              )}
            </div>

            {/* Botão CTA instantâneo (75ms), enquadrado na base do escudo sem cortes */}
            <div className="px-1.5">
              <button
                type="button"
                disabled={isPendingBid}
                aria-busy={isPendingBid || undefined}
                onClick={() => onOpenDetails(lot.id)}
                className={cn(
                  "group/cta inline-flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 font-heading text-xs font-black uppercase tracking-widest outline-none transition-[background-color,border-color,color,box-shadow] duration-75 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
                  ctaConfig.className,
                )}
              >
                {isPendingBid ? (
                  <>
                    <Loader2
                      className="size-3.5 motion-safe:animate-spin"
                      aria-hidden="true"
                    />
                    <span>Confirmando...</span>
                  </>
                ) : (
                  <>
                    {ctaConfig.icon}
                    <span>{ctaConfig.label}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
});
