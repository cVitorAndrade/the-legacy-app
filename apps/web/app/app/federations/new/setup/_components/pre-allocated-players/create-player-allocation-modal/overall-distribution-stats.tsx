import { cn } from "@repo/ui/lib/utils";
import type { PlayerRating } from "../../../../../../../../types/players";

export type OverallAllocationStatRow = {
  id: string;
  label: string;
  tier: PlayerRating;
  base: number;
  added: number;
  minRequired: number;
  globalSurplusRemaining?: number;
};

interface OverallDistributionStatsProps {
  rows: OverallAllocationStatRow[];
  hasCustomRules?: boolean;
  freeOverallSlotsTotal?: number;
  freeOverallSlotsRemaining?: number;
  hasInvalidRules?: boolean;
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

/**
 * Painel de progresso das Faixas de Overall no Modal de Alocação Direta (`DRF-OVR-01`, `A04-08`).
 * Exibe cota mínima garantida (`COTA OK 2/2`), consumo legítimo de vagas livres (`3/2 (+1 livre)`)
 * e o saldo de `Vagas livres de OVR: X/Y`, sinalizando erro apenas em violação real.
 */
export function OverallDistributionStats({
  rows,
  hasCustomRules = true,
  freeOverallSlotsTotal = 0,
  freeOverallSlotsRemaining = 0,
  hasInvalidRules = false,
}: OverallDistributionStatsProps) {
  const isFreeSlotsOverflow = hasCustomRules && freeOverallSlotsRemaining < 0;
  const isFreeSlotsExhausted = hasCustomRules && freeOverallSlotsRemaining === 0;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider">
          Faixas de Overall
        </h4>

        {hasCustomRules ? (
          <span
            className={cn(
              "font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm border tabular-nums",
              isFreeSlotsOverflow
                ? "bg-destructive/15 border-destructive/40 text-destructive"
                : isFreeSlotsExhausted
                  ? "bg-quaternary/15 border-quaternary/40 text-quaternary"
                  : "bg-secondary/10 border-secondary/30 text-secondary",
            )}
          >
            Vagas livres de OVR: {Math.max(0, freeOverallSlotsRemaining)}/
            {freeOverallSlotsTotal}
          </span>
        ) : (
          <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider">
            Sem cotas por OVR
          </span>
        )}
      </div>

      {hasCustomRules && isFreeSlotsExhausted && !hasInvalidRules && (
        <p className="font-mono text-[10px] text-quaternary bg-quaternary/5 border border-quaternary/30 rounded-md px-2.5 py-1.5">
          Vagas livres esgotadas — selecione atletas das faixas de OVR ainda
          pendentes.
        </p>
      )}

      {hasCustomRules && isFreeSlotsOverflow && (
        <p
          role="alert"
          className="font-mono text-[10px] text-destructive bg-destructive/10 border border-destructive/40 rounded-md px-2.5 py-1.5"
        >
          Excede em {Math.abs(freeOverallSlotsRemaining)} vaga(s) o limite de
          vagas livres de OVR deste clube.
        </p>
      )}

      <div className="bg-bento-card p-3.5 rounded-lg border border-border/70 space-y-3">
        {rows.map((row) => {
          const style = TIER_STYLES[row.tier];
          const total = row.base + row.added;
          const minRequired = Math.max(1, row.minRequired);
          const pendingForQuota = Math.max(0, minRequired - total);
          const freeUsedInRule = hasCustomRules
            ? Math.max(0, total - minRequired)
            : 0;
          const isQuotaMet = hasCustomRules && total >= minRequired;
          const hasGlobalViolation =
            row.globalSurplusRemaining !== undefined &&
            row.globalSurplusRemaining < 0;
          const isRealError =
            hasInvalidRules ||
            hasGlobalViolation ||
            (freeUsedInRule > 0 && isFreeSlotsOverflow);

          const displaySegments = Math.min(minRequired, 12);
          const scaledBase =
            row.base > 0
              ? Math.max(
                  1,
                  Math.min(
                    displaySegments,
                    Math.round(
                      (Math.min(row.base, minRequired) / minRequired) *
                        displaySegments,
                    ),
                  ),
                )
              : 0;
          const scaledTotal =
            total > 0
              ? Math.min(
                  displaySegments,
                  Math.max(
                    scaledBase + (row.added > 0 ? 1 : 0),
                    Math.round(
                      (Math.min(total, minRequired) / minRequired) *
                        displaySegments,
                    ),
                  ),
                )
              : 0;

          let statusText: string | null = null;
          let statusToneClass = "text-muted-foreground";
          if (hasCustomRules) {
            if (isRealError) {
              statusText = hasInvalidRules
                ? "Regra inválida"
                : hasGlobalViolation
                  ? "Sem sobra global"
                  : "Excede vagas livres";
              statusToneClass = "text-destructive";
            } else if (freeUsedInRule > 0) {
              statusText = null;
            } else if (isQuotaMet) {
              statusText = "COTA OK";
              statusToneClass = "text-primary";
            } else {
              statusText = `Falta ${pendingForQuota}`;
              statusToneClass = "text-muted-foreground";
            }
          }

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
                        isRealError
                          ? "bg-destructive/15 text-destructive"
                          : style.deltaClass,
                      )}
                    >
                      +{row.added}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  {statusText && (
                    <span
                      className={cn(
                        "font-mono text-[9px] font-bold uppercase tracking-wider",
                        statusToneClass,
                      )}
                    >
                      {statusText}
                    </span>
                  )}
                  <span
                    className={cn(
                      "font-heading text-xs font-black",
                      isRealError
                        ? "text-destructive"
                        : freeUsedInRule > 0
                          ? "text-secondary"
                          : isQuotaMet
                            ? "text-primary"
                            : style.textClass,
                    )}
                  >
                    {total}
                    <span className="text-muted-foreground font-bold text-[10px]">
                      /{minRequired}
                    </span>
                    {hasCustomRules && freeUsedInRule > 0 && !isRealError && (
                      <span className="text-[10px] font-mono text-secondary ml-1">
                        (+{freeUsedInRule}{" "}
                        {freeUsedInRule === 1 ? "livre" : "livres"})
                      </span>
                    )}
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
                          ? isRealError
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
