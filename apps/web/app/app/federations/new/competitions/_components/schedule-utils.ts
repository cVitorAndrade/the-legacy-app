import {
  DEFAULT_FEDERATION_TIMEZONE,
  calculateCupStage1TotalRounds,
  calculateLeagueTotalRounds,
  getEffectiveCupKnockoutSlots,
  isStrictUtcIsoDateTime,
  isValidIanaTimezone,
  type Weekday,
} from "@repo/contracts";
import {
  LOCAL_DATETIME_PATTERN,
  localDateTimeInputToUtcIso,
} from "../../_shared/step2-competitions-core";
import {
  WEEKDAY_OPTIONS,
  type CupConfig,
  type LeagueConfig,
  type ScheduleSettings,
} from "./types";

export { localDateTimeInputToUtcIso };

/**
 * Regra: PLT-TIM-01 (A07-03)
 * Formata um instante ISO-8601 UTC (`Z`) para exibição em `<input type="datetime-local">`
 * no `Federation.timezone` (IANA).
 */
export function utcIsoToLocalDateTimeInput(
  utcIso: string,
  timeZone: string,
): string {
  const trimmed = utcIso.trim();
  if (!trimmed) return "";

  if (LOCAL_DATETIME_PATTERN.test(trimmed)) {
    return trimmed;
  }

  if (!isStrictUtcIsoDateTime(trimmed)) {
    return "";
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }

  const safeTz = isValidIanaTimezone(timeZone)
    ? timeZone
    : DEFAULT_FEDERATION_TIMEZONE;

  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(parsed);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  const hh = part("hour") === "24" ? "00" : part("hour");
  return `${part("year")}-${part("month")}-${part("day")}T${hh}:${part("minute")}`;
}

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

export function summarizeScheduleCompact(settings: ScheduleSettings): string {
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
      ? `${settings.roundDurationDays}d/ciclo`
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
 * Calcula total de ciclos (rodadas/fases) de uma liga para estimativa informativa de duração (`A07-04`).
 */
export function estimateLeagueTotalCycles(league: LeagueConfig): number {
  const stage1Rounds = calculateLeagueTotalRounds(
    league.clubsCount,
    league.format,
  );
  if (league.leagueFormat !== "points_knockout") {
    return stage1Rounds;
  }

  const qualifiers = Math.max(2, Math.min(league.knockoutQualifiers, league.clubsCount));
  const knockoutPhases = Math.max(1, Math.ceil(Math.log2(qualifiers)));
  const nonFinalPhases = Math.max(0, knockoutPhases - 1);
  const nonFinalCycles =
    nonFinalPhases * (league.knockoutLegs === "two_legs" ? 2 : 1);
  const finalCycles = league.knockoutFinalLegs === "two_legs" ? 2 : 1;
  return stage1Rounds + nonFinalCycles + finalCycles;
}

/**
 * Calcula total de ciclos (rodadas/fases) de uma copa para estimativa informativa de duração (`A07-04`).
 */
export function estimateCupTotalCycles(
  cup: CupConfig,
  initialStageSlots: number,
  byeStageSlots: number,
): number {
  const stage1Rounds =
    calculateCupStage1TotalRounds({
      cupFormat: cup.cupFormat,
      initialStageSlots,
      groupsCount: cup.groupsCount,
      groupStageMatchFormat: cup.groupStageMatchFormat,
    }) ?? 0;

  const koSlots = getEffectiveCupKnockoutSlots({
    cupFormat: cup.cupFormat,
    totalSlots: cup.totalSlots,
    groupsCount: cup.groupsCount,
    advancePerGroup: cup.advancePerGroup,
    leagueStageQualifiers: cup.leagueStageQualifiers,
    byeSlots: byeStageSlots,
  });

  const knockoutPhases = koSlots >= 2 ? Math.ceil(Math.log2(koSlots)) : 0;
  const nonFinalPhases = Math.max(0, knockoutPhases - 1);
  const nonFinalCycles =
    nonFinalPhases * (cup.knockoutLegs === "two_legs" ? 2 : 1);
  const finalCycles =
    knockoutPhases >= 1 ? (cup.finalLegs === "two_legs" ? 2 : 1) : 0;

  return stage1Rounds + nonFinalCycles + finalCycles;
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
