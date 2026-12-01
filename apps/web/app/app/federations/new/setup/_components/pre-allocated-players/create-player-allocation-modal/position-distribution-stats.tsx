import { cn } from "@repo/ui/lib/utils";
import type { PositionCategory } from "../../../../../../../../types/players";

interface PositionDistributionStatsProps {
  baseComposition: Record<PositionCategory, number>;
  maxComposition: Record<PositionCategory, number>;
  selectionCounts: Record<PositionCategory, number>;
}

const POSITION_ITEMS: ReadonlyArray<{
  key: PositionCategory;
  label: string;
  barClass: string;
  activeBorderClass: string;
  activeTextClass: string;
  deltaBgClass: string;
}> = [
  {
    key: "GK",
    label: "Goleiros",
    barClass: "bg-pos-goalkeeper",
    activeBorderClass: "border-pos-goalkeeper/60 bg-pos-goalkeeper/5",
    activeTextClass: "text-pos-goalkeeper",
    deltaBgClass: "bg-pos-goalkeeper/15 text-pos-goalkeeper",
  },
  {
    key: "DEF",
    label: "Defensores",
    barClass: "bg-pos-defender",
    activeBorderClass: "border-pos-defender/60 bg-pos-defender/5",
    activeTextClass: "text-pos-defender",
    deltaBgClass: "bg-pos-defender/15 text-pos-defender",
  },
  {
    key: "MID",
    label: "Meio-campo",
    barClass: "bg-pos-midfielder",
    activeBorderClass: "border-pos-midfielder/60 bg-pos-midfielder/5",
    activeTextClass: "text-pos-midfielder",
    deltaBgClass: "bg-pos-midfielder/15 text-pos-midfielder",
  },
  {
    key: "FWD",
    label: "Atacantes",
    barClass: "bg-pos-forward",
    activeBorderClass: "border-pos-forward/60 bg-pos-forward/5",
    activeTextClass: "text-pos-forward",
    deltaBgClass: "bg-pos-forward/15 text-pos-forward",
  },
];

export function PositionDistributionStats({
  baseComposition,
  maxComposition,
  selectionCounts,
}: PositionDistributionStatsProps) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider">
          Cotas por Setor
        </h4>
        <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider">
          Base + seleção
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {POSITION_ITEMS.map((item) => {
          const base = baseComposition[item.key];
          const added = selectionCounts[item.key];
          const total = base + added;
          const max = Math.max(1, maxComposition[item.key]);
          const isHighlighted = added > 0;
          const isOverflow = total > max;
          const isFull = total >= max;
          const pct = Math.min(100, Math.round((total / max) * 100));

          return (
            <div
              key={item.key}
              className={cn(
                "rounded-lg border p-2.5 flex flex-col gap-2 transition-colors motion-reduce:transition-none",
                isOverflow
                  ? "border-destructive/60 bg-destructive/5"
                  : isHighlighted
                    ? item.activeBorderClass
                    : "border-border/70 bg-bento-card",
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={cn(
                    "font-heading font-black text-xs uppercase tracking-wider",
                    isOverflow
                      ? "text-destructive"
                      : isHighlighted || base > 0
                        ? item.activeTextClass
                        : "text-muted-foreground",
                  )}
                >
                  {item.key}
                </span>

                {isOverflow ? (
                  <span className="font-mono text-[9px] font-bold uppercase text-destructive">
                    Excede
                  </span>
                ) : added > 0 ? (
                  <span
                    className={cn(
                      "font-mono text-[9px] font-bold px-1 py-0.5 rounded-sm leading-none tabular-nums",
                      item.deltaBgClass,
                    )}
                  >
                    +{added}
                  </span>
                ) : isFull ? (
                  <span className="font-mono text-[9px] font-bold uppercase text-quaternary">
                    Cheio
                  </span>
                ) : null}
              </div>

              <div className="font-heading font-black text-base leading-none tabular-nums text-foreground">
                <span className={isOverflow ? "text-destructive" : undefined}>
                  {total}
                </span>
                <span className="text-xs font-bold text-muted-foreground">
                  /{max}
                </span>
              </div>

              <div
                aria-hidden="true"
                className="h-1 w-full rounded-full bg-muted/60 overflow-hidden"
              >
                <div
                  className={cn(
                    "h-full rounded-full transition-all motion-reduce:transition-none duration-300",
                    isOverflow ? "bg-destructive" : item.barClass,
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
