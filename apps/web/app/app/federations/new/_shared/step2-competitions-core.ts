import {
  DEFAULT_FEDERATION_TIMEZONE,
  TIEBREAKER_IDS,
  isStrictUtcIsoDateTime,
  isValidIanaTimezone,
  type CupCategory,
  type CupFormat,
  type CupSeedingMode,
  type KnockoutLegsFormat,
  type KnockoutTiebreakMode,
  type LeagueFormat,
  type LeagueMatchFormat,
  type MissingOriginContingency,
  type QualificationEntryStage,
  type QualificationSourceType,
  type RoundDateModel,
  type StartTrigger,
  type TiebreakerId,
  type Weekday,
} from "@repo/contracts";

export type MatchFormat = LeagueMatchFormat;
export type KnockoutLegs = KnockoutLegsFormat;
export type KnockoutTiebreak = KnockoutTiebreakMode;
export type BracketSeedingMode = CupSeedingMode;
export type CupQualificationSourceType = QualificationSourceType;
export type CupEntryStage = QualificationEntryStage;

export type CupQualificationRule = {
  id: string;
  sourceType: CupQualificationSourceType;
  sourceCompetitionId: string;
  positionFrom: number;
  slotsCount: number;
  entryStage: CupEntryStage;
};

export type TiebreakerCriterion = {
  id: TiebreakerId;
  title: string;
  description: string;
  enabled: boolean;
};

/**
 * Regra: CMP-CAL-02, PLT-TIM-01 (A07-01, A07-03, A07-06)
 * Contrato unificado de calendário: `startDateTime` sempre em ISO-8601 UTC (`Z`),
 * `startReferenceCompetitionIds` multi-origem em `after_competition`,
 * `roundOpeningWeekdays` em códigos canônicos `'mon'..'sun'`.
 */
export type ScheduleSettings = {
  startTrigger: StartTrigger;
  startDateTime: string;
  startReferenceCompetitionId: string;
  startReferenceCompetitionIds: string[];
  startAfterRound: number;
  roundDateModel: RoundDateModel;
  roundDurationDays: number;
  roundOpeningWeekdays: Weekday[];
  autoOpenNextRound: boolean;
};

export type CompetitionReference = {
  id: string;
  name: string;
  kind: "league" | "cup";
  color: string;
  clubsCount: number;
  badgeLabel: string;
  /** Total de rodadas da fase classificatória (1ª fase); `null` para copas `knockout` direto. */
  roundsCount: number | null;
};

/**
 * Regra: CMP-DIV-01, CMP-FMT-01, CMP-ZON-01, CMP-PTS-01, CMP-CAL-01 (A05)
 * Zero playoffs de acesso/permanência; `clubIds` explícitos com `clubsCount === clubIds.length`;
 * `points_knockout` usa exclusivamente terminologia de Mata-Mata Final (`knockout*`).
 */
export type LeagueConfig = ScheduleSettings & {
  id: string;
  name: string;
  acronym: string;
  divisionLevel: number;
  clubsCount: number;
  clubIds: string[];
  color: string;
  leagueFormat: LeagueFormat;
  format: MatchFormat;
  knockoutQualifiers: number;
  knockoutLegs: KnockoutLegs;
  knockoutFinalLegs: KnockoutLegs;
  knockoutTiebreak: KnockoutTiebreak;
  knockoutAwayGoalsRule: boolean;
  knockoutThirdPlaceMatch: boolean;
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  alternateHomeAway: boolean;
  tiebreakers: TiebreakerCriterion[];
  promotionSlots: number;
  promotionDestinationId: string;
  relegationSlots: number;
  relegationDestinationId: string;
};

/**
 * Regra: CMP-FMT-01, CMP-QLF-01/02/03, CMP-PTS-01 (A06)
 */
export type CupConfig = ScheduleSettings & {
  id: string;
  name: string;
  acronym: string;
  category: CupCategory;
  color: string;
  totalSlots: number;
  cupFormat: CupFormat;
  groupsCount: number;
  advancePerGroup: number;
  groupStageMatchFormat: MatchFormat;
  leagueStageQualifiers: number;
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  knockoutLegs: KnockoutLegs;
  finalLegs: KnockoutLegs;
  knockoutTiebreak: KnockoutTiebreak;
  awayGoalsRule: boolean;
  seedingMode: BracketSeedingMode;
  thirdPlaceMatch: boolean;
  missingOriginContingency: MissingOriginContingency | null;
  tiebreakers: TiebreakerCriterion[];
  qualificationRules: CupQualificationRule[];
};

