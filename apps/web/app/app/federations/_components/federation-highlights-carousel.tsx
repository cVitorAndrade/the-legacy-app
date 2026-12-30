"use client";

import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  Megaphone,
  Pause,
  Play,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import type {
  FederationBanner,
  FederationBannerAccent,
  FederationBannerAction,
  FederationBannerBadgeKind,
} from "../../../../types/federation-catalog";
import type { FederationFilterState } from "./federation-catalog-utils";
import { getSafeImageUrl } from "./federation-types";
import { useAutoplayCarousel } from "./use-autoplay-carousel";

interface BannerAccentConfig {
  topLaserBar: string;
  cornerGlow: string;
  badgeClass: string;
  primaryCtaClass: string;
  progressTrackActiveClass: string;
  progressFillClass: string;
  statBorderClass: string;
  statAccentText: string;
}

const BANNER_ACCENT_CONFIG: Record<FederationBannerAccent, BannerAccentConfig> =
  {
    primary: {
      topLaserBar: "bg-linear-to-r from-primary via-primary/70 to-transparent",
      cornerGlow: "bg-primary/15",
      badgeClass: "border-primary/40 bg-primary/15 text-primary",
      primaryCtaClass:
        "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground shadow-[0_0_20px_color-mix(in_srgb,var(--primary)_26%,transparent)]",
      progressTrackActiveClass: "bg-primary/35",
      progressFillClass: "bg-primary shadow-[0_0_8px_var(--primary)]",
      statBorderClass: "border-primary/25",
      statAccentText: "text-primary",
    },
    secondary: {
      topLaserBar:
        "bg-linear-to-r from-secondary via-secondary/70 to-transparent",
      cornerGlow: "bg-secondary/15",
      badgeClass: "border-secondary/40 bg-secondary/15 text-secondary",
      primaryCtaClass:
        "bg-secondary text-secondary-foreground hover:bg-secondary/90 hover:text-secondary-foreground shadow-[0_0_20px_color-mix(in_srgb,var(--secondary)_26%,transparent)]",
      progressTrackActiveClass: "bg-secondary/35",
      progressFillClass: "bg-secondary shadow-[0_0_8px_var(--secondary)]",
      statBorderClass: "border-secondary/25",
      statAccentText: "text-secondary",
    },
    quaternary: {
      topLaserBar:
        "bg-linear-to-r from-quaternary via-quaternary/70 to-transparent",
      cornerGlow: "bg-quaternary/15",
      badgeClass: "border-quaternary/40 bg-quaternary/15 text-quaternary",
      primaryCtaClass:
        "bg-quaternary text-quaternary-foreground hover:bg-quaternary/90 hover:text-quaternary-foreground shadow-[0_0_20px_color-mix(in_srgb,var(--quaternary)_24%,transparent)]",
      progressTrackActiveClass: "bg-quaternary/35",
      progressFillClass: "bg-quaternary shadow-[0_0_8px_var(--quaternary)]",
      statBorderClass: "border-quaternary/25",
      statAccentText: "text-quaternary",
    },
    tertiary: {
      topLaserBar:
        "bg-linear-to-r from-tertiary via-tertiary/70 to-transparent",
      cornerGlow: "bg-tertiary/15",
      badgeClass: "border-tertiary/40 bg-tertiary/15 text-tertiary",
      primaryCtaClass:
        "bg-tertiary text-tertiary-foreground hover:bg-tertiary/90 hover:text-tertiary-foreground shadow-[0_0_20px_color-mix(in_srgb,var(--tertiary)_24%,transparent)]",
      progressTrackActiveClass: "bg-tertiary/35",
      progressFillClass: "bg-tertiary shadow-[0_0_8px_var(--tertiary)]",
      statBorderClass: "border-tertiary/25",
      statAccentText: "text-tertiary",
    },
  };

