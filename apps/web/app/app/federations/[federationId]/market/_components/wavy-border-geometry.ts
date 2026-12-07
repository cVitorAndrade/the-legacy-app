/**
 * Geometria pura da carta-escudo inspirada em `exemplo/image/image.png`,
 * calibrada com área interna ampla (~95.6% de largura útil e arcos superior/
 * inferior compactos) para enquadrar confortavelmente todo o conteúdo do leilão,
 * mais máscara SVG estática de raios ondulados animada 100% na GPU via
 * `transform: rotate(...)` (zero repaint de `stroke-dashoffset` na CPU).
 *
 * Sistema de coordenadas base: 320 x 470 (margem externa de 8 unidades por lado
 * no viewBox `-8 -8 336 486`).
 */

export const CARD_FRAME_WIDTH = 320;
export const CARD_FRAME_HEIGHT = 470;
export const CARD_FRAME_PAD = 8;

export const WAVY_CARD_VIEWBOX = `${-CARD_FRAME_PAD} ${-CARD_FRAME_PAD} ${CARD_FRAME_WIDTH + CARD_FRAME_PAD * 2} ${CARD_FRAME_HEIGHT + CARD_FRAME_PAD * 2}`;

interface Point2D {
  x: number;
  y: number;
}

type Segment =
  | { type: "line"; from: Point2D; to: Point2D }
  | { type: "quad"; from: Point2D; cp: Point2D; to: Point2D };

/**
 * Contorno horário do escudo amplo (320 x 470):
 * - Pico central superior (160, 2) + arcos de ombro elegantes atingindo largura
 *   plena já em y=22 (4.7% da altura), dando folga natural ao topo.
 * - Abas laterais arquitetônicas bem rentes às bordas (x=3..7 -> 95.6% úteis).
 * - Curva inferior começando apenas em y=436 (92.8%) e convergindo à ponta
 *   central (160, 468), enquadrando o botão "Dar Lance" sem aperto.
 */
const SHIELD_WIDE_SEGMENTS: readonly Segment[] = [
  // Pico superior direito e ombro arqueado
  { type: "line", from: { x: 160, y: 2 }, to: { x: 171, y: 10 } },
  {
    type: "quad",
    from: { x: 171, y: 10 },
    cp: { x: 238, y: 4 },
    to: { x: 306, y: 20 },
  },
  // Canto superior direito + aba lateral superior
  { type: "line", from: { x: 306, y: 20 }, to: { x: 317, y: 25 } },
  { type: "line", from: { x: 317, y: 25 }, to: { x: 317, y: 84 } },
  { type: "line", from: { x: 317, y: 84 }, to: { x: 313, y: 89 } },
  // Flanco direito amplo
  { type: "line", from: { x: 313, y: 89 }, to: { x: 313, y: 382 } },
  // Aba lateral inferior direita
  { type: "line", from: { x: 313, y: 382 }, to: { x: 317, y: 388 } },
  { type: "line", from: { x: 317, y: 388 }, to: { x: 317, y: 434 } },
  // Curva inferior direita convergindo na ponta central
  {
    type: "quad",
    from: { x: 317, y: 434 },
    cp: { x: 312, y: 446 },
    to: { x: 294, y: 451 },
  },
  {
    type: "quad",
    from: { x: 294, y: 451 },
    cp: { x: 214, y: 458 },
    to: { x: 160, y: 468 },
  },
  // Curva inferior esquerda subindo da ponta central
  {
    type: "quad",
    from: { x: 160, y: 468 },
    cp: { x: 106, y: 458 },
    to: { x: 26, y: 451 },
  },
  {
    type: "quad",
    from: { x: 26, y: 451 },
    cp: { x: 8, y: 446 },
    to: { x: 3, y: 434 },
  },
  // Aba lateral inferior esquerda
  { type: "line", from: { x: 3, y: 434 }, to: { x: 3, y: 388 } },
  { type: "line", from: { x: 3, y: 388 }, to: { x: 7, y: 382 } },
  // Flanco esquerdo amplo
  { type: "line", from: { x: 7, y: 382 }, to: { x: 7, y: 89 } },
  // Aba lateral superior esquerda + canto superior esquerdo
  { type: "line", from: { x: 7, y: 89 }, to: { x: 3, y: 84 } },
  { type: "line", from: { x: 3, y: 84 }, to: { x: 3, y: 25 } },
  { type: "line", from: { x: 3, y: 25 }, to: { x: 14, y: 20 } },
  // Ombro arqueado esquerdo de volta ao pico central
  {
    type: "quad",
    from: { x: 14, y: 20 },
    cp: { x: 82, y: 4 },
    to: { x: 149, y: 10 },
  },
  { type: "line", from: { x: 149, y: 10 }, to: { x: 160, y: 2 } },
];

