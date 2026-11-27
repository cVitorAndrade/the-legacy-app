"use client";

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
  return (
    <div className="flex flex-col gap-3">
      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
        Sistema de Pontuação (V / E / D)
      </span>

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
            min={0}
            max={10}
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
            min={0}
            max={10}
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
            min={0}
            max={10}
            tone="tertiary"
          />
        </div>
      </div>
    </div>
  );
}
