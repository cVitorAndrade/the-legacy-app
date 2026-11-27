"use client";

import {
  AlertCircle,
  Bell,
  CalendarClock,
  Clock,
  RefreshCcw,
} from "lucide-react";
import { FieldGroup } from "@repo/ui/components/ui/field";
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
import {
  WEEKDAYS,
  type CompetitionReference,
  type ExpireAction,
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

interface CompetitionScheduleTabProps {
  competitionId: string;
  settings: ScheduleSettings;
  otherCompetitions: CompetitionReference[];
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
    value: "date",
    label: "Data Específica",
    description: "Começa em uma data e hora definidas.",
  },
  {
    value: "after_round",
    label: "Após Rodada X",
    description: "Inicia após uma rodada de outra competição.",
  },
  {
    value: "after_competition",
    label: "Após Encerramento",
    description: "Começa quando outra competição encerrar.",
  },
  {
    value: "manual",
    label: "Manual",
    description: "Organizador ativa o início manualmente.",
  },
];

const ROUND_MODEL_OPTIONS: {
  value: RoundDateModel;
  label: string;
  description: string;
}[] = [
  {
    value: "manual",
    label: "Manual por Ciclo",
    description: "Admin define as datas de cada rodada/fase individualmente.",
  },
  {
    value: "fixed",
    label: "Duração Fixa",
    description: "Todos os ciclos seguem a mesma janela em dias.",
  },
  {
    value: "recurrent",
    label: "Recorrente Automático",
    description: "O sistema avança as datas automaticamente por ciclo.",
  },
  {
    value: "none",
    label: "Sem Datas",
    description: "A competição opera sem calendário fixo de datas.",
  },
];

const EXPIRE_ACTION_OPTIONS: {
  value: ExpireAction;
  label: string;
  description: string;
}[] = [
  {
    value: "notify",
    label: "Notificar Admin",
    description: "O admin recebe alerta e decide o encaminhamento.",
  },
  {
    value: "wo",
    label: "W.O. Automático",
    description: "Partida encerrada por W.O. conforme regulamento.",
  },
  {
    value: "extend",
    label: "Extensão Automática",
    description: "Prazo prorrogado automaticamente por horas extras.",
  },
  {
    value: "not_played",
    label: "Não Realizada",
    description: "Confronto marcado como não realizado no ciclo.",
  },
];