export const INITIAL_TIEBREAKERS: readonly TiebreakerCriterion[] = [
  {
    id: "wins",
    title: "Maior nº de Vitórias",
    description: "Prioriza a equipe com mais partidas vencidas no campeonato.",
    enabled: true,
  },
  {
    id: "goal_diff",
    title: "Saldo de Gols",
    description: "Diferença entre gols marcados e gols sofridos.",
    enabled: true,
  },
  {
    id: "goals_for",
    title: "Gols Pró (Marcados)",
    description: "Total de gols marcados pela equipe.",
    enabled: true,
  },
  {
    id: "head_to_head",
    title: "Confronto Direto",
    description: "Resultados dos jogos entre as equipes empatadas.",
    enabled: true,
  },
  {
    id: "goals_against",
    title: "Menor nº de Gols Sofridos",
    description:
      "Prioriza a equipe que sofreu o menor número de gols na competição.",
    enabled: true,
  },
  {
    id: "yellow_cards",
    title: "Menor nº de Cartões Amarelos",
    description:
      "Prioriza a equipe com o menor número de cartões amarelos recebidos.",
    enabled: true,
  },
  {
    id: "red_cards",
    title: "Menor nº de Cartões Vermelhos",
    description:
      "Prioriza a equipe com o menor número de cartões vermelhos recebidos.",
    enabled: true,
  },
  {
    id: "draw",
    title: "Sorteio",
    description:
      "Último critério fixo de desempate, realizado por sorteio quando todos os outros critérios permanecem iguais.",
    enabled: true,
  },
] as const;

const TIEBREAKER_META_BY_ID = new Map<TiebreakerId, TiebreakerCriterion>(
  INITIAL_TIEBREAKERS.map((item) => [item.id, item]),
);

const VALID_TIEBREAKER_ID_SET = new Set<string>(TIEBREAKER_IDS);

export function normalizeTiebreakerId(raw: string): TiebreakerId | null {
  const migrated = raw === "goals_pro" ? "goals_for" : raw;
  return VALID_TIEBREAKER_ID_SET.has(migrated)
    ? (migrated as TiebreakerId)
    : null;
}

/**
 * Regra: CMP-PTS-01 (A05-08, T04-08)
 * Normaliza lista de critérios de desempate:
 * - migra `goals_pro` → `goals_for`;
 * - elimina IDs desconhecidos/duplicados;
 * - garante todos os critérios canônicos presentes para edição na UI;
 * - mantém `"draw"` (Sorteio) obrigatoriamente fixo na última posição e ativo.
 */
export function normalizeTiebreakers(
  raw: ReadonlyArray<{
    id: string;
    title?: string;
    description?: string;
    enabled?: boolean;
  }>,
): TiebreakerCriterion[] {
  const seen = new Set<TiebreakerId>();
  const orderedSports: TiebreakerCriterion[] = [];

  for (const item of raw) {
    const canonicalId = normalizeTiebreakerId(item.id);
    if (!canonicalId || canonicalId === "draw" || seen.has(canonicalId)) {
      continue;
    }
    seen.add(canonicalId);
    const meta = TIEBREAKER_META_BY_ID.get(canonicalId)!;
    orderedSports.push({
      id: canonicalId,
      title: meta.title,
      description: meta.description,
      enabled: item.enabled !== false,
    });
  }

  for (const fallback of INITIAL_TIEBREAKERS) {
    if (fallback.id === "draw" || seen.has(fallback.id)) {
      continue;
    }
    orderedSports.push({
      ...fallback,
      enabled: raw.length === 0 ? true : false,
    });
  }

  const drawMeta = TIEBREAKER_META_BY_ID.get("draw")!;
  return [
    ...orderedSports,
    {
      ...drawMeta,
      enabled: true,
    },
  ];
}

/**
 * Regra: CMP-PTS-01 — Extrai apenas os critérios ativos em ordem canônica (com `"draw"` por último).
 */
export function getActiveTiebreakerIds(
  tiebreakers: readonly TiebreakerCriterion[],
): TiebreakerId[] {
  const active: TiebreakerId[] = [];
  const seen = new Set<TiebreakerId>();

  for (const item of tiebreakers) {
    if (item.id === "draw" || !item.enabled || seen.has(item.id)) {
      continue;
    }
    seen.add(item.id);
    active.push(item.id);
  }

  active.push("draw");
  return active;
}

export interface WeekdayOption {
  readonly value: Weekday;
  readonly shortLabel: string;
  readonly fullLabel: string;
}