function fmt(value: number, precision = 2): string {
  return Number(value.toFixed(precision)).toString();
}

function segmentsToSvgPath(segments: readonly Segment[]): string {
  const first = segments[0];
  if (!first) return "";

  const commands: string[] = [`M ${fmt(first.from.x)} ${fmt(first.from.y)}`];

  for (const seg of segments) {
    if (seg.type === "line") {
      commands.push(`L ${fmt(seg.to.x)} ${fmt(seg.to.y)}`);
    } else {
      commands.push(
        `Q ${fmt(seg.cp.x)} ${fmt(seg.cp.y)} ${fmt(seg.to.x)} ${fmt(seg.to.y)}`,
      );
    }
  }

  commands.push("Z");
  return commands.join(" ");
}

function evaluateSegment(seg: Segment, t: number): Point2D {
  if (seg.type === "line") {
    return {
      x: seg.from.x + (seg.to.x - seg.from.x) * t,
      y: seg.from.y + (seg.to.y - seg.from.y) * t,
    };
  }
  const mt = 1 - t;
  return {
    x: mt * mt * seg.from.x + 2 * mt * t * seg.cp.x + t * t * seg.to.x,
    y: mt * mt * seg.from.y + 2 * mt * t * seg.cp.y + t * t * seg.to.y,
  };
}

/**
 * Converte o contorno do escudo em `clip-path: polygon(...)` nativo de CSS
 * (acelerado diretamente no compositor da GPU, sem máscara SVG por card).
 */
function buildShieldCssClipPolygon(segments: readonly Segment[]): string {
  const points: Point2D[] = [];

  for (const seg of segments) {
    const subdivisions = seg.type === "quad" ? 4 : 1;
    for (let step = 0; step < subdivisions; step += 1) {
      points.push(evaluateSegment(seg, step / subdivisions));
    }
  }

  const coords = points.map(
    (p) =>
      `${fmt((p.x / CARD_FRAME_WIDTH) * 100, 3)}% ${fmt((p.y / CARD_FRAME_HEIGHT) * 100, 3)}%`,
  );

  return `polygon(${coords.join(", ")})`;
}

function samplePerimeterUniformly(
  segments: readonly Segment[],
  targetCount: number,
): Point2D[] {
  const densePoints: Point2D[] = [];
  const stepsPerSegment = 20;

  for (const seg of segments) {
    for (let step = 0; step < stepsPerSegment; step += 1) {
      densePoints.push(evaluateSegment(seg, step / stepsPerSegment));
    }
  }

  const cumulativeLengths: number[] = [0];
  let totalLength = 0;

  for (let i = 1; i <= densePoints.length; i += 1) {
    const prev = densePoints[i - 1]!;
    const curr = densePoints[i % densePoints.length]!;
    totalLength += Math.hypot(curr.x - prev.x, curr.y - prev.y);
    cumulativeLengths.push(totalLength);
  }

  const uniformPoints: Point2D[] = [];
  let cursor = 0;

  for (let i = 0; i < targetCount; i += 1) {
    const targetDist = (i / targetCount) * totalLength;
    while (
      cursor < densePoints.length - 1 &&
      (cumulativeLengths[cursor + 1] ?? 0) < targetDist
    ) {
      cursor += 1;
    }

    const segStartDist = cumulativeLengths[cursor] ?? 0;
    const segEndDist = cumulativeLengths[cursor + 1] ?? totalLength;
    const span = Math.max(0.0001, segEndDist - segStartDist);
    const localT = (targetDist - segStartDist) / span;

    const a = densePoints[cursor]!;
    const b = densePoints[(cursor + 1) % densePoints.length]!;

    uniformPoints.push({
      x: a.x + (b.x - a.x) * localT,
      y: a.y + (b.y - a.y) * localT,
    });
  }

  return uniformPoints;
}

/**
 * Gera um caminho SVG fechado de raios ondulados acompanhando o contorno do escudo.
 */
