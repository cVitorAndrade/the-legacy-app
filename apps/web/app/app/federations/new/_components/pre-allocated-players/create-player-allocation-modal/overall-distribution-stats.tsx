import { cn } from "@repo/ui/lib/utils";
import { PlayerRating } from "../../../../../../../types/players";

interface OverallDistributionStatsProps {
  ovrSelectionCounts: Record<PlayerRating, number>;
}

const BASE_OVR_COMPOSITION = { common: 4, good: 3, great: 2, elite: 0 };
const MAX_OVR_COMPOSITION = { common: 5, good: 4, great: 3, elite: 2 };

export function OverallDistributionStats({
  ovrSelectionCounts,
}: OverallDistributionStatsProps) {
  return (
    <div>
      <div className="flex justify-between items-end border-b border-border/40 pb-3">
        <div className="flex flex-col gap-0.5">
          <h4 className="font-heading font-black text-sm text-foreground uppercase tracking-wider">
            Distribuição por Overall
          </h4>
          <p className="font-sans text-[10px] text-muted-foreground uppercase tracking-widest font-medium">
            Análise de impacto no elenco
          </p>
        </div>
      </div>

      <div className="bg-bento-card p-4 rounded-xl border border-border shadow-sm relative overflow-hidden space-y-4">
        <div
          className={cn(
            "group transition-all duration-300",
            ovrSelectionCounts.common === 0 && "opacity-70 hover:opacity-100",
          )}
        >
          <div className="flex justify-between items-center mb-2">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "font-heading text-xs uppercase tracking-wider transition-colors",
                  ovrSelectionCounts.common > 0
                    ? "font-black text-foreground"
                    : "font-bold text-foreground/80",
                )}
              >
                OVR 70-79
              </span>
            </div>
            <span className="font-sans text-xs font-black text-rating-common tabular-nums">
              {BASE_OVR_COMPOSITION.common + ovrSelectionCounts.common}{" "}
              <span className="text-muted-foreground font-bold text-[10px]">
                / {MAX_OVR_COMPOSITION.common}
              </span>
            </span>
          </div>
          <div className="flex gap-1 h-1.5 w-full">
            {Array.from({ length: MAX_OVR_COMPOSITION.common }).map((_, i) => {
              const isBase = i < BASE_OVR_COMPOSITION.common;
              const isActive =
                i < BASE_OVR_COMPOSITION.common + ovrSelectionCounts.common;
              const isNewlySelected = isActive && !isBase;

              return (
                <div
                  key={i}
                  className={cn(
                    "flex-1 rounded-sm transition-all duration-500",
                    isActive
                      ? "bg-rating-common shadow-[0_0_5px_var(--rating-common)]"
                      : "bg-muted/30 border border-border/50",
                    isNewlySelected && "animate-pulse brightness-125",
                  )}
                />
              );
            })}
          </div>
        </div>

        {/* good (80-84) */}
        <div
          className={cn(
            "group transition-all duration-300",
            ovrSelectionCounts.good === 0 && "opacity-70 hover:opacity-100",
          )}
        >
          <div className="flex justify-between items-center mb-2">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "font-heading text-xs uppercase tracking-wider transition-colors",
                  ovrSelectionCounts.good > 0
                    ? "font-black text-foreground"
                    : "font-bold text-foreground/80",
                )}
              >
                OVR 80-84
              </span>
            </div>
            <span className="font-sans text-xs font-black text-rating-good tabular-nums">
              {BASE_OVR_COMPOSITION.good + ovrSelectionCounts.good}{" "}
              <span className="text-muted-foreground font-bold text-[10px]">
                / {MAX_OVR_COMPOSITION.good}
              </span>
            </span>
          </div>
          <div className="flex gap-1 h-1.5 w-full">
            {Array.from({ length: MAX_OVR_COMPOSITION.good }).map((_, i) => {
              const isBase = i < BASE_OVR_COMPOSITION.good;
              const isActive =
                i < BASE_OVR_COMPOSITION.good + ovrSelectionCounts.good;
              const isNewlySelected = isActive && !isBase;

              return (
                <div
                  key={i}
                  className={cn(
                    "flex-1 rounded-sm transition-all duration-500",
                    isActive
                      ? "bg-rating-good shadow-[0_0_5px_var(--rating-good)]"
                      : "bg-muted/30 border border-border/50",
                    isNewlySelected && "animate-pulse brightness-125",
                  )}
                />
              );
            })}
          </div>
        </div>

        {/* great (85-89) */}
        <div
          className={cn(
            "group transition-all duration-300",
            ovrSelectionCounts.great === 0 && "opacity-70 hover:opacity-100",
          )}
        >
          <div className="flex justify-between items-center mb-2">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "font-heading text-xs uppercase tracking-wider transition-colors",
                  ovrSelectionCounts.great > 0
                    ? "font-black text-foreground"
                    : "font-bold text-foreground/80",
                )}
              >
                OVR 85-89
              </span>
            </div>
            <span className="font-sans text-xs font-black text-rating-great tabular-nums">
              {BASE_OVR_COMPOSITION.great + ovrSelectionCounts.great}{" "}
              <span className="text-muted-foreground font-bold text-[10px]">
                / {MAX_OVR_COMPOSITION.great}
              </span>
            </span>
          </div>
          <div className="flex gap-1 h-1.5 w-full">
            {Array.from({ length: MAX_OVR_COMPOSITION.great }).map((_, i) => {
              const isBase = i < BASE_OVR_COMPOSITION.great;
              const isActive =
                i < BASE_OVR_COMPOSITION.great + ovrSelectionCounts.great;
              const isNewlySelected = isActive && !isBase;

              return (
                <div
                  key={i}
                  className={cn(
                    "flex-1 rounded-sm transition-all duration-500",
                    isActive
                      ? "bg-rating-great shadow-[0_0_8px_var(--rating-great)]"
                      : "bg-muted/30 border border-border/50",
                    isNewlySelected && "animate-pulse brightness-125",
                  )}
                />
              );
            })}
          </div>
        </div>

        {/* elite (90+) */}
        <div
          className={cn(
            "group transition-all duration-300",
            ovrSelectionCounts.elite === 0 && "opacity-70 hover:opacity-100",
          )}
        >
          <div className="flex justify-between items-center mb-2">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "font-heading text-xs uppercase tracking-wider transition-colors",
                  ovrSelectionCounts.elite > 0
                    ? "font-black text-foreground"
                    : "font-bold text-foreground/80",
                )}
              >
                OVR 90+
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-sans text-xs font-black text-rating-elite tabular-nums">
                {BASE_OVR_COMPOSITION.elite + ovrSelectionCounts.elite}{" "}
                <span className="text-muted-foreground font-bold text-[10px]">
                  / {MAX_OVR_COMPOSITION.elite}
                </span>
              </span>
            </div>
          </div>
          <div className="flex gap-1 h-1.5 w-full">
            {Array.from({ length: MAX_OVR_COMPOSITION.elite }).map((_, i) => {
              const isBase = i < BASE_OVR_COMPOSITION.elite;
              const isActive =
                i < BASE_OVR_COMPOSITION.elite + ovrSelectionCounts.elite;
              const isNewlySelected = isActive && !isBase;

              return (
                <div
                  key={i}
                  className={cn(
                    "flex-1 rounded-sm transition-all duration-500",
                    isActive
                      ? "bg-rating-elite shadow-[0_0_8px_var(--rating-elite)]"
                      : "bg-muted/30 border border-border/50",
                    isNewlySelected && "animate-pulse brightness-125",
                  )}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
