"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Clock,
  Globe,
  Info,
  RefreshCcw,
  Sparkles,
} from "lucide-react";
import {
  MAX_ROUND_DURATION_DAYS,
  MIN_ROUND_DURATION_DAYS,
  isSingleCycleCompetition,
  type CupMissingOriginsEvaluation,
  type MissingOriginContingency,
  type Weekday,
} from "@repo/contracts";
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
import { validateCompetitionSchedule } from "../competition-validation";
import {
  estimateCompetitionDuration,
  formatUtcDateInTimezone,
  localDateTimeInputToUtcIso,
  utcIsoToLocalDateTimeInput,
} from "../schedule-utils";
import {
  WEEKDAY_OPTIONS,
  type CompetitionReference,
  type RoundDateModel,
  type ScheduleSettings,
  type StartTrigger,
} from "../types";
import { NumberStepper } from "../../../_shared/number-stepper";
import { SectionCard } from "../../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../../_shared/toggle-setting-row";
import { CupMissingOriginContingencyPanel } from "../shared/cup-missing-origin-contingency-panel";

interface CompetitionScheduleTabProps {
  competitionId: string;
  settings: ScheduleSettings;
  timezone: string;
  estimatedCycles: number;
  otherCompetitions: CompetitionReference[];
  /** Origens de classificação da copa para o atalho "Aguardar todas as origens" (`A06-01`). */
  cupQualificationOriginIds?: readonly string[];
  /** Avaliação de origens pendentes na T1 para alerta + seletor rápido inline na aba Calendário (`CMP-QLF-02`, `7C-2`). */
  missingOriginsEval?: CupMissingOriginsEvaluation;
  missingOriginContingency?: MissingOriginContingency | null;
  onUpdateMissingOriginContingency?: (
    contingency: MissingOriginContingency,
  ) => void;
  accent?: "primary" | "secondary";
  unitLabel?: "rodada" | "fase";
  onUpdate: (patch: Partial<ScheduleSettings>) => void;
}

const START_TRIGGER_OPTIONS: {
  value: StartTrigger;
  label: string;
  description: string;
}[] = [
  {
    value: "manual",
    label: "Manual",
    description: "Organizador ativa o início manualmente em /matches.",
  },
  {
    value: "date",
    label: "Data Específica",
    description: "Começa em data e hora agendadas (UTC no fuso da federação).",
  },
  {
    value: "after_round",
    label: "Após Rodada X",
    description: "Inicia após o encerramento de uma rodada de outra competição.",
  },
  {
    value: "after_competition",
    label: "Após Encerramento",
    description: "Começa quando 1 ou mais competições selecionadas encerrarem.",
  },
];

const ROUND_MODEL_OPTIONS: {
  value: RoundDateModel;
  label: string;
  description: string;
}[] = [
  {
    value: "recurrent",
    label: "Recorrente Semanal",
    description: "Abre automaticamente em 1 ou mais dias fixos da semana.",
  },
  {
    value: "fixed",
    label: "Duração Fixa",
    description: "Ciclos corridos de 1 a 30 dias a partir do início.",
  },
  {
    value: "manual",
    label: "Manual por Ciclo",
    description: "Admin define as datas de cada rodada/fase em /matches.",
  },
  {
    value: "none",
    label: "Sem Datas",
    description: "A competição opera em ritmo livre, sem expiração automática.",
  },
];

