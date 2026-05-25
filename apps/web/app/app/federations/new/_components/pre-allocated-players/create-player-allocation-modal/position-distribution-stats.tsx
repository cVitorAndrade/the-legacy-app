import { cn } from "@repo/ui/lib/utils";

type PositionCategory = "GK" | "DEF" | "MID" | "FWD";

interface PositionDistributionStatsProps {
  selectionCounts: Record<PositionCategory, number>;
}

const BASE_COMPOSITION = { GK: 1, DEF: 3, MID: 2, FWD: 2 } as const;
const MAX_COMPOSITION = { GK: 2, DEF: 5, MID: 4, FWD: 3 } as const;

export function PositionDistributionStats({
  selectionCounts,
}: PositionDistributionStatsProps) {
  return (
    <div>
      <div className="flex justify-between items-end border-b border-border/40 pb-3">
        <div className="flex flex-col gap-0.5">
          <h4 className="font-heading font-black text-sm text-foreground uppercase tracking-wider">
            Distribuição de Posição
          </h4>
          <p className="font-sans text-[10px] text-muted-foreground uppercase tracking-widest font-medium">
            Análise de impacto no elenco
          </p>
        </div>
      </div>

      <div className="flex justify-between items-center bg-bento-card p-4 rounded-lg border border-border">
        <div
          className={cn(
            "flex flex-col items-center gap-2 relative transition-all duration-300",
            selectionCounts.GK === 0 &&
              "opacity-50 hover:opacity-100 cursor-default",
          )}
        >
          <div
            className={cn(
              "absolute -inset-2 bg-pos-goalkeeper/25 blur-xl rounded-full z-0 pointer-events-none transition-all duration-700",
              selectionCounts.GK > 0
                ? "opacity-100 scale-100"
                : "opacity-0 scale-75",
            )}
          ></div>
          <div
            className={cn(
              "w-14 h-14 flex items-center justify-center rounded relative z-10 transition-all duration-300 border",
              selectionCounts.GK > 0
                ? "bg-pos-goalkeeper/10 text-pos-goalkeeper border-pos-goalkeeper shadow-[0_0_2px_var(--pos-goalkeeper)] border-2"
                : "bg-transparent border-border text-muted-foreground shadow-sm",
            )}
          >
            <span
              className={cn(
                "font-heading transition-all duration-300",
                selectionCounts.GK > 0
                  ? "font-black text-lg tracking-wider"
                  : "font-bold",
              )}
            >
              GK
            </span>
          </div>
          <span
            className={cn(
              "font-sans text-[11px] tracking-widest relative z-10 rounded-sm transition-all duration-300 border",
              selectionCounts.GK > 0
                ? "font-black text-pos-goalkeeper bg-[#181a1b] border-pos-goalkeeper/40 px-2.5 py-0.5"
                : "text-muted-foreground font-bold border-transparent px-2.5 py-0.5",
            )}
          >
            {BASE_COMPOSITION.GK + selectionCounts.GK}/{MAX_COMPOSITION.GK}
          </span>
        </div>

        <div
          className={cn(
            "flex flex-col items-center gap-2 relative transition-all duration-300",
            selectionCounts.DEF === 0 &&
              "opacity-50 hover:opacity-100 cursor-default",
          )}
        >
          <div
            className={cn(
              "absolute -inset-2 bg-pos-defender/25 blur-xl rounded-full z-0 pointer-events-none transition-all duration-700",
              selectionCounts.DEF > 0
                ? "opacity-100 scale-100"
                : "opacity-0 scale-75",
            )}
          ></div>
          <div
            className={cn(
              "w-14 h-14 flex items-center justify-center rounded relative z-10 transition-all duration-300 border",
              selectionCounts.DEF > 0
                ? "bg-pos-defender/10 text-pos-defender border-pos-defender shadow-[0_0_2px_var(--pos-defender)] border-2"
                : "bg-transparent border-border text-muted-foreground shadow-sm",
            )}
          >
            <span
              className={cn(
                "font-heading transition-all duration-300",
                selectionCounts.DEF > 0
                  ? "font-black text-lg tracking-wider"
                  : "font-bold",
              )}
            >
              DEF
            </span>
          </div>
          <span
            className={cn(
              "font-sans text-[11px] tracking-widest relative z-10 rounded-sm transition-all duration-300 border",
              selectionCounts.DEF > 0
                ? "font-black text-pos-defender border-pos-defender/40 px-2.5 py-0.5 bg-[#181a1b]"
                : "text-muted-foreground font-bold border-transparent px-2.5 py-0.5",
            )}
          >
            {BASE_COMPOSITION.DEF + selectionCounts.DEF}/{MAX_COMPOSITION.DEF}
          </span>
        </div>

        <div
          className={cn(
            "flex flex-col items-center gap-2 relative transition-all duration-300",
            selectionCounts.MID === 0 &&
              "opacity-50 hover:opacity-100 cursor-default",
          )}
        >
          <div
            className={cn(
              "absolute -inset-2 bg-pos-midfielder/25 blur-xl rounded-full z-0 pointer-events-none transition-all duration-700",
              selectionCounts.MID > 0
                ? "opacity-100 scale-100"
                : "opacity-0 scale-75",
            )}
          ></div>
          <div
            className={cn(
              "w-14 h-14 flex items-center justify-center rounded relative z-10 transition-all duration-300 border",
              selectionCounts.MID > 0
                ? "bg-pos-midfielder/10 text-pos-midfielder border-pos-midfielder shadow-[0_0_2px_var(--pos-midfielder)] border-2"
                : "bg-transparent border-border text-muted-foreground shadow-sm",
            )}
          >
            <span
              className={cn(
                "font-heading transition-all duration-300",
                selectionCounts.MID > 0
                  ? "font-black text-lg tracking-wider"
                  : "font-bold",
              )}
            >
              MID
            </span>
          </div>
          <span
            className={cn(
              "font-sans text-[11px] tracking-widest relative z-10 rounded-sm transition-all duration-300 border",
              selectionCounts.MID > 0
                ? "font-black text-pos-midfielder border-pos-midfielder/40 px-2.5 py-0.5 bg-[#181a1b]"
                : "text-muted-foreground font-bold border-transparent px-2.5 py-0.5",
            )}
          >
            {BASE_COMPOSITION.MID + selectionCounts.MID}/{MAX_COMPOSITION.MID}
          </span>
        </div>

        <div
          className={cn(
            "flex flex-col items-center gap-2 relative transition-all duration-300",
            selectionCounts.FWD === 0 &&
              "opacity-50 hover:opacity-100 cursor-default",
          )}
        >
          <div
            className={cn(
              "absolute -inset-2 bg-pos-forward/25 blur-xl rounded-full z-0 pointer-events-none transition-all duration-700",
              selectionCounts.FWD > 0
                ? "opacity-100 scale-100"
                : "opacity-0 scale-75",
            )}
          ></div>
          <div
            className={cn(
              "w-14 h-14 flex items-center justify-center rounded relative z-10 transition-all duration-300 border",
              selectionCounts.FWD > 0
                ? "bg-pos-forward/10 text-pos-forward border-pos-forward shadow-[0_0_2px_var(--pos-forward)] border-2"
                : "bg-transparent border-border text-muted-foreground shadow-sm",
            )}
          >
            <span
              className={cn(
                "font-heading transition-all duration-300",
                selectionCounts.FWD > 0
                  ? "font-black text-lg tracking-wider"
                  : "font-bold",
              )}
            >
              FWD
            </span>
          </div>
          <span
            className={cn(
              "font-sans text-[11px] tracking-widest relative z-10 rounded-sm transition-all duration-300 border",
              selectionCounts.FWD > 0
                ? "font-black text-pos-forward border-pos-forward/40 px-2.5 py-0.5 bg-[#181a1b]"
                : "text-muted-foreground font-bold border-transparent px-2.5 py-0.5",
            )}
          >
            {BASE_COMPOSITION.FWD + selectionCounts.FWD}/{MAX_COMPOSITION.FWD}
          </span>
        </div>
      </div>
    </div>
  );
}
