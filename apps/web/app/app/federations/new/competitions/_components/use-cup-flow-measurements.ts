"use client";

import { useCallback, useEffect, useState } from "react";
import type { CupFlowEdge } from "./competition-validation";

export type MeasuredCupFlowEdge = {
  edge: CupFlowEdge;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx: number;
  pillX: number;
  pillY: number;
};

function evaluateCubicBezier(
  t: number,
  x1: number,
  y1: number,
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  x2: number,
  y2: number,
) {
  const mt = 1 - t;
  const x =
    mt * mt * mt * x1 +
    3 * mt * mt * t * cx1 +
    3 * mt * t * t * cx2 +
    t * t * t * x2;
  const y =
    mt * mt * mt * y1 +
    3 * mt * mt * t * cy1 +
    3 * mt * t * t * cy2 +
    t * t * t * y2;
  return { x, y };
}

/**
 * Regra: A06-15 — Medição orientada a layout (`ResizeObserver` + `requestAnimationFrame`
 * + `animationend`/`transitionend`), sem `setTimeout` fixo mágico.
 */
export function useCupFlowMeasurements(
  canvasEl: HTMLDivElement | null,
  edges: CupFlowEdge[],
) {
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [measuredEdges, setMeasuredEdges] = useState<MeasuredCupFlowEdge[]>([]);

  const measureConnections = useCallback(() => {
    if (!canvasEl) return;

    const layoutWidth = canvasEl.offsetWidth;
    const layoutHeight = canvasEl.offsetHeight;
    if (layoutWidth === 0 || layoutHeight === 0) return;

    const containerRect = canvasEl.getBoundingClientRect();
    const scaleX =
      containerRect.width > 0 ? containerRect.width / layoutWidth : 1;
    const scaleY =
      containerRect.height > 0 ? containerRect.height / layoutHeight : 1;

    setCanvasSize({ width: layoutWidth, height: layoutHeight });

    const rawMeasured: {
      edge: CupFlowEdge;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      cx: number;
    }[] = [];

    for (const edge of edges) {
      const sourcePort = canvasEl.querySelector<HTMLElement>(
        `[data-source-port="${CSS.escape(edge.id)}"]`,
      );
      const targetPort = canvasEl.querySelector<HTMLElement>(
        `[data-target-port="${CSS.escape(edge.targetStageId)}"]`,
      );
      if (!sourcePort || !targetPort) continue;

      const sRect = sourcePort.getBoundingClientRect();
      const tRect = targetPort.getBoundingClientRect();

      const x1 =
        (sRect.left + sRect.width / 2 - containerRect.left) / scaleX;
      const y1 =
        (sRect.top + sRect.height / 2 - containerRect.top) / scaleY;
      const x2 =
        (tRect.left + tRect.width / 2 - containerRect.left) / scaleX;
      const y2 =
        (tRect.top + tRect.height / 2 - containerRect.top) / scaleY;
      const cx = (x1 + x2) / 2;

      rawMeasured.push({ edge, x1, y1, x2, y2, cx });
    }

    const placedPills: { x: number; y: number }[] = [];
    const candidateTs = [0.5, 0.36, 0.64, 0.28, 0.72];

    const finalEdges: MeasuredCupFlowEdge[] = rawMeasured.map((item) => {
      let bestPoint = evaluateCubicBezier(
        0.5,
        item.x1,
        item.y1,
        item.cx,
        item.y1,
        item.cx,
        item.y2,
        item.x2,
        item.y2,
      );

      for (const t of candidateTs) {
        const pt = evaluateCubicBezier(
          t,
          item.x1,
          item.y1,
          item.cx,
          item.y1,
          item.cx,
          item.y2,
          item.x2,
          item.y2,
        );
        const collides = placedPills.some(
          (other) =>
            Math.abs(other.y - pt.y) < 34 && Math.abs(other.x - pt.x) < 130,
        );
        if (!collides) {
          bestPoint = pt;
          break;
        }
      }

      placedPills.push(bestPoint);

      return {
        ...item,
        pillX: bestPoint.x,
        pillY: bestPoint.y,
      };
    });

    setMeasuredEdges(finalEdges);
  }, [canvasEl, edges]);

  useEffect(() => {
    if (!canvasEl) return;

    let rafId2 = 0;
    const rafId1 = window.requestAnimationFrame(() => {
      measureConnections();
      rafId2 = window.requestAnimationFrame(() => {
        measureConnections();
      });
    });

    const observer = new ResizeObserver(() => {
      measureConnections();
    });
    observer.observe(canvasEl);

    const dialogContent = canvasEl.closest<HTMLElement>('[role="dialog"]');
    const handleLayoutSettled = () => measureConnections();
    dialogContent?.addEventListener("animationend", handleLayoutSettled);
    dialogContent?.addEventListener("transitionend", handleLayoutSettled);
    window.addEventListener("resize", handleLayoutSettled);

    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) measureConnections();
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId1);
      if (rafId2) window.cancelAnimationFrame(rafId2);
      observer.disconnect();
      dialogContent?.removeEventListener("animationend", handleLayoutSettled);
      dialogContent?.removeEventListener("transitionend", handleLayoutSettled);
      window.removeEventListener("resize", handleLayoutSettled);
    };
  }, [canvasEl, measureConnections]);

  return { canvasSize, measuredEdges };
}