export function CompetitionScheduleTab({
  competitionId,
  settings,
  timezone,
  estimatedCycles,
  otherCompetitions,
  cupQualificationOriginIds = [],
  missingOriginsEval,
  missingOriginContingency = null,
  onUpdateMissingOriginContingency,
  accent = "primary",
  unitLabel = "rodada",
  onUpdate,
}: CompetitionScheduleTabProps) {
  // Regra: CMP-CAL-02 (7C-2) — competição de ciclo único (ex.: Supercopa Final Única) desabilita recurrent e trava autoOpenNextRound = false
  const isSingleCycle = isSingleCycleCompetition(estimatedCycles);
  const supportsAutoOpen =
    !isSingleCycle &&
    (settings.roundDateModel === "fixed" ||
      settings.roundDateModel === "recurrent");
  const borderAccent =
    accent === "secondary" ? "border-secondary/30" : "border-primary/30";
  const iconAccent =
    accent === "secondary" ? "text-secondary" : "text-primary";

  // Regra: CMP-CAL-02 (A07-07) — after_round restrito a competições com fase por rodadas (>= 2 rodadas)
  const roundEligibleCompetitions = useMemo(
    () =>
      otherCompetitions.filter(
        (ref) => ref.roundsCount !== null && ref.roundsCount >= 2,
      ),
    [otherCompetitions],
  );

  const selectedAfterRoundRef = roundEligibleCompetitions.find(
    (ref) => ref.id === settings.startReferenceCompetitionId,
  );
  const maxAfterRound = selectedAfterRoundRef?.roundsCount
    ? Math.max(1, selectedAfterRoundRef.roundsCount - 1)
    : 1;

  const validCupOriginIds = useMemo(
    () =>
      cupQualificationOriginIds.filter((id) =>
        otherCompetitions.some((ref) => ref.id === id),
      ),
    [cupQualificationOriginIds, otherCompetitions],
  );

  const resolvableResultOriginIds = useMemo(() => {
    const source =
      missingOriginsEval &&
      missingOriginsEval.requiredResultOriginIds.length > 0
        ? missingOriginsEval.requiredResultOriginIds
        : validCupOriginIds;
    return source.filter((id) =>
      otherCompetitions.some((ref) => ref.id === id),
    );
  }, [missingOriginsEval, validCupOriginIds, otherCompetitions]);

  const localDateTimeValue = useMemo(
    () => utcIsoToLocalDateTimeInput(settings.startDateTime, timezone),
    [settings.startDateTime, timezone],
  );

  const minLocalDateTimeValue = useMemo(
    () => utcIsoToLocalDateTimeInput(new Date().toISOString(), timezone),
    [timezone],
  );

  const dateValidationIssue = useMemo(() => {
    if (settings.startTrigger !== "date") return null;
    const issues = validateCompetitionSchedule({
      competitionId,
      competitionName: "",
      settings,
      allReferences: otherCompetitions,
    });
    const dateIssue = issues.find(
      (issue) =>
        issue.id.startsWith("schedule-date-missing-") ||
        issue.id.startsWith("schedule-date-invalid-") ||
        issue.id.startsWith("schedule-date-past-"),
    );
    return dateIssue ? dateIssue.description : null;
  }, [competitionId, otherCompetitions, settings]);

  const durationEstimate = useMemo(
    () => estimateCompetitionDuration(settings, estimatedCycles, unitLabel),
    [settings, estimatedCycles, unitLabel],
  );

  const handleToggleAfterCompetitionRef = (refId: string) => {
    const exists = settings.startReferenceCompetitionIds.includes(refId);
    const next = exists
      ? settings.startReferenceCompetitionIds.filter((id) => id !== refId)
      : [...settings.startReferenceCompetitionIds, refId];
    onUpdate({
      startReferenceCompetitionIds: next,
      startReferenceCompetitionId: next[0] ?? "none",
    });
  };

  const handleToggleWeekday = (day: Weekday) => {
    const exists = settings.roundOpeningWeekdays.includes(day);
    if (exists && settings.roundOpeningWeekdays.length <= 1) {
      return;
    }
    const next = exists
      ? settings.roundOpeningWeekdays.filter((d) => d !== day)
      : [...settings.roundOpeningWeekdays, day];

    // Mantém ordem canônica Seg..Dom
    const order = new Map(WEEKDAY_OPTIONS.map((opt, idx) => [opt.value, idx]));
    next.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    onUpdate({ roundOpeningWeekdays: next });
  };

  const handleStartTriggerChange = (nextTrigger: StartTrigger) => {
    if (nextTrigger === "after_round") {
      const fallbackRef =
        selectedAfterRoundRef ?? roundEligibleCompetitions[0];
      const nextMax = fallbackRef?.roundsCount
        ? Math.max(1, fallbackRef.roundsCount - 1)
        : 1;
      onUpdate({
        startTrigger: nextTrigger,
        startReferenceCompetitionId: fallbackRef?.id ?? "none",
        startAfterRound: Math.min(Math.max(1, settings.startAfterRound), nextMax),
      });
      return;
    }

    if (nextTrigger === "after_competition") {
      const nextIds =
        settings.startReferenceCompetitionIds.length > 0
          ? settings.startReferenceCompetitionIds
          : validCupOriginIds.length > 0
            ? validCupOriginIds
            : otherCompetitions[0]
              ? [otherCompetitions[0].id]
              : [];
      onUpdate({
        startTrigger: nextTrigger,
        startReferenceCompetitionIds: nextIds,
        startReferenceCompetitionId: nextIds[0] ?? "none",
      });
      return;
    }

    onUpdate({ startTrigger: nextTrigger });
  };

  const handleRoundDateModelChange = (nextModel: RoundDateModel) => {
    if (isSingleCycle && nextModel === "recurrent") {
      return;
    }
    onUpdate({
      roundDateModel: nextModel,
      ...(isSingleCycle || nextModel === "manual" || nextModel === "none"
        ? { autoOpenNextRound: false }
        : {}),
    });
  };

  return (
    <div className="flex flex-col gap-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 duration-200">
      <SectionCard
        title="Calendário e Abertura"
        description={`Defina quando a competição começa e como as datas de cada ${unitLabel} serão controladas.`}
        icon={<CalendarClock className="w-4 h-4" />}
        accent={accent}
        badge={
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold px-2 py-1 rounded-sm border border-border/60 bg-card/60 text-muted-foreground">
            <Globe className="w-3 h-3 text-secondary" aria-hidden="true" />
            {timezone}
          </span>
        }
      >
        <div className="flex flex-col gap-3">
          <SelectableOptionGroup
            id={`${competitionId}-start-trigger-label`}
            label="Gatilho de Início"
            accent={accent}
            gridClassName="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
          >
            {START_TRIGGER_OPTIONS.map((opt) => {
              const isDisabled =
                (opt.value === "after_round" &&
                  roundEligibleCompetitions.length === 0) ||
                (opt.value === "after_competition" &&
                  otherCompetitions.length === 0);

              const lockedHint =
                opt.value === "after_round" &&
                roundEligibleCompetitions.length === 0
                  ? "Nenhuma outra competição com fase de rodadas disponível."
                  : opt.value === "after_competition" &&
                      otherCompetitions.length === 0
                    ? "Crie outra competição para aguardar seu encerramento."
                    : undefined;

              return (
                <SelectableOptionCard
                  key={opt.value}
                  compact
                  accent={accent}
                  selected={settings.startTrigger === opt.value}
                  disabled={isDisabled}
                  lockedHint={lockedHint}
                  onSelect={() => handleStartTriggerChange(opt.value)}
                  title={opt.label}
                  description={opt.description}
                />
              );
            })}
          </SelectableOptionGroup>

          {settings.startTrigger === "date" && (
            <div
              className={cn(
                "pl-4 border-l-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150 space-y-2",
                borderAccent,
              )}
            >
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Label
                    htmlFor={`${competitionId}-start-datetime`}
                    className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                  >
                    Data e hora de início
                  </Label>
                  <span className="text-[10px] font-mono text-secondary bg-secondary/10 border border-secondary/30 px-1.5 py-0.5 rounded-sm">
                    Fuso: {timezone}
                  </span>
                </div>
                <Input
                  id={`${competitionId}-start-datetime`}
                  type="datetime-local"
                  min={minLocalDateTimeValue}
                  value={localDateTimeValue}
                  aria-invalid={Boolean(dateValidationIssue)}
                  aria-describedby={
                    dateValidationIssue
                      ? `${competitionId}-start-datetime-error`
                      : undefined
                  }
                  onChange={(e) => {
                    const utcIso = localDateTimeInputToUtcIso(
                      e.target.value,
                      timezone,
                    );
                    onUpdate({ startDateTime: utcIso });
                  }}
                  className={cn(
                    "bg-card max-w-xs font-mono text-sm h-10 scheme-dark",
                    dateValidationIssue &&
                      "border-destructive focus-visible:ring-destructive",
                  )}
                />
                {dateValidationIssue ? (
                  <p
                    id={`${competitionId}-start-datetime-error`}
                    role="alert"
                    className="text-[11px] font-medium text-destructive flex items-center gap-1.5"
                  >
                    <AlertTriangle
                      className="w-3.5 h-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    {dateValidationIssue}
                  </p>
                ) : (
                  settings.startDateTime && (
                    <p className="text-[11px] font-mono text-muted-foreground tabular-nums">
                      Salvo em UTC: {settings.startDateTime}
                    </p>
                  )
                )}
              </div>
            </div>
          )}

          {settings.startTrigger === "after_round" && (
            <div
              className={cn(
                "pl-4 border-l-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150",
                borderAccent,
              )}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <Label
                    htmlFor={`${competitionId}-ref-competition`}
                    className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                  >
                    Competição de referência (fase por rodadas)
                  </Label>
                  <Select
                    value={settings.startReferenceCompetitionId}
                    onValueChange={(startReferenceCompetitionId) => {
                      const nextRef = roundEligibleCompetitions.find(
                        (r) => r.id === startReferenceCompetitionId,
                      );
                      const nextMax = nextRef?.roundsCount
                        ? Math.max(1, nextRef.roundsCount - 1)
                        : 1;
                      onUpdate({
                        startReferenceCompetitionId,
                        startAfterRound: Math.min(
                          Math.max(1, settings.startAfterRound),
                          nextMax,
                        ),
                      });
                    }}
                  >
                    <SelectTrigger
                      id={`${competitionId}-ref-competition`}
                      aria-invalid={!selectedAfterRoundRef}
                      className={cn(
                        "h-10 bg-background text-foreground cursor-pointer",
                        !selectedAfterRoundRef
                          ? "border-destructive"
                          : "border-border",
                      )}
                    >
                      <SelectValue placeholder="Selecione uma competição..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">
                        Selecione uma competição...
                      </SelectItem>
                      {roundEligibleCompetitions.map((ref) => (
                        <SelectItem key={ref.id} value={ref.id}>
                          {ref.name} ({ref.badgeLabel} • {ref.roundsCount} rod.)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-2">
                  <Label
                    htmlFor={`${competitionId}-after-round`}
                    className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                  >
                    Rodada gatilho (1 a {maxAfterRound})
                  </Label>
                  <NumberStepper
                    id={`${competitionId}-after-round`}
                    label="Rodada gatilho"
                    value={settings.startAfterRound}
                    onChange={(startAfterRound) =>
                      onUpdate({ startAfterRound })
                    }
                    min={1}
                    max={maxAfterRound}
                    tone={accent}
                  />
                  {selectedAfterRoundRef?.roundsCount && (
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      Dispara após o encerramento da Rodada{" "}
                      {settings.startAfterRound} de{" "}
                      {selectedAfterRoundRef.roundsCount} da{" "}
                      {selectedAfterRoundRef.name}.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Regra: CMP-QLF-02 / CMP-CAL-02 (A06-01) — after_competition multi-origem */}
          {settings.startTrigger === "after_competition" && (
            <div
              className={cn(
                "pl-4 border-l-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150 space-y-3",
                borderAccent,
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Aguardar encerramento de (1 ou mais competições)
                </span>

                {validCupOriginIds.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onUpdate({
                        startReferenceCompetitionIds: [...validCupOriginIds],
                        startReferenceCompetitionId:
                          validCupOriginIds[0] ?? "none",
                      })
                    }
                    className="h-7 px-2.5 text-[10px] font-heading font-bold uppercase tracking-wider border-secondary/40 text-secondary hover:bg-secondary/10 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    Aguardar todas as origens de classificação (
                    {validCupOriginIds.length})
                  </Button>
                )}
              </div>

              <div
                role="group"
                aria-label="Competições aguardadas antes de iniciar"
                aria-describedby={
                  settings.startReferenceCompetitionIds.length === 0
                    ? `${competitionId}-after-comp-error`
                    : undefined
                }
                className="flex flex-wrap gap-2"
              >
                {otherCompetitions.map((ref) => {
                  const isChecked =
                    settings.startReferenceCompetitionIds.includes(ref.id);
                  return (
                    <button
                      key={ref.id}
                      type="button"
                      aria-pressed={isChecked}
                      onClick={() => handleToggleAfterCompetitionRef(ref.id)}
                      className={cn(
                        "inline-flex items-center gap-2 px-3 py-2 rounded-md border text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isChecked
                          ? accent === "secondary"
                            ? "border-secondary bg-secondary/15 text-foreground"
                            : "border-primary bg-primary/15 text-foreground"
                          : "border-border/60 bg-card/40 text-muted-foreground hover:text-foreground hover:border-border",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: ref.color }}
                      />
                      <span>{ref.name}</span>
                      <span className="font-mono text-[10px] uppercase text-muted-foreground">
                        {ref.badgeLabel}
                      </span>
                      {isChecked && (
                        <Check
                          className={cn("w-3.5 h-3.5 shrink-0", iconAccent)}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {settings.startReferenceCompetitionIds.length === 0 && (
                <p
                  id={`${competitionId}-after-comp-error`}
                  role="alert"
                  className="text-[11px] font-medium text-destructive"
                >
                  Selecione ao menos uma competição de origem para aguardar o
                  encerramento.
                </p>
              )}
            </div>
          )}

          {/* Regra: CMP-QLF-02 (7C-2) — Alerta contextual + 1-clique + seletor rápido SKIP/MANUAL/RANDOM direto na aba Calendário */}
          {missingOriginsEval?.hasPendingOrigins &&
            onUpdateMissingOriginContingency && (
              <CupMissingOriginContingencyPanel
                id={`${competitionId}-schedule-missing-origin-contingency`}
                idPrefix={`${competitionId}-schedule`}
                variant="inline"
                evaluation={missingOriginsEval}
                selectedContingency={missingOriginContingency}
                onSelectContingency={onUpdateMissingOriginContingency}
                resolvableOriginIds={resolvableResultOriginIds}
                onAdjustToAfterAllOrigins={() => {
                  if (resolvableResultOriginIds.length === 0) return;
                  onUpdate({
                    startTrigger: "after_competition",
                    startReferenceCompetitionIds: [
                      ...resolvableResultOriginIds,
                    ],
                    startReferenceCompetitionId:
                      resolvableResultOriginIds[0] ?? "none",
                  });
                }}
              />
            )}
        </div>

        <div className="flex flex-col gap-3 pt-2 border-t border-border/40">
          <SelectableOptionGroup
            id={`${competitionId}-round-model-label`}
            label={`Modelo de Datas (${unitLabel === "fase" ? "Fases" : "Rodadas"})`}
            accent={accent}
            gridClassName="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
          >
            {ROUND_MODEL_OPTIONS.map((opt) => {
              const isRecurrentLocked =
                opt.value === "recurrent" && isSingleCycle;
              const description =
                opt.value === "fixed" && isSingleCycle
                  ? unitLabel === "fase"
                    ? `Prazo da final única (${MIN_ROUND_DURATION_DAYS} a ${MAX_ROUND_DURATION_DAYS} dias).`
                    : `Prazo da rodada única (${MIN_ROUND_DURATION_DAYS} a ${MAX_ROUND_DURATION_DAYS} dias).`
                  : opt.description;

              return (
                <SelectableOptionCard
                  key={opt.value}
                  compact
                  accent={accent}
                  selected={settings.roundDateModel === opt.value}
                  disabled={isRecurrentLocked}
                  lockedHint={
                    isRecurrentLocked
                      ? unitLabel === "fase"
                        ? "Disponível para competições com 2 ou mais fases — para final única use Duração Fixa, Manual ou Sem Datas"
                        : "Disponível para competições com 2 ou mais rodadas — para jogo único use Duração Fixa, Manual ou Sem Datas"
                      : undefined
                  }
                  onSelect={() => handleRoundDateModelChange(opt.value)}
                  title={opt.label}
                  description={description}
                />
              );
            })}
          </SelectableOptionGroup>

          {settings.roundDateModel === "fixed" && (
            <div
              className={cn(
                "pl-4 border-l-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150",
                borderAccent,
              )}
            >
              <div className="flex flex-col gap-2 max-w-xs">
                <Label
                  htmlFor={`${competitionId}-round-duration`}
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  {isSingleCycle
                    ? unitLabel === "fase"
                      ? `Prazo da final única (${MIN_ROUND_DURATION_DAYS} a ${MAX_ROUND_DURATION_DAYS} dias)`
                      : `Prazo da rodada única (${MIN_ROUND_DURATION_DAYS} a ${MAX_ROUND_DURATION_DAYS} dias)`
                    : `Duração de cada ${unitLabel} (${MIN_ROUND_DURATION_DAYS} a ${MAX_ROUND_DURATION_DAYS} dias)`}
                </Label>
                <NumberStepper
                  id={`${competitionId}-round-duration`}
                  label={
                    isSingleCycle
                      ? unitLabel === "fase"
                        ? "Prazo da final única em dias"
                        : "Prazo da rodada única em dias"
                      : `Duração da ${unitLabel} em dias`
                  }
                  value={settings.roundDurationDays}
                  onChange={(roundDurationDays) =>
                    onUpdate({ roundDurationDays })
                  }
                  min={MIN_ROUND_DURATION_DAYS}
                  max={MAX_ROUND_DURATION_DAYS}
                  suffix={settings.roundDurationDays === 1 ? "dia" : "dias"}
                  tone={accent}
                />
              </div>
            </div>
          )}

          {/* Regra: CMP-CAL-02 (A07 #2) — recurrent com 1 ou mais dias fixos (mon..sun) no timezone */}
          {settings.roundDateModel === "recurrent" && (
            <div
              className={cn(
                "pl-4 border-l-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150 space-y-2.5",
                borderAccent,
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Dias fixos de abertura por semana (no fuso {timezone})
                </span>
                <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                  {settings.roundOpeningWeekdays.length}{" "}
                  {settings.roundOpeningWeekdays.length === 1
                    ? `${unitLabel}/semana`
                    : `${unitLabel === "fase" ? "fases" : "rodadas"}/semana`}
                </span>
              </div>

              <div
                role="group"
                aria-label="Dias da semana para abertura de ciclos"
                className="flex flex-wrap gap-2"
              >
                {WEEKDAY_OPTIONS.map((day) => {
                  const isSelected = settings.roundOpeningWeekdays.includes(
                    day.value,
                  );
                  const isOnlySelected =
                    isSelected && settings.roundOpeningWeekdays.length === 1;
                  return (
                    <button
                      key={day.value}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={day.fullLabel}
                      disabled={isOnlySelected}
                      title={
                        isOnlySelected
                          ? "Ao menos 1 dia da semana deve permanecer ativo"
                          : day.fullLabel
                      }
                      onClick={() => handleToggleWeekday(day.value)}
                      className={cn(
                        "h-9 px-3 rounded-md border text-xs font-heading font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-80",
                        isSelected
                          ? accent === "secondary"
                            ? "border-secondary bg-secondary/15 text-secondary"
                            : "border-primary bg-primary/15 text-primary"
                          : "border-border/60 bg-card/40 text-muted-foreground hover:text-foreground hover:border-border",
                      )}
                    >
                      {day.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Regra: CMP-CAL-02 (A07 #2b) — autoOpenNextRound só em fixed/recurrent (oculto e travado false em manual/none) */}
        {supportsAutoOpen && (
          <div className="pt-3 border-t border-border/40">
            <ToggleSettingRow
              id={`${competitionId}-auto-open-next`}
              title={`Liberar Próxima ${unitLabel === "fase" ? "Fase" : "Rodada"} Antecipadamente`}
              description={`Quando todas as partidas da ${unitLabel} atual terminarem antes do prazo, a próxima é liberada para jogo preservando intacta a data de fechamento original do calendário.`}
              icon={<RefreshCcw className="size-5" />}
              accent={accent}
              checked={settings.autoOpenNextRound}
              onCheckedChange={(autoOpenNextRound) =>
                onUpdate({ autoOpenNextRound })
              }
            />
          </div>
        )}

        {/* Regra: CMP-CAL-02 (A07-04) — Duração estimada e data prevista de encerramento (informativas) */}
        <div className="rounded-lg border border-border/60 bg-card/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Clock
              aria-hidden="true"
              className={cn("w-4 h-4 shrink-0", iconAccent)}
            />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground block">
                Estimativa Informativa de Duração
              </span>
              <span className="text-xs font-heading font-bold text-foreground tabular-nums">
                {durationEstimate.label}
              </span>
            </div>
          </div>

          {durationEstimate.estimatedEndUtcIso && (
            <div className="sm:text-right">
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground block">
                Previsão de Término ({timezone})
              </span>
              <span className="text-xs font-mono font-bold text-foreground tabular-nums">
                {formatUtcDateInTimezone(
                  durationEstimate.estimatedEndUtcIso,
                  timezone,
                )}
              </span>
            </div>
          )}
        </div>

        <div
          className={cn(
            "flex items-start gap-3 rounded-lg border p-3.5 bg-card/40",
            borderAccent,
          )}
        >
          <Info
            aria-hidden="true"
            className={cn("size-4 shrink-0 mt-0.5", iconAccent)}
          />
          <p className="text-xs text-muted-foreground leading-relaxed">
            {settings.roundDateModel === "none" ? (
              <>
                No modo <strong className="text-foreground">Sem Datas</strong>,
                esta competição não sofre expiração automática. Políticas de
                registro, homologação, W.O. manual e disciplina ficam no{" "}
                <strong className="text-foreground">
                  Passo 04 (Operação &amp; Mercado)
                </strong>
                .
              </>
            ) : (
              <>
                Ações manuais de calendário (iniciar competição manual, definir
                datas em{" "}
                <strong className="text-foreground">Manual por Ciclo</strong> ou
                prorrogar pendências) ficam centralizadas no painel
                administrativo de{" "}
                <strong className="text-foreground">
                  Central de Jogos (/matches)
                </strong>
                . Tolerância, aviso prévio e W.O. são configurados de forma
                unificada no{" "}
                <strong className="text-foreground">
                  Passo 04 (Operação &amp; Mercado)
                </strong>
                .
              </>
            )}
          </p>
        </div>
      </SectionCard>
    </div>
  );
}
