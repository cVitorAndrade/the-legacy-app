"use client";

import { type ReactNode, useId } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Coins,
  Dices,
  Gamepad2,
  History,
  Info,
  ShieldCheck,
  Swords,
  Trophy,
  UserCheck,
  Wifi,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/ui/dialog";
import { cn } from "@repo/ui/lib/utils";
import {
  FederationCapacityMeter,
  FederationEmblem,
  FederationStatusBadge,
} from "./federation-card";
import { getMatchReportingModalSummary } from "./federation-catalog-utils";
import {
  FEDERATION_STATUS_CONFIG,
  getAdmissionGuidance,
  getWaitlistActionVisual,
  renderFederationActionIcon,
} from "./federation-status-config";
import {
  getEffectiveFederationStatus,
  getFederationOccupancy,
  getFederationSpecs,
  getSafeImageUrl,
  type Federation,
  type FederationSpecKind,
} from "./federation-types";

export interface FederationDetailsModalProps {
  federation: Federation | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  primaryHref?: string;
  primaryLabelOverride?: string;
  isAlreadyMember?: boolean;
  hasPendingJoinRequest?: boolean;
  onPrimaryAction?: (federation: Federation) => void;
  actions?: ReactNode;
}

function renderSpecIcon(kind: FederationSpecKind) {
  switch (kind) {
    case "patch":
      return <Gamepad2 className="size-3.5 text-primary" aria-hidden="true" />;
    case "format":
      return <Trophy className="size-3.5 text-secondary" aria-hidden="true" />;
    case "assignment":
      return <UserCheck className="size-3.5 text-primary" aria-hidden="true" />;
    case "connection":
      return <Wifi className="size-3.5 text-secondary" aria-hidden="true" />;
    case "economy":
      return <Coins className="size-3.5 text-quaternary" aria-hidden="true" />;
    case "cadence":
      return (
        <CalendarClock className="size-3.5 text-primary" aria-hidden="true" />
      );
    case "established":
      return (
        <History className="size-3.5 text-muted-foreground" aria-hidden="true" />
      );
  }
}

