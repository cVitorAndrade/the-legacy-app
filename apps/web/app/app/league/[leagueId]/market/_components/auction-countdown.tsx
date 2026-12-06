"use client";

import { useEffect, useRef, useState } from "react";
import { Timer } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { formatAuctionCountdown } from "./market-engine";

interface AuctionCountdownProps {
  /** Timestamp oficial de encerramento retornado pelo servidor (ms UTC) */
  endsAtMs: number;
  /** Offset de relógio (serverNowMs - clientNowMs) para nunca confiar só no Date.now() local */
  serverOffsetMs?: number;
  /** Janela final em segundos que sinaliza urgência / zona de anti-sniping */
  urgentThresholdSec?: number;
  /** Exibe ícone de cronômetro ao lado do tempo */
  showIcon?: boolean;
  /** Callback disparado uma única vez ao transitar para encerrado */
  onExpired?: () => void;
  className?: string;
}

/**
 * Componente isolado de contagem regressiva: o intervalo de 1s vive somente
 * aqui para evitar re-renderizar a grade inteira de leilões a cada tick.
 */
export function AuctionCountdown({
  endsAtMs,
  serverOffsetMs = 0,
  urgentThresholdSec = 120,
  showIcon = false,
  onExpired,
  className,
}: AuctionCountdownProps) {
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, endsAtMs - (Date.now() + serverOffsetMs)),
  );
  const expiredNotifiedRef = useRef(false);
  const onExpiredRef = useRef(onExpired);

  useEffect(() => {
    onExpiredRef.current = onExpired;
  }, [onExpired]);

  useEffect(() => {
    const computeRemaining = () =>
      Math.max(0, endsAtMs - (Date.now() + serverOffsetMs));

    const initialRemaining = computeRemaining();
    setRemainingMs(initialRemaining);

    // Se já montou encerrado, não cria intervalo nem dispara evento repetido
    if (initialRemaining <= 0) {
      expiredNotifiedRef.current = true;
      return;
    }

    expiredNotifiedRef.current = false;

    const intervalId = window.setInterval(() => {
      const next = computeRemaining();
      setRemainingMs(next);
      if (next <= 0) {
        if (!expiredNotifiedRef.current) {
          expiredNotifiedRef.current = true;
          onExpiredRef.current?.();
        }
        window.clearInterval(intervalId);
      }
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [endsAtMs, serverOffsetMs]);

  const isFinished = remainingMs <= 0;
  const isUrgent = !isFinished && remainingMs <= urgentThresholdSec * 1000;
  const formatted = formatAuctionCountdown(remainingMs);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-heading font-bold tabular-nums",
        isFinished
          ? "text-muted-foreground"
          : isUrgent
            ? "text-tertiary"
            : "text-foreground",
        className,
      )}
      aria-label={
        isFinished
          ? "Leilão encerrado"
          : isUrgent
            ? `Tempo restante urgente: ${formatted}`
            : `Tempo restante: ${formatted}`
      }
    >
      {showIcon && (
        <Timer
          className={cn(
            "size-3.5 shrink-0",
            isUrgent && "motion-safe:animate-pulse",
          )}
          aria-hidden="true"
        />
      )}
      <span>{formatted}</span>
    </span>
  );
}