export function buildWavyBorderRayPath(options: {
  sampleCount: number;
  amplitude: number;
  primaryWaves: number;
  secondaryWaves: number;
  phaseOffset: number;
  outwardBias?: number;
}): string {
  const {
    sampleCount,
    amplitude,
    primaryWaves,
    secondaryWaves,
    phaseOffset,
    outwardBias = 0.7,
  } = options;

  const basePoints = samplePerimeterUniformly(
    SHIELD_WIDE_SEGMENTS,
    sampleCount,
  );
  const displaced: Point2D[] = [];

  for (let i = 0; i < basePoints.length; i += 1) {
    const prev =
      basePoints[(i - 1 + basePoints.length) % basePoints.length]!;
    const curr = basePoints[i]!;
    const next = basePoints[(i + 1) % basePoints.length]!;

    // Tangente horária -> normal externa (dy, -dx) normalizada
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.max(0.0001, Math.hypot(tx, ty));
    const nx = ty / len;
    const ny = -tx / len;

    const angle = (i / basePoints.length) * Math.PI * 2;
    const wave =
      Math.sin(angle * primaryWaves + phaseOffset) * 0.62 +
      Math.sin(angle * secondaryWaves - phaseOffset * 1.3) * 0.28 +
      Math.sin(angle * (primaryWaves * 2 + 3) + phaseOffset * 0.7) * 0.1;

    const offset = outwardBias + wave * amplitude;
    displaced.push({
      x: curr.x + nx * offset,
      y: curr.y + ny * offset,
    });
  }

  if (displaced.length === 0) return "";

  const first = displaced[0]!;
  const last = displaced[displaced.length - 1]!;
  const startMidX = (last.x + first.x) / 2;
  const startMidY = (last.y + first.y) / 2;

  const commands: string[] = [`M ${fmt(startMidX)} ${fmt(startMidY)}`];

  for (let i = 0; i < displaced.length; i += 1) {
    const p = displaced[i]!;
    const next = displaced[(i + 1) % displaced.length]!;
    const midX = (p.x + next.x) / 2;
    const midY = (p.y + next.y) / 2;
    commands.push(`Q ${fmt(p.x)} ${fmt(p.y)} ${fmt(midX)} ${fmt(midY)}`);
  }

  commands.push("Z");
  return commands.join(" ");
}

/** Contorno externo do escudo amplo (320 x 470) */
export const WAVY_CARD_OUTLINE_PATH = segmentsToSvgPath(SHIELD_WIDE_SEGMENTS);

/** Filete metálico interno fino (3px para dentro, preservando toda a área útil) */
export const WAVY_CARD_INNER_PATH = segmentsToSvgPath(
  SHIELD_WIDE_SEGMENTS.map((seg) => {
    const insetPoint = (p: Point2D): Point2D => ({
      x: 160 + (p.x - 160) * 0.972,
      y: 235 + (p.y - 235) * 0.978,
    });
    if (seg.type === "line") {
      return {
        type: "line" as const,
        from: insetPoint(seg.from),
        to: insetPoint(seg.to),
      };
    }
    return {
      type: "quad" as const,
      from: insetPoint(seg.from),
      cp: insetPoint(seg.cp),
      to: insetPoint(seg.to),
    };
  }),
);

/** Polígono CSS nativo para recorte do interior do escudo na GPU */
export const SHIELD_CSS_CLIP_POLYGON =
  buildShieldCssClipPolygon(SHIELD_WIDE_SEGMENTS);

/** Raio ondulado principal ao redor do escudo */
export const WAVY_BORDER_RAY_PRIMARY = buildWavyBorderRayPath({
  sampleCount: 96,
  amplitude: 3.6,
  primaryWaves: 14,
  secondaryWaves: 25,
  phaseOffset: 0.35,
  outwardBias: 0.9,
});

/** Raio ondulado secundário (ondulação complementar) */
export const WAVY_BORDER_RAY_SECONDARY = buildWavyBorderRayPath({
  sampleCount: 96,
  amplitude: 3.0,
  primaryWaves: 19,
  secondaryWaves: 31,
  phaseOffset: 2.2,
  outwardBias: 0.5,
});

function buildSvgMaskDataUri(
  paths: ReadonlyArray<{ d: string; width: number; opacity?: number }>,
): string {
  const pathTags = paths
    .map(({ d, width, opacity }) => {
      const opacityAttr =
        opacity !== undefined ? ` stroke-opacity="${opacity}"` : "";
      return `<path d="${d}" fill="none" stroke="white"${opacityAttr} stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_FRAME_WIDTH + CARD_FRAME_PAD * 2}" height="${CARD_FRAME_HEIGHT + CARD_FRAME_PAD * 2}" viewBox="${WAVY_CARD_VIEWBOX}" preserveAspectRatio="none">${pathTags}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Máscara SVG estática unificada (rasterizada 1 única vez pela GPU):
 * une o raio principal e o contra-raio trançado em UMA única camada
 * mascarada por card (metade das passagens de GPU).
 */
export const WAVY_RAY_COMBINED_MASK_URI = buildSvgMaskDataUri([
  { d: WAVY_BORDER_RAY_PRIMARY, width: 2.9 },
  { d: WAVY_BORDER_RAY_SECONDARY, width: 1.75, opacity: 0.58 },
]);
