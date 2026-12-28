"use client";

import { AlertTriangle } from "lucide-react";
import {
  MAX_POINTS_VALUE,
  MIN_POINTS_VALUE,
  validatePointsScoring,
} from "@repo/contracts";
import { Label } from "@repo/ui/components/ui/label";
import { NumberStepper } from "../../../_shared/number-stepper";

interface PointsScoringFieldsProps {
  idPrefix: string;
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  onChange: (patch: {
    pointsWin?: number;
    pointsDraw?: number;
    pointsLoss?: number;
  }) => void;
}

export function PointsScoringFields({
  idPrefix,
  pointsWin,
  pointsDraw,
  pointsLoss,
  onChange,
}: PointsScoringFieldsProps) {
  const scoringCheck = validatePointsScoring(pointsWin, pointsDraw, pointsLoss);
  const errorMessage = !scoringCheck.valid
    ? scoringCheck.reason === "WIN_MUST_BE_POSITIVE"
      ? "A vitória deve valer ao menos 1 ponto."
      : scoringCheck.reason === "INVALID_ORDER"
        ? "A pontuação deve obedecer Vitória > Empate ≥ Derrota."
        : `Informe valores inteiros entre ${MIN_POINTS_VALUE} e ${MAX_POINTS_VALUE}.`
    : null;

  const errorId = `${idPrefix}-pts-error`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
          Sistema de Pontuação (V / E / D)
        </span>
        <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
          Regra: V &gt; E ≥ D ({MIN_POINTS_VALUE}..{MAX_POINTS_VALUE})
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor={`${idPrefix}-pts-win`}
            className="text-[10px] font-bold text-primary uppercase tracking-widest"
          >
            Vitória (V)
          </Label>
          <NumberStepper
            id={`${idPrefix}-pts-win`}
            label="Pontos por vitória"
            value={pointsWin}
            onChange={(next) => onChange({ pointsWin: next })}
            min={MIN_POINTS_VALUE}
            max={MAX_POINTS_VALUE}
            describedBy={errorMessage ? errorId : undefined}
            tone="primary"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor={`${idPrefix}-pts-draw`}
            className="text-[10px] font-bold text-secondary uppercase tracking-widest"
          >
            Empate (E)
          </Label>
          <NumberStepper
            id={`${idPrefix}-pts-draw`}
            label="Pontos por empate"
            value={pointsDraw}
            onChange={(next) => onChange({ pointsDraw: next })}
            min={MIN_POINTS_VALUE}
            max={MAX_POINTS_VALUE}
            describedBy={errorMessage ? errorId : undefined}
            tone="secondary"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor={`${idPrefix}-pts-loss`}
            className="text-[10px] font-bold text-tertiary uppercase tracking-widest"
          >
            Derrota (D)
          </Label>
          <NumberStepper
            id={`${idPrefix}-pts-loss`}
            label="Pontos por derrota"
            value={pointsLoss}
            onChange={(next) => onChange({ pointsLoss: next })}
            min={MIN_POINTS_VALUE}
            max={MAX_POINTS_VALUE}
            describedBy={errorMessage ? errorId : undefined}
            tone="tertiary"
          />
        </div>
      </div>

      {errorMessage && (
        <div
          id={errorId}
          role="alert"
          className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
