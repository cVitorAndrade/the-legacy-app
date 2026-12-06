"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@repo/ui/components/ui/tooltip";
import { cn } from "@repo/ui/lib/utils";
import {
  createFormTooltipController,
  type FormTooltipController,
} from "./recent-form-tooltip-controller";
import type { FormOutcome, RecentFormMatch } from "./standings-engine";

const FormTooltipContext = createContext<FormTooltipController | null>(null);

export function RecentFormTooltipProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [controller] = useState<FormTooltipController>(() =>
    createFormTooltipController({
      openDelayMs: 120,
      closeGraceMs: 70,
      skipDelayWindowMs: 300,
    }),
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && controller.getSnapshot() !== null) {
        controller.closeAll();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      controller.dispose();
    };
  }, [controller]);

  return (
    <FormTooltipContext.Provider value={controller}>
      <TooltipProvider
        delayDuration={0}
        skipDelayDuration={0}
        disableHoverableContent
      >
        {children}
      </TooltipProvider>
    </FormTooltipContext.Provider>
  );
}

interface RecentFormBadgesProps {
  matches: readonly RecentFormMatch[];
  size?: "sm" | "md";
  align?: "center" | "right";
}

const FORM_OUTCOME_META: Record<
  FormOutcome,
  {
    letter: string;
    label: string;
    badgeClass: string;
    barClass: string;
    pillClass: string;
  }
> = {
  W: {
    letter: "V",
    label: "Vitória",
    badgeClass: "border-primary/45 bg-primary/20 text-primary",
    barClass: "bg-primary",
    pillClass: "border-primary/45 bg-primary/15 text-primary",
  },
  D: {
    letter: "E",
    label: "Empate",
    badgeClass: "border-quaternary/45 bg-quaternary/18 text-quaternary",
    barClass: "bg-quaternary",
    pillClass: "border-quaternary/45 bg-quaternary/15 text-quaternary",
  },
  L: {
    letter: "D",
    label: "Derrota",
    badgeClass: "border-tertiary/45 bg-tertiary/20 text-tertiary",
    barClass: "bg-tertiary",
    pillClass: "border-tertiary/45 bg-tertiary/15 text-tertiary",
  },
};

function RecentFormBadgeItem({
  match,
  size,
}: {
  match: RecentFormMatch;
  size: "sm" | "md";
}) {
  const controller = useContext(FormTooltipContext);

  const subscribe = useCallback(
    (listener: () => void) =>
      controller ? controller.subscribe(listener) : () => undefined,
    [controller],
  );

  const getSnapshot = useCallback(
    () => (controller ? controller.getSnapshot() === match.id : false),
    [controller, match.id],
  );

  const isOpen = useSyncExternalStore(subscribe, getSnapshot, () => false);

  const meta = FORM_OUTCOME_META[match.outcome];
  const homeAbbr = match.isHome
    ? match.clubAbbreviation
    : match.opponentAbbreviation;
  const awayAbbr = match.isHome
    ? match.opponentAbbreviation
    : match.clubAbbreviation;
  const homeName = match.isHome ? match.clubName : match.opponentName;
  const awayName = match.isHome ? match.opponentName : match.clubName;
  const homeScore = match.isHome ? match.clubScore : match.opponentScore;
  const awayScore = match.isHome ? match.opponentScore : match.clubScore;

  const ariaLabel = `${match.roundLabel}: ${meta.label} — ${homeName} ${homeScore} a ${awayScore} ${awayName} (${match.isHome ? "Casa" : "Fora"})`;

  return (
    <Tooltip open={controller ? isOpen : undefined} disableHoverableContent>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          onPointerEnter={(event) => {
            if (event.pointerType === "touch") return;
            controller?.enter(match.id);
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === "touch") return;
            controller?.leave(match.id);
          }}
          onPointerDown={(event) => {
            if (event.pointerType === "touch") {
              controller?.toggle(match.id);
            }
          }}
          onFocus={() => controller?.enterImmediate(match.id)}
          onBlur={() => controller?.leave(match.id)}
          onClick={(event) => event.preventDefault()}
          className={cn(
            "inline-flex cursor-help items-center justify-center border font-heading font-black transition-all hover:brightness-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            size === "sm"
              ? "size-4 rounded-xs text-[9px]"
              : "size-5 rounded-sm text-[10px]",
            isOpen && "brightness-125 ring-1 ring-foreground/40",
            meta.badgeClass,
          )}
        >
          {meta.letter}
        </button>
      </TooltipTrigger>

      <TooltipContent
        side="top"
        sideOffset={6}
        collisionPadding={12}
        className="pointer-events-none w-56 overflow-hidden rounded-xl border border-border bg-popover p-0 text-popover-foreground shadow-2xl data-[state=closed]:animate-none motion-reduce:animate-none"
      >
        <div
          aria-hidden="true"
          className={cn("h-1 w-full", meta.barClass)}
        />

        <div className="space-y-2 p-3 tabular-nums">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-[10px] font-semibold uppercase text-muted-foreground">
              {match.roundLabel}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <span className="rounded-xs border border-border/80 bg-card px-1.5 py-0.25 font-heading text-[8px] font-bold uppercase tracking-widest text-muted-foreground">
                {match.isHome ? "Casa" : "Fora"}
              </span>
              <span
                className={cn(
                  "rounded-xs border px-1.5 py-0.25 font-heading text-[8px] font-black uppercase tracking-widest",
                  meta.pillClass,
                )}
              >
                {meta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg border border-border/75 bg-card/70 px-2.5 py-2">
            <span
              className={cn(
                "font-heading text-xs uppercase tracking-wider",
                match.isHome
                  ? "font-black text-foreground"
                  : "font-bold text-muted-foreground",
              )}
            >
              {homeAbbr}
            </span>

            <span className="shrink-0 font-heading text-sm font-black tracking-wide text-foreground">
              {homeScore} – {awayScore}
            </span>

            <span
              className={cn(
                "font-heading text-xs uppercase tracking-wider",
                !match.isHome
                  ? "font-black text-foreground"
                  : "font-bold text-muted-foreground",
              )}
            >
              {awayAbbr}
            </span>
          </div>

          <p className="truncate text-center font-sans text-[11px] text-muted-foreground">
            {homeName} vs {awayName}
          </p>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

export function RecentFormBadges({
  matches,
  size = "md",
  align = "center",
}: RecentFormBadgesProps) {
  if (matches.length === 0) {
    return <span className="font-mono text-muted-foreground">—</span>;
  }

  return (
    <div
      className={cn(
        "inline-flex items-center",
        size === "sm" ? "gap-0.5" : "gap-1",
        align === "right" ? "justify-end" : "justify-center",
      )}
    >
      {matches.map((match) => (
        <RecentFormBadgeItem key={match.id} match={match} size={size} />
      ))}
    </div>
  );
}
