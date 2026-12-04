import { memo } from "react";
import { cn } from "@repo/ui/lib/utils";
import type { PositionCategory } from "../../../../../../types/players";
import { getPositionVisuals } from "./position-visuals";
import {
  WAVY_BORDER_RAY_PRIMARY,
  WAVY_CARD_INNER_PATH,
  WAVY_CARD_OUTLINE_PATH,
  WAVY_CARD_VIEWBOX,
  WAVY_RAY_COMBINED_MASK_URI,
} from "./wavy-border-geometry";

interface WavyCardFrameProps {
  category: PositionCategory;
  isElite?: boolean;
}

const FRAME_BOX_CLASS =
  "pointer-events-none absolute -left-[2.5%] -top-[1.702%] z-30 h-[103.404%] w-[105%]";

/**
 * Moldura da carta-escudo com raios ondulados trançados em UMA única camada
 * mascarada na GPU (`WAVY_RAY_COMBINED_MASK_URI`, `118cqmax` exato para retrato).
 * A rotação pausa automaticamente fora da viewport e quando um modal está aberto.
 */
export const WavyCardFrame = memo(function WavyCardFrame({
  category,
  isElite = false,
}: WavyCardFrameProps) {
  const posVisuals = getPositionVisuals(category);

  return (
    <>
      {/* Camada 1: Moldura metálica dupla estática do escudo (1 único paint) */}
      <svg
        viewBox={WAVY_CARD_VIEWBOX}
        preserveAspectRatio="none"
        aria-hidden="true"
        className={cn(
          FRAME_BOX_CLASS,
          "overflow-visible",
          posVisuals.jerseyAccentClass,
        )}
      >
        <path
          d={WAVY_CARD_OUTLINE_PATH}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          className="opacity-55 transition-opacity duration-150 group-hover:opacity-95"
        />

        <path
          d={WAVY_CARD_INNER_PATH}
          fill="none"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          className="opacity-22 transition-opacity duration-150 group-hover:opacity-50"
        />

        {/* Trilha estática sutil (garante presença mesmo em prefers-reduced-motion) */}
        <path
          d={WAVY_BORDER_RAY_PRIMARY}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          className={cn(
            "transition-opacity duration-150",
            isElite
              ? "opacity-32 group-hover:opacity-50"
              : "opacity-22 group-hover:opacity-45",
          )}
        />

        {/* Ornamentos discretos no pico superior e na ponta inferior */}
        <polygon
          points="160,7 163.5,11 160,15 156.5,11"
          fill="currentColor"
          className="opacity-70 transition-opacity duration-150 group-hover:opacity-100"
        />
        <polygon
          points="160,455 163.5,459 160,463 156.5,459"
          fill="currentColor"
          className="opacity-65 transition-opacity duration-150 group-hover:opacity-100"
        />
      </svg>

      {/* Camada 2 (única camada GPU por card): raios ondulados trançados orbitando */}
      <div
        aria-hidden="true"
        className={cn(
          FRAME_BOX_CLASS,
          "overflow-hidden transition-opacity duration-150",
          isElite
            ? "opacity-90 group-hover:opacity-100"
            : "opacity-72 group-hover:opacity-100",
        )}
        style={{
          containerType: "size",
          maskImage: WAVY_RAY_COMBINED_MASK_URI,
          WebkitMaskImage: WAVY_RAY_COMBINED_MASK_URI,
          maskSize: "100% 100%",
          WebkitMaskSize: "100% 100%",
          maskRepeat: "no-repeat",
          WebkitMaskRepeat: "no-repeat",
        }}
      >
        <div
          className="shield-energy-rotator absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 will-change-transform motion-safe:animate-[shield-energy-spin_6.5s_linear_infinite]"
          style={{
            width: "122cqmax",
            height: "122cqmax",
            background: `conic-gradient(from 0deg, transparent 0deg, transparent 36deg, ${posVisuals.cssVar} 110deg, var(--foreground) 124deg, transparent 140deg, transparent 216deg, ${posVisuals.cssVar} 290deg, var(--foreground) 304deg, transparent 320deg, transparent 360deg)`,
          }}
        />
      </div>
    </>
  );
});