// Regra: A02-02, A02-19, MAT-RPT-01 (Adendo A02/A18)
export function FederationDetailsModal({
  federation,
  open,
  onOpenChange,
  primaryHref,
  primaryLabelOverride,
  isAlreadyMember = false,
  hasPendingJoinRequest = false,
  onPrimaryAction,
  actions,
}: FederationDetailsModalProps) {
  const baseId = useId();
  const specsHeadingId = `${baseId}-specs`;
  const competitionsHeadingId = `${baseId}-competitions`;
  const matchReportingHeadingId = `${baseId}-match-reporting`;
  const rulesHeadingId = `${baseId}-rules`;

  if (!federation) {
    return null;
  }

  const effectiveStatus = getEffectiveFederationStatus(federation);
  const occupancy = getFederationOccupancy(federation.participants);
  const config = FEDERATION_STATUS_CONFIG[effectiveStatus];
  const baseGuidance = getAdmissionGuidance(
    effectiveStatus,
    federation.reopensAt,
    federation.clubAssignment,
  );
  const guidance = isAlreadyMember
    ? {
        title: "Você já faz parte desta federação",
        description:
          "Seu vínculo já está registrado nesta liga. Use o botão abaixo para abrir o painel da federação ou acompanhar seu status no lobby de vínculo.",
      }
    : hasPendingJoinRequest
      ? {
          title: "Pedido de entrada enviado",
          description:
            "Sua solicitação já está registrada junto à comissão organizadora desta federação. Acompanhe a aprovação no lobby de ingresso.",
        }
      : occupancy.max === 0
        ? {
            title: "Capacidade ainda não disponível",
            description:
              "Esta federação não possui vagas de clubes disponíveis na temporada atual.",
          }
        : baseGuidance;

  const safeCoverUrl = getSafeImageUrl(federation.coverImage);
  const specs = getFederationSpecs(federation);
  const competitions = federation.details?.competitions ?? [];
  const rules = federation.details?.rules ?? [];
  const matchReportingDetails = federation.matchReporting
    ? getMatchReportingModalSummary(federation.matchReporting)
    : null;

  const hasPrimaryTrigger = Boolean(primaryHref || onPrimaryAction);
  const isZeroCapacity = occupancy.max === 0;
  const canJoinWaitlist =
    !isAlreadyMember &&
    !hasPendingJoinRequest &&
    effectiveStatus === "full" &&
    federation.clubAssignment?.allowWaitlistWhenFull === true &&
    hasPrimaryTrigger;
  const waitlistVisual = canJoinWaitlist ? getWaitlistActionVisual() : null;
  const isPrimaryDisabled =
    (!isAlreadyMember &&
      !hasPendingJoinRequest &&
      (config.isUnavailable || isZeroCapacity) &&
      !canJoinWaitlist) ||
    !hasPrimaryTrigger;

  const primaryButtonClassName = cn(
    "h-9 gap-2 rounded-md px-4 font-heading text-xs font-bold uppercase tracking-widest transition-colors motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card disabled:opacity-65",
    !isPrimaryDisabled && "cursor-pointer",
    isAlreadyMember
      ? "bg-primary text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_25%,transparent)] hover:bg-primary/90 hover:text-primary-foreground"
      : hasPendingJoinRequest
        ? "border border-secondary/45 bg-secondary/15 text-secondary hover:bg-secondary/25 hover:text-secondary"
        : waitlistVisual
          ? waitlistVisual.ctaClass
          : config.ctaClass,
  );

  const defaultActionLabel = isZeroCapacity
    ? "Capacidade Indisponível"
    : config.actionLabel;

  const primaryContent = (
    <>
      {hasPendingJoinRequest ? (
        <Clock className="size-4 shrink-0" aria-hidden="true" />
      ) : waitlistVisual ? (
        waitlistVisual.icon
      ) : (
        renderFederationActionIcon(
          isAlreadyMember ? "open" : effectiveStatus,
        )
      )}
      <span>
        {primaryLabelOverride ??
          (waitlistVisual ? waitlistVisual.label : defaultActionLabel)}
      </span>
      <span className="sr-only"> — {federation.name}</span>
    </>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] w-[94vw] max-w-2xl flex-col gap-0 overflow-hidden border border-border bg-bento-card p-0 shadow-2xl motion-reduce:data-[state=open]:animate-none motion-reduce:data-[state=closed]:animate-none sm:rounded-lg">
        {/* Top status laser bar */}
        <div
          aria-hidden="true"
          className={cn(config.topAccentBar, "h-1 w-full shrink-0 opacity-100")}
        />

        {/* Hero banner + identity header */}
        <div className="relative z-0 shrink-0 border-b border-border/60 bg-bento-card">
          <div className="relative isolate min-h-24 overflow-hidden bg-card/70 pb-10">
            {safeCoverUrl && (
              <div
                aria-hidden="true"
                className={cn(
                  "absolute inset-0 bg-cover bg-center",
                  config.isUnavailable
                    ? "opacity-10 grayscale"
                    : "opacity-25 grayscale-30",
                )}
                style={{ backgroundImage: `url("${safeCoverUrl}")` }}
              />
            )}

            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_srgb,var(--border)_45%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_srgb,var(--border)_45%,transparent)_1px,transparent_1px)] bg-size-[22px_22px] opacity-40"
            />

            <div
              aria-hidden="true"
              className="absolute inset-0 bg-linear-to-t from-bento-card via-bento-card/65 to-transparent"
            />

            <div className="relative flex flex-wrap items-center justify-between gap-2 px-6 pr-12 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                {federation.format && (
                  <span className="inline-flex items-center rounded-sm border border-border/70 bg-background/80 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground/90 backdrop-blur-sm">
                    {federation.format}
                  </span>
                )}

                {federation.details?.seasonLabel && (
                  <span className="inline-flex items-center rounded-sm border border-border/60 bg-card/80 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums backdrop-blur-sm">
                    {federation.details.seasonLabel}
                  </span>
                )}

                {federation.isLiveDraftPending && (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-secondary/45 bg-secondary/15 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary backdrop-blur-sm">
                    <Dices className="size-3" aria-hidden="true" />
                    <span>Pré-Temporada / Draft</span>
                  </span>
                )}
              </div>

              <FederationStatusBadge status={effectiveStatus} />
            </div>
          </div>

          <DialogHeader className="relative -mt-8 space-y-3 px-6 pb-5 text-left">
            <div className="flex items-end justify-between gap-4">
              <FederationEmblem
                name={federation.name}
                logo={federation.logo}
                status={effectiveStatus}
                className="size-16 motion-safe:group-hover:scale-100"
              />

              <div className="flex flex-wrap items-center justify-end gap-2 pb-1">
                {federation.verified && (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                    <BadgeCheck className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>Verificada</span>
                  </span>
                )}

                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums">
                  EST. {federation.established}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <DialogTitle className="font-heading text-xl sm:text-2xl font-black uppercase leading-tight tracking-tight text-foreground">
                {federation.name}
              </DialogTitle>

              <DialogDescription className="font-sans text-sm leading-relaxed text-muted-foreground">
                {federation.description}
              </DialogDescription>
            </div>
          </DialogHeader>
        </div>

        {/* Scrollable dossier content */}
        <div
          tabIndex={0}
          role="region"
          aria-label="Informações detalhadas da federação"
          className="flex-1 space-y-5 overflow-y-auto px-6 py-5 scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          {/* Occupancy */}
          <section aria-label="Ocupação de vagas">
            <FederationCapacityMeter
              participants={federation.participants}
              status={effectiveStatus}
              reopensAt={federation.reopensAt}
            />
          </section>

          {/* Technical specs grid */}
          {specs.length > 0 && (
            <section aria-labelledby={specsHeadingId} className="space-y-2.5">
              <h3
                id={specsHeadingId}
                className="flex items-center gap-2 font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground"
              >
                <Info className="size-3.5 text-primary" aria-hidden="true" />
                <span>Ficha Técnica</span>
              </h3>

              <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {specs.map((spec) => (
                  <div
                    key={spec.kind}
                    className="rounded-md border border-border/60 bg-card/55 px-3 py-2.5"
                  >
                    <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      {renderSpecIcon(spec.kind)}
                      <span>{spec.label}</span>
                    </dt>
                    <dd className="mt-1 font-heading text-xs font-bold leading-snug text-foreground wrap-break-word tabular-nums">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* Regras de Súmula & Prints (automático a partir de Season.operationsConfig — Adendo A02/A18) */}
          {matchReportingDetails && (
            <section
              aria-labelledby={matchReportingHeadingId}
              className="space-y-2.5"
            >
              <h3
                id={matchReportingHeadingId}
                className="flex items-center gap-2 font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground"
              >
                <ClipboardCheck
                  className="size-3.5 text-primary"
                  aria-hidden="true"
                />
                <span>Regras de Súmula &amp; Prints</span>
              </h3>

              <div className="space-y-3 rounded-md border border-border/60 bg-card/45 p-3.5">
                <div className="space-y-1">
                  <p className="font-heading text-xs font-black uppercase tracking-wide text-foreground">
                    {matchReportingDetails.detailLevelLabel}
                  </p>
                  <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                    {matchReportingDetails.detailLevelDescription}
                  </p>
                </div>

                <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-sm border border-border/50 bg-background/60 px-3 py-2">
                    <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      Notas Individuais PES 6
                    </dt>
                    <dd className="mt-0.5 font-sans text-xs font-medium text-foreground">
                      {matchReportingDetails.ratingsLabel}
                    </dd>
                  </div>

                  <div className="rounded-sm border border-border/50 bg-background/60 px-3 py-2">
                    <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      Estatísticas Técnicas (Layer 2)
                    </dt>
                    <dd className="mt-0.5 font-sans text-xs font-medium text-foreground">
                      {matchReportingDetails.technicalStatsLabel}
                    </dd>
                  </div>

                  <div className="rounded-sm border border-border/50 bg-background/60 px-3 py-2">
                    <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      Quem Registra o Placar
                    </dt>
                    <dd className="mt-0.5 font-sans text-xs font-medium text-foreground">
                      {matchReportingDetails.registerModeLabel}
                    </dd>
                  </div>

                  <div className="rounded-sm border border-border/50 bg-background/60 px-3 py-2">
                    <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      Homologação &amp; Expiração
                    </dt>
                    <dd className="mt-0.5 font-sans text-xs font-medium text-foreground">
                      {matchReportingDetails.approvalModeLabel} •{" "}
                      {matchReportingDetails.expireActionLabel}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-1.5 border-t border-border/50 pt-2.5">
                  <p className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
                    <Camera className="size-3.5" aria-hidden="true" />
                    <span>Política de Prints &amp; Telas PES 6</span>
                  </p>
                  <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                    {matchReportingDetails.screenshotPolicyLabel}
                  </p>
                  <ul className="flex flex-wrap gap-1.5 pt-1">
                    {matchReportingDetails.screensUsed.map((screenName) => (
                      <li
                        key={screenName}
                        className="rounded-sm border border-border/70 bg-background/70 px-2 py-0.5 font-heading text-[10px] font-semibold tracking-wide text-foreground/90"
                      >
                        {screenName}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          {/* Active competitions */}
          {competitions.length > 0 && (
            <section
              aria-labelledby={competitionsHeadingId}
              className="space-y-2.5"
            >
              <h3
                id={competitionsHeadingId}
                className="flex items-center gap-2 font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground"
              >
                <Trophy className="size-3.5 text-secondary" aria-hidden="true" />
                <span>Competições &amp; Estrutura</span>
              </h3>

              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {competitions.map((competition) => {
                  const isCup = competition.type === "cup";
                  return (
                    <li
                      key={
                        competition.id ??
                        `${competition.type}-${competition.name}`
                      }
                      className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-card/45 px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-sm border",
                            isCup
                              ? "border-secondary/30 bg-secondary/10 text-secondary"
                              : "border-primary/30 bg-primary/10 text-primary",
                          )}
                        >
                          {isCup ? (
                            <Swords className="size-3.5" aria-hidden="true" />
                          ) : (
                            <Trophy className="size-3.5" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="font-heading text-xs font-bold leading-snug text-foreground wrap-break-word">
                            {competition.name}
                          </p>
                          <p className="font-heading text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                            {isCup ? "Copa" : "Liga"}
                          </p>
                        </div>
                      </div>

                      {competition.clubsCount !== undefined && (
                        <span className="shrink-0 rounded-sm border border-border/60 bg-background/70 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground tabular-nums">
                          {competition.clubsCount} clubes
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Rules & participation requirements */}
          {rules.length > 0 && (
            <section aria-labelledby={rulesHeadingId} className="space-y-2.5">
              <h3
                id={rulesHeadingId}
                className="flex items-center gap-2 font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground"
              >
                <ShieldCheck
                  className="size-3.5 text-primary"
                  aria-hidden="true"
                />
                <span>Regras &amp; Requisitos</span>
              </h3>

              <ul className="space-y-2 rounded-md border border-border/60 bg-card/45 p-3.5">
                {rules.map((rule) => (
                  <li
                    key={rule}
                    className="flex items-start gap-2.5 font-sans text-xs leading-relaxed text-foreground/90"
                  >
                    <CheckCircle2
                      className="mt-0.5 size-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Admission guidance notice */}
          <section aria-label="Condições de filiação">
            <div className="relative overflow-hidden rounded-md border border-border/70 bg-card/50 py-3 pl-4 pr-3.5">
              <div
                aria-hidden="true"
                className={cn(
                  "absolute left-0 top-0 h-full w-1",
                  isAlreadyMember
                    ? "bg-primary shadow-[0_0_12px_var(--primary)]"
                    : hasPendingJoinRequest
                      ? "bg-secondary shadow-[0_0_12px_var(--secondary)]"
                      : config.leftAccentBar,
                )}
              />
              <p className="font-heading text-xs font-black uppercase tracking-wide text-foreground">
                {guidance.title}
              </p>
              <p className="mt-1 font-sans text-xs leading-relaxed text-muted-foreground">
                {guidance.description}
              </p>
            </div>
          </section>
        </div>

        {/* Sticky action footer */}
        <DialogFooter className="shrink-0 flex-col-reverse gap-3 border-t border-border/60 bg-card/50 px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:space-x-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {federation.details?.organizer ? (
              <>
                <UserCheck
                  className="size-3.5 shrink-0 text-secondary"
                  aria-hidden="true"
                />
                <span className="truncate font-heading text-[11px] font-bold uppercase tracking-wider">
                  Org: {federation.details.organizer}
                </span>
              </>
            ) : (
              <span className="font-heading text-[11px] font-bold uppercase tracking-wider">
                Status: {config.label}
              </span>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                className="h-9 cursor-pointer border-border/70 bg-background/60 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                Fechar
              </Button>
            </DialogClose>

            {actions ??
              (primaryHref && !isPrimaryDisabled ? (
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
              ))}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
