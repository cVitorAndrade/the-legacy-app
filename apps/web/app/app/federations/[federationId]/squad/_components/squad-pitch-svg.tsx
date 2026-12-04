interface SquadPitchSvgProps {
  showPositionZones: boolean;
  showCenterSnapLine: boolean;
  activeSlotCoords: { x: number; y: number } | null;
}

export function SquadPitchSvg({
  showPositionZones,
  showCenterSnapLine,
  activeSlotCoords,
}: SquadPitchSvgProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 1040"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full select-none"
    >
      <defs>
        {/* Faixas alternadas de corte de grama noturna (mesmo DNA do Centro de Treinos) */}
        <pattern
          id="sq-turf-stripes"
          width="800"
          height="104"
          patternUnits="userSpaceOnUse"
        >
          <rect
            x="0"
            y="0"
            width="800"
            height="52"
            fill="var(--primary)"
            fillOpacity="0.065"
          />
          <rect
            x="0"
            y="52"
            width="800"
            height="52"
            fill="var(--background)"
            fillOpacity="0.24"
          />
        </pattern>

        {/* Grade tática de telemetria */}
        <pattern
          id="sq-tactical-grid"
          width="40"
          height="40"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 40 0 L 0 0 0 40"
            fill="none"
            stroke="var(--foreground)"
            strokeOpacity={showPositionZones ? "0.07" : "0.038"}
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        </pattern>

        {/* Refletores de estádio nos 4 cantos */}
        <radialGradient id="sq-floodlight-tl" cx="0%" cy="0%" r="52%">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.18" />
          <stop offset="55%" stopColor="var(--secondary)" stopOpacity="0.04" />
          <stop offset="100%" stopColor="var(--background)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sq-floodlight-tr" cx="100%" cy="0%" r="52%">
          <stop offset="0%" stopColor="var(--secondary)" stopOpacity="0.16" />
          <stop offset="55%" stopColor="var(--primary)" stopOpacity="0.04" />
          <stop offset="100%" stopColor="var(--background)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sq-floodlight-bl" cx="0%" cy="100%" r="48%">
          <stop offset="0%" stopColor="var(--secondary)" stopOpacity="0.12" />
          <stop offset="100%" stopColor="var(--background)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sq-floodlight-br" cx="100%" cy="100%" r="48%">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.14" />
          <stop offset="100%" stopColor="var(--background)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sq-center-glow" cx="50%" cy="50%" r="46%">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.09" />
          <stop offset="100%" stopColor="var(--background)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Base de gramado noturno + listras + refletores */}
      <rect width="800" height="1040" fill="url(#sq-turf-stripes)" />
      <rect width="800" height="1040" fill="url(#sq-tactical-grid)" />
      <rect width="800" height="1040" fill="url(#sq-floodlight-tl)" />
      <rect width="800" height="1040" fill="url(#sq-floodlight-tr)" />
      <rect width="800" height="1040" fill="url(#sq-floodlight-bl)" />
      <rect width="800" height="1040" fill="url(#sq-floodlight-br)" />
      <rect width="800" height="1040" fill="url(#sq-center-glow)" />

      {/* Guias de zonas táticas PES 6 no modo Posição Livre */}
      {showPositionZones && (
        <g
          fill="none"
          stroke="var(--secondary)"
          strokeOpacity="0.24"
          strokeWidth="1.25"
          strokeDasharray="6 6"
        >
          {/* Faixas horizontais de setor (Ataque / Armação / Meio / Volante / Defesa) */}
          <line
            x1="32"
            y1="312"
            x2="768"
            y2="312"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1="32"
            y1="436"
            x2="768"
            y2="436"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1="32"
            y1="582"
            x2="768"
            y2="582"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1="32"
            y1="697"
            x2="768"
            y2="697"
            vectorEffect="non-scaling-stroke"
          />

          {/* Corredores laterais vs faixa central */}
          <line
            x1="208"
            y1="36"
            x2="208"
            y2="920"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1="592"
            y1="36"
            x2="592"
            y2="920"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      )}

      {/* Eixo central magnético ao arrastar atleta no modo Posição Livre */}
      {showCenterSnapLine && (
        <line
          x1="400"
          y1="36"
          x2="400"
          y2="1004"
          stroke="var(--primary)"
          strokeOpacity="0.65"
          strokeWidth="1.75"
          strokeDasharray="5 4"
          vectorEffect="non-scaling-stroke"
        />
      )}

      {/* Mira tática dinâmica sob o atleta em movimento livre */}
      {activeSlotCoords && (
        <g
          fill="none"
          stroke="var(--primary)"
          strokeOpacity="0.45"
          strokeWidth="1.25"
        >
          <line
            x1="32"
            y1={(activeSlotCoords.y / 100) * 1040}
            x2="768"
            y2={(activeSlotCoords.y / 100) * 1040}
            strokeDasharray="3 5"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1={(activeSlotCoords.x / 100) * 800}
            y1="36"
            x2={(activeSlotCoords.x / 100) * 800}
            y2="1004"
            strokeDasharray="3 5"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      )}

      {/* ===== MARCAÇÕES OFICIAIS DO CAMPO ===== */}
      <g
        fill="none"
        stroke="color-mix(in srgb, var(--primary) 40%, var(--foreground))"
        strokeOpacity="0.34"
        strokeWidth="1.75"
      >
        {/* Linhas laterais e de fundo */}
        <rect
          x="32"
          y="36"
          width="736"
          height="968"
          rx="4"
          vectorEffect="non-scaling-stroke"
        />

        {/* Linha do meio-campo e círculo central (cy = 520) */}
        <line
          x1="32"
          y1="520"
          x2="768"
          y2="520"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx="400"
          cy="520"
          r="94"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx="400"
          cy="520"
          r="4.5"
          fill="var(--primary)"
          fillOpacity="0.58"
        />

        {/* Grande área superior (Gol adversário) */}
        <rect
          x="184"
          y="36"
          width="432"
          height="172"
          vectorEffect="non-scaling-stroke"
        />
        {/* Pequena área superior */}
        <rect
          x="298"
          y="36"
          width="204"
          height="62"
          vectorEffect="non-scaling-stroke"
        />
        {/* Baliza superior */}
        <rect
          x="342"
          y="16"
          width="116"
          height="20"
          strokeDasharray="4 3"
          strokeOpacity="0.52"
          vectorEffect="non-scaling-stroke"
        />
        {/* Pênalti + meia-lua superior */}
        <circle
          cx="400"
          cy="152"
          r="4"
          fill="var(--primary)"
          fillOpacity="0.55"
        />
        <path
          d="M 326 208 A 82 82 0 0 0 474 208"
          vectorEffect="non-scaling-stroke"
        />

        {/* Grande área inferior (Própria meta) */}
        <rect
          x="184"
          y="832"
          width="432"
          height="172"
          vectorEffect="non-scaling-stroke"
        />
        {/* Pequena área inferior */}
        <rect
          x="298"
          y="942"
          width="204"
          height="62"
          vectorEffect="non-scaling-stroke"
        />
        {/* Baliza inferior */}
        <rect
          x="342"
          y="1004"
          width="116"
          height="20"
          strokeDasharray="4 3"
          strokeOpacity="0.52"
          vectorEffect="non-scaling-stroke"
        />
        {/* Pênalti + meia-lua inferior */}
        <circle
          cx="400"
          cy="888"
          r="4"
          fill="var(--primary)"
          fillOpacity="0.55"
        />
        <path
          d="M 326 832 A 82 82 0 0 1 474 832"
          vectorEffect="non-scaling-stroke"
        />

        {/* Arcos de escanteio */}
        <path
          d="M 32 58 A 22 22 0 0 0 54 36"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 746 36 A 22 22 0 0 0 768 58"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 32 982 A 22 22 0 0 1 54 1004"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 746 1004 A 22 22 0 0 1 768 982"
          vectorEffect="non-scaling-stroke"
        />
      </g>
    </svg>
  );
}