export const WEEKDAY_OPTIONS: readonly WeekdayOption[] = [
  { value: "mon", shortLabel: "Seg", fullLabel: "Segunda-feira" },
  { value: "tue", shortLabel: "Ter", fullLabel: "Terça-feira" },
  { value: "wed", shortLabel: "Qua", fullLabel: "Quarta-feira" },
  { value: "thu", shortLabel: "Qui", fullLabel: "Quinta-feira" },
  { value: "fri", shortLabel: "Sex", fullLabel: "Sexta-feira" },
  { value: "sat", shortLabel: "Sáb", fullLabel: "Sábado" },
  { value: "sun", shortLabel: "Dom", fullLabel: "Domingo" },
] as const;

const LEGACY_PT_WEEKDAY_MAP: Readonly<Record<string, Weekday>> = {
  "segunda-feira": "mon",
  segunda: "mon",
  mon: "mon",
  "terça-feira": "tue",
  "terca-feira": "tue",
  terca: "tue",
  tue: "tue",
  "quarta-feira": "wed",
  quarta: "wed",
  wed: "wed",
  "quinta-feira": "thu",
  quinta: "thu",
  thu: "thu",
  "sexta-feira": "fri",
  sexta: "fri",
  fri: "fri",
  sábado: "sat",
  sabado: "sat",
  sat: "sat",
  domingo: "sun",
  sun: "sun",
};

export function normalizeWeekday(raw: string): Weekday | null {
  return LEGACY_PT_WEEKDAY_MAP[raw.trim().toLowerCase()] ?? null;
}

export function normalizeWeekdaysList(
  weekdays?: readonly string[],
  legacySingle?: string,
  fallback: Weekday = "mon",
): Weekday[] {
  const source =
    Array.isArray(weekdays) && weekdays.length > 0
      ? weekdays
      : legacySingle
        ? [legacySingle]
        : [fallback];

  const unique: Weekday[] = [];
  const seen = new Set<Weekday>();

  for (const item of source) {
    const normalized = normalizeWeekday(item);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      unique.push(normalized);
    }
  }

  return unique.length > 0 ? unique : [fallback];
}

export const LOCAL_DATETIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function getTimeZoneOffsetMinutes(dateUtc: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(dateUtc);
  const lookup = (type: Intl.DateTimeFormatPartTypes): number => {
    const raw = parts.find((p) => p.type === type)?.value ?? "0";
    return Number.parseInt(raw, 10);
  };

  const asUtcMs = Date.UTC(
    lookup("year"),
    lookup("month") - 1,
    lookup("day"),
    lookup("hour") % 24,
    lookup("minute"),
    lookup("second"),
  );

  return Math.round((asUtcMs - dateUtc.getTime()) / 60_000);
}

/**
 * Regra: PLT-TIM-01 (A07-03)
 * Converte um valor de `<input type="datetime-local">` (`YYYY-MM-DDTHH:mm`)
 * interpretado no `Federation.timezone` (IANA) para ISO-8601 UTC estrito (`...Z`).
 */
export function localDateTimeInputToUtcIso(
  localValue: string,
  timeZone: string,
): string {
  const trimmed = localValue.trim();
  if (!trimmed) return "";

  const match = LOCAL_DATETIME_PATTERN.exec(trimmed);
  if (!match) {
    return isStrictUtcIsoDateTime(trimmed) ? trimmed : "";
  }

  const year = Number.parseInt(match[1]!, 10);
  const month = Number.parseInt(match[2]!, 10);
  const day = Number.parseInt(match[3]!, 10);
  const hour = Number.parseInt(match[4]!, 10);
  const minute = Number.parseInt(match[5]!, 10);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59
  ) {
    return "";
  }

  const checkDate = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() + 1 !== month ||
    checkDate.getUTCDate() !== day
  ) {
    return "";
  }

  const safeTz = isValidIanaTimezone(timeZone)
    ? timeZone
    : DEFAULT_FEDERATION_TIMEZONE;

  // Duas iterações garantem resolução precisa inclusive em fronteiras de horário de verão (DST)
  const naiveUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0);
  const offset1 = getTimeZoneOffsetMinutes(new Date(naiveUtcMs), safeTz);
  const candidateMs = naiveUtcMs - offset1 * 60_000;
  const offset2 = getTimeZoneOffsetMinutes(new Date(candidateMs), safeTz);
  const finalMs = naiveUtcMs - offset2 * 60_000;

  return new Date(finalMs).toISOString();
}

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
