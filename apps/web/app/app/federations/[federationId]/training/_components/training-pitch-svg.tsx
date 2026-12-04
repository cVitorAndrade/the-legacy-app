import type { TrainingStationId } from "./training-engine";

interface TrainingPitchSvgProps {
  activeStations: ReadonlySet<TrainingStationId>;
  readyStations: ReadonlySet<TrainingStationId>;
  recommendedStations: ReadonlySet<TrainingStationId>;
  hoveredStationId: TrainingStationId | null;
}

export function TrainingPitchSvg({
  activeStations,
  readyStations,
  recommendedStations,
  hoveredStationId,
}: TrainingPitchSvgProps) {
  const getZoneStroke = (stationId: TrainingStationId) => {
    if (readyStations.has(stationId)) return "var(--primary)";
    if (hoveredStationId === stationId) return "var(--primary)";
    if (recommendedStations.has(stationId)) return "var(--primary)";
    if (activeStations.has(stationId)) return "var(--secondary)";
    return "color-mix(in srgb, var(--primary) 34%, var(--foreground))";
  };

  const getZoneOpacity = (stationId: TrainingStationId) => {
    if (
      hoveredStationId === stationId ||
      readyStations.has(stationId) ||
      recommendedStations.has(stationId)
    ) {
      return 0.9;
    }
    if (activeStations.has(stationId)) return 0.65;
    return 0.3;
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 1160"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full select-none"
    >
      <defs>
        {/* Faixas alternadas de corte de grama noturna */}
        <pattern
          id="ct-turf-stripes"
          width="800"
          height="116"
          patternUnits="userSpaceOnUse"
        >
          <rect
            x="0"
            y="0"
            width="800"
            height="58"
            fill="var(--primary)"
            fillOpacity="0.065"
          />
          <rect
            x="0"
            y="58"
            width="800"
            height="58"
            fill="var(--background)"
            fillOpacity="0.24"
          />
        </pattern>

        {/* Grade tática de telemetria */}
        <pattern
          id="ct-tactical-grid"
          width="40"
          height="40"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 40 0 L 0 0 0 40"
            fill="none"
            stroke="var(--foreground)"
            strokeOpacity="0.04"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        </pattern>

        {/* Refletores de estádio nos 4 cantos */}
        <radialGradient id="ct-floodlight-tl" cx="0%" cy="0%" r="52%">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.18" />
          <stop offset="55%" stopColor="var(--secondary)" stopOpacity="0.045" />
          <stop offset="100%" stopColor="var(--background)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ct-floodlight-tr" cx="100%" cy="0%" r="52%">
          <stop offset="0%" stopColor="var(--secondary)" stopOpacity="0.16" />
          <stop offset="55%" stopColor="var(--primary)" stopOpacity="0.045" />
          <stop offset="100%" stopColor="var(--background)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ct-floodlight-bl" cx="0%" cy="100%" r="48%">
          <stop offset="0%" stopColor="var(--secondary)" stopOpacity="0.13" />
          <stop offset="100%" stopColor="var(--background)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ct-floodlight-br" cx="100%" cy="100%" r="48%">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.15" />
          <stop offset="100%" stopColor="var(--background)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ct-center-glow" cx="50%" cy="50%" r="46%">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.1" />
          <stop offset="100%" stopColor="var(--background)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Base de gramado noturno + listras + grade tática */}
      <rect width="800" height="1160" fill="url(#ct-turf-stripes)" />
      <rect width="800" height="1160" fill="url(#ct-tactical-grid)" />
      <rect width="800" height="1160" fill="url(#ct-floodlight-tl)" />
      <rect width="800" height="1160" fill="url(#ct-floodlight-tr)" />
      <rect width="800" height="1160" fill="url(#ct-floodlight-bl)" />
      <rect width="800" height="1160" fill="url(#ct-floodlight-br)" />
      <rect width="800" height="1160" fill="url(#ct-center-glow)" />

      {/* ===== MARCAÇÕES OFICIAIS DO CAMPO (PROPORÇÃO REAL DE ESTÁDIO) ===== */}
      <g
        fill="none"
        stroke="color-mix(in srgb, var(--primary) 40%, var(--foreground))"
        strokeOpacity="0.32"
        strokeWidth="1.75"
      >
        {/* Linhas laterais e de fundo */}
        <rect
          x="32"
          y="36"
          width="736"
          height="1088"
          rx="4"
          vectorEffect="non-scaling-stroke"
        />

        {/* Linha do meio-campo e círculo central (cy = 580) */}
        <line
          x1="32"
          y1="580"
          x2="768"
          y2="580"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx="400"
          cy="580"
          r="102"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx="400"
          cy="580"
          r="4.5"
          fill="var(--primary)"
          fillOpacity="0.58"
        />

        {/* Grande área superior (Ataque) */}
        <rect
          x="184"
          y="36"
          width="432"
          height="190"
          vectorEffect="non-scaling-stroke"
        />
        {/* Pequena área superior */}
        <rect
          x="298"
          y="36"
          width="204"
          height="68"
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
        {/* Marca do pênalti + meia-lua superior */}
        <circle
          cx="400"
          cy="164"
          r="4"
          fill="var(--primary)"
          fillOpacity="0.55"
        />
        <path
          d="M 322 226 A 88 88 0 0 0 478 226"
          vectorEffect="non-scaling-stroke"
        />

        {/* Grande área inferior (Defesa & Goleiro) */}
        <rect
          x="184"
          y="934"
          width="432"
          height="190"
          vectorEffect="non-scaling-stroke"
        />
        {/* Pequena área inferior */}
        <rect
          x="298"
          y="1056"
          width="204"
          height="68"
          vectorEffect="non-scaling-stroke"
        />
        {/* Baliza inferior */}
        <rect
          x="342"
          y="1124"
          width="116"
          height="20"
          strokeDasharray="4 3"
          strokeOpacity="0.52"
          vectorEffect="non-scaling-stroke"
        />
        {/* Marca do pênalti + meia-lua inferior */}
        <circle
          cx="400"
          cy="996"
          r="4"
          fill="var(--primary)"
          fillOpacity="0.55"
        />
        <path
          d="M 322 934 A 88 88 0 0 1 478 934"
          vectorEffect="non-scaling-stroke"
        />

        {/* Arcos de escanteio */}
        <path
          d="M 32 60 A 24 24 0 0 0 56 36"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 744 36 A 24 24 0 0 0 768 60"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 32 1100 A 24 24 0 0 1 56 1124"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 744 1124 A 24 24 0 0 1 768 1100"
          vectorEffect="non-scaling-stroke"
        />
      </g>

      {/* ===== DIAGRAMAS TÁTICOS REAIS DE TREINO NO GRAMADO ===== */}

      {/* 1. ÁREA DE FINALIZAÇÃO: trajetórias de chute + barreira de cones */}
      <g
        fill="none"
        stroke={getZoneStroke("finishing")}
        strokeOpacity={getZoneOpacity("finishing")}
        strokeWidth="1.75"
      >
        <path
          d="M 256 248 Q 310 122 356 40"
          strokeDasharray="6 5"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 544 248 Q 490 122 444 40"
          strokeDasharray="6 5"
          vectorEffect="non-scaling-stroke"
        />
        <circle cx="356" cy="40" r="7" vectorEffect="non-scaling-stroke" />
        <circle cx="444" cy="40" r="7" vectorEffect="non-scaling-stroke" />
        <polygon
          points="364,242 372,255 356,255"
          fill={getZoneStroke("finishing")}
          fillOpacity="0.45"
        />
        <polygon
          points="400,247 408,260 392,260"
          fill={getZoneStroke("finishing")}
          fillOpacity="0.45"
        />
        <polygon
          points="436,242 444,255 428,255"
          fill={getZoneStroke("finishing")}
          fillOpacity="0.45"
        />
      </g>

      {/* 2. PISTA DE EXPLOSÃO & VELOCIDADE (Corredor Esquerdo) */}
      <g
        fill="none"
        stroke={getZoneStroke("speed_stamina")}
        strokeOpacity={getZoneOpacity("speed_stamina")}
        strokeWidth="1.75"
        className="hidden sm:block md:group-data-[state=expanded]/sidebar-wrapper:hidden xl:group-data-[state=expanded]/sidebar-wrapper:block"
      >
        <line
          x1="62"
          y1="286"
          x2="62"
          y2="506"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1="90"
          y1="286"
          x2="90"
          y2="506"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
        <line x1="62" y1="316" x2="90" y2="316" vectorEffect="non-scaling-stroke" />
        <line x1="62" y1="354" x2="90" y2="354" vectorEffect="non-scaling-stroke" />
        <line x1="62" y1="392" x2="90" y2="392" vectorEffect="non-scaling-stroke" />
        <line x1="62" y1="430" x2="90" y2="430" vectorEffect="non-scaling-stroke" />
        <line x1="62" y1="468" x2="90" y2="468" vectorEffect="non-scaling-stroke" />
        <path
          d="M 110 342 L 122 325 L 134 342"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 110 368 L 122 351 L 134 368"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 110 462 L 122 445 L 134 462"
          vectorEffect="non-scaling-stroke"
        />
      </g>

      {/* 3. CIRCUITO DE DRIBLE & 1x1 (Corredor Direito) */}
      <g
        fill="none"
        stroke={getZoneStroke("dribbling_wing")}
        strokeOpacity={getZoneOpacity("dribbling_wing")}
        strokeWidth="1.75"
        className="hidden sm:block md:group-data-[state=expanded]/sidebar-wrapper:hidden xl:group-data-[state=expanded]/sidebar-wrapper:block"
      >
        <path
          d="M 716 498 Q 672 456 716 414 T 716 330 T 686 276"
          strokeDasharray="6 4"
          vectorEffect="non-scaling-stroke"
        />
        <polygon
          points="706,468 714,480 698,480"
          fill={getZoneStroke("dribbling_wing")}
          fillOpacity="0.45"
        />
        <polygon
          points="724,424 732,436 716,436"
          fill={getZoneStroke("dribbling_wing")}
          fillOpacity="0.45"
        />
        <polygon
          points="706,380 714,392 698,392"
          fill={getZoneStroke("dribbling_wing")}
          fillOpacity="0.45"
        />
        <polygon
          points="724,336 732,348 716,348"
          fill={getZoneStroke("dribbling_wing")}
          fillOpacity="0.45"
        />
        <polygon
          points="704,292 712,304 696,304"
          fill={getZoneStroke("dribbling_wing")}
          fillOpacity="0.45"
        />
      </g>

      {/* 4. RONDO & ARMAÇÃO TÁTICA (Círculo Central) */}
      <g
        fill="none"
        stroke={getZoneStroke("passing_playmaking")}
        strokeOpacity={getZoneOpacity("passing_playmaking")}
        strokeWidth="1.75"
      >
        <circle
          cx="400"
          cy="580"
          r="134"
          strokeDasharray="3 6"
          vectorEffect="non-scaling-stroke"
        />
        <polygon
          points="400,486 320,632 480,632"
          strokeDasharray="6 5"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx="400"
          cy="486"
          r="5"
          fill={getZoneStroke("passing_playmaking")}
          fillOpacity="0.45"
        />
        <circle
          cx="320"
          cy="632"
          r="5"
          fill={getZoneStroke("passing_playmaking")}
          fillOpacity="0.45"
        />
        <circle
          cx="480"
          cy="632"
          r="5"
          fill={getZoneStroke("passing_playmaking")}
          fillOpacity="0.45"
        />
      </g>

      {/* 5. BLOCO DEFENSIVO & COBERTURA (Entrada da Área Defensiva) */}
      <g
        fill="none"
        stroke={getZoneStroke("defensive_block")}
        strokeOpacity={getZoneOpacity("defensive_block")}
        strokeWidth="1.75"
      >
        <line
          x1="156"
          y1="824"
          x2="644"
          y2="824"
          strokeDasharray="8 5"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx="224"
          cy="824"
          r="26"
          strokeDasharray="3 4"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx="576"
          cy="824"
          r="26"
          strokeDasharray="3 4"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 224 824 Q 400 778 576 824"
          strokeDasharray="5 5"
          vectorEffect="non-scaling-stroke"
        />
      </g>

      {/* 6. ESTAÇÃO DE GOLEIROS (Pequena Área & Baliza) */}
      <g
        fill="none"
        stroke={getZoneStroke("goalkeeping")}
        strokeOpacity={getZoneOpacity("goalkeeping")}
        strokeWidth="1.75"
      >
        <path
          d="M 326 1118 A 82 82 0 0 1 474 1118"
          strokeDasharray="5 4"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1="400"
          y1="1118"
          x2="332"
          y2="1052"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1="400"
          y1="1118"
          x2="468"
          y2="1052"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx="332"
          cy="1052"
          r="4.5"
          fill={getZoneStroke("goalkeeping")}
          fillOpacity="0.52"
        />
        <circle
          cx="468"
          cy="1052"
          r="4.5"
          fill={getZoneStroke("goalkeeping")}
          fillOpacity="0.52"
        />
      </g>
    </svg>
  );
}
