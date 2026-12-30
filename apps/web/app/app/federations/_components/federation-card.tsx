import type { ReactNode } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Clock,
  Dices,
  Gamepad2,
  Info,
  Shield,
  Users,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { getMatchReportingCardBadges } from "./federation-catalog-utils";
import {
  FEDERATION_STATUS_CONFIG,
  getWaitlistActionVisual,
  renderFederationActionIcon,
  renderFederationStatusIcon,
} from "./federation-status-config";
import {
  getEffectiveFederationStatus,
  getFederationInitials,
  getFederationOccupancy,
  getSafeImageUrl,
  type Federation,
  type FederationEffectiveStatus,
  type FederationParticipants,
} from "./federation-types";

interface FederationStatusBadgeProps {
  status: FederationEffectiveStatus;
  className?: string;
}

export function FederationStatusBadge({
  status,
  className,
}: FederationStatusBadgeProps) {
  const config = FEDERATION_STATUS_CONFIG[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest backdrop-blur-sm shrink-0",
        config.badgeClass,
        className,
      )}
    >
      {renderFederationStatusIcon(status)}
      <span>{config.label}</span>
    </span>
  );
}

interface FederationEmblemProps {
  name: string;
  logo?: string;
  status: FederationEffectiveStatus;
  className?: string;
}

export function FederationEmblem({
  name,
  logo,
  status,
  className,
}: FederationEmblemProps) {
  const initials = getFederationInitials(name);
  const config = FEDERATION_STATUS_CONFIG[status];
  const safeLogoUrl = getSafeImageUrl(logo);

  return (
    <Avatar
      className={cn(
        "size-14 rounded-lg bg-card border ring-4 ring-bento-card shadow-lg shrink-0 transition-transform motion-reduce:transition-none duration-300 motion-safe:group-hover:scale-105",
        safeLogoUrl ? "border-border" : config.emblemBorder,
        className,
      )}
    >
      {safeLogoUrl && (
        <AvatarImage
          src={safeLogoUrl}
          alt={`Escudo da federação ${name}`}
          className="object-cover"
        />
      )}
      <AvatarFallback
        className={cn(
          "relative rounded-lg font-heading font-black tracking-tight uppercase select-none",
          initials.length >= 4 ? "text-xs" : "text-sm",
          config.emblemFallback,
        )}
      >
        <Shield
          aria-hidden="true"
          className="absolute inset-0 m-auto size-9 opacity-15"
        />
        <span className="relative z-10">{initials}</span>
      </AvatarFallback>
    </Avatar>
  );
}

interface FederationCapacityMeterProps {
  participants: FederationParticipants;
  status: FederationEffectiveStatus;
  reopensAt?: string;
  className?: string;
}

export function FederationCapacityMeter({
  participants,
  status,
  reopensAt,
  className,
}: FederationCapacityMeterProps) {
  const occupancy = getFederationOccupancy(participants);
  const config = FEDERATION_STATUS_CONFIG[status];
  const clampedValueNow = Math.min(occupancy.current, occupancy.max);

  const barColorClass =
    status === "closed" || occupancy.isFull
      ? "bg-destructive"
      : occupancy.isAlmostFull
        ? "bg-quaternary"
        : config.progressBar;

  const availabilityLabel =
    status === "closed"
      ? reopensAt
        ? `Abre em ${reopensAt}`
        : "Inscrições pausadas"
      : occupancy.max === 0
        ? "Capacidade indisponível"
        : occupancy.isFull
          ? "Sem vagas"
          : occupancy.isAlmostFull
            ? occupancy.remaining === 1
              ? "Última vaga"
              : `Últimas ${occupancy.remaining} vagas`
            : occupancy.remaining === 1
              ? "1 vaga livre"
              : `${occupancy.remaining} vagas livres`;

  const availabilityToneClass =
    status === "closed" || occupancy.isFull
      ? "text-destructive"
      : occupancy.isAlmostFull
        ? "text-quaternary"
        : "text-muted-foreground";

  return (
    <div
      className={cn(
        "rounded-md border border-border/60 bg-background/55 px-3 py-2.5 tabular-nums",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <Users className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Participantes</span>
        </span>

        <div className="flex items-baseline gap-2">
          <span
            className={cn(
              "font-heading text-[10px] font-bold uppercase tracking-wider",
              availabilityToneClass,
            )}
          >
            {availabilityLabel}
          </span>
          <span className="font-heading text-sm font-black text-foreground">
            {occupancy.current}
            <span className="font-semibold text-muted-foreground">
              /{occupancy.max}
            </span>
          </span>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label="Ocupação de vagas da federação"
        aria-valuenow={clampedValueNow}
        aria-valuemin={0}
        aria-valuemax={occupancy.max}
        aria-valuetext={`${occupancy.current} de ${occupancy.max} participantes — ${availabilityLabel}`}
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full w-full origin-left rounded-full transition-transform motion-reduce:transition-none duration-500",
            barColorClass,
          )}
          style={{ transform: `scaleX(${occupancy.percentage / 100})` }}
        />
      </div>
    </div>
  );
}

