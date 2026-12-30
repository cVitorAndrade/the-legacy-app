"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Timer } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { formatDraftCountdown } from "./draft-room-engine";

interface DraftTurnCountdownProps {
  /** Timestamp oficial de encerramento retornado pelo servidor (ms UTC) */
  endsAtMs: number | null;
  /** Offset de relógio (serverNowMs - clientNowMs) para não confiar só no relógio local */
  serverOffsetMs?: number;
  /** Quando pausado, exibe o tempo congelado sem rodar intervalo */
  isPaused?: boolean;
  pausedRemainingMs?: number | null;
  /** Limiar em segundos para destaque de urgência */
  urgentThresholdSec?: number;
  showIcon?: boolean;
  onExpired?: () => void;
  className?: string;
}

/**
 * Componente isolado de contagem regressiva do turno: o intervalo de 1s vive
 * apenas aqui para evitar re-renderizar a pool e o quadro de picks a cada segundo.
 */
export function DraftTurnCountdown({
  endsAtMs,
  serverOffsetMs = 0,
  isPaused = false,
  pausedRemainingMs = null,
  urgentThresholdSec = 15,
  showIcon = true,
  onExpired,
  className,
}: DraftTurnCountdownProps) {
  const [remainingMs, setRemainingMs] = useState<number>(() => {
    if (isPaused && pausedRemainingMs !== null) {
      return Math.max(0, pausedRemainingMs);
    }
    if (endsAtMs === null) return 0;
    return Math.max(0, endsAtMs - (Date.now() + serverOffsetMs));
  });

  // Regra: AUC-AUT-01 (A14-15) — rastreia o `endsAtMs` já notificado para garantir disparo
  // também quando um novo lote/turno já chega vencido (00:00) logo após outro expirado.
  const notifiedEndsAtRef = useRef<number | null>(null);
  const onExpiredRef = useRef(onExpired);

  useEffect(() => {
    onExpiredRef.current = onExpired;
  }, [onExpired]);

  useEffect(() => {
    if (isPaused) {
      notifiedEndsAtRef.current = null;
      setRemainingMs(Math.max(0, pausedRemainingMs ?? 0));
      return;
    }

    if (endsAtMs === null) {
      notifiedEndsAtRef.current = null;
      setRemainingMs(0);
      return;
    }

    const computeRemaining = () =>
      Math.max(0, endsAtMs - (Date.now() + serverOffsetMs));

    const initial = computeRemaining();
    setRemainingMs(initial);

    if (initial <= 0) {
      if (notifiedEndsAtRef.current !== endsAtMs) {
        notifiedEndsAtRef.current = endsAtMs;
        onExpiredRef.current?.();
      }
      return;
    }

    if (notifiedEndsAtRef.current === endsAtMs) {
      notifiedEndsAtRef.current = null;
    }

    const intervalId = window.setInterval(() => {
      const next = computeRemaining();
      setRemainingMs(next);
      if (next <= 0) {
        if (notifiedEndsAtRef.current !== endsAtMs) {
          notifiedEndsAtRef.current = endsAtMs;
          onExpiredRef.current?.();
        }
        window.clearInterval(intervalId);
      }
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [endsAtMs, serverOffsetMs, isPaused, pausedRemainingMs]);

  const isExpired = !isPaused && endsAtMs !== null && remainingMs <= 0;
  const isUrgent =
    !isPaused &&
    endsAtMs !== null &&
    remainingMs > 0 &&
    remainingMs <= urgentThresholdSec * 1000;
  const formatted =
    endsAtMs === null && !isPaused ? "--:--" : formatDraftCountdown(remainingMs);

  return (
    <span
      role="timer"
      className={cn(
        "inline-flex items-center gap-1.5 font-heading font-black tabular-nums",
        isPaused
          ? "text-quaternary"
          : isExpired
            ? "text-muted-foreground"
            : isUrgent
              ? "text-tertiary"
              : "text-primary",
        className,
      )}
      aria-label={
        isPaused
          ? `Relógio pausado em ${formatted}`
          : isExpired
            ? "Tempo do turno esgotado"
            : `Tempo restante do turno: ${formatted}`
      }
    >
      {showIcon &&
        (isPaused ? (
          <Pause className="size-4 shrink-0" aria-hidden="true" />
        ) : (
          <Timer
            className={cn(
              "size-4 shrink-0",
              isUrgent && "motion-safe:animate-pulse",
            )}
            aria-hidden="true"
          />
        ))}
      <span>{formatted}</span>
    </span>
  );
}