export function CompetitionScheduleTab({
  competitionId,
  settings,
  otherCompetitions,
  accent = "primary",
  unitLabel = "rodada",
  onUpdate,
}: CompetitionScheduleTabProps) {
  const usesRoundDates = settings.roundDateModel !== "none";
  const borderAccent =
    accent === "secondary" ? "border-secondary/30" : "border-primary/30";
  const iconAccent =
    accent === "secondary" ? "text-secondary" : "text-primary";

  return (
    <div className="flex flex-col gap-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 duration-200">
      <SectionCard
        title="Calendário e Abertura"
        description={`Defina quando a competição começa e como as datas de cada ${unitLabel} serão controladas.`}
        icon={<CalendarClock className="w-4 h-4" />}
        accent={accent}
      >
        <div className="flex flex-col gap-3">
          <SelectableOptionGroup
            id={`${competitionId}-start-trigger-label`}
            label="Gatilho de Início"
            accent={accent}
            gridClassName="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
          >
            {START_TRIGGER_OPTIONS.map((opt) => (
              <SelectableOptionCard
                key={opt.value}
                compact
                accent={accent}
                selected={settings.startTrigger === opt.value}
                onSelect={() => onUpdate({ startTrigger: opt.value })}
                title={opt.label}
                description={opt.description}
              />
            ))}
          </SelectableOptionGroup>

          {settings.startTrigger === "date" && (
            <div
              className={cn(
                "pl-4 border-l-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150",
                borderAccent,
              )}
            >
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor={`${competitionId}-start-datetime`}
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Data e hora de início
                </Label>
                <Input
                  id={`${competitionId}-start-datetime`}
                  type="datetime-local"
                  value={settings.startDateTime}
                  onChange={(e) => onUpdate({ startDateTime: e.target.value })}
                  className="bg-card max-w-xs font-mono text-sm h-10 scheme-dark"
                />
              </div>
            </div>
          )}

          {(settings.startTrigger === "after_round" ||
            settings.startTrigger === "after_competition") && (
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
                    Competição de referência
                  </Label>
                  <Select
                    value={settings.startReferenceCompetitionId}
                    onValueChange={(startReferenceCompetitionId) =>
                      onUpdate({ startReferenceCompetitionId })
                    }
                  >
                    <SelectTrigger
                      id={`${competitionId}-ref-competition`}
                      className="h-10 bg-background border-border text-foreground"
                    >
                      <SelectValue placeholder="Selecione uma competição..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Selecionar depois</SelectItem>
                      {otherCompetitions.map((ref) => (
                        <SelectItem key={ref.id} value={ref.id}>
                          {ref.name} ({ref.badgeLabel})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {settings.startTrigger === "after_round" && (
                  <div className="flex flex-col gap-2">
                    <Label
                      htmlFor={`${competitionId}-after-round`}
                      className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                    >
                      Rodada gatilho
                    </Label>
                    <NumberStepper
                      id={`${competitionId}-after-round`}
                      label="Rodada gatilho"
                      value={settings.startAfterRound}
                      onChange={(startAfterRound) =>
                        onUpdate({ startAfterRound })
                      }
                      min={1}
                      max={62}
                      tone={accent}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 pt-2 border-t border-border/40">
          <SelectableOptionGroup
            id={`${competitionId}-round-model-label`}
            label={`Modelo de Datas (${unitLabel === "fase" ? "Fases" : "Rodadas"})`}
            accent={accent}
            gridClassName="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
          >
            {ROUND_MODEL_OPTIONS.map((opt) => (
              <SelectableOptionCard
                key={opt.value}
                compact
                accent={accent}
                selected={settings.roundDateModel === opt.value}
                onSelect={() => onUpdate({ roundDateModel: opt.value })}
                title={opt.label}
                description={opt.description}
              />
            ))}
          </SelectableOptionGroup>

          {(settings.roundDateModel === "recurrent" ||
            settings.roundDateModel === "fixed") && (
            <div
              className={cn(
                "pl-4 border-l-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150",
                borderAccent,
              )}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <Label
                    htmlFor={`${competitionId}-round-duration`}
                    className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                  >
                    Duração de cada {unitLabel} (dias)
                  </Label>
                  <NumberStepper
                    id={`${competitionId}-round-duration`}
                    label={`Duração da ${unitLabel} em dias`}
                    value={settings.roundDurationDays}
                    onChange={(roundDurationDays) =>
                      onUpdate({ roundDurationDays })
                    }
                    min={1}
                    max={30}
                    suffix="dias"
                    tone={accent}
                  />
                </div>

                {settings.roundDateModel === "recurrent" && (
                  <div className="flex flex-col gap-2">
                    <Label
                      htmlFor={`${competitionId}-opening-weekday`}
                      className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                    >
                      Dia de abertura
                    </Label>
                    <Select
                      value={settings.roundOpeningWeekday}
                      onValueChange={(roundOpeningWeekday) =>
                        onUpdate({ roundOpeningWeekday })
                      }
                    >
                      <SelectTrigger
                        id={`${competitionId}-opening-weekday`}
                        className={cn(
                          "h-10 bg-background text-foreground",
                          accent === "secondary"
                            ? "border-secondary/40"
                            : "border-primary/40",
                        )}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {WEEKDAYS.map((day) => (
                          <SelectItem key={day} value={day}>
                            {day}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="Prazos e Expiração"
        description={`Determine o tempo máximo para registro das partidas e as automações de virada de ${unitLabel}.`}
        icon={<Clock className="w-4 h-4" />}
        accent={accent}
      >
        <div className="flex flex-col gap-2">
          <Label
            htmlFor={`${competitionId}-result-deadline`}
            className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5"
          >
            <Clock className={cn("w-3.5 h-3.5", iconAccent)} aria-hidden="true" />
            Prazo para Registrar Resultado
          </Label>
          <NumberStepper
            id={`${competitionId}-result-deadline`}
            label="Prazo para registrar resultado em horas"
            value={settings.resultDeadlineHours}
            onChange={(resultDeadlineHours) =>
              onUpdate({ resultDeadlineHours })
            }
            min={1}
            max={336}
            suffix="h"
            tone={accent}
            className="max-w-xs"
          />
          <p className="text-[11px] text-muted-foreground">
            Após a abertura da {unitLabel}, os técnicos têm essa janela para
            registrar o placar da partida.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <SelectableOptionGroup
            id={`${competitionId}-expire-action-label`}
            label="Ação ao Expirar o Prazo"
            labelIcon={<AlertCircle className="w-3.5 h-3.5" />}
            accent={accent}
            gridClassName="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
          >
            {EXPIRE_ACTION_OPTIONS.map((opt) => (
              <SelectableOptionCard
                key={opt.value}
                compact
                accent={accent}
                selected={settings.expireAction === opt.value}
                onSelect={() => onUpdate({ expireAction: opt.value })}
                title={opt.label}
                description={opt.description}
              />
            ))}
          </SelectableOptionGroup>

          {settings.expireAction === "extend" && (
            <div
              className={cn(
                "pl-4 border-l-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150",
                borderAccent,
              )}
            >
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor={`${competitionId}-extend-hours`}
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Prorrogação automática
                </Label>
                <NumberStepper
                  id={`${competitionId}-extend-hours`}
                  label="Horas de extensão automática"
                  value={settings.expireExtendHours}
                  onChange={(expireExtendHours) =>
                    onUpdate({ expireExtendHours })
                  }
                  min={1}
                  max={168}
                  suffix="h"
                  tone={accent}
                  className="max-w-xs"
                />
              </div>
            </div>
          )}
        </div>

        <FieldGroup className="w-full gap-3 pt-2 border-t border-border/40">
          <ToggleSettingRow
            id={`${competitionId}-early-warning`}
            title="Aviso Antecipado de Prazo"
            description={`Notifica ambos os técnicos antes do encerramento do prazo da ${unitLabel}.`}
            icon={<Bell className="size-5" />}
            accent={accent}
            checked={settings.earlyDeadlineWarning}
            onCheckedChange={(earlyDeadlineWarning) =>
              onUpdate({ earlyDeadlineWarning })
            }
          />

          {usesRoundDates && (
            <ToggleSettingRow
              id={`${competitionId}-auto-open-next`}
              title={`Abrir Próxima ${unitLabel === "fase" ? "Fase" : "Rodada"} Automaticamente`}
              description={`Ao encerrar todas as partidas ou o prazo da ${unitLabel} atual, o sistema libera a próxima.`}
              icon={<RefreshCcw className="size-5" />}
              accent={accent}
              checked={settings.autoOpenNextRound}
              onCheckedChange={(autoOpenNextRound) =>
                onUpdate({ autoOpenNextRound })
              }
            />
          )}
        </FieldGroup>
      </SectionCard>
    </div>
  );
}