export interface FederationCardProps {
  federation: Federation;
  primaryHref?: string;
  primaryLabelOverride?: string;
  memberBadgeLabel?: string;
  personalStatusBadgeLabel?: string;
  detailsHref?: string;
  onPrimaryAction?: (federation: Federation) => void;
  onViewDetails?: (federation: Federation) => void;
  actions?: ReactNode;
  className?: string;
}

const MATCH_REPORTING_BADGE_CLASSES = {
  primary: "border-primary/35 bg-primary/10 text-primary",
  secondary: "border-secondary/35 bg-secondary/10 text-secondary",
  quaternary: "border-quaternary/35 bg-quaternary/10 text-quaternary",
  neutral: "border-border/70 bg-card text-muted-foreground",
} as const;

// Regra: A02-02, A02-19, MAT-RPT-01 (Adendo A02/A18)
export function FederationCard({
  federation,
  primaryHref,
  primaryLabelOverride,
  memberBadgeLabel,
  personalStatusBadgeLabel,
  detailsHref,
  onPrimaryAction,
  onViewDetails,
  actions,
  className,
}: FederationCardProps) {
  const effectiveStatus = getEffectiveFederationStatus(federation);
  const occupancy = getFederationOccupancy(federation.participants);
  const config = FEDERATION_STATUS_CONFIG[effectiveStatus];
  const safeCoverUrl = getSafeImageUrl(federation.coverImage);
  const titleId = `federation-card-title-${federation.id}`;
  const matchReportingBadges = getMatchReportingCardBadges(
    federation.matchReporting,
  );

  const hasPrimaryTrigger = Boolean(primaryHref || onPrimaryAction);
  const hasDetailsTrigger = Boolean(detailsHref || onViewDetails);
  const isAlreadyMember = Boolean(memberBadgeLabel);
  const hasPersonalRequest = Boolean(personalStatusBadgeLabel);
  const isZeroCapacity = occupancy.max === 0;
  const canJoinWaitlist =
    effectiveStatus === "full" &&
    federation.clubAssignment?.allowWaitlistWhenFull === true &&
    hasPrimaryTrigger;
  const waitlistVisual =
    !isAlreadyMember && !hasPersonalRequest && canJoinWaitlist
      ? getWaitlistActionVisual()
      : null;
  const isPrimaryDisabled =
    (!isAlreadyMember &&
      !hasPersonalRequest &&
      (config.isUnavailable || isZeroCapacity) &&
      !canJoinWaitlist) ||
    !hasPrimaryTrigger;

  const primaryButtonClassName = cn(
    "h-9 flex-1 gap-2 rounded-md font-heading text-xs font-bold uppercase tracking-widest transition-colors motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card disabled:opacity-65",
    !isPrimaryDisabled && "cursor-pointer",
    isAlreadyMember
      ? "bg-primary text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_25%,transparent)] hover:bg-primary/90 hover:text-primary-foreground"
      : hasPersonalRequest
        ? "border border-secondary/45 bg-secondary/15 text-secondary hover:bg-secondary/25 hover:text-secondary"
        : waitlistVisual
          ? waitlistVisual.ctaClass
          : config.ctaClass,
  );

  const detailsButtonClassName = cn(
    "size-9 shrink-0 border-border/70 bg-background/60 text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card disabled:opacity-100",
    hasDetailsTrigger && "cursor-pointer",
  );

  const defaultActionLabel = isZeroCapacity
    ? "Capacidade Indisponível"
    : config.actionLabel;

  const primaryContent = (
    <>
      {hasPersonalRequest ? (
        <Clock className="size-4 shrink-0" aria-hidden="true" />
      ) : waitlistVisual ? (
        waitlistVisual.icon
      ) : (
        renderFederationActionIcon(
          isAlreadyMember ? "open" : effectiveStatus,
        )
      )}
      <span className="truncate">
        {primaryLabelOverride ??
          (waitlistVisual ? waitlistVisual.label : defaultActionLabel)}
      </span>
      <span className="sr-only"> — {federation.name}</span>
    </>
  );

  return (
    <article
      aria-labelledby={titleId}
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-lg border border-border/70 bg-bento-card transition-[border-color,box-shadow] motion-reduce:transition-none duration-300",
        config.cardHover,
        className,
      )}
    >
      {/* Top accent line */}
      <div
        aria-hidden="true"
        className={cn(
          "relative z-20 h-0.5 w-full transition-opacity motion-reduce:transition-none duration-300",
          config.topAccentBar,
        )}
      />

      {/* Ambient corner glow */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -right-10 -top-10 z-0 size-32 rounded-full blur-2xl opacity-55 transition-opacity motion-reduce:transition-none duration-500 group-hover:opacity-100",
          config.glowBg,
        )}
      />

      {/* Compact tactical banner */}
      <div className="relative h-20 overflow-hidden border-b border-border/50 bg-card/70">
        {safeCoverUrl && (
          <div
            aria-hidden="true"
            className={cn(
              "absolute inset-0 bg-cover bg-center transition-[transform,opacity,filter] motion-reduce:transition-none duration-700",
              config.isUnavailable
                ? "opacity-10 grayscale"
                : "opacity-20 grayscale-40 motion-safe:group-hover:scale-105 group-hover:opacity-30 group-hover:grayscale-0",
            )}
            style={{ backgroundImage: `url("${safeCoverUrl}")` }}
          />
        )}

        {/* Subtle tactical grid overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_srgb,var(--border)_45%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_srgb,var(--border)_45%,transparent)_1px,transparent_1px)] bg-size-[22px_22px] opacity-40"
        />

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-t from-bento-card via-bento-card/65 to-transparent"
        />

        <div className="relative z-10 flex items-center justify-between gap-2 px-4 pt-3">
          <div className="flex min-w-0 items-center gap-1.5">
            {federation.format ? (
              <span className="inline-flex items-center truncate rounded-sm border border-border/70 bg-background/80 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground/85 backdrop-blur-sm">
                {federation.format}
              </span>
            ) : null}
            {memberBadgeLabel && (
              <span className="inline-flex shrink-0 items-center rounded-sm border border-primary/50 bg-primary/15 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary backdrop-blur-sm">
                {memberBadgeLabel}
              </span>
            )}
            {!memberBadgeLabel && personalStatusBadgeLabel && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-secondary/50 bg-secondary/15 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary backdrop-blur-sm">
                <Clock className="size-2.5" aria-hidden="true" />
                <span>{personalStatusBadgeLabel}</span>
              </span>
            )}
          </div>

          <FederationStatusBadge status={effectiveStatus} />
        </div>
      </div>

      {/* Overlapping crest + heritage metadata */}
      <div className="relative z-10 -mt-7 flex items-end justify-between gap-3 px-5">
        <FederationEmblem
          name={federation.name}
          logo={federation.logo}
          status={effectiveStatus}
        />

        <div className="flex flex-wrap items-center justify-end gap-1.5 pb-0.5">
          {federation.patch && (
            <span className="inline-flex items-center gap-1 rounded-sm border border-border/70 bg-card px-2 py-0.5 font-heading text-[10px] font-semibold tracking-wide text-muted-foreground">
              <Gamepad2
                className="size-3 shrink-0 text-foreground/60"
                aria-hidden="true"
              />
              <span className="max-w-32 truncate">{federation.patch}</span>
            </span>
          )}

          <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums">
            EST. {federation.established}
          </span>
        </div>
      </div>

      {/* Identity + description + automatic rule badges + capacity telemetry */}
      <div className="relative z-10 flex flex-1 flex-col px-5 pb-4 pt-3.5">
        <div className="flex items-start gap-1.5">
          <h3
            id={titleId}
            className={cn(
              "font-heading text-lg font-black uppercase leading-snug tracking-tight text-foreground line-clamp-2 transition-colors motion-reduce:transition-none",
              config.titleHover,
            )}
          >
            {federation.name}
          </h3>

          {federation.verified && (
            <span
              title="Federação verificada"
              className="mt-1 shrink-0 text-secondary"
            >
              <BadgeCheck className="size-4" aria-hidden="true" />
              <span className="sr-only">Federação verificada</span>
            </span>
          )}
        </div>

        <p className="mt-1.5 font-sans text-xs leading-relaxed text-muted-foreground line-clamp-3">
          {federation.description}
        </p>

        {/* Badges secundários automáticos: Pré-Temporada/Draft (A02-02) + Súmula & Prints (Adendo A02/A18) */}
        {(federation.isLiveDraftPending || matchReportingBadges.length > 0) && (
          <div
            aria-label="Regras de súmula e fase da federação"
            className="mt-3 flex flex-wrap items-center gap-1.5"
          >
            {federation.isLiveDraftPending && (
              <span className="inline-flex items-center gap-1 rounded-sm border border-secondary/45 bg-secondary/12 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-wider text-secondary">
                <Dices className="size-2.5 shrink-0" aria-hidden="true" />
                <span>Pré-Temporada / Draft</span>
              </span>
            )}
            {matchReportingBadges.map((badge) => (
              <span
                key={badge.id}
                className={cn(
                  "inline-flex items-center rounded-sm border px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-wider",
                  MATCH_REPORTING_BADGE_CLASSES[badge.tone],
                )}
              >
                {badge.label}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-4">
          <FederationCapacityMeter
            participants={federation.participants}
            status={effectiveStatus}
            reopensAt={federation.reopensAt}
          />
        </div>
      </div>

      {/* Action footer */}
      <footer className="relative z-10 flex items-center gap-2 border-t border-border/50 bg-card/35 px-5 py-3.5">
        {actions ?? (
          <>
            {primaryHref && !isPrimaryDisabled ? (
              <Button
                asChild
                variant="ghost"
                className={primaryButtonClassName}
              >
                <Link href={primaryHref}>{primaryContent}</Link>
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                disabled={isPrimaryDisabled}
                onClick={
                  onPrimaryAction
                    ? () => onPrimaryAction(federation)
                    : undefined
                }
                className={primaryButtonClassName}
              >
                {primaryContent}
              </Button>
            )}

            {detailsHref ? (
              <Button
                asChild
                variant="outline"
                size="icon"
                className={detailsButtonClassName}
              >
                <Link
                  href={detailsHref}
                  aria-label={`Mais informações sobre ${federation.name}`}
                  title="Mais informações da federação"
                >
                  <Info className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={!hasDetailsTrigger}
                aria-label={`Mais informações sobre ${federation.name}`}
                title="Mais informações da federação"
                onClick={
                  onViewDetails ? () => onViewDetails(federation) : undefined
                }
                className={detailsButtonClassName}
              >
                <Info className="size-4" aria-hidden="true" />
              </Button>
            )}
          </>
        )}
      </footer>
    </article>
  );
}
