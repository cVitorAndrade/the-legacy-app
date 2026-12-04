"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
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
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@repo/ui/components/ui/button";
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
      className: "border-border bg-background/90 text-muted-foreground",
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
            className="size-3 shrink-0 text-tertiary motion-safe:animate-pulse"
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
            className: "border-border/90 bg-background/90 text-foreground/90",
            icon: (
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-foreground/75 motion-safe:animate-pulse"
              />
            ),
          }
        : {
            label: "Sem lances",
            className:
              "border-border/80 bg-background/85 text-muted-foreground",
            icon: null,
          };
  }
}

export function PlayerAuctionCard({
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
  const shouldReduceMotion = useReducedMotion();
  const articleRef = useRef<HTMLElement | null>(null);
  const spotlightRef = useRef<HTMLDivElement | null>(null);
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

  // Anima o preço somente quando ele mudar após a montagem inicial (novo lance)
  const initialPriceRef = useRef(displayedPrice);
  const [pricePulseKey, setPricePulseKey] = useState(0);

  useEffect(() => {
    if (displayedPrice !== initialPriceRef.current) {
      initialPriceRef.current = displayedPrice;
      setPricePulseKey((prev) => prev + 1);
    }
  }, [displayedPrice]);

  const highlightStats = getPositionHighlightStats(
    lot.positionCategory,
    lot.attributes,
  );
  const relationBadge = getRelationBadge(relation, hasBids, isFinished);

  // Spotlight GPU puro via translate3d somente em mouse (sem repaint de gradiente nem re-render React)
  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (
      event.pointerType !== "mouse" ||
      shouldReduceMotion ||
      !articleRef.current ||
      !spotlightRef.current
    ) {
      return;
    }
    const rect = articleRef.current.getBoundingClientRect();
    const x = Math.round(event.clientX - rect.left - 140);
    const y = Math.round(event.clientY - rect.top - 140);
    spotlightRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  // Botões CTA em platina/obsidiana: contraste AAA (19.1:1) em todas as posições sem conflito cromático
  const ctaConfig = (() => {
    if (isFinished) {
      return {
        label: "Ver Resultado",
        className:
          "border-border/80 bg-background/80 text-muted-foreground hover:border-border hover:text-foreground",
        icon: <Eye className="size-3.5" aria-hidden="true" />,
      };
    }
    if (relation === "outbid") {
      return {
        label: "Cobrir Lance",
        className:
          "border-foreground bg-foreground text-background shadow-[0_0_20px_color-mix(in_srgb,var(--foreground)_22%,transparent)] hover:bg-foreground/90 hover:text-background",
        icon: (
          <Gavel
            className="size-3.5 transition-transform duration-200 motion-safe:group-hover/cta:-rotate-12"
            aria-hidden="true"
          />
        ),
      };
    }
    if (relation === "leading") {
      return {
        label: "Acompanhar Disputa",
        className:
          "border-foreground/25 bg-background/90 text-foreground hover:border-foreground/60 hover:bg-card hover:text-foreground",
        icon: <Crown className="size-3.5" aria-hidden="true" />,
      };
    }
    if (relation === "selling") {
      return {
        label: "Acompanhar Venda",
        className:
          "border-foreground/20 bg-background/85 text-foreground/90 hover:border-foreground/50 hover:bg-card hover:text-foreground",
        icon: <Eye className="size-3.5" aria-hidden="true" />,
      };
    }
    return {
      label: hasBids ? "Dar Lance" : "Abrir Lances",
      className:
        "border-foreground/25 bg-card text-foreground hover:border-foreground hover:bg-foreground hover:text-background",
      icon: (
        <Gavel
          className="size-3.5 transition-transform duration-200 motion-safe:group-hover/cta:-rotate-12"
          aria-hidden="true"
        />
      ),
    };
  })();

  const staggerDelay = shouldReduceMotion ? 0 : Math.min(index, 8) * 0.045;

  return (
    /* Wrapper motion dedicado apenas à entrada escalonada (evita delay no hover-out) */
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 16, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={
        shouldReduceMotion
          ? { duration: 0 }
          : {
              duration: 0.3,
              delay: staggerDelay,
              ease: [0.22, 1, 0.36, 1],
            }
      }
      className="flex h-full flex-col"
    >
      <article
        ref={articleRef}
        onPointerMove={handlePointerMove}
        aria-label={`Leilão de ${lot.playerName}, ${getTacticalRoleLabel(lot.primaryPosition)}, overall ${lot.overall}`}
        className={cn(
          "group relative flex flex-1 flex-col overflow-hidden rounded-2xl border border-border/90 bg-bento-card ring-1 ring-inset ring-white/5 transition-[transform,border-color,box-shadow] duration-300 ease-out motion-safe:hover:-translate-y-1",
          posVisuals.cardHoverBorderClass,
          posVisuals.cardHoverGlowClass,
        )}
      >
        {/* Spotlight GPU via translate3d na cor exclusiva da posição */}
        {!shouldReduceMotion && (
          <div
            ref={spotlightRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 z-10 h-[280px] w-[280px] rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100 will-change-transform"
            style={{
              transform: "translate3d(-140px, -140px, 0)",
              background: `radial-gradient(circle, color-mix(in srgb, ${posVisuals.cssVar} 15%, transparent) 0%, transparent 65%)`,
            }}
          />
        )}

        {/* Brilho holográfico diagonal (foil sheen) no hover — e cintilação sutil em cartas Elite */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        >
          <div
            className={cn(
              "absolute -inset-y-8 left-0 w-1/3 -translate-x-[160%] -skew-x-22 bg-linear-to-r from-transparent via-white/14 to-transparent opacity-0",
              rarity.isFoil
                ? "motion-safe:animate-[auction-elite-glint_6.5s_ease-in-out_infinite] motion-safe:group-hover:animate-[auction-foil-sheen_0.95s_ease-out_1]"
                : "motion-safe:group-hover:animate-[auction-foil-sheen_0.95s_ease-out_1]",
            )}
          />
        </div>

        {/* Feixe especular superior luminoso na cor única da posição */}
        <div
          aria-hidden="true"
          className={cn(
            "relative z-20 h-[2px] w-full shrink-0 opacity-85 transition-opacity duration-300 group-hover:opacity-100",
            posVisuals.topBeamClass,
          )}
        />

        {/* Palco Hero da Carta Colecionável */}
        <div className="relative overflow-hidden border-b border-border/75 bg-linear-to-b from-card/90 via-bento-card to-bento-card px-4 pb-4 pt-3.5">
          {/* Iluminação de estádio sutil na cor exclusiva da posição */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              backgroundImage: `radial-gradient(circle at 80% 18%, color-mix(in srgb, ${posVisuals.cssVar} 22%, transparent) 0%, transparent 56%)`,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                "linear-gradient(to right, var(--foreground) 1px, transparent 1px), linear-gradient(to bottom, var(--foreground) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />

          {/* Marca d'água discreta da posição no canto */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-1 bottom-1 font-heading text-6xl font-black italic leading-none tracking-tighter text-foreground/[0.035] select-none"
          >
            {lot.primaryPosition}
          </span>

          {/* Barra superior: Status da Disputa + Favorito animado apenas no clique */}
          <div className="relative z-20 mb-3 flex items-center justify-between gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm",
                relationBadge.className,
              )}
            >
              {relationBadge.icon}
              <span>{relationBadge.label}</span>
            </span>

            <motion.button
              key={watchlistBounceTick}
              type="button"
              initial={false}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.86 }}
              animate={
                watchlistBounceTick > 0 && !shouldReduceMotion
                  ? { scale: [1, 1.24, 0.95, 1] }
                  : { scale: 1 }
              }
              transition={
                shouldReduceMotion ? { duration: 0 } : { duration: 0.28 }
              }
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
                "inline-flex size-7 cursor-pointer items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isWatched
                  ? "border-foreground/55 bg-foreground text-background"
                  : "border-border/80 bg-background/85 text-muted-foreground hover:border-foreground/45 hover:text-foreground",
              )}
            >
              <Bookmark
                className="size-3.5"
                fill={isWatched ? "currentColor" : "none"}
                aria-hidden="true"
              />
            </motion.button>
          </div>

          {/* Núcleo Visual Estilo Carta PES 6: OVR + Posição à esquerda | Camisa Tática à direita */}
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
                    "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-heading text-[11px] font-black uppercase tracking-wider shadow-sm",
                    posVisuals.badgeClass,
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn("size-1.5 rounded-full", posVisuals.dotClass)}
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

            {/* Camisa Tática PES 6 decorativa com flutuação suave no hover */}
            <div className="transition-transform duration-300 motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:scale-105">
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
                className="block max-w-full cursor-pointer truncate rounded text-left transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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

        {/* Corpo do Card: 3 Atributos PES 6 com micro-barras animadas na cor do setor + Finanças + CTA */}
        <div className="relative z-20 flex flex-1 flex-col justify-between gap-3.5 p-4">
          {/* 3 Atributos-chave do PES 6: números brancos AAA (19:1) + barra na cor da posição */}
          <div className="grid grid-cols-3 gap-2 text-center">
            {highlightStats.map((stat, statIndex) => (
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
                  <motion.div
                    initial={shouldReduceMotion ? false : { scaleX: 0 }}
                    animate={{
                      scaleX: Math.max(0.08, Math.min(1, stat.value / 99)),
                    }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : {
                            duration: 0.45,
                            delay: staggerDelay + statIndex * 0.05,
                            ease: [0.22, 1, 0.36, 1],
                          }
                    }
                    className={cn(
                      "h-full w-full origin-left rounded-full opacity-90",
                      posVisuals.statBarClass,
                    )}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Bloco Financeiro & Tempo Restante (contraste máximo sem interferir na cor do setor) */}
          <div className="space-y-2 rounded-xl border border-border/80 bg-background/75 p-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                {hasBids ? "Lance Atual" : "Lance Inicial"}
              </span>
              <motion.span
                key={pricePulseKey}
                initial={
                  pricePulseKey === 0 || shouldReduceMotion
                    ? false
                    : { opacity: 0.35, y: -4 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className="font-heading text-lg font-black text-foreground tabular-nums"
              >
                {formatMarketCompactCurrency(
                  displayedPrice,
                  policy.currencySymbol,
                )}
              </motion.span>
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

          {/* Ação Principal Tátil em Platina/Obsidiana */}
          <Button
            type="button"
            variant="outline"
            disabled={isPendingBid}
            onClick={() => onOpenDetails(lot.id)}
            className={cn(
              "group/cta h-9 w-full cursor-pointer gap-2 border font-heading text-xs font-black uppercase tracking-widest transition-[background-color,border-color,color,box-shadow] duration-200",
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
          </Button>
        </div>
      </article>
    </motion.div>
  );
}
