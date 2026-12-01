import { cn } from "@repo/ui/lib/utils";
import type { PlayerRating } from "../../../../../../../../types/players";

export type OverallAllocationStatRow = {
  id: string;
  label: string;
  tier: PlayerRating;
  base: number;
  added: number;
  max: number;
};

interface OverallDistributionStatsProps {
  rows: OverallAllocationStatRow[];
  hasCustomRules?: boolean;
}

const TIER_STYLES: Record<
  PlayerRating,
  { textClass: string; barClass: string; deltaClass: string }
> = {
  common: {
    textClass: "text-rating-common",
    barClass: "bg-rating-common",
    deltaClass: "bg-rating-common/15 text-rating-common",
  },
  good: {
    textClass: "text-rating-good",
    barClass: "bg-rating-good",
    deltaClass: "bg-rating-good/15 text-rating-good",
  },
  great: {
    textClass: "text-rating-great",
    barClass: "bg-rating-great",
    deltaClass: "bg-rating-great/15 text-rating-great",
  },
  elite: {
    textClass: "text-rating-elite",
    barClass: "bg-rating-elite",
    deltaClass: "bg-rating-elite/15 text-rating-elite",
  },
};

export function OverallDistributionStats({
  rows,
  hasCustomRules = true,
}: OverallDistributionStatsProps) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider">
          Faixas de Overall
        </h4>
        <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider">
          {hasCustomRules ? "Regras ativas" : "Sem limite por OVR"}
        </span>
      </div>

      <div className="bg-bento-card p-3.5 rounded-lg border border-border/70 space-y-3">
        {rows.map((row) => {
          const style = TIER_STYLES[row.tier];
          const total = row.base + row.added;
          const max = Math.max(1, row.max);
          const remaining = Math.max(0, max - total);
          const isOverflow = total > max;
          const displaySegments = Math.min(max, 12);
          const scaledBase =
            row.base > 0
              ? Math.max(
                  1,
                  Math.min(
                    displaySegments,
                    Math.round((row.base / max) * displaySegments),
                  ),
                )
              : 0;
          const scaledTotal =
            total > 0
              ? Math.min(
                  displaySegments,
                  Math.max(
                    scaledBase + (row.added > 0 ? 1 : 0),
                    Math.round((total / max) * displaySegments),
                  ),
                )
              : 0;

          return (
            <div key={row.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={cn(
                      "font-heading text-xs uppercase tracking-wider truncate",
                      row.added > 0
                        ? "font-black text-foreground"
                        : "font-bold text-foreground/85",
                    )}
                  >
                    {row.label}
                  </span>

                  {row.added > 0 && (
                    <span
                      className={cn(
                        "font-mono text-[9px] font-bold px-1.5 py-0.5 rounded-sm leading-none tabular-nums shrink-0",
                        isOverflow
                          ? "bg-destructive/15 text-destructive"
                          : style.deltaClass,
                      )}
                    >
                      +{row.added}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  {hasCustomRules && (
                    <span
                      className={cn(
                        "font-mono text-[9px] font-bold uppercase tracking-wider",
                        isOverflow
                          ? "text-destructive"
                          : remaining === 0
                            ? "text-quaternary"
                            : "text-muted-foreground",
                      )}
                    >
                      {isOverflow
                        ? "Excede"
                        : remaining === 0
                          ? "Lotada"
                          : `${remaining} ${remaining === 1 ? "livre" : "livres"}`}
                    </span>
                  )}
                  <span
                    className={cn(
                      "font-heading text-xs font-black",
                      isOverflow ? "text-destructive" : style.textClass,
                    )}
                  >
                    {total}
                    <span className="text-muted-foreground font-bold text-[10px]">
                      /{max}
                    </span>
                  </span>
                </div>
              </div>

              <div className="flex gap-1 h-1.5 w-full" aria-hidden="true">
                {Array.from({ length: displaySegments }).map((_, i) => {
                  const isBase = i < scaledBase;
                  const isActive = i < scaledTotal;
                  const isNewlySelected = isActive && !isBase;

                  return (
                    <div
                      key={i}
                      className={cn(
                        "flex-1 rounded-sm transition-all motion-reduce:transition-none duration-300",
                        isActive
                          ? isOverflow
                            ? "bg-destructive"
                            : isNewlySelected
                              ? cn(
                                  style.barClass,
                                  "motion-safe:animate-pulse brightness-125",
                                )
                              : cn(style.barClass, "opacity-65")
                          : "bg-muted/35 border border-border/50",
                      )}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
