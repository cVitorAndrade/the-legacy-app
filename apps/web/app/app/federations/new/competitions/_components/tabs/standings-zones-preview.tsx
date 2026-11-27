"use client";

import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  Medal,
  Trophy,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@repo/ui/components/ui/tooltip";
import { cn } from "@repo/ui/lib/utils";
import type {
  StandingsSlotInfo,
  StandingsZoneKind,
  ZoneLegendEntry,
} from "../competition-validation";

const ZONE_BAR_STYLES: Record<StandingsZoneKind, string> = {
  champion:
    "bg-primary shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_50%,transparent)] z-10",
  promotion:
    "bg-primary shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_45%,transparent)] z-10",
  cup_primary:
    "bg-secondary shadow-[0_0_8px_color-mix(in_srgb,var(--secondary)_50%,transparent)] z-10",
  cup_secondary:
    "bg-quaternary shadow-[0_0_8px_color-mix(in_srgb,var(--quaternary)_50%,transparent)] z-10",
  promotion_playoff:
    "bg-quaternary shadow-[0_0_8px_color-mix(in_srgb,var(--quaternary)_50%,transparent)] z-10",
  maintenance: "bg-muted/30 hover:bg-muted/50",
  relegation_playoff:
    "bg-quaternary shadow-[0_0_8px_color-mix(in_srgb,var(--quaternary)_50%,transparent)] z-10",
  relegation:
    "bg-tertiary shadow-[0_0_8px_color-mix(in_srgb,var(--tertiary)_50%,transparent)] z-10",
};

const ZONE_DOT_STYLES: Record<StandingsZoneKind, string> = {
  champion:
    "bg-primary shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_60%,transparent)]",
  promotion:
    "bg-primary shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_60%,transparent)]",
  cup_primary:
    "bg-secondary shadow-[0_0_8px_color-mix(in_srgb,var(--secondary)_60%,transparent)]",
  cup_secondary:
    "bg-quaternary shadow-[0_0_8px_color-mix(in_srgb,var(--quaternary)_50%,transparent)]",
  promotion_playoff:
    "bg-quaternary shadow-[0_0_8px_color-mix(in_srgb,var(--quaternary)_50%,transparent)]",
  maintenance: "bg-muted/40 border border-border/60",
  relegation_playoff:
    "bg-quaternary shadow-[0_0_8px_color-mix(in_srgb,var(--quaternary)_50%,transparent)]",
  relegation:
    "bg-tertiary shadow-[0_0_8px_color-mix(in_srgb,var(--tertiary)_60%,transparent)]",
};

function ZoneLegendIcon({ kind }: { kind: StandingsZoneKind }) {
  switch (kind) {
    case "champion":
      return <Trophy className="w-3 h-3 text-primary" aria-hidden="true" />;
    case "promotion":
      return <ArrowUp className="w-3 h-3 text-primary" aria-hidden="true" />;
    case "cup_primary":
      return <Award className="w-3 h-3 text-secondary" aria-hidden="true" />;
    case "cup_secondary":
    case "promotion_playoff":
    case "relegation_playoff":
      return <Medal className="w-3 h-3 text-quaternary" aria-hidden="true" />;
    case "relegation":
      return <ArrowDown className="w-3 h-3 text-tertiary" aria-hidden="true" />;
    case "maintenance":
      return null;
  }
}

interface StandingsZonesPreviewProps {
  clubsCount: number;
  slots: StandingsSlotInfo[];
  legend: ZoneLegendEntry[];
  hasZoneOverflow: boolean;
}

export function StandingsZonesPreview({
  clubsCount,
  slots,
  legend,
  hasZoneOverflow,
}: StandingsZonesPreviewProps) {
  return (
    <div className="flex flex-col gap-4">
      {hasZoneOverflow && (
        <div
          role="alert"
          className="inline-flex items-center gap-1.5 self-end text-[10px] font-bold uppercase tracking-wider text-destructive bg-destructive/10 border border-destructive/30 px-2 py-0.5 rounded-sm"
        >
          <AlertTriangle className="w-3 h-3" aria-hidden="true" />
          Zonas excedem o total de {clubsCount} clubes
        </div>
      )}

      <TooltipProvider delayDuration={150}>
        <div
          role="group"
          aria-label={`Distribuição de zonas para ${clubsCount} posições`}
          className="flex w-full h-10 gap-0.5 p-1 bg-background rounded-md border border-border/60 shadow-inner overflow-hidden"
        >
          {slots.map((slot, idx) => {
            const prevKind = slots[idx - 1]?.kind;
            const nextKind = slots[idx + 1]?.kind;
            const showNumber =
              slot.position === 1 ||
              slot.position === slots.length ||
              slot.kind !== prevKind ||
              slot.kind !== nextKind;

            return (
              <Tooltip key={slot.position}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={`${slot.position}º lugar — ${slot.zoneName}: ${slot.description}`}
                    className={cn(
                      "flex-1 h-full rounded-[2px] transition-all motion-reduce:transition-none duration-300 flex items-center justify-center relative group cursor-crosshair focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring",
                      ZONE_BAR_STYLES[slot.kind],
                    )}
                  >
                    {showNumber && slots.length <= 24 && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "text-[9px] font-bold font-mono tabular-nums",
                          slot.kind === "maintenance"
                            ? "text-muted-foreground group-hover:text-foreground"
                            : "text-background",
                        )}
                      >
                        {slot.position}
                      </span>
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent
                  sideOffset={12}
                  className="flex flex-col gap-2 p-3 max-w-64 bg-popover border border-border shadow-xl"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-2">
                    <span className="font-heading font-bold text-sm text-foreground tabular-nums">
                      {slot.position}º Lugar
                    </span>
                    <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground px-1.5 py-0.5 bg-muted rounded-sm">
                      {slot.zoneName}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {slot.description}
                  </p>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </TooltipProvider>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mt-1 px-1">
        {legend.map((entry) => (
          <div key={entry.key} className="flex items-center gap-2">
            <div
              aria-hidden="true"
              className={cn("w-2.5 h-2.5 rounded", ZONE_DOT_STYLES[entry.kind])}
            />
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1 tabular-nums">
              <ZoneLegendIcon kind={entry.kind} />
              {entry.label} ({entry.range})
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
