"use client";

import { useId } from "react";
import { cn } from "@repo/ui/lib/utils";
import type { PositionCategory } from "../../../../../../types/players";
import { getPositionVisuals } from "./position-visuals";

const GOALKEEPER_JERSEY_PATH =
  "M44 23 C48 31, 72 31, 76 23 L89 28 L104 53 L92 61 L85 50 L85 95 C85 97.5, 83 99, 80.5 99 L39.5 99 C37 99, 35 97.5, 35 95 L35 50 L28 61 L16 53 L31 28 Z";

const OUTFIELD_JERSEY_PATH =
  "M44 23 C48 31, 72 31, 76 23 L89 29 L101 48 L89 55 L84 48 L84 95 C84 97.5, 82 99, 79.5 99 L40.5 99 C38 99, 36 97.5, 36 95 L36 48 L31 55 L19 48 L31 29 Z";

interface PlayerCardCrestProps {
  shirtNumber: number;
  category: PositionCategory;
  isElite?: boolean;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Arte vetorial de camisa tática estilo PES 6 com acabamento metálico escuro
 * e frisos exclusivamente na cor do setor do atleta (sem mistura de cores).
 */
export function PlayerCardCrest({
  shirtNumber,
  category,
  isElite = false,
  size = "md",
  className,
}: PlayerCardCrestProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const bodyGradId = `jersey-body-${uid}`;
  const sheenGradId = `jersey-sheen-${uid}`;
  const rimGradId = `jersey-rim-${uid}`;
  const posVisuals = getPositionVisuals(category);
  const isGoalkeeper = category === "GK";
  const jerseyPath = isGoalkeeper
    ? GOALKEEPER_JERSEY_PATH
    : OUTFIELD_JERSEY_PATH;

  const dimensions = size === "sm" ? "h-16 w-16" : "h-24 w-24";

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative flex shrink-0 items-center justify-center select-none",
        dimensions,
        posVisuals.jerseyAccentClass,
        className,
      )}
    >
      {/* Halo suave sem filtro CSS blur (gradiente radial puro = zero custo de rasterização) */}
      <div
        className="pointer-events-none absolute -inset-2 rounded-full opacity-55 transition-opacity duration-200 group-hover:opacity-85"
        style={{
          background: `radial-gradient(circle, color-mix(in srgb, ${posVisuals.cssVar} 32%, transparent) 0%, color-mix(in srgb, ${posVisuals.cssVar} 10%, transparent) 42%, transparent 72%)`,
        }}
      />

      <svg
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 h-full w-full"
      >
        <defs>
          <linearGradient
            id={bodyGradId}
            x1="60"
            y1="12"
            x2="60"
            y2="108"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--card)" />
            <stop offset="55%" stopColor="var(--bento-card)" />
            <stop offset="100%" stopColor="var(--background)" />
          </linearGradient>

          <linearGradient
            id={sheenGradId}
            x1="18"
            y1="16"
            x2="102"
            y2="96"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
            <stop offset="45%" stopColor="currentColor" stopOpacity="0.06" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.18" />
          </linearGradient>

          <linearGradient
            id={rimGradId}
            x1="20"
            y1="12"
            x2="100"
            y2="108"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.9" />
            <stop offset="50%" stopColor="currentColor" stopOpacity="0.35" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.85" />
          </linearGradient>
        </defs>

        {/* Hexágono tático de fundo discreto */}
        <polygon
          points="60,5 108,32 108,88 60,115 12,88 12,32"
          fill="var(--background)"
          fillOpacity="0.55"
          stroke="currentColor"
          strokeOpacity={isElite ? "0.42" : "0.24"}
          strokeWidth="1.25"
        />

        {/* Anel interno pontilhado para cartas Elite (OVR >= 90) */}
        {isElite && (
          <polygon
            points="60,11 102,35 102,85 60,109 18,85 18,35"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.3"
            strokeWidth="0.9"
            strokeDasharray="3 3"
          />
        )}

        {/* Silhueta da camisa */}
        <path
          d={jerseyPath}
          fill={`url(#${bodyGradId})`}
          stroke={`url(#${rimGradId})`}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Sobreposição sutil de brilho direcional */}
        <path d={jerseyPath} fill={`url(#${sheenGradId})`} />

        {/* Gola com acabamento na cor da posição */}
        <path
          d="M44 23 C49 32, 71 32, 76 23"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Listras sutis nos ombros */}
        <path
          d="M32 30 L42 25 M88 30 L78 25"
          stroke="currentColor"
          strokeOpacity="0.8"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Punhos das mangas na cor da posição */}
        {isGoalkeeper ? (
          <>
            <path
              d="M18 52 L28 59"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M102 52 L92 59"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <path
              d="M21 47 L31 53"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M99 47 L89 53"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Número da camisa com classe font-heading (Space Grotesk) e contraste AAA */}
        <text
          x="60"
          y="72"
          textAnchor="middle"
          fill="var(--foreground)"
          className="font-heading"
          fontWeight="900"
          fontSize={shirtNumber >= 10 ? "28" : "30"}
          letterSpacing="-1"
        >
          {shirtNumber}
        </text>

        {/* Detalhe inferior da barra da camisa */}
        <line
          x1="44"
          y1="92"
          x2="76"
          y2="92"
          stroke="currentColor"
          strokeOpacity="0.55"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
