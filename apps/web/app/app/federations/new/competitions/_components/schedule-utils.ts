import {
  DEFAULT_FEDERATION_TIMEZONE,
  calculateCupTotalCycles,
  calculateLeagueTotalCycles,
  isSingleCycleCompetition,
  isStrictUtcIsoDateTime,
  isValidIanaTimezone,
  type Weekday,
} from "@repo/contracts";
import {
  localDateTimeInputToUtcIso,
  utcIsoToLocalDateTimeInput,
} from "../../_shared/step2-competitions-core";
import {
  WEEKDAY_OPTIONS,
  type CupConfig,
  type LeagueConfig,
  type ScheduleSettings,
} from "./types";

export { localDateTimeInputToUtcIso, utcIsoToLocalDateTimeInput };

export function formatUtcDateInTimezone(
  utcIso: string,
  timeZone: string,
): string {
  if (!isStrictUtcIsoDateTime(utcIso)) return "—";
  const parsed = new Date(utcIso);
  if (Number.isNaN(parsed.getTime())) return "—";

  const safeTz = isValidIanaTimezone(timeZone)
    ? timeZone
    : DEFAULT_FEDERATION_TIMEZONE;

  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: safeTz,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

export function formatWeekdaysShort(weekdays: readonly Weekday[]): string {
  if (weekdays.length === 0) return "—";
  const byValue = new Map(WEEKDAY_OPTIONS.map((opt) => [opt.value, opt.shortLabel]));
  return weekdays.map((day) => byValue.get(day) ?? day).join(", ");
}

export function summarizeScheduleCompact(
  settings: ScheduleSettings,
  totalCycles?: number,
): string {
  const isSingleCycle =
    totalCycles !== undefined && isSingleCycleCompetition(totalCycles);
  const triggerPart =
    settings.startTrigger === "manual"
      ? "Início manual"
      : settings.startTrigger === "date"
        ? settings.startDateTime
          ? "Data agendada"
          : "Data pendente"
        : settings.startTrigger === "after_round"
          ? `Após R${settings.startAfterRound}`
          : settings.startReferenceCompetitionIds.length > 1
            ? `Após ${settings.startReferenceCompetitionIds.length} comps.`
            : "Após comp.";

  const cadencePart =
    settings.roundDateModel === "fixed"
      ? isSingleCycle
        ? `Prazo ${settings.roundDurationDays}d`
        : `${settings.roundDurationDays}d/ciclo`
      : settings.roundDateModel === "recurrent"
        ? formatWeekdaysShort(settings.roundOpeningWeekdays)
        : settings.roundDateModel === "manual"
          ? "Datas manuais"
          : "Sem datas";

  return `${triggerPart} • ${cadencePart}`;
}

export interface CompetitionDurationEstimate {
  readonly totalCycles: number;
  readonly estimatedDays: number | null;
  readonly estimatedEndUtcIso: string | null;
  readonly label: string;
}

/**
 * Calcula total de ciclos (rodadas/fases) de uma liga delegando à fonte única `@repo/contracts` (`CMP-CAL-02`).
 */
export function estimateLeagueTotalCycles(league: LeagueConfig): number {
  return calculateLeagueTotalCycles({
    clubsCount: league.clubsCount,
    format: league.format,
    leagueFormat: league.leagueFormat,
    knockoutQualifiers: league.knockoutQualifiers,
    knockoutLegs: league.knockoutLegs,
    knockoutFinalLegs: league.knockoutFinalLegs,
  });
}

/**
 * Calcula total de ciclos (rodadas/fases) de uma copa delegando à fonte única `@repo/contracts` (`CMP-CAL-02`).
 */
export function estimateCupTotalCycles(
  cup: CupConfig,
  initialStageSlots: number,
  byeStageSlots: number,
): number {
  return calculateCupTotalCycles({
    cupFormat: cup.cupFormat,
    totalSlots: cup.totalSlots,
    initialStageSlots,
    groupsCount: cup.groupsCount,
    advancePerGroup: cup.advancePerGroup,
    groupStageMatchFormat: cup.groupStageMatchFormat,
    leagueStageQualifiers: cup.leagueStageQualifiers,
    byeSlots: byeStageSlots,
    knockoutLegs: cup.knockoutLegs,
    finalLegs: cup.finalLegs,
  });
}

/**
 * Regra: CMP-CAL-02 (A07-04) — Estima duração total e data prevista de término (informativa).
 */
export function estimateCompetitionDuration(
  settings: ScheduleSettings,
  totalCycles: number,
  unitLabel: "rodada" | "fase",
): CompetitionDurationEstimate {
  const safeCycles = Math.max(0, totalCycles);
  const unitPlural =
    unitLabel === "fase"
      ? safeCycles === 1
        ? "fase"
        : "fases"
      : safeCycles === 1
        ? "rodada"
        : "rodadas";

  if (
    safeCycles === 0 ||
    settings.roundDateModel === "manual" ||
    settings.roundDateModel === "none"
  ) {
    return {
      totalCycles: safeCycles,
      estimatedDays: null,
      estimatedEndUtcIso: null,
      label: `${safeCycles} ${unitPlural} previstas (duração definida livremente)`,
    };
  }

  let estimatedDays: number;
  if (settings.roundDateModel === "fixed") {
    estimatedDays = safeCycles * Math.max(1, settings.roundDurationDays);
  } else {
    const perWeek = Math.max(1, settings.roundOpeningWeekdays.length);
    estimatedDays = Math.ceil((safeCycles / perWeek) * 7);
  }

  let estimatedEndUtcIso: string | null = null;
  if (
    settings.startTrigger === "date" &&
    isStrictUtcIsoDateTime(settings.startDateTime)
  ) {
    const startMs = Date.parse(settings.startDateTime);
    if (Number.isFinite(startMs)) {
      estimatedEndUtcIso = new Date(
        startMs + estimatedDays * 86_400_000,
      ).toISOString();
    }
  }

  const weeks = Math.round((estimatedDays / 7) * 10) / 10;
  const daysText = estimatedDays === 1 ? "1 dia" : `${estimatedDays} dias`;
  const weeksText = weeks >= 1 ? ` (~${weeks} sem.)` : "";

  return {
    totalCycles: safeCycles,
    estimatedDays,
    estimatedEndUtcIso,
    label: `${safeCycles} ${unitPlural} • ~${daysText}${weeksText}`,
  };
}
