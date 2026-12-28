"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  RefreshCw,
  Users,
} from "lucide-react";
import { isValidIanaTimezone } from "@repo/contracts";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import { FEDERATION_TIMEZONE_PRESETS } from "./types";

interface CompetitionsContextBarProps {
  step1ClubsCount: number | null;
  distributedClubsCount: number;
  clubsMatchStep1: boolean;
  leaguesCount: number;
  maxDivisions: number;
  cupsCount: number;
  maxCups: number;
  timezone: string;
  onTimezoneChange: (timezone: string) => void;
  onSyncWithStep1: () => void;
}

const CUSTOM_TZ_VALUE = "__custom__";

/**
 * Regra: CMP-DIV-01, PLT-TIM-01 (A05-02, A07-03)
 * Barra de contexto no topo do Passo 02 conectando explicitamente os clubes do Passo 01
 * e configurando o fuso horário IANA oficial da federação (`Federation.timezone`).
 */
export function CompetitionsContextBar({
  step1ClubsCount,
  distributedClubsCount,
  clubsMatchStep1,
  leaguesCount,
  maxDivisions,
  cupsCount,
  maxCups,
  timezone,
  onTimezoneChange,
  onSyncWithStep1,
}: CompetitionsContextBarProps) {
  const isPresetTimezone = FEDERATION_TIMEZONE_PRESETS.some(
    (item) => item.value === timezone,
  );
  const [showCustomTz, setShowCustomTz] = useState(!isPresetTimezone);
  const isTimezoneValid = isValidIanaTimezone(timezone);

  return (
    <section
      aria-label="Contexto do Passo 01 e fuso horário da federação"
      className="rounded-xl border border-border/70 bg-bento-card/60 p-4 flex flex-col gap-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 tabular-nums">
          <div
            className={cn(
              "inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs font-heading font-bold uppercase tracking-wider",
              clubsMatchStep1
                ? "border-primary/35 bg-primary/10 text-primary"
                : "border-destructive/40 bg-destructive/10 text-destructive",
            )}
          >
            {clubsMatchStep1 ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {step1ClubsCount !== null
                ? `Passo 01: ${step1ClubsCount} clubes • Ligas: ${distributedClubsCount}`
                : `${distributedClubsCount} clubes nas ligas`}
            </span>
          </div>

          <span className="text-xs font-mono text-muted-foreground">
            {leaguesCount}/{maxDivisions} divisões • {cupsCount}/{maxCups} copas
          </span>

          {step1ClubsCount !== null && !clubsMatchStep1 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onSyncWithStep1}
              className="h-7 px-2.5 text-[10px] font-heading font-bold uppercase tracking-wider border-destructive/40 text-destructive hover:bg-destructive/10 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              Ajustar automaticamente
            </Button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <Label
            htmlFor="federation-timezone-select"
            className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5 shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
            Fuso Horário da Federação
          </Label>

          <Select
            value={
              showCustomTz || !isPresetTimezone ? CUSTOM_TZ_VALUE : timezone
            }
            onValueChange={(value) => {
              if (value === CUSTOM_TZ_VALUE) {
                setShowCustomTz(true);
                return;
              }
              setShowCustomTz(false);
              onTimezoneChange(value);
            }}
          >
            <SelectTrigger
              id="federation-timezone-select"
              aria-invalid={!isTimezoneValid}
              aria-describedby={
                !isTimezoneValid ? "federation-timezone-error" : undefined
              }
              className={cn(
                "h-9 w-full sm:w-72 bg-card text-xs cursor-pointer",
                !isTimezoneValid
                  ? "border-destructive"
                  : "border-border/70",
              )}
            >
              <SelectValue placeholder="Selecione o fuso horário..." />
            </SelectTrigger>
            <SelectContent>
              {FEDERATION_TIMEZONE_PRESETS.map((preset) => (
                <SelectItem key={preset.value} value={preset.value}>
                  {preset.label}
                </SelectItem>
              ))}
              <SelectItem value={CUSTOM_TZ_VALUE}>
                Outro fuso IANA personalizado...
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {(showCustomTz || !isPresetTimezone) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2 pt-2 border-t border-border/40">
          <Label
            htmlFor="federation-timezone-custom"
            className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
          >
            Identificador IANA:
          </Label>
          <Input
            id="federation-timezone-custom"
            value={timezone}
            onFocus={() => setShowCustomTz(true)}
            onChange={(e) => {
              setShowCustomTz(true);
              onTimezoneChange(e.target.value);
            }}
            placeholder="Ex.: America/Sao_Paulo, Europe/Lisbon, UTC"
            aria-invalid={!isTimezoneValid}
            aria-describedby={
              !isTimezoneValid ? "federation-timezone-error" : undefined
            }
            className={cn(
              "h-8 sm:w-72 bg-card font-mono text-xs",
              !isTimezoneValid &&
                "border-destructive focus-visible:ring-destructive",
            )}
          />
          {!isTimezoneValid && (
            <span
              id="federation-timezone-error"
              role="alert"
              className="text-[11px] font-medium text-destructive"
            >
              Fuso IANA inválido.
            </span>
          )}
        </div>
      )}
    </section>
  );
}