function renderBadgeIcon(kind: FederationBannerBadgeKind) {
  switch (kind) {
    case "live":
      return (
        <span
          aria-hidden="true"
          className="size-1.5 rounded-full bg-current motion-safe:animate-pulse"
        />
      );
    case "event":
      return <Flame className="size-3 shrink-0" aria-hidden="true" />;
    case "highlight":
      return <Trophy className="size-3 shrink-0" aria-hidden="true" />;
    case "announcement":
      return <Megaphone className="size-3 shrink-0" aria-hidden="true" />;
  }
}

export interface FederationHighlightsCarouselProps {
  banners: FederationBanner[];
  autoplayIntervalMs?: number;
  onSelectFederation?: (federationId: string) => void;
  onApplyFilter?: (filters: Partial<FederationFilterState>) => void;
}

export function FederationHighlightsCarousel({
  banners,
  autoplayIntervalMs = 6000,
  onSelectFederation,
  onApplyFilter,
}: FederationHighlightsCarouselProps) {
  const {
    activeIndex,
    cycleKey,
    intervalMs,
    isPaused,
    isUserPaused,
    prefersReducedMotion,
    manualAnnouncementIndex,
    goTo,
    goNext,
    goPrev,
    togglePause,
    containerProps,
  } = useAutoplayCarousel({
    total: banners.length,
    intervalMs: autoplayIntervalMs,
  });

  if (banners.length === 0) {
    return null;
  }

  const activeBanner = banners[activeIndex] ?? banners[0]!;
  const activeAccent = BANNER_ACCENT_CONFIG[activeBanner.accent];
  const announcedBanner =
    manualAnnouncementIndex !== null
      ? (banners[manualAnnouncementIndex] ?? null)
      : null;

  const renderActionButton = (
    action: FederationBannerAction,
    variant: "primary" | "secondary",
    accentConfig: BannerAccentConfig,
  ) => {
    const baseClasses =
      variant === "primary"
        ? cn(
            "h-9 cursor-pointer gap-2 rounded-md px-4 font-heading text-xs font-bold uppercase tracking-widest transition-colors motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card",
            accentConfig.primaryCtaClass,
          )
        : "h-9 cursor-pointer gap-2 rounded-md border-border/80 bg-background/60 px-3.5 font-heading text-xs font-bold uppercase tracking-widest text-foreground/90 hover:border-foreground/30 hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card";

    if (action.type === "link") {
      return (
        <Button
          asChild
          variant={variant === "primary" ? "default" : "outline"}
          className={baseClasses}
        >
          <Link href={action.href}>
            <span>{action.label}</span>
            {variant === "primary" && (
              <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
            )}
          </Link>
        </Button>
      );
    }

    const handleClick = () => {
      if (action.type === "federation") {
        onSelectFederation?.(action.federationId);
      } else if (action.type === "filter") {
        onApplyFilter?.(action.filters);
      }
    };

    return (
      <Button
        type="button"
        variant={variant === "primary" ? "default" : "outline"}
        onClick={handleClick}
        className={baseClasses}
      >
        <span>{action.label}</span>
        {variant === "primary" && (
          <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
        )}
      </Button>
    );
  };

  return (
    <section
      aria-roledescription="carrossel"
      aria-label="Destaques, eventos e anúncios das federações"
      className="relative overflow-hidden rounded-lg border border-border/70 bg-bento-card shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      {...containerProps}
    >
      {/* Top laser accent bar synchronized with active slide */}
      <div
        aria-hidden="true"
        className={cn(
          "h-0.5 w-full transition-colors motion-reduce:transition-none duration-300",
          activeAccent.topLaserBar,
        )}
      />

      {/* Permanently mounted live region updated only on manual navigation */}
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {announcedBanner && manualAnnouncementIndex !== null
          ? `Destaque ${manualAnnouncementIndex + 1} de ${banners.length}: ${announcedBanner.title}`
          : ""}
      </p>

      {/* Slides viewport */}
      <div className="overflow-hidden">
        <div
          className="flex transition-transform duration-500 ease-out motion-reduce:transition-none"
          style={{ transform: `translate3d(-${activeIndex * 100}%, 0, 0)` }}
        >
          {banners.map((banner, index) => {
            const isActive = index === activeIndex;
            const accent = BANNER_ACCENT_CONFIG[banner.accent];
            const safeCoverUrl = getSafeImageUrl(banner.coverImage);
            const hasStats = banner.stats.length > 0;

            return (
              <article
                key={banner.id}
                data-carousel-slide="true"
                role="group"
                aria-roledescription="destaque"
                aria-label={`${index + 1} de ${banners.length}: ${banner.title}`}
                aria-hidden={!isActive}
                inert={!isActive}
                className="relative w-full shrink-0 overflow-hidden"
              >
                {/* Cover image backdrop */}
                {safeCoverUrl && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-20 grayscale-30"
                    style={{ backgroundImage: `url("${safeCoverUrl}")` }}
                  />
                )}

                {/* Subtle tactical grid overlay */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_srgb,var(--border)_45%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_srgb,var(--border)_45%,transparent)_1px,transparent_1px)] bg-size-[24px_24px] opacity-35"
                />

                {/* Contrast scrim */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-linear-to-r from-bento-card via-bento-card/90 to-bento-card/55"
                />

                {/* Ambient corner glow */}
                <div
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute -right-12 -top-12 size-56 rounded-full blur-3xl opacity-75",
                    accent.cornerGlow,
                  )}
                />

                <div className="relative z-10 grid grid-cols-1 items-center gap-6 px-5 py-6 sm:px-7 sm:py-7 lg:grid-cols-12 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-12">
                  {/* Left narrative + CTA column */}
                  <div
                    className={cn(
                      "flex flex-col",
                      hasStats
                        ? "lg:col-span-7 xl:col-span-8 lg:group-data-[state=expanded]/sidebar-wrapper:col-span-1 xl:group-data-[state=expanded]/sidebar-wrapper:col-span-8"
                        : "col-span-full",
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest backdrop-blur-sm",
                          accent.badgeClass,
                        )}
                      >
                        {renderBadgeIcon(banner.badgeKind)}
                        <span>{banner.badgeLabel}</span>
                      </span>

                      <span className="font-heading text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        {banner.eyebrow}
                      </span>
                    </div>

                    <h2 className="mt-3 font-heading text-2xl font-black uppercase leading-[1.08] tracking-tight text-foreground sm:text-3xl">
                      {banner.title}
                    </h2>

                    <p className="mt-2.5 max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      {banner.description}
                    </p>

                    {/* Compact inline stats on smaller screens */}
                    {hasStats && (
                      <dl className="mt-4 flex flex-wrap gap-2 lg:hidden lg:group-data-[state=expanded]/sidebar-wrapper:flex xl:group-data-[state=expanded]/sidebar-wrapper:hidden">
                        {banner.stats.map((stat) => (
                          <div
                            key={stat.label}
                            className="inline-flex items-baseline gap-1.5 rounded-sm border border-border/70 bg-background/70 px-2.5 py-1 tabular-nums"
                          >
                            <dt className="font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              {stat.label}:
                            </dt>
                            <dd className="font-heading text-xs font-black text-foreground">
                              {stat.value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}

                    <div className="mt-5 flex flex-wrap items-center gap-2.5">
                      {renderActionButton(
                        banner.primaryAction,
                        "primary",
                        accent,
                      )}
                      {banner.secondaryAction &&
                        renderActionButton(
                          banner.secondaryAction,
                          "secondary",
                          accent,
                        )}
                    </div>
                  </div>

                  {/* Right tactical telemetry HUD panel (desktop) */}
                  {hasStats && (
                    <div
                      className={cn(
                        "hidden flex-col gap-3 rounded-md border bg-background/75 p-4 backdrop-blur-sm lg:col-span-5 lg:flex xl:col-span-4 lg:group-data-[state=expanded]/sidebar-wrapper:hidden xl:group-data-[state=expanded]/sidebar-wrapper:flex",
                        accent.statBorderClass,
                      )}
                    >
                      <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest",
                            accent.statAccentText,
                          )}
                        >
                          <Sparkles
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Radar do Evento</span>
                        </span>
                        <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums">
                          #{String(index + 1).padStart(2, "0")}
                        </span>
                      </div>

                      <dl className="grid grid-cols-1 gap-2.5">
                        {banner.stats.map((stat) => (
                          <div
                            key={stat.label}
                            className="flex items-center justify-between gap-3 rounded-sm border border-border/50 bg-card/55 px-3 py-2 tabular-nums"
                          >
                            <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                              {stat.label}
                            </dt>
                            <dd className="font-heading text-xs font-black uppercase tracking-wide text-foreground">
                              {stat.value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Carousel bottom bar: progress pills + playback & step controls */}
      {banners.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 bg-card/45 px-5 py-2.5 sm:px-7">
          <div
            role="group"
            aria-label="Selecionar destaque"
            className="flex min-w-0 flex-1 items-center gap-2"
          >
            {banners.map((banner, index) => {
              const isActive = index === activeIndex;
              const indicatorAccent = BANNER_ACCENT_CONFIG[banner.accent];
              const showStaticActiveFill = prefersReducedMotion || isUserPaused;

              return (
                <button
                  key={banner.id}
                  type="button"
                  onClick={() => goTo(index)}
                  aria-label={`Ir para destaque ${index + 1} de ${banners.length}: ${banner.title}`}
                  aria-current={isActive ? "true" : undefined}
                  className="group/pill flex max-w-20 flex-1 cursor-pointer items-center rounded-sm py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
                >
                  <span
                    className={cn(
                      "relative h-1.5 w-full overflow-hidden rounded-full transition-colors",
                      isActive
                        ? indicatorAccent.progressTrackActiveClass
                        : "bg-muted group-hover/pill:bg-muted-foreground/35",
                    )}
                  >
                    {isActive &&
                      (showStaticActiveFill ? (
                        <span
                          className={cn(
                            "block h-full w-full rounded-full",
                            indicatorAccent.progressFillClass,
                          )}
                        />
                      ) : (
                        <span
                          key={`${banner.id}-${cycleKey}`}
                          className={cn(
                            "block h-full w-full origin-left rounded-full",
                            indicatorAccent.progressFillClass,
                          )}
                          style={{
                            animationName: "carousel-progress",
                            animationDuration: `${intervalMs}ms`,
                            animationTimingFunction: "linear",
                            animationFillMode: "forwards",
                            animationPlayState: isPaused
                              ? "paused"
                              : "running",
                          }}
                        />
                      ))}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <span className="mr-1 font-heading text-[11px] font-bold tracking-widest text-muted-foreground tabular-nums">
              {String(activeIndex + 1).padStart(2, "0")} /{" "}
              {String(banners.length).padStart(2, "0")}
            </span>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={togglePause}
              aria-label={
                isUserPaused
                  ? "Retomar rotação automática dos banners"
                  : "Pausar rotação automática dos banners"
              }
              title={
                isUserPaused
                  ? "Retomar carrossel automático"
                  : "Pausar carrossel automático"
              }
              className="size-8 cursor-pointer border-border/70 bg-background/60 text-muted-foreground hover:border-foreground/30 hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              {isUserPaused ? (
                <Play className="size-3.5" aria-hidden="true" />
              ) : (
                <Pause className="size-3.5" aria-hidden="true" />
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={goPrev}
              aria-label="Banner anterior"
              title="Banner anterior"
              className="size-8 cursor-pointer border-border/70 bg-background/60 text-muted-foreground hover:border-foreground/30 hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={goNext}
              aria-label="Próximo banner"
              title="Próximo banner"
              className="size-8 cursor-pointer border-border/70 bg-background/60 text-muted-foreground hover:border-foreground/30 hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
