import {
  CURRENCY_SYMBOL_MAX_LENGTH,
  DEFAULT_FEDERATION_TIMEZONE,
  MAX_AUCTION_ANTI_SNIPING_MINUTES,
  MAX_AUCTION_DURATION_HOURS,
  MAX_AUCTION_INCREMENT_PERCENT,
  MAX_AUTO_APPROVAL_HOURS,
  MAX_CLUBS,
  MAX_CLUBS_PER_LEAGUE,
  MAX_CONNECTION_TYPE_LENGTH,
  MAX_DIRECT_PROPOSAL_RESPONSE_HOURS,
  MAX_DRAFT_OVR_SPREAD_TENTHS,
  MAX_DRAFT_PICK_TIMER_SECONDS,
  MAX_DRAFT_POST_DEPLOY_REROLLS,
  MAX_DRAFT_SEED_LENGTH,
  MAX_EARLY_WARNING_HOURS,
  MAX_EXPIRE_EXTEND_HOURS,
  MAX_LEAGUE_ROUNDS,
  MAX_LOAN_DURATION_ROUNDS,
  MAX_MARKET_PURCHASE_TAX_PERCENT,
  MAX_MAX_ATTRIBUTE_CAP,
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_OPENING_AUCTION_ANTI_SNIPING_SEC,
  MAX_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MAX_OPENING_BID_OVR_PERCENT,
  MAX_OVR,
  MAX_PATCH_LABEL_LENGTH,
  MAX_PLAYER_RELEASE_REFUND_PERCENT,
  MAX_POINTS_VALUE,
  MAX_POST_ROUND_GRACE_HOURS,
  MAX_QUALIFICATION_RULES_PER_CUP,
  MAX_RED_CARD_SUSPENSION_MATCHES,
  MAX_ROUND_DURATION_DAYS,
  MAX_SALARY_CAP_POINTS_DEDUCTION,
  MAX_SEASON_NAME_LENGTH,
  MAX_SQUAD_SIZE,
  MAX_TRAINING_CLUB_SLOTS,
  MAX_TRANSFER_PRICE_OVR_PERCENT,
  MAX_TRANSFER_WINDOWS,
  MAX_WINDOW_TRANSFER_LIMIT,
  MAX_WO_SEASON_LIMIT,
  MAX_WO_WINNER_GOALS,
  MAX_YELLOW_CARD_RESET_ROUNDS,
  MAX_YELLOW_CARDS_THRESHOLD,
  MIN_AUCTION_ANTI_SNIPING_MINUTES,
  MIN_AUCTION_DURATION_HOURS,
  MIN_AUCTION_INCREMENT_PERCENT,
  MIN_AUTO_APPROVAL_HOURS,
  MIN_CLUBS,
  MIN_CLUBS_PER_LEAGUE,
  MIN_DIRECT_PROPOSAL_RESPONSE_HOURS,
  MIN_DRAFT_OVR_SPREAD_TENTHS,
  MIN_DRAFT_PICK_TIMER_SECONDS,
  MIN_DRAFT_POST_DEPLOY_REROLLS,
  MIN_EARLY_WARNING_HOURS,
  MIN_EXPIRE_EXTEND_HOURS,
  MIN_LOAN_DURATION_ROUNDS,
  MIN_MAX_ATTRIBUTE_CAP,
  MIN_OPENING_AUCTION_ANTI_SNIPING_SEC,
  MIN_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MIN_OPENING_BID_OVR_PERCENT,
  MIN_OVR,
  MIN_POINTS_VALUE,
  MIN_POST_ROUND_GRACE_HOURS,
  MIN_RED_CARD_SUSPENSION_MATCHES,
  MIN_ROUND_DURATION_DAYS,
  MIN_TRAINING_CLUB_SLOTS,
  MIN_TRANSFER_PRICE_OVR_PERCENT,
  MIN_WINDOW_TRANSFER_LIMIT,
  MIN_WO_SEASON_LIMIT,
  MIN_WO_WINNER_GOALS,
  MIN_YELLOW_CARD_RESET_ROUNDS,
  MIN_YELLOW_CARDS_THRESHOLD,
  WEEKDAYS,
  calculateCupTotalCycles,
  calculateLeagueTotalCycles,
  getEffectiveCupKnockoutSlots,
  isSingleCycleCompetition,
  isStrictUtcIsoDateTime,
  isValidIanaTimezone,
  type Weekday,
} from "@repo/contracts";
import z from "zod";
import { WIZARD_STORAGE_KEYS } from "./wizard-steps";
import {
  LOCAL_DATETIME_PATTERN,
  localDateTimeInputToUtcIso,
  normalizeTiebreakers,
  normalizeWeekdaysList,
  type CupConfig,
  type LeagueConfig,
} from "./step2-competitions-core";

/**
 * Fonte única de schemas Zod versionados do `sessionStorage` para todos os 6 passos
 * do Wizard de criação de federação (`T05-06`, `A04-01`, `A04-03`, `ADR 0008`).
 */
export const WIZARD_STORAGE_SCHEMA_VERSION = 1;

export const WIZARD_STEP_STATUS_EVENT = "the-legacy:wizard-step-status-changed";

function deduplicateStrings(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of values) {
    if (!seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }
  return result;
}

// =============================================================================
// Passo 01 — Setup de Base & Regras (escala integral 1..99, sem piso 60/70)
// =============================================================================

export const step1PositionCountsSchema = z.object({
  goalkeepers: z.number().int().min(1).max(MAX_SQUAD_SIZE),
  defenders: z.number().int().min(1).max(MAX_SQUAD_SIZE),
  midfielders: z.number().int().min(1).max(MAX_SQUAD_SIZE),
  forwards: z.number().int().min(1).max(MAX_SQUAD_SIZE),
});

/**
 * Aceita propositalmente `min > max` no parse de storage para que `validateDraftSetup`
 * exiba o bloqueio explícito `DRAFT_OVERALL_RULE_INVALID` na UI em vez de descartar
 * silenciosamente a regra corrompida durante a hidratação (`DRF-OVR-01`, `A04-07`).
 */
export const step1OverallRuleSchema = z.object({
  id: z.string().min(1),
  range: z.object({
    min: z.number().int().min(MIN_OVR).max(MAX_OVR),
    max: z.number().int().min(MIN_OVR).max(MAX_OVR),
  }),
  quantity: z.number().int().min(1).max(MAX_SQUAD_SIZE),
});

export const step1PreAllocatedPlayerSchema = z.object({
  id: z.string().min(1),
  playerId: z.string().min(1),
  name: z.string().min(1),
  positions: z.array(z.string()),
  allocatedClubId: z.string().min(1),
  allocatedAt: z.string().min(1),
  overall: z.number().int().min(MIN_OVR).max(MAX_OVR),
});

/**
 * Status persistível do Option File: estados transitórios (`uploading`, `ready`, `error`)
 * são sanitizados para `"idle"` tanto na gravação quanto na leitura (`A04-01`, `A04-10`).
 */
export const step1PersistedOptStatusSchema = z
  .enum(["idle", "ready", "uploading", "completed", "error"])
  .transform((value): "idle" | "completed" =>
    value === "completed" ? "completed" : "idle",
  );

export const step1SetupStorageSchema = z.object({
  schemaVersion: z
    .number()
    .int()
    .min(1)
    .default(WIZARD_STORAGE_SCHEMA_VERSION),
  optSnapshotId: z.string().nullable().optional(),
  optStatus: step1PersistedOptStatusSchema.optional(),
  optFileName: z.string().nullable().optional(),
  positionCounts: step1PositionCountsSchema.optional(),
  selectedClubIds: z
    .array(z.string().min(1))
    .transform((ids) => deduplicateStrings(ids))
    .optional(),
  selectedPlayerIds: z
    .array(z.string().min(1))
    .transform((ids) => deduplicateStrings(ids))
    .optional(),
  overallRules: z.array(step1OverallRuleSchema).optional(),
  preAllocatedPlayers: z.array(step1PreAllocatedPlayerSchema).optional(),
});

export type Step1SetupStoragePayload = z.output<typeof step1SetupStorageSchema>;

export interface Step1SetupStorageInput {
  schemaVersion?: number;
  optSnapshotId: string | null;
  optStatus: "idle" | "ready" | "uploading" | "completed" | "error";
  optFileName: string | null;
  positionCounts: z.output<typeof step1PositionCountsSchema>;
  selectedClubIds: string[];
  selectedPlayerIds: string[];
  overallRules: Array<z.output<typeof step1OverallRuleSchema>>;
  preAllocatedPlayers: Array<z.output<typeof step1PreAllocatedPlayerSchema>>;
}

/**
 * Parsing resiliente por subcampo para `step1Setup`: garante que um único subcampo
 * inválido/legado nunca descarte silenciosamente clubes, pool ou pré-alocações válidos (`T05-06`).
 */
export function parseStep1SetupStorage(
  raw: unknown,
): Step1SetupStoragePayload | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }

  const direct = step1SetupStorageSchema.safeParse(raw);
  if (direct.success) {
    return direct.data;
  }

  const record = raw as Record<string, unknown>;
  const recovered: Step1SetupStoragePayload = {
    schemaVersion: WIZARD_STORAGE_SCHEMA_VERSION,
  };
  let hasAnyValidField = false;

  const optSnapshotIdRes = z.string().nullable().safeParse(record.optSnapshotId);
  if (optSnapshotIdRes.success) {
    recovered.optSnapshotId = optSnapshotIdRes.data;
    hasAnyValidField = true;
  }

  const optStatusRes = step1PersistedOptStatusSchema.safeParse(record.optStatus);
  if (optStatusRes.success) {
    recovered.optStatus = optStatusRes.data;
    hasAnyValidField = true;
  }

  const optFileNameRes = z.string().nullable().safeParse(record.optFileName);
  if (optFileNameRes.success) {
    recovered.optFileName = optFileNameRes.data;
    hasAnyValidField = true;
  }

  const positionCountsRes = step1PositionCountsSchema.safeParse(
    record.positionCounts,
  );
  if (positionCountsRes.success) {
    recovered.positionCounts = positionCountsRes.data;
    hasAnyValidField = true;
  }

  const selectedClubIdsRes = z
    .array(z.string().min(1))
    .safeParse(record.selectedClubIds);
  if (selectedClubIdsRes.success) {
    recovered.selectedClubIds = deduplicateStrings(selectedClubIdsRes.data);
    hasAnyValidField = true;
  }

  const selectedPlayerIdsRes = z
    .array(z.string().min(1))
    .safeParse(record.selectedPlayerIds);
  if (selectedPlayerIdsRes.success) {
    recovered.selectedPlayerIds = deduplicateStrings(selectedPlayerIdsRes.data);
    hasAnyValidField = true;
  }

  if (Array.isArray(record.overallRules)) {
    const validRules: Array<z.output<typeof step1OverallRuleSchema>> = [];
    for (const item of record.overallRules) {
      const parsedItem = step1OverallRuleSchema.safeParse(item);
      if (parsedItem.success) {
        validRules.push(parsedItem.data);
      }
    }
    if (validRules.length > 0 || record.overallRules.length === 0) {
      recovered.overallRules = validRules;
      hasAnyValidField = true;
    }
  }

  if (Array.isArray(record.preAllocatedPlayers)) {
    const validAllocations: Array<
      z.output<typeof step1PreAllocatedPlayerSchema>
    > = [];
    for (const item of record.preAllocatedPlayers) {
      const parsedItem = step1PreAllocatedPlayerSchema.safeParse(item);
      if (parsedItem.success) {
        validAllocations.push(parsedItem.data);
      }
    }
    if (
      validAllocations.length > 0 ||
      record.preAllocatedPlayers.length === 0
    ) {
      recovered.preAllocatedPlayers = validAllocations;
      hasAnyValidField = true;
    }
  }

  return hasAnyValidField ? recovered : null;
}

export function sanitizeStep1SetupForStorage(
  input: Step1SetupStorageInput,
): Step1SetupStoragePayload {
  const persistedOptStatus: "idle" | "completed" =
    input.optStatus === "completed" ? "completed" : "idle";

  return {
    schemaVersion: input.schemaVersion ?? WIZARD_STORAGE_SCHEMA_VERSION,
    optSnapshotId: input.optSnapshotId,
    optStatus: persistedOptStatus,
    optFileName: persistedOptStatus === "completed" ? input.optFileName : null,
    positionCounts: { ...input.positionCounts },
    selectedClubIds: deduplicateStrings(input.selectedClubIds),
    selectedPlayerIds: deduplicateStrings(input.selectedPlayerIds),
    overallRules: input.overallRules.map((rule) => ({
      id: rule.id,
      range: { min: rule.range.min, max: rule.range.max },
      quantity: rule.quantity,
    })),
    preAllocatedPlayers: input.preAllocatedPlayers.map((item) => ({
      ...item,
      positions: [...item.positions],
    })),
  };
}

export function readStep1SetupStorage(): Step1SetupStoragePayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.step1Setup);
    if (!raw) return null;
    return parseStep1SetupStorage(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeStep1SetupStorage(input: Step1SetupStorageInput): boolean {
  if (typeof window === "undefined") return false;
  try {
    const sanitized = sanitizeStep1SetupForStorage(input);
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step1Setup,
      JSON.stringify(sanitized),
    );
    return true;
  } catch {
    return false;
  }
}

// =============================================================================
// Passo 02 — Competições & Formatos (schema canônico compartilhado — T05-06, A05/06/07)
// =============================================================================

export const step2TiebreakerCriterionSchema = z.object({
  id: z.string().min(1),
  title: z.string().default(""),
  description: z.string().default(""),
  enabled: z.boolean().optional(),
});

const step2RawScheduleSettingsSchema = z.object({
  startTrigger: z
    .enum(["date", "after_round", "after_competition", "manual"])
    .nullish()
    .transform((v) => v ?? "manual"),
  startDateTime: z
    .string()
    .nullish()
    .transform((v) => v ?? ""),
  startReferenceCompetitionId: z
    .string()
    .nullish()
    .transform((v) => v ?? "none"),
  startReferenceCompetitionIds: z.array(z.string()).nullish(),
  startAfterRound: z
    .number()
    .int()
    .nullish()
    .transform((v) => (typeof v === "number" && Number.isFinite(v) ? Math.max(1, v) : 1)),
  roundDateModel: z
    .enum(["manual", "fixed", "recurrent", "none"])
    .nullish()
    .transform((v) => v ?? "recurrent"),
  roundDurationDays: z
    .number()
    .int()
    .nullish()
    .transform((v) => (typeof v === "number" && Number.isFinite(v) ? v : 7)),
  /** Campo legado aceito apenas na leitura e convertido para `roundOpeningWeekdays` (`A07-03`). */
  roundOpeningWeekday: z.string().nullish(),
  roundOpeningWeekdays: z.array(z.string()).nullish(),
  autoOpenNextRound: z
    .boolean()
    .nullish()
    .transform((v) => v ?? false),
});

function normalizeScheduleFields(
  raw: z.output<typeof step2RawScheduleSettingsSchema>,
  fallbackWeekday: Weekday,
  timezone?: string,
) {
  const startReferenceCompetitionIds = (() => {
    const rawList = Array.isArray(raw.startReferenceCompetitionIds)
      ? raw.startReferenceCompetitionIds
      : raw.startTrigger === "after_competition" &&
          raw.startReferenceCompetitionId &&
          raw.startReferenceCompetitionId !== "none"
        ? [raw.startReferenceCompetitionId]
        : [];
    return deduplicateStrings(
      rawList
        .map((id) => id.trim())
        .filter((id) => id.length > 0 && id !== "none"),
    );
  })();

  const roundOpeningWeekdays = normalizeWeekdaysList(
    raw.roundOpeningWeekdays ?? undefined,
    raw.roundOpeningWeekday ?? undefined,
    fallbackWeekday,
  );

  // Regra: PLT-TIM-01 (A07-03) — quando o timezone já é conhecido, converte data naive legada para ISO UTC Z;
  // dentro de `step2CompetitionsStorageSchema`, a conversão usa o `timezone` resolvido da federação.
  const trimmedStartDate = raw.startDateTime.trim();
  const normalizedStartDateTime =
    timezone && LOCAL_DATETIME_PATTERN.test(trimmedStartDate)
      ? localDateTimeInputToUtcIso(trimmedStartDate, timezone)
      : trimmedStartDate;

  // Regra: CMP-CAL-02 (A07-04, A07-06) — autoOpenNextRound travado false em manual/none
  const autoOpenNextRound =
    raw.roundDateModel === "manual" || raw.roundDateModel === "none"
      ? false
      : raw.autoOpenNextRound;

  return {
    startTrigger: raw.startTrigger,
    startDateTime: normalizedStartDateTime,
    startReferenceCompetitionId:
      raw.startReferenceCompetitionId.trim() || "none",
    startReferenceCompetitionIds,
    startAfterRound: Math.max(1, raw.startAfterRound),
    roundDateModel: raw.roundDateModel,
    roundDurationDays: Math.min(
      MAX_ROUND_DURATION_DAYS,
      Math.max(MIN_ROUND_DURATION_DAYS, raw.roundDurationDays),
    ),
    roundOpeningWeekdays,
    autoOpenNextRound,
  };
}

function applySingleCycleScheduleGuard<
  T extends { roundDateModel: LeagueConfig["roundDateModel"]; autoOpenNextRound: boolean },
>(schedule: T, totalCycles: number): T {
  const isSingleCycle = isSingleCycleCompetition(totalCycles);
  const autoOpenNextRound =
    isSingleCycle ||
    schedule.roundDateModel === "manual" ||
    schedule.roundDateModel === "none"
      ? false
      : schedule.autoOpenNextRound;
  const roundDateModel =
    isSingleCycle && schedule.roundDateModel === "recurrent"
      ? ("fixed" as const)
      : schedule.roundDateModel;
  return {
    ...schedule,
    roundDateModel,
    autoOpenNextRound,
  };
}

export const step2ScheduleSettingsSchema = step2RawScheduleSettingsSchema.transform(
  (raw) => normalizeScheduleFields(raw, "mon", DEFAULT_FEDERATION_TIMEZONE),
);

export const step2LeagueStorageSchema = step2RawScheduleSettingsSchema
  .extend({
    id: z.string().min(1),
    name: z.string().nullish().transform((v) => v ?? ""),
    acronym: z.string().nullish().transform((v) => v ?? ""),
    divisionLevel: z
      .number()
      .int()
      .min(1)
      .nullish()
      .transform((v) => v ?? 1),
    clubsCount: z
      .number()
      .int()
      .min(1)
      .nullish()
      .transform((v) =>
        Math.min(
          MAX_CLUBS_PER_LEAGUE,
          Math.max(MIN_CLUBS_PER_LEAGUE, v ?? 16),
        ),
      ),
    clubIds: z
      .array(z.string().min(1))
      .nullish()
      .transform((v) => v ?? []),
    color: z.string().nullish().transform((v) => v ?? "#9cff93"),
    leagueFormat: z
      .enum(["points", "points_knockout"])
      .nullish()
      .transform((v) => v ?? "points"),
    format: z
      .enum(["single", "round_trip"])
      .nullish()
      .transform((v) => v ?? "round_trip"),
    knockoutQualifiers: z.number().int().min(0).nullish(),
    knockoutLegs: z.enum(["single_leg", "two_legs"]).nullish(),
    knockoutFinalLegs: z.enum(["single_leg", "two_legs"]).nullish(),
    knockoutTiebreak: z
      .enum(["extra_time_penalties", "penalties_direct"])
      .nullish(),
    knockoutAwayGoalsRule: z.boolean().nullish(),
    knockoutThirdPlaceMatch: z.boolean().nullish(),
    // Campos legados migrados/descartados na hidratação (A05-01, A05-06, A05-11)
    playoffQualifiers: z.number().int().min(0).nullish(),
    playoffLegs: z.enum(["single_leg", "two_legs"]).nullish(),
    playoffFinalLegs: z.enum(["single_leg", "two_legs"]).nullish(),
    playoffTiebreak: z
      .enum(["extra_time_penalties", "penalties_direct"])
      .nullish(),
    playoffAwayGoalsRule: z.boolean().nullish(),
    playoffThirdPlaceMatch: z.boolean().nullish(),
    calendarMode: z.enum(["auto", "manual"]).nullish(),
    promotionPlayoffSlots: z.number().int().min(0).nullish(),
    promotionPlayoffTarget: z.string().nullish(),
    relegationPlayoffSlots: z.number().int().min(0).nullish(),
    pointsWin: z
      .number()
      .int()
      .min(MIN_POINTS_VALUE)
      .max(MAX_POINTS_VALUE)
      .nullish()
      .transform((v) => v ?? 3),
    pointsDraw: z
      .number()
      .int()
      .min(MIN_POINTS_VALUE)
      .max(MAX_POINTS_VALUE)
      .nullish()
      .transform((v) => v ?? 1),
    pointsLoss: z
      .number()
      .int()
      .min(MIN_POINTS_VALUE)
      .max(MAX_POINTS_VALUE)
      .nullish()
      .transform((v) => v ?? 0),
    alternateHomeAway: z
      .boolean()
      .nullish()
      .transform((v) => v ?? true),
    tiebreakers: z
      .array(step2TiebreakerCriterionSchema)
      .nullish()
      .transform((v) => v ?? []),
    promotionSlots: z
      .number()
      .int()
      .min(0)
      .nullish()
      .transform((v) => v ?? 0),
    promotionDestinationId: z
      .string()
      .nullish()
      .transform((v) => v ?? "none"),
    relegationSlots: z
      .number()
      .int()
      .min(0)
      .nullish()
      .transform((v) => v ?? 0),
    relegationDestinationId: z
      .string()
      .nullish()
      .transform((v) => v ?? "none"),
  })
  .transform((raw): LeagueConfig => {
    const schedule = normalizeScheduleFields(raw, "mon");
    const uniqueClubIds = deduplicateStrings(raw.clubIds);
    const clubsCount =
      uniqueClubIds.length >= MIN_CLUBS_PER_LEAGUE &&
      uniqueClubIds.length <= MAX_CLUBS_PER_LEAGUE
        ? uniqueClubIds.length
        : raw.clubsCount;

    const knockoutLegs = raw.knockoutLegs ?? raw.playoffLegs ?? "two_legs";
    const knockoutFinalLegs =
      raw.knockoutFinalLegs ?? raw.playoffFinalLegs ?? "single_leg";
    const knockoutQualifiers =
      raw.knockoutQualifiers ?? raw.playoffQualifiers ?? 4;
    const knockoutTiebreak =
      raw.knockoutTiebreak ?? raw.playoffTiebreak ?? "extra_time_penalties";
    const rawAwayGoals =
      raw.knockoutAwayGoalsRule ?? raw.playoffAwayGoalsRule ?? false;
    // Regra: CMP-FMT-01 (A05-06) — com 2 classificados (Final Direta), apenas knockoutFinalLegs define ida/volta
    const hasTwoLeggedKnockout =
      knockoutQualifiers === 2
        ? knockoutFinalLegs === "two_legs"
        : knockoutLegs === "two_legs" || knockoutFinalLegs === "two_legs";
    const knockoutAwayGoalsRule = hasTwoLeggedKnockout ? rawAwayGoals : false;
    const rawThirdPlace =
      raw.knockoutThirdPlaceMatch ?? raw.playoffThirdPlaceMatch ?? false;
    const knockoutThirdPlaceMatch =
      knockoutQualifiers >= 4 ? rawThirdPlace : false;

    const promotionDestinationId =
      raw.promotionSlots === 0
        ? "none"
        : raw.promotionDestinationId.trim() || "none";
    const relegationDestinationId =
      raw.relegationSlots === 0
        ? "none"
        : raw.relegationDestinationId.trim() || "none";

    // Regra: CMP-CAL-02 (7C-2) — competição de ciclo único não suporta recurrent nem autoOpenNextRound
    const totalCycles = calculateLeagueTotalCycles({
      clubsCount,
      format: raw.format,
      leagueFormat: raw.leagueFormat,
      knockoutQualifiers,
      knockoutLegs,
      knockoutFinalLegs,
    });
    const sanitizedSchedule = applySingleCycleScheduleGuard(
      schedule,
      totalCycles,
    );

    return {
      ...sanitizedSchedule,
      id: raw.id,
      name: raw.name,
      acronym: raw.acronym,
      divisionLevel: raw.divisionLevel,
      clubsCount,
      clubIds: uniqueClubIds,
      color: raw.color,
      leagueFormat: raw.leagueFormat,
      format: raw.format,
      knockoutQualifiers,
      knockoutLegs,
      knockoutFinalLegs,
      knockoutTiebreak,
      knockoutAwayGoalsRule,
      knockoutThirdPlaceMatch,
      pointsWin: raw.pointsWin,
      pointsDraw: raw.pointsDraw,
      pointsLoss: raw.pointsLoss,
      alternateHomeAway: raw.alternateHomeAway,
      tiebreakers: normalizeTiebreakers(raw.tiebreakers),
      promotionSlots: raw.promotionSlots,
      promotionDestinationId,
      relegationSlots: raw.relegationSlots,
      relegationDestinationId,
    };
  });

export const step2CupQualificationRuleSchema = z
  .object({
    id: z.string().min(1),
    sourceType: z.enum([
      "league_positions",
      "league_all",
      "cup_champion",
      "all_federation",
      "manual_invite",
    ]),
    sourceCompetitionId: z
      .string()
      .nullish()
      .transform((v) => v ?? "none"),
    positionFrom: z
      .number()
      .int()
      .min(1)
      .nullish()
      .transform((v) => v ?? 1),
    slotsCount: z
      .number()
      .int()
      .min(1)
      .max(MAX_CLUBS)
      .nullish()
      .transform((v) => v ?? 1),
    entryStage: z
      .enum(["initial", "knockout_bye"])
      .nullish()
      .transform((v) => v ?? "initial"),
  })
  .transform((rule) => ({
    ...rule,
    positionFrom:
      rule.sourceType === "league_positions" ? rule.positionFrom : 1,
  }));

export const step2CupStorageSchema = step2RawScheduleSettingsSchema
  .extend({
    id: z.string().min(1),
    name: z.string().nullish().transform((v) => v ?? ""),
    acronym: z.string().nullish().transform((v) => v ?? ""),
    category: z
      .enum(["main", "secondary", "supercup", "special"])
      .nullish()
      .transform((v) => v ?? "main"),
    color: z.string().nullish().transform((v) => v ?? "#00e3fd"),
    totalSlots: z
      .number()
      .int()
      .min(1)
      .nullish()
      .transform((v) => Math.min(MAX_CLUBS, Math.max(MIN_CLUBS, v ?? 16))),
    cupFormat: z
      .enum(["knockout", "groups_knockout", "league_knockout"])
      .nullish()
      .transform((v) => v ?? "knockout"),
    groupsCount: z
      .number()
      .int()
      .min(1)
      .nullish()
      .transform((v) => Math.max(2, v ?? 4)),
    advancePerGroup: z
      .number()
      .int()
      .min(1)
      .nullish()
      .transform((v) => v ?? 2),
    groupStageMatchFormat: z
      .enum(["single", "round_trip"])
      .nullish()
      .transform((v) => v ?? "round_trip"),
    leagueStageQualifiers: z
      .number()
      .int()
      .min(0)
      .nullish()
      .transform((v) => Math.max(2, v ?? 8)),
    pointsWin: z
      .number()
      .int()
      .min(MIN_POINTS_VALUE)
      .max(MAX_POINTS_VALUE)
      .nullish()
      .transform((v) => v ?? 3),
    pointsDraw: z
      .number()
      .int()
      .min(MIN_POINTS_VALUE)
      .max(MAX_POINTS_VALUE)
      .nullish()
      .transform((v) => v ?? 1),
    pointsLoss: z
      .number()
      .int()
      .min(MIN_POINTS_VALUE)
      .max(MAX_POINTS_VALUE)
      .nullish()
      .transform((v) => v ?? 0),
    knockoutLegs: z
      .enum(["single_leg", "two_legs"])
      .nullish()
      .transform((v) => v ?? "two_legs"),
    finalLegs: z
      .enum(["single_leg", "two_legs"])
      .nullish()
      .transform((v) => v ?? "single_leg"),
    knockoutTiebreak: z
      .enum(["extra_time_penalties", "penalties_direct"])
      .nullish()
      .transform((v) => v ?? "extra_time_penalties"),
    awayGoalsRule: z
      .boolean()
      .nullish()
      .transform((v) => v ?? false),
    seedingMode: z
      .enum(["random", "seeded_ranking", "fixed_bracket"])
      .nullish()
      .transform((v) => v ?? "seeded_ranking"),
    thirdPlaceMatch: z
      .boolean()
      .nullish()
      .transform((v) => v ?? false),
    // Regra: CMP-QLF-02 (7C-2) — sem default silencioso "MANUAL"; nasce null até escolha explícita
    missingOriginContingency: z
      .enum(["SKIP", "MANUAL", "RANDOM"])
      .nullish()
      .transform((v) => v ?? null),
    tiebreakers: z
      .array(step2TiebreakerCriterionSchema)
      .nullish()
      .transform((v) => v ?? []),
    qualificationRules: z
      .array(step2CupQualificationRuleSchema)
      .max(MAX_QUALIFICATION_RULES_PER_CUP)
      .nullish()
      .transform((v) => v ?? []),
  })
  .transform((raw): CupConfig => {
    const schedule = normalizeScheduleFields(raw, "wed");
    const sanitizedRules =
      raw.cupFormat === "knockout"
        ? raw.qualificationRules.map((rule) => ({
            ...rule,
            entryStage: "initial" as const,
          }))
        : raw.qualificationRules;

    const byeSlots =
      raw.cupFormat === "knockout"
        ? 0
        : sanitizedRules
            .filter((rule) => rule.entryStage === "knockout_bye")
            .reduce((sum, rule) => sum + rule.slotsCount, 0);

    const effectiveKoSlots = getEffectiveCupKnockoutSlots({
      cupFormat: raw.cupFormat,
      totalSlots: raw.totalSlots,
      groupsCount: raw.groupsCount,
      advancePerGroup: raw.advancePerGroup,
      leagueStageQualifiers: raw.leagueStageQualifiers,
      byeSlots,
    });

    const isTwoClubFinalOnly = effectiveKoSlots <= 2;
    const hasTwoLeggedMatch = isTwoClubFinalOnly
      ? raw.finalLegs === "two_legs"
      : raw.knockoutLegs === "two_legs" || raw.finalLegs === "two_legs";

    // Regra: CMP-CAL-02 (7C-2) — competição de jogo/ciclo único não suporta recurrent nem autoOpenNextRound
    const totalCycles = calculateCupTotalCycles({
      cupFormat: raw.cupFormat,
      totalSlots: raw.totalSlots,
      initialStageSlots: Math.max(0, raw.totalSlots - byeSlots),
      groupsCount: raw.groupsCount,
      advancePerGroup: raw.advancePerGroup,
      groupStageMatchFormat: raw.groupStageMatchFormat,
      leagueStageQualifiers: raw.leagueStageQualifiers,
      byeSlots,
      knockoutLegs: raw.knockoutLegs,
      finalLegs: raw.finalLegs,
    });
    const sanitizedSchedule = applySingleCycleScheduleGuard(
      schedule,
      totalCycles,
    );

    return {
      ...sanitizedSchedule,
      id: raw.id,
      name: raw.name,
      acronym: raw.acronym,
      category: raw.category,
      color: raw.color,
      totalSlots: raw.totalSlots,
      cupFormat: raw.cupFormat,
      groupsCount: raw.groupsCount,
      advancePerGroup: raw.advancePerGroup,
      groupStageMatchFormat: raw.groupStageMatchFormat,
      leagueStageQualifiers: raw.leagueStageQualifiers,
      pointsWin: raw.pointsWin,
      pointsDraw: raw.pointsDraw,
      pointsLoss: raw.pointsLoss,
      knockoutLegs: raw.knockoutLegs,
      finalLegs: raw.finalLegs,
      knockoutTiebreak: raw.knockoutTiebreak,
      awayGoalsRule: hasTwoLeggedMatch ? raw.awayGoalsRule : false,
      seedingMode: raw.seedingMode,
      thirdPlaceMatch: effectiveKoSlots >= 4 ? raw.thirdPlaceMatch : false,
      missingOriginContingency: raw.missingOriginContingency,
      tiebreakers: normalizeTiebreakers(raw.tiebreakers),
      qualificationRules: sanitizedRules,
    };
  });

export const step2CompetitionsStorageSchema = z
  .object({
    schemaVersion: z
      .number()
      .int()
      .min(1)
      .default(WIZARD_STORAGE_SCHEMA_VERSION),
    timezone: z
      .string()
      .nullish()
      .transform((value) => {
        const trimmed = (value ?? "").trim();
        return isValidIanaTimezone(trimmed)
          ? trimmed
          : DEFAULT_FEDERATION_TIMEZONE;
      }),
    hasManualDivisionsCustomization: z.boolean().default(false),
    hasManualInitialCupCustomization: z.boolean().default(false),
    leagues: z.array(step2LeagueStorageSchema).min(1),
    cups: z.array(step2CupStorageSchema).default([]),
  })
  .transform((parsed) => {
    // Reaplica conversão de datas naive legadas utilizando o `timezone` resolvido da federação (`PLT-TIM-01`)
    const normalizeWithTimezone = <T extends { startDateTime: string }>(
      item: T,
    ): T => {
      const trimmed = item.startDateTime.trim();
      if (!trimmed || isStrictUtcIsoDateTime(trimmed)) {
        return item;
      }
      if (LOCAL_DATETIME_PATTERN.test(trimmed)) {
        return {
          ...item,
          startDateTime: localDateTimeInputToUtcIso(trimmed, parsed.timezone),
        };
      }
      return item;
    };

    return {
      ...parsed,
      leagues: parsed.leagues.map(normalizeWithTimezone),
      cups: parsed.cups.map(normalizeWithTimezone),
    };
  });

export type Step2CompetitionsStoragePayload = z.output<
  typeof step2CompetitionsStorageSchema
>;

export interface Step2CompetitionsStorageInput {
  schemaVersion?: number;
  timezone: string;
  hasManualDivisionsCustomization?: boolean;
  hasManualInitialCupCustomization?: boolean;
  leagues: LeagueConfig[];
  cups: CupConfig[];
}

export function parseStep2CompetitionsStorage(
  raw: unknown,
): Step2CompetitionsStoragePayload | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }

  const parsed = step2CompetitionsStorageSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function sanitizeStep2CompetitionsForStorage(
  input: Step2CompetitionsStorageInput,
): Step2CompetitionsStoragePayload {
  const safeTimezone = isValidIanaTimezone(input.timezone.trim())
    ? input.timezone.trim()
    : DEFAULT_FEDERATION_TIMEZONE;

  return {
    schemaVersion: input.schemaVersion ?? WIZARD_STORAGE_SCHEMA_VERSION,
    timezone: safeTimezone,
    hasManualDivisionsCustomization: Boolean(
      input.hasManualDivisionsCustomization,
    ),
    hasManualInitialCupCustomization: Boolean(
      input.hasManualInitialCupCustomization,
    ),
    leagues: input.leagues.map((league) => {
      const totalCycles = calculateLeagueTotalCycles({
        clubsCount: league.clubsCount,
        format: league.format,
        leagueFormat: league.leagueFormat,
        knockoutQualifiers: league.knockoutQualifiers,
        knockoutLegs: league.knockoutLegs,
        knockoutFinalLegs: league.knockoutFinalLegs,
      });
      return applySingleCycleScheduleGuard(
        {
          ...league,
          clubIds: deduplicateStrings(league.clubIds),
          startReferenceCompetitionIds: deduplicateStrings(
            league.startReferenceCompetitionIds,
          ),
          roundOpeningWeekdays: normalizeWeekdaysList(
            league.roundOpeningWeekdays,
            undefined,
            "mon",
          ),
          tiebreakers: normalizeTiebreakers(league.tiebreakers),
        },
        totalCycles,
      );
    }),
    cups: input.cups.map((cup) => {
      const sanitizedRules = cup.qualificationRules.map((rule) => ({
        ...rule,
        positionFrom:
          rule.sourceType === "league_positions" ? rule.positionFrom : 1,
        entryStage:
          cup.cupFormat === "knockout" ? ("initial" as const) : rule.entryStage,
      }));
      const totalCycles = calculateCupTotalCycles({
        cupFormat: cup.cupFormat,
        totalSlots: cup.totalSlots,
        groupsCount: cup.groupsCount,
        advancePerGroup: cup.advancePerGroup,
        groupStageMatchFormat: cup.groupStageMatchFormat,
        leagueStageQualifiers: cup.leagueStageQualifiers,
        qualificationRules: sanitizedRules,
        knockoutLegs: cup.knockoutLegs,
        finalLegs: cup.finalLegs,
      });
      return applySingleCycleScheduleGuard(
        {
          ...cup,
          startReferenceCompetitionIds: deduplicateStrings(
            cup.startReferenceCompetitionIds,
          ),
          roundOpeningWeekdays: normalizeWeekdaysList(
            cup.roundOpeningWeekdays,
            undefined,
            "wed",
          ),
          tiebreakers: normalizeTiebreakers(cup.tiebreakers),
          qualificationRules: sanitizedRules,
        },
        totalCycles,
      );
    }),
  };
}

export function readStep2CompetitionsStorage(): Step2CompetitionsStoragePayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(
      WIZARD_STORAGE_KEYS.step2Competitions,
    );
    if (!raw) return null;
    return parseStep2CompetitionsStorage(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeStep2CompetitionsStorage(
  input: Step2CompetitionsStorageInput,
): boolean {
  if (typeof window === "undefined") return false;
  try {
    const sanitized = sanitizeStep2CompetitionsForStorage(input);
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step2Competitions,
      JSON.stringify(sanitized),
    );
    return true;
  } catch {
    return false;
  }
}

// Re-exportação utilitária de WEEKDAYS para validação externa
export { WEEKDAYS };

// =============================================================================
// Passo 03 — Orçamento & Premiações (schema canônico compartilhado — T05-06, A08-15)
// =============================================================================

const STEP3_DEFAULT_INDIVIDUAL_PRIZE_AMOUNTS = {
  topScorer: 3_000_000,
  bestGoalkeeper: 2_500_000,
  fairPlay: 2_000_000,
  topAssister: 2_500_000,
  mostMotms: 2_000_000,
  highestAvgRating: 2_000_000,
} as const;

const step3MonetaryAmountSchema = z
  .number()
  .int()
  .min(0)
  .max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER);

const step3OvrSalaryTierSchema = z.object({
  id: z.string().min(1),
  minOverall: z.number().int().min(MIN_OVR).max(MAX_OVR),
  maxOverall: z.number().int().min(MIN_OVR).max(MAX_OVR),
  salaryPerRound: step3MonetaryAmountSchema,
});

const step3OvrReferenceTierSchema = z.object({
  id: z.string().min(1),
  minOverall: z.number().int().min(MIN_OVR).max(MAX_OVR),
  maxOverall: z.number().int().min(MIN_OVR).max(MAX_OVR),
  referenceValue: step3MonetaryAmountSchema,
});

const step3PositionPrizeTierSchema = z.object({
  id: z.string().min(1),
  positionFrom: z.number().int(),
  positionTo: z.number().int(),
  amount: step3MonetaryAmountSchema,
});

export const step3MatchBonusOverrideSchema = z.object({
  mode: z.enum(["inherit", "custom", "disabled"]),
  winBonusEnabled: z.boolean(),
  winBonusAmount: step3MonetaryAmountSchema,
  drawBonusEnabled: z.boolean(),
  drawBonusAmount: step3MonetaryAmountSchema,
  goalScoredBonusEnabled: z.boolean(),
  goalScoredBonusAmount: step3MonetaryAmountSchema,
  cleanSheetBonusEnabled: z.boolean(),
  cleanSheetBonusAmount: step3MonetaryAmountSchema,
  lossPenaltyEnabled: z.boolean(),
  lossPenaltyAmount: step3MonetaryAmountSchema,
});

export const step3IndividualPrizeOverrideSchema = z.object({
  mode: z.enum(["inherit", "custom", "disabled"]),
  topScorerPrizeEnabled: z.boolean().default(false),
  topScorerPrizeAmount: step3MonetaryAmountSchema.default(
    STEP3_DEFAULT_INDIVIDUAL_PRIZE_AMOUNTS.topScorer,
  ),
  bestGoalkeeperPrizeEnabled: z.boolean().default(false),
  bestGoalkeeperPrizeAmount: step3MonetaryAmountSchema.default(
    STEP3_DEFAULT_INDIVIDUAL_PRIZE_AMOUNTS.bestGoalkeeper,
  ),
  fairPlayPrizeEnabled: z.boolean().default(false),
  fairPlayPrizeAmount: step3MonetaryAmountSchema.default(
    STEP3_DEFAULT_INDIVIDUAL_PRIZE_AMOUNTS.fairPlay,
  ),
  topAssisterPrizeEnabled: z.boolean().default(false),
  topAssisterPrizeAmount: step3MonetaryAmountSchema.default(
    STEP3_DEFAULT_INDIVIDUAL_PRIZE_AMOUNTS.topAssister,
  ),
  mostMotmsPrizeEnabled: z.boolean().default(false),
  mostMotmsPrizeAmount: step3MonetaryAmountSchema.default(
    STEP3_DEFAULT_INDIVIDUAL_PRIZE_AMOUNTS.mostMotms,
  ),
  highestAvgRatingPrizeEnabled: z.boolean().default(false),
  highestAvgRatingPrizeAmount: step3MonetaryAmountSchema.default(
    STEP3_DEFAULT_INDIVIDUAL_PRIZE_AMOUNTS.highestAvgRating,
  ),
});

export const step3CupPrizeSchema = z.object({
  enabled: z.boolean(),
  championAmount: step3MonetaryAmountSchema,
  runnerUpAmount: step3MonetaryAmountSchema
    .nullish()
    .transform((value) => value ?? null),
  semifinalistAmount: step3MonetaryAmountSchema
    .nullish()
    .transform((value) => value ?? null),
});

const step3RawFinancesConfigSchema = z.object({
  budgetMode: z
    .enum(["platform_default", "single_value", "by_division", "by_club"])
    .optional(),
  singleBudget: step3MonetaryAmountSchema.optional(),
  divisionBudgets: z.record(z.string(), step3MonetaryAmountSchema).optional(),
  clubBudgets: z.record(z.string(), step3MonetaryAmountSchema).optional(),
  currencyPreset: z
    .enum(["EUR", "BRL", "USD", "GBP", "LC", "CUSTOM"])
    .optional(),
  currencySymbol: z.string().max(CURRENCY_SYMBOL_MAX_LENGTH).optional(),
  seasonRolloverMode: z
    .enum(["accumulate", "reset"])
    .transform((): "accumulate" => "accumulate")
    .optional(),
  seasonInjection: step3MonetaryAmountSchema.nullable().optional(),
  balanceCap: step3MonetaryAmountSchema.nullable().optional(),
  divisionMovementAdjustmentEnabled: z.boolean().optional(),
  promotionBonus: step3MonetaryAmountSchema.optional(),
  relegationPenalty: step3MonetaryAmountSchema.optional(),
  reserveBalanceOnBid: z.boolean().optional(),
  negativeBalanceMode: z.enum(["block", "allow_up_to_limit"]).optional(),
  negativeBalanceLimit: step3MonetaryAmountSchema.optional(),
  salariesEnabled: z.boolean().optional(),
  ovrSalaryTiers: z.array(step3OvrSalaryTierSchema).max(MAX_OVR).optional(),
  salaryBillingCycle: z
    .enum(["per_closed_round", "season_upfront"])
    .transform((): "per_closed_round" => "per_closed_round")
    .optional(),
  loanSalaryPayer: z.enum(["receiving_club", "origin_club"]).optional(),
  salaryCapEnabled: z.boolean().optional(),
  salaryCapAmount: step3MonetaryAmountSchema.optional(),
  salaryCapExceedAction: z
    .enum(["block_signings", "fine", "points_deduction"])
    .optional(),
  salaryCapFineAmount: step3MonetaryAmountSchema.optional(),
  salaryCapPointsDeduction: z
    .number()
    .int()
    .min(0)
    .max(MAX_SALARY_CAP_POINTS_DEDUCTION)
    .optional(),
  winBonusEnabled: z.boolean().optional(),
  winBonusAmount: step3MonetaryAmountSchema.optional(),
  drawBonusEnabled: z.boolean().optional(),
  drawBonusAmount: step3MonetaryAmountSchema.optional(),
  goalScoredBonusEnabled: z.boolean().optional(),
  goalScoredBonusAmount: step3MonetaryAmountSchema.optional(),
  cleanSheetBonusEnabled: z.boolean().optional(),
  cleanSheetBonusAmount: step3MonetaryAmountSchema.optional(),
  lossPenaltyEnabled: z.boolean().optional(),
  lossPenaltyAmount: step3MonetaryAmountSchema.optional(),
  matchBonusAppliesTo: z
    .object({
      leagues: z.boolean(),
      cups: z.boolean(),
    })
    .optional(),
  matchBonusOverridesByCompetition: z
    .record(z.string(), step3MatchBonusOverrideSchema)
    .optional(),
  positionPrizesEnabled: z.boolean().optional(),
  positionPrizesByDivision: z
    .record(
      z.string(),
      z.array(step3PositionPrizeTierSchema).max(MAX_CLUBS_PER_LEAGUE),
    )
    .optional(),
  cupPrizesEnabled: z.boolean().optional(),
  cupPrizesByCup: z.record(z.string(), step3CupPrizeSchema).optional(),
  topScorerPrizeEnabled: z.boolean().optional(),
  topScorerPrizeAmount: step3MonetaryAmountSchema.optional(),
  bestGoalkeeperPrizeEnabled: z.boolean().optional(),
  bestGoalkeeperPrizeAmount: step3MonetaryAmountSchema.optional(),
  fairPlayPrizeEnabled: z.boolean().optional(),
  fairPlayPrizeAmount: step3MonetaryAmountSchema.optional(),
  topAssisterPrizeEnabled: z.boolean().optional(),
  topAssisterPrizeAmount: step3MonetaryAmountSchema.optional(),
  mostMotmsPrizeEnabled: z.boolean().optional(),
  mostMotmsPrizeAmount: step3MonetaryAmountSchema.optional(),
  // Campos legados migrados automaticamente para os nomes canônicos de DeployFinancesDto
  assistLeaderPrizeEnabled: z.boolean().optional(),
  assistLeaderPrizeAmount: step3MonetaryAmountSchema.optional(),
  motmLeaderPrizeEnabled: z.boolean().optional(),
  motmLeaderPrizeAmount: step3MonetaryAmountSchema.optional(),
  highestAvgRatingPrizeEnabled: z.boolean().optional(),
  highestAvgRatingPrizeAmount: step3MonetaryAmountSchema.optional(),
  individualPrizeOverridesByCompetition: z
    .record(z.string(), step3IndividualPrizeOverrideSchema)
    .optional(),
  prizePayoutTiming: z
    .enum(["on_competition_end", "on_season_close"])
    .optional(),
  balanceVisibility: z.enum(["public", "club_and_admins"]).optional(),
  manualAdminAdjustmentEnabled: z.boolean().optional(),
  marketPurchaseTaxEnabled: z.boolean().optional(),
  marketPurchaseTaxPercent: z
    .number()
    .int()
    .min(0)
    .max(MAX_MARKET_PURCHASE_TAX_PERCENT)
    .optional(),
  /** Campo legado aceito na leitura e migrado para `marketPurchaseTaxPercent` (`ADR 0008`). */
  marketPurchaseTaxPct: z
    .number()
    .int()
    .min(0)
    .max(MAX_MARKET_PURCHASE_TAX_PERCENT)
    .optional(),
  playerReleaseRefundMode: z.enum(["none", "percentage"]).optional(),
  playerReleaseRefundPercent: z
    .number()
    .int()
    .min(0)
    .max(MAX_PLAYER_RELEASE_REFUND_PERCENT)
    .optional(),
  /** Campo legado aceito na leitura e migrado para `playerReleaseRefundPercent` (`ADR 0008`). */
  playerReleaseRefundPct: z
    .number()
    .int()
    .min(0)
    .max(MAX_PLAYER_RELEASE_REFUND_PERCENT)
    .optional(),
  ovrReferenceValueEnabled: z.boolean().optional(),
  ovrReferenceValueTiers: z
    .array(step3OvrReferenceTierSchema)
    .max(MAX_OVR)
    .optional(),
  fixedRoundRevenueEnabled: z.boolean().optional(),
  fixedRoundRevenueAmount: step3MonetaryAmountSchema.optional(),
  negativeBalanceRoundFineEnabled: z.boolean().optional(),
  negativeBalanceRoundFineAmount: step3MonetaryAmountSchema.optional(),
});

export const step3FinancesConfigSchema = step3RawFinancesConfigSchema.transform(
  (raw) => {
    const {
      marketPurchaseTaxPct,
      playerReleaseRefundPct,
      assistLeaderPrizeEnabled,
      assistLeaderPrizeAmount,
      motmLeaderPrizeEnabled,
      motmLeaderPrizeAmount,
      ...rest
    } = raw;

    return {
      ...rest,
      ...(rest.salariesEnabled === false ? { salaryCapEnabled: false } : {}),
      ...(rest.topAssisterPrizeEnabled === undefined &&
      assistLeaderPrizeEnabled !== undefined
        ? { topAssisterPrizeEnabled: assistLeaderPrizeEnabled }
        : {}),
      ...(rest.topAssisterPrizeAmount === undefined &&
      assistLeaderPrizeAmount !== undefined
        ? { topAssisterPrizeAmount: assistLeaderPrizeAmount }
        : {}),
      ...(rest.mostMotmsPrizeEnabled === undefined &&
      motmLeaderPrizeEnabled !== undefined
        ? { mostMotmsPrizeEnabled: motmLeaderPrizeEnabled }
        : {}),
      ...(rest.mostMotmsPrizeAmount === undefined &&
      motmLeaderPrizeAmount !== undefined
        ? { mostMotmsPrizeAmount: motmLeaderPrizeAmount }
        : {}),
      ...(rest.marketPurchaseTaxPercent === undefined &&
      marketPurchaseTaxPct !== undefined
        ? { marketPurchaseTaxPercent: marketPurchaseTaxPct }
        : {}),
      ...(rest.playerReleaseRefundPercent === undefined &&
      playerReleaseRefundPct !== undefined
        ? { playerReleaseRefundPercent: playerReleaseRefundPct }
        : {}),
    };
  },
);

export const step3FinancesStorageSchema = z.object({
  schemaVersion: z
    .number()
    .int()
    .min(1)
    .default(WIZARD_STORAGE_SCHEMA_VERSION),
  config: step3FinancesConfigSchema,
});

export type Step3FinancesConfigStoragePayload = z.output<
  typeof step3FinancesConfigSchema
>;

export type Step3FinancesStoragePayload = z.output<
  typeof step3FinancesStorageSchema
>;

function recoverValidArrayItems<T>(
  rawValue: unknown,
  itemSchema: z.ZodType<T>,
  maxLength: number,
): T[] | undefined {
  if (!Array.isArray(rawValue)) return undefined;
  const recovered: T[] = [];
  for (const item of rawValue) {
    if (recovered.length >= maxLength) break;
    const parsed = itemSchema.safeParse(item);
    if (parsed.success) {
      recovered.push(parsed.data);
    }
  }
  return recovered.length > 0 ? recovered : undefined;
}

function recoverValidRecordEntries<T>(
  rawValue: unknown,
  valueSchema: z.ZodType<T>,
): Record<string, T> | undefined {
  if (typeof rawValue !== "object" || rawValue === null || Array.isArray(rawValue)) {
    return undefined;
  }
  const recovered: Record<string, T> = {};
  let count = 0;
  for (const [entryKey, entryVal] of Object.entries(
    rawValue as Record<string, unknown>,
  )) {
    const parsed = valueSchema.safeParse(entryVal);
    if (parsed.success) {
      recovered[entryKey] = parsed.data;
      count += 1;
    }
  }
  return count > 0 ? recovered : undefined;
}

function recoverPositionPrizesByDivision(
  rawValue: unknown,
): Record<string, z.output<typeof step3PositionPrizeTierSchema>[]> | undefined {
  if (typeof rawValue !== "object" || rawValue === null || Array.isArray(rawValue)) {
    return undefined;
  }
  const recovered: Record<
    string,
    z.output<typeof step3PositionPrizeTierSchema>[]
  > = {};
  let count = 0;
  for (const [divId, rawRows] of Object.entries(
    rawValue as Record<string, unknown>,
  )) {
    if (!Array.isArray(rawRows)) continue;
    const rows = recoverValidArrayItems(
      rawRows,
      step3PositionPrizeTierSchema,
      MAX_CLUBS_PER_LEAGUE,
    );
    if (rows) {
      recovered[divId] = rows;
      count += 1;
    } else if (rawRows.length === 0) {
      recovered[divId] = [];
      count += 1;
    }
  }
  return count > 0 ? recovered : undefined;
}

export function parseStep3FinancesStorage(
  raw: unknown,
): Step3FinancesStoragePayload | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }

  const direct = step3FinancesStorageSchema.safeParse(raw);
  if (direct.success && Object.keys(direct.data.config).length > 0) {
    return direct.data;
  }

  // Fallback resiliente: se o payload vier plano (sem `{ config }`) ou com 1+ subcampos
  // legados/corrompidos, recupera os demais subcampos e itens válidos (`T05-06`).
  const rootRecord = raw as Record<string, unknown>;
  const rawConfig =
    typeof rootRecord.config === "object" &&
    rootRecord.config !== null &&
    !Array.isArray(rootRecord.config)
      ? (rootRecord.config as Record<string, unknown>)
      : rootRecord;

  const shape = step3RawFinancesConfigSchema.shape;
  const recoveredRaw: Record<string, unknown> = {};
  let hasAnyValidField = false;

  for (const key of Object.keys(shape) as Array<keyof typeof shape>) {
    if (!(key in rawConfig)) continue;
    const rawValue = rawConfig[key];
    const fieldResult = shape[key].safeParse(rawValue);
    if (fieldResult.success && fieldResult.data !== undefined) {
      recoveredRaw[key] = fieldResult.data;
      hasAnyValidField = true;
      continue;
    }

    // Recuperação item-a-item para coleções/mapas parcialmente corrompidos
    let partial: unknown;
    switch (key) {
      case "ovrSalaryTiers":
        partial = recoverValidArrayItems(
          rawValue,
          step3OvrSalaryTierSchema,
          MAX_OVR,
        );
        break;
      case "ovrReferenceValueTiers":
        partial = recoverValidArrayItems(
          rawValue,
          step3OvrReferenceTierSchema,
          MAX_OVR,
        );
        break;
      case "divisionBudgets":
      case "clubBudgets":
        partial = recoverValidRecordEntries(rawValue, step3MonetaryAmountSchema);
        break;
      case "positionPrizesByDivision":
        partial = recoverPositionPrizesByDivision(rawValue);
        break;
      case "cupPrizesByCup":
        partial = recoverValidRecordEntries(rawValue, step3CupPrizeSchema);
        break;
      case "matchBonusOverridesByCompetition":
        partial = recoverValidRecordEntries(
          rawValue,
          step3MatchBonusOverrideSchema,
        );
        break;
      case "individualPrizeOverridesByCompetition":
        partial = recoverValidRecordEntries(
          rawValue,
          step3IndividualPrizeOverrideSchema,
        );
        break;
      default:
        break;
    }

    if (partial !== undefined) {
      recoveredRaw[key] = partial;
      hasAnyValidField = true;
    }
  }

  if (!hasAnyValidField) {
    return null;
  }

  const normalized = step3FinancesConfigSchema.safeParse(recoveredRaw);
  if (!normalized.success || Object.keys(normalized.data).length === 0) {
    return null;
  }

  return {
    schemaVersion: WIZARD_STORAGE_SCHEMA_VERSION,
    config: normalized.data,
  };
}

export function sanitizeStep3FinancesForStorage(
  config: Step3FinancesConfigStoragePayload,
  schemaVersion = WIZARD_STORAGE_SCHEMA_VERSION,
): Step3FinancesStoragePayload {
  const cupPrizesActive = config.cupPrizesEnabled !== false;
  const sanitized: Step3FinancesConfigStoragePayload = {
    ...config,
    seasonRolloverMode: "accumulate",
    salaryBillingCycle: "per_closed_round",
    salaryCapEnabled:
      config.salariesEnabled === false ? false : config.salaryCapEnabled,
    divisionBudgets: config.divisionBudgets
      ? { ...config.divisionBudgets }
      : undefined,
    clubBudgets: config.clubBudgets ? { ...config.clubBudgets } : undefined,
    ovrSalaryTiers: config.ovrSalaryTiers?.map((tier) => ({ ...tier })),
    matchBonusAppliesTo: config.matchBonusAppliesTo
      ? { ...config.matchBonusAppliesTo }
      : undefined,
    matchBonusOverridesByCompetition: config.matchBonusOverridesByCompetition
      ? Object.fromEntries(
          Object.entries(config.matchBonusOverridesByCompetition).map(
            ([id, value]) => [id, { ...value }],
          ),
        )
      : undefined,
    positionPrizesByDivision: config.positionPrizesByDivision
      ? Object.fromEntries(
          Object.entries(config.positionPrizesByDivision).map(([id, rows]) => [
            id,
            rows.map((row) => ({ ...row })),
          ]),
        )
      : undefined,
    cupPrizesByCup: config.cupPrizesByCup
      ? Object.fromEntries(
          Object.entries(config.cupPrizesByCup).map(([id, value]) => {
            const isDisabled = !cupPrizesActive || !value.enabled;
            return [
              id,
              {
                ...value,
                runnerUpAmount:
                  isDisabled && value.runnerUpAmount === 0
                    ? null
                    : value.runnerUpAmount,
                semifinalistAmount:
                  isDisabled && value.semifinalistAmount === 0
                    ? null
                    : value.semifinalistAmount,
              },
            ];
          }),
        )
      : undefined,
    individualPrizeOverridesByCompetition:
      config.individualPrizeOverridesByCompetition
        ? Object.fromEntries(
            Object.entries(config.individualPrizeOverridesByCompetition).map(
              ([id, value]) => [id, { ...value }],
            ),
          )
        : undefined,
    ovrReferenceValueTiers: config.ovrReferenceValueTiers?.map((tier) => ({
      ...tier,
    })),
  };

  return {
    schemaVersion,
    config: sanitized,
  };
}

export function readStep3FinancesStorage(): Step3FinancesStoragePayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(
      WIZARD_STORAGE_KEYS.step3Finances,
    );
    if (!raw) return null;
    return parseStep3FinancesStorage(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeStep3FinancesStorage(
  config: Step3FinancesConfigStoragePayload,
): boolean {
  if (typeof window === "undefined") return false;
  try {
    const sanitized = sanitizeStep3FinancesForStorage(config);
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step3Finances,
      JSON.stringify(sanitized),
    );
    return true;
  } catch {
    return false;
  }
}

// =============================================================================
// Passo 04 — Operação & Mercado (schema canônico compartilhado — T05-06, A07/09/10)
// =============================================================================

const step4MonetaryAmountSchema = z
  .number()
  .int()
  .min(0)
  .max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER);

export const step4TransferWindowItemSchema = z.object({
  id: z.string().min(1).max(64),
  name: z
    .string()
    .max(60)
    .nullish()
    .transform((v) => v ?? ""),
  openType: z.enum(["date", "competition_round", "manual"]),
  openDateTime: z
    .string()
    .nullish()
    .transform((v) => v ?? ""),
  openCompetitionId: z
    .string()
    .nullish()
    .transform((v) => v ?? "none"),
  openRound: z
    .number()
    .int()
    .min(1)
    .max(MAX_LEAGUE_ROUNDS)
    .nullish()
    .transform((v) => v ?? 1),
  closeType: z.enum(["date", "competition_round", "manual"]),
  closeDateTime: z
    .string()
    .nullish()
    .transform((v) => v ?? ""),
  closeCompetitionId: z
    .string()
    .nullish()
    .transform((v) => v ?? "none"),
  closeRound: z
    .number()
    .int()
    .min(1)
    .max(MAX_LEAGUE_ROUNDS)
    .nullish()
    .transform((v) => v ?? 1),
});

const step4RawOperationsConfigSchema = z.object({
  // 04A. Registro de Resultados, Notas & Conflitos
  registerMode: z.enum(["any", "winner", "admin"]).optional(),
  autoConfirmMatchingScore: z.boolean().optional(),
  resultDetailLevel: z
    .enum([
      "score_only",
      "score_and_scorers",
      "score_goals_assists",
      "full_with_cards",
    ])
    .transform(
      (value): "score_only" | "score_and_scorers" | "full_with_cards" =>
        value === "score_goals_assists" ? "score_and_scorers" : value,
    )
    .optional(),
  playerRatingsMode: z.enum(["off", "optional", "required"]).optional(),
  technicalStatsEnabled: z.boolean().optional(),
  requireScoreScreenshot: z.boolean().optional(),
  approvalMode: z
    .enum(["manual", "auto_timed", "auto_immediate"])
    .transform((value): "manual" | "auto_timed" =>
      value === "auto_immediate" ? "auto_timed" : value,
    )
    .optional(),
  autoApprovalHours: z
    .number()
    .int()
    .min(MIN_AUTO_APPROVAL_HOURS)
    .max(MAX_AUTO_APPROVAL_HOURS)
    .optional(),
  conflictResolver: z
    .enum(["admin", "admin_or_commissioner", "admin_or_moderator"])
    .transform((value): "admin" | "admin_or_commissioner" =>
      value === "admin_or_moderator" ? "admin_or_commissioner" : value,
    )
    .optional(),

  // 04B. Prazos e W.O.
  postRoundGraceHours: z
    .number()
    .int()
    .min(MIN_POST_ROUND_GRACE_HOURS)
    .max(MAX_POST_ROUND_GRACE_HOURS)
    .optional(),
  expireAction: z
    .enum(["notify_admin", "auto_wo", "extend_once", "mark_not_played"])
    .optional(),
  expireExtendHours: z
    .number()
    .int()
    .min(MIN_EXPIRE_EXTEND_HOURS)
    .max(MAX_EXPIRE_EXTEND_HOURS)
    .optional(),
  earlyWarningEnabled: z.boolean().optional(),
  earlyWarningHours: z
    .number()
    .int()
    .min(MIN_EARLY_WARNING_HOURS)
    .max(MAX_EARLY_WARNING_HOURS)
    .optional(),
  woDefaultWinnerGoals: z
    .number()
    .int()
    .min(MIN_WO_WINNER_GOALS)
    .max(MAX_WO_WINNER_GOALS)
    .optional(),
  woFineEnabled: z.boolean().optional(),
  woFineAmount: step4MonetaryAmountSchema.optional(),
  woSeasonLimitEnabled: z.boolean().optional(),
  woSeasonLimitCount: z
    .number()
    .int()
    .min(MIN_WO_SEASON_LIMIT)
    .max(MAX_WO_SEASON_LIMIT)
    .optional(),

  // 04C. Disciplina
  cardCountScope: z.enum(["per_competition", "federation_wide"]).optional(),
  yellowCardSuspensionEnabled: z.boolean().optional(),
  yellowCardsThreshold: z
    .number()
    .int()
    .min(MIN_YELLOW_CARDS_THRESHOLD)
    .max(MAX_YELLOW_CARDS_THRESHOLD)
    .optional(),
  yellowCardResetMode: z
    .enum(["never", "each_knockout_phase", "every_x_rounds"])
    .optional(),
  yellowCardResetRounds: z
    .number()
    .int()
    .min(MIN_YELLOW_CARD_RESET_ROUNDS)
    .max(MAX_YELLOW_CARD_RESET_ROUNDS)
    .optional(),
  redCardSuspensionEnabled: z.boolean().optional(),
  redCardSuspensionMatches: z
    .number()
    .int()
    .min(MIN_RED_CARD_SUSPENSION_MATCHES)
    .max(MAX_RED_CARD_SUSPENSION_MATCHES)
    .optional(),

  // 04D. Treinos & Evolução
  trainingEnabled: z.boolean().optional(),
  trainingProgressBy: z
    .enum(["closed_round", "calendar_week"])
    .transform((): "closed_round" => "closed_round")
    .optional(),
  trainingAllowStats: z.boolean().optional(),
  trainingAllowSpecialSkills: z.boolean().optional(),
  trainingAllowPositions: z.boolean().optional(),
  trainingDurationMultiplier: z.enum(["0.5", "1", "2"]).optional(),
  trainingClubSlotLimit: z
    .union([
      z.number().int().min(MIN_TRAINING_CLUB_SLOTS).max(MAX_TRAINING_CLUB_SLOTS),
      z.null(),
    ])
    .transform((value): number => value ?? MAX_TRAINING_CLUB_SLOTS)
    .optional(),
  maxAttributeCap: z
    .number()
    .int()
    .min(MIN_MAX_ATTRIBUTE_CAP)
    .max(MAX_MAX_ATTRIBUTE_CAP)
    .optional(),

  // 04E. Mercado, Propostas, Janelas, Leilões & Empréstimos
  auctionOpenerRole: z
    .enum([
      "admin_only",
      "members_with_approval",
      "members_without_approval",
    ])
    .optional(),
  directProposalsEnabled: z.boolean().optional(),
  directProposalApprovalMode: z
    .enum([
      "admin_after_accept",
      "admin_or_moderator_after_accept",
      "auto_on_accept",
    ])
    .transform((value): "admin_after_accept" | "auto_on_accept" =>
      value === "admin_or_moderator_after_accept"
        ? "admin_after_accept"
        : value,
    )
    .optional(),
  directProposalResponseHours: z
    .number()
    .int()
    .min(MIN_DIRECT_PROPOSAL_RESPONSE_HOURS)
    .max(MAX_DIRECT_PROPOSAL_RESPONSE_HOURS)
    .optional(),
  allowCounterProposals: z.boolean().optional(),
  allowPlayerSwaps: z.boolean().optional(),
  minTransferPriceMode: z
    .enum(["none", "fixed_amount", "ovr_reference_pct"])
    .optional(),
  minTransferPriceFixedAmount: step4MonetaryAmountSchema.optional(),
  minTransferPriceOvrPercent: z
    .number()
    .int()
    .min(MIN_TRANSFER_PRICE_OVR_PERCENT)
    .max(MAX_TRANSFER_PRICE_OVR_PERCENT)
    .optional(),
  /** Campo legado aceito na leitura e migrado para `minTransferPriceOvrPercent` (`ADR 0008`). */
  minTransferPriceOvrPct: z
    .number()
    .int()
    .min(MIN_TRANSFER_PRICE_OVR_PERCENT)
    .max(200)
    .optional(),
  windowRegime: z.enum(["always_open", "fixed_windows", "closed"]).optional(),
  transferWindows: z
    .array(step4TransferWindowItemSchema)
    .max(MAX_TRANSFER_WINDOWS)
    .optional(),
  windowTransferLimitsEnabled: z.boolean().optional(),
  maxIncomingPerWindow: z
    .number()
    .int()
    .min(MIN_WINDOW_TRANSFER_LIMIT)
    .max(MAX_WINDOW_TRANSFER_LIMIT)
    .optional(),
  maxOutgoingPerWindow: z
    .number()
    .int()
    .min(MIN_WINDOW_TRANSFER_LIMIT)
    .max(MAX_WINDOW_TRANSFER_LIMIT)
    .optional(),
  auctionDefaultDurationHours: z
    .number()
    .int()
    .min(MIN_AUCTION_DURATION_HOURS)
    .max(MAX_AUCTION_DURATION_HOURS)
    .optional(),
  auctionMinIncrementMode: z.enum(["fixed_amount", "percentage"]).optional(),
  auctionMinIncrementFixedAmount: step4MonetaryAmountSchema.optional(),
  auctionMinIncrementPercent: z
    .number()
    .int()
    .min(MIN_AUCTION_INCREMENT_PERCENT)
    .max(MAX_AUCTION_INCREMENT_PERCENT)
    .optional(),
  /** Campo legado aceito na leitura e migrado para `auctionMinIncrementPercent` (`ADR 0008`). */
  auctionMinIncrementPct: z
    .number()
    .int()
    .min(MIN_AUCTION_INCREMENT_PERCENT)
    .max(MAX_AUCTION_INCREMENT_PERCENT)
    .optional(),
  auctionHiddenReserveEnabled: z.boolean().optional(),
  auctionAntiSnipingEnabled: z.boolean().optional(),
  auctionAntiSnipingWindowMinutes: z
    .number()
    .int()
    .min(MIN_AUCTION_ANTI_SNIPING_MINUTES)
    .max(MAX_AUCTION_ANTI_SNIPING_MINUTES)
    .optional(),
  auctionAntiSnipingExtensionMinutes: z
    .number()
    .int()
    .min(MIN_AUCTION_ANTI_SNIPING_MINUTES)
    .max(MAX_AUCTION_ANTI_SNIPING_MINUTES)
    .optional(),
  loansEnabled: z.boolean().optional(),
  loanMaxDurationRounds: z
    .number()
    .int()
    .min(MIN_LOAN_DURATION_ROUNDS)
    .max(MAX_LOAN_DURATION_ROUNDS)
    .optional(),
  loanOriginCanRecall: z.boolean().optional(),
});

export const step4OperationsConfigSchema =
  step4RawOperationsConfigSchema.transform((raw) => {
    const { minTransferPriceOvrPct, auctionMinIncrementPct, ...rest } = raw;

    const migratedMinTransferPriceOvrPercent =
      rest.minTransferPriceOvrPercent === undefined &&
      minTransferPriceOvrPct !== undefined
        ? Math.min(
            MAX_TRANSFER_PRICE_OVR_PERCENT,
            Math.max(MIN_TRANSFER_PRICE_OVR_PERCENT, minTransferPriceOvrPct),
          )
        : rest.minTransferPriceOvrPercent;

    const migratedAuctionMinIncrementPercent =
      rest.auctionMinIncrementPercent === undefined &&
      auctionMinIncrementPct !== undefined
        ? auctionMinIncrementPct
        : rest.auctionMinIncrementPercent;

    return {
      ...rest,
      ...(migratedMinTransferPriceOvrPercent !== undefined
        ? { minTransferPriceOvrPercent: migratedMinTransferPriceOvrPercent }
        : {}),
      ...(migratedAuctionMinIncrementPercent !== undefined
        ? { auctionMinIncrementPercent: migratedAuctionMinIncrementPercent }
        : {}),
    };
  });

export const step4MarketStorageSchema = z.object({
  schemaVersion: z
    .number()
    .int()
    .min(1)
    .default(WIZARD_STORAGE_SCHEMA_VERSION),
  loansEnabled: z.boolean().optional(),
  config: step4OperationsConfigSchema.optional(),
});

export type Step4OperationsConfigStoragePayload = z.output<
  typeof step4OperationsConfigSchema
>;

export type Step4MarketStoragePayload = z.output<
  typeof step4MarketStorageSchema
>;

/**
 * Normaliza flags acopladas cujos controles ficam ocultos no Passo 04 e bloqueadas
 * em `DeployOperationsDto` (`registerMode: "admin"`, `approvalMode: "manual"`,
 * `resultDetailLevel !== "full_with_cards"` e `trainingProgressBy: "closed_round"`).
 */
export function normalizeStep4CoupledFlags<
  T extends Pick<
    Step4OperationsConfigStoragePayload,
    | "registerMode"
    | "approvalMode"
    | "resultDetailLevel"
    | "autoConfirmMatchingScore"
    | "requireScoreScreenshot"
    | "playerRatingsMode"
    | "trainingProgressBy"
  >,
>(config: T): T {
  const autoConfirmMatchingScore =
    config.registerMode === "admin" || config.approvalMode === "manual"
      ? false
      : config.autoConfirmMatchingScore;

  const requireScoreScreenshot =
    config.registerMode === "admin" ? false : config.requireScoreScreenshot;

  const playerRatingsMode =
    config.resultDetailLevel && config.resultDetailLevel !== "full_with_cards"
      ? ("off" as const)
      : config.playerRatingsMode;

  return {
    ...config,
    ...(autoConfirmMatchingScore !== undefined
      ? { autoConfirmMatchingScore }
      : {}),
    ...(requireScoreScreenshot !== undefined ? { requireScoreScreenshot } : {}),
    ...(playerRatingsMode !== undefined ? { playerRatingsMode } : {}),
    ...(config.trainingProgressBy !== undefined
      ? { trainingProgressBy: "closed_round" as const }
      : {}),
  };
}

/**
 * Parsing resiliente por subcampo para `step4Market`: um único subcampo corrompido ou
 * fora de faixa legado nunca descarta o restante do rascunho operacional (`T05-06`, `A09-12`, `A10-13`).
 */
export function parseStep4MarketStorage(
  raw: unknown,
): Step4MarketStoragePayload | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }

  const direct = step4MarketStorageSchema.safeParse(raw);
  if (direct.success) {
    const hasConfigKeys =
      direct.data.config !== undefined &&
      Object.keys(direct.data.config).length > 0;
    if (hasConfigKeys || direct.data.loansEnabled !== undefined) {
      return {
        ...direct.data,
        ...(direct.data.config
          ? { config: normalizeStep4CoupledFlags(direct.data.config) }
          : {}),
      };
    }
  }

  const rootRecord = raw as Record<string, unknown>;
  const rootLoansRes = z.boolean().safeParse(rootRecord.loansEnabled);
  const rawConfig =
    typeof rootRecord.config === "object" &&
    rootRecord.config !== null &&
    !Array.isArray(rootRecord.config)
      ? (rootRecord.config as Record<string, unknown>)
      : null;

  const recoveredRaw: Record<string, unknown> = {};
  let hasAnyConfigField = false;

  if (rawConfig) {
    const shape = step4RawOperationsConfigSchema.shape;
    for (const key of Object.keys(shape) as Array<keyof typeof shape>) {
      if (!(key in rawConfig)) continue;
      const rawValue = rawConfig[key];
      const parsedField = shape[key].safeParse(rawValue);
      if (parsedField.success && parsedField.data !== undefined) {
        recoveredRaw[key] = parsedField.data;
        hasAnyConfigField = true;
        continue;
      }

      if (key === "transferWindows") {
        const recoveredWindows = recoverValidArrayItems(
          rawValue,
          step4TransferWindowItemSchema,
          MAX_TRANSFER_WINDOWS,
        );
        if (recoveredWindows) {
          recoveredRaw.transferWindows = recoveredWindows;
          hasAnyConfigField = true;
        }
      }
    }
  }

  if (!hasAnyConfigField && !rootLoansRes.success) {
    return null;
  }

  const normalizedConfig = hasAnyConfigField
    ? step4OperationsConfigSchema.safeParse(recoveredRaw)
    : null;

  return {
    schemaVersion: WIZARD_STORAGE_SCHEMA_VERSION,
    ...(rootLoansRes.success ? { loansEnabled: rootLoansRes.data } : {}),
    ...(normalizedConfig?.success &&
    Object.keys(normalizedConfig.data).length > 0
      ? { config: normalizeStep4CoupledFlags(normalizedConfig.data) }
      : {}),
  };
}

export function sanitizeStep4MarketForStorage(
  config: Step4OperationsConfigStoragePayload,
  schemaVersion = WIZARD_STORAGE_SCHEMA_VERSION,
): Step4MarketStoragePayload {
  const coupled = normalizeStep4CoupledFlags(config);
  const transferWindows =
    coupled.windowRegime && coupled.windowRegime !== "fixed_windows"
      ? []
      : coupled.transferWindows?.map((win) => ({ ...win }));

  const sanitizedConfig: Step4OperationsConfigStoragePayload = {
    ...coupled,
    trainingProgressBy: "closed_round",
    transferWindows,
  };

  return {
    schemaVersion,
    loansEnabled: sanitizedConfig.loansEnabled,
    config: sanitizedConfig,
  };
}

export function readStep4MarketStorage(): Step4MarketStoragePayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.step4Market);
    if (!raw) return null;
    return parseStep4MarketStorage(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeStep4MarketStorage(
  config: Step4OperationsConfigStoragePayload,
): boolean {
  if (typeof window === "undefined") return false;
  try {
    const sanitized = sanitizeStep4MarketForStorage(config);
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step4Market,
      JSON.stringify(sanitized),
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Sincronização segura de `loansEnabled` disparada a partir do Passo 03 (Finanças — `A10-10`, `T04-07`).
 * Mantém `schemaVersion`, `loansEnabled` e `config.loansEnabled` sempre coerentes.
 */
export function writeStep4LoansOverrideStorage(loansEnabled: boolean): boolean {
  if (typeof window === "undefined") return false;
  try {
    const existing = readStep4MarketStorage();
    if (existing?.config) {
      return writeStep4MarketStorage({
        ...existing.config,
        loansEnabled,
        ...(loansEnabled && existing.config.directProposalsEnabled === false
          ? { directProposalsEnabled: true }
          : {}),
      });
    }

    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step4Market,
      JSON.stringify({
        schemaVersion: WIZARD_STORAGE_SCHEMA_VERSION,
        loansEnabled,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

// =============================================================================
// Passo 05 — Sorteio do Draft (schema canônico preservando engineVersion e rosterSnapshot)
// =============================================================================

const step5RawDraftConfigSchema = z.object({
  configVersion: z.number().int().min(1).optional(),
  draftMode: z
    .enum(["balanced_auto", "snake", "position_snake", "opening_auction"])
    .optional(),
  executionTiming: z.enum(["pre_deploy", "post_deploy"]).optional(),
  allowPostDeployReroll: z.boolean().optional(),
  maxPostDeployRerolls: z
    .number()
    .int()
    .min(MIN_DRAFT_POST_DEPLOY_REROLLS)
    .max(MAX_DRAFT_POST_DEPLOY_REROLLS)
    .optional(),
  balanceOvrEnabled: z.boolean().optional(),
  maxOvrSpreadTenths: z
    .number()
    .int()
    .min(MIN_DRAFT_OVR_SPREAD_TENTHS)
    .max(MAX_DRAFT_OVR_SPREAD_TENTHS)
    .optional(),
  clubOrderMode: z.enum(["random_seed", "manual", "by_division"]).optional(),
  divisionPriority: z.enum(["lower_first", "top_first"]).optional(),
  manualClubOrder: z
    .array(z.string().min(1))
    .transform((ids) => deduplicateStrings(ids))
    .optional(),
  surplusPolicy: z
    .enum(["free_agents", "admin_pool", "auction_pool", "excluded"])
    .transform((value): "free_agents" | "admin_pool" =>
      value === "free_agents" ? "free_agents" : "admin_pool",
    )
    .optional(),
  seed: z.string().max(MAX_DRAFT_SEED_LENGTH).optional(),
  pickTimerSeconds: z
    .number()
    .int()
    .min(MIN_DRAFT_PICK_TIMER_SECONDS)
    .max(MAX_DRAFT_PICK_TIMER_SECONDS)
    .optional(),
  timeoutPolicy: z
    .enum(["auto_pick_best_fit", "auto_pick_random_fit", "skip_turn"])
    .transform((value): "auto_pick_best_fit" | "auto_pick_random_fit" =>
      value === "auto_pick_random_fit"
        ? "auto_pick_random_fit"
        : "auto_pick_best_fit",
    )
    .optional(),
  openingBidByOvrReference: z.boolean().optional(),
  openingBidMode: z.enum(["fixed", "ovr_reference_pct"]).optional(),
  fixedOpeningBid: z
    .number()
    .int()
    .min(1)
    .max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
    .optional(),
  openingBidOvrPercent: z
    .number()
    .int()
    .min(MIN_OPENING_BID_OVR_PERCENT)
    .max(MAX_OPENING_BID_OVR_PERCENT)
    .optional(),
  minBidIncrement: z
    .number()
    .int()
    .min(1)
    .max(MAX_MONETARY_ENTRY_AMOUNT_NUMBER)
    .optional(),
  auctionLotTimerSeconds: z
    .number()
    .int()
    .min(MIN_OPENING_AUCTION_LOT_TIMER_SECONDS)
    .max(MAX_OPENING_AUCTION_LOT_TIMER_SECONDS)
    .optional(),
  auctionAntiSnipingWindowSec: z
    .number()
    .int()
    .min(MIN_OPENING_AUCTION_ANTI_SNIPING_SEC)
    .max(MAX_OPENING_AUCTION_ANTI_SNIPING_SEC)
    .optional(),
  auctionAntiSnipingExtensionSec: z
    .number()
    .int()
    .min(MIN_OPENING_AUCTION_ANTI_SNIPING_SEC)
    .max(MAX_OPENING_AUCTION_ANTI_SNIPING_SEC)
    .optional(),
});

export const step5DraftConfigSchema = step5RawDraftConfigSchema.transform(
  (raw) => {
    const resolvedOpeningBidMode =
      raw.openingBidMode ??
      (raw.openingBidByOvrReference !== undefined
        ? raw.openingBidByOvrReference
          ? ("ovr_reference_pct" as const)
          : ("fixed" as const)
        : undefined);

    const resolvedOpeningBidByOvrReference =
      resolvedOpeningBidMode !== undefined
        ? resolvedOpeningBidMode === "ovr_reference_pct"
        : raw.openingBidByOvrReference;

    const resolvedExecutionTiming =
      raw.draftMode !== undefined && raw.draftMode !== "balanced_auto"
        ? ("post_deploy" as const)
        : raw.executionTiming;

    return {
      ...raw,
      ...(resolvedExecutionTiming !== undefined
        ? { executionTiming: resolvedExecutionTiming }
        : {}),
      ...(resolvedOpeningBidMode !== undefined
        ? { openingBidMode: resolvedOpeningBidMode }
        : {}),
      ...(resolvedOpeningBidByOvrReference !== undefined
        ? { openingBidByOvrReference: resolvedOpeningBidByOvrReference }
        : {}),
    };
  },
);

export const step5DraftStorageSchema = z.object({
  schemaVersion: z
    .number()
    .int()
    .min(1)
    .default(WIZARD_STORAGE_SCHEMA_VERSION),
  engineVersion: z.string().optional(),
  lockedFingerprint: z.string().nullable().optional(),
  isDrawLocked: z.boolean().optional(),
  hasExecutedDraw: z.boolean().optional(),
  rosterSnapshot: z.unknown().nullable().optional(),
  config: step5DraftConfigSchema.optional(),
});

export type Step5DraftConfigStoragePayload = z.output<
  typeof step5DraftConfigSchema
>;

export type Step5DraftStoragePayload = z.output<typeof step5DraftStorageSchema>;

export interface Step5DraftStorageInput {
  schemaVersion?: number;
  engineVersion: string;
  config: Step5DraftConfigStoragePayload;
  isDrawLocked: boolean;
  lockedFingerprint: string | null;
  hasExecutedDraw: boolean;
  rosterSnapshot: unknown | null;
}

/**
 * Parsing resiliente por subcampo para `step5Draft`: garante que um campo legado
 * ou fora de faixa não descarte o restante do rascunho do Passo 05 (`T05-06`, `A11-04`).
 */
export function parseStep5DraftStorage(
  raw: unknown,
): Step5DraftStoragePayload | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }

  const direct = step5DraftStorageSchema.safeParse(raw);
  if (direct.success) {
    return direct.data;
  }

  const record = raw as Record<string, unknown>;
  const recovered: Step5DraftStoragePayload = {
    schemaVersion: WIZARD_STORAGE_SCHEMA_VERSION,
  };
  let hasAnyValidField = false;

  const engineVersionRes = z.string().safeParse(record.engineVersion);
  if (engineVersionRes.success) {
    recovered.engineVersion = engineVersionRes.data;
    hasAnyValidField = true;
  }

  const lockedFingerprintRes = z
    .string()
    .nullable()
    .safeParse(record.lockedFingerprint);
  if (lockedFingerprintRes.success) {
    recovered.lockedFingerprint = lockedFingerprintRes.data;
    hasAnyValidField = true;
  }

  const isDrawLockedRes = z.boolean().safeParse(record.isDrawLocked);
  if (isDrawLockedRes.success) {
    recovered.isDrawLocked = isDrawLockedRes.data;
    hasAnyValidField = true;
  }

  const hasExecutedDrawRes = z.boolean().safeParse(record.hasExecutedDraw);
  if (hasExecutedDrawRes.success) {
    recovered.hasExecutedDraw = hasExecutedDrawRes.data;
    hasAnyValidField = true;
  }

  if ("rosterSnapshot" in record) {
    recovered.rosterSnapshot = record.rosterSnapshot ?? null;
    hasAnyValidField = true;
  }

  if (
    typeof record.config === "object" &&
    record.config !== null &&
    !Array.isArray(record.config)
  ) {
    const rawConfig = record.config as Record<string, unknown>;
    const shape = step5RawDraftConfigSchema.shape;
    const recoveredConfigRaw: Record<string, unknown> = {};
    let hasConfigField = false;

    for (const key of Object.keys(shape) as Array<keyof typeof shape>) {
      if (!(key in rawConfig)) continue;
      const parsedField = shape[key].safeParse(rawConfig[key]);
      if (parsedField.success && parsedField.data !== undefined) {
        recoveredConfigRaw[key] = parsedField.data;
        hasConfigField = true;
      }
    }

    if (hasConfigField) {
      const normalizedConfig =
        step5DraftConfigSchema.safeParse(recoveredConfigRaw);
      if (normalizedConfig.success) {
        recovered.config = normalizedConfig.data;
        hasAnyValidField = true;
      }
    }
  }

  return hasAnyValidField ? recovered : null;
}

export function sanitizeStep5DraftForStorage(
  input: Step5DraftStorageInput,
): Step5DraftStoragePayload {
  const openingBidMode =
    input.config.openingBidMode ??
    (input.config.openingBidByOvrReference ? "ovr_reference_pct" : "fixed");
  const isInteractive =
    input.config.draftMode !== undefined &&
    input.config.draftMode !== "balanced_auto";

  const sanitizedConfig: Step5DraftConfigStoragePayload = {
    ...input.config,
    executionTiming: isInteractive
      ? "post_deploy"
      : input.config.executionTiming,
    manualClubOrder: input.config.manualClubOrder
      ? deduplicateStrings(input.config.manualClubOrder)
      : undefined,
    openingBidMode,
    openingBidByOvrReference: openingBidMode === "ovr_reference_pct",
  };

  return {
    schemaVersion: input.schemaVersion ?? WIZARD_STORAGE_SCHEMA_VERSION,
    engineVersion: input.engineVersion,
    lockedFingerprint: input.lockedFingerprint,
    isDrawLocked: input.isDrawLocked,
    hasExecutedDraw: input.hasExecutedDraw,
    rosterSnapshot: input.rosterSnapshot,
    config: sanitizedConfig,
  };
}

export function readStep5DraftStorage(): Step5DraftStoragePayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.step5Draft);
    if (!raw) return null;
    return parseStep5DraftStorage(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeStep5DraftStorage(input: Step5DraftStorageInput): boolean {
  if (typeof window === "undefined") return false;
  try {
    const sanitized = sanitizeStep5DraftForStorage(input);
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step5Draft,
      JSON.stringify(sanitized),
    );
    return true;
  } catch {
    return false;
  }
}

// =============================================================================
// Passo 06 — Revisão & Deploy (schema canônico compartilhado — T05-06)
// =============================================================================

export const step6ClubAssignmentPolicySchema = z.object({
  mode: z.enum(["self_pick", "admin_assign", "club_draw"]).optional(),
  drawMode: z
    .enum(["random_all", "top_down_divisions", "division_pots"])
    .optional(),
  allowPreferenceList: z.boolean().optional(),
  hidePreDrawnRoster: z.boolean().optional(),
  respectDivisionsOnDraw: z.boolean().optional(),
  allowWaitlistWhenFull: z.boolean().optional(),
  allowSpectatorOrAdminWithoutClub: z.boolean().optional(),
});

export const step6ReviewStorageSchema = z.object({
  schemaVersion: z
    .number()
    .int()
    .min(1)
    .default(WIZARD_STORAGE_SCHEMA_VERSION),
  federationName: z.string().max(80).optional(),
  slug: z.string().max(68).optional(),
  slugTouched: z.boolean().optional(),
  // Margem +20 para permitir edição de rascunho em andamento antes da validação estrita no Passo 06
  seasonName: z.string().max(MAX_SEASON_NAME_LENGTH + 20).optional(),
  patchLabel: z.string().max(MAX_PATCH_LABEL_LENGTH + 20).optional(),
  connectionType: z
    .string()
    .max(MAX_CONNECTION_TYPE_LENGTH + 20)
    .nullable()
    .optional(),
  description: z.string().max(320).optional(),
  visibility: z.enum(["public", "request", "private"]).optional(),
  launchMode: z
    .enum(["open_registrations", "draft_only", "active_season"])
    .transform((value): "open_registrations" | "active_season" =>
      value === "draft_only" ? "open_registrations" : value,
    )
    .optional(),
  clubAssignment: step6ClubAssignmentPolicySchema.optional(),
});

export type Step6ReviewStoragePayload = z.output<
  typeof step6ReviewStorageSchema
>;

export interface Step6ReviewStorageInput {
  schemaVersion?: number;
  federationName: string;
  slug: string;
  slugTouched: boolean;
  seasonName: string;
  patchLabel: string;
  connectionType: string | null;
  description: string;
  visibility: "public" | "request" | "private";
  launchMode: "open_registrations" | "active_season";
  clubAssignment: z.output<typeof step6ClubAssignmentPolicySchema>;
}

/**
 * Parsing resiliente por subcampo para `step6Review` (`T05-06`, `A11-04`).
 */
export function parseStep6ReviewStorage(
  raw: unknown,
): Step6ReviewStoragePayload | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }

  const direct = step6ReviewStorageSchema.safeParse(raw);
  if (direct.success) {
    return direct.data;
  }

  const record = raw as Record<string, unknown>;
  const shape = step6ReviewStorageSchema.shape;
  const recovered: Record<string, unknown> = {
    schemaVersion: WIZARD_STORAGE_SCHEMA_VERSION,
  };
  let hasAnyValidField = false;

  for (const key of Object.keys(shape) as Array<keyof typeof shape>) {
    if (key === "schemaVersion" || !(key in record)) continue;
    const parsedField = shape[key].safeParse(record[key]);
    if (parsedField.success && parsedField.data !== undefined) {
      recovered[key] = parsedField.data;
      hasAnyValidField = true;
    } else if (
      key === "clubAssignment" &&
      typeof record.clubAssignment === "object" &&
      record.clubAssignment !== null &&
      !Array.isArray(record.clubAssignment)
    ) {
      const caRaw = record.clubAssignment as Record<string, unknown>;
      const caShape = step6ClubAssignmentPolicySchema.shape;
      const caRecovered: Record<string, unknown> = {};
      let hasCaField = false;
      for (const caKey of Object.keys(caShape) as Array<keyof typeof caShape>) {
        if (!(caKey in caRaw)) continue;
        const caRes = caShape[caKey].safeParse(caRaw[caKey]);
        if (caRes.success && caRes.data !== undefined) {
          caRecovered[caKey] = caRes.data;
          hasCaField = true;
        }
      }
      if (hasCaField) {
        recovered.clubAssignment = caRecovered;
        hasAnyValidField = true;
      }
    }
  }

  if (!hasAnyValidField) {
    return null;
  }

  const normalized = step6ReviewStorageSchema.safeParse(recovered);
  return normalized.success ? normalized.data : null;
}

export function sanitizeStep6ReviewForStorage(
  input: Step6ReviewStorageInput,
): Step6ReviewStoragePayload {
  return {
    schemaVersion: input.schemaVersion ?? WIZARD_STORAGE_SCHEMA_VERSION,
    federationName: input.federationName,
    slug: input.slug,
    slugTouched: input.slugTouched,
    seasonName: input.seasonName,
    patchLabel: input.patchLabel,
    connectionType: input.connectionType,
    description: input.description,
    visibility: input.visibility,
    launchMode: input.launchMode,
    clubAssignment: { ...input.clubAssignment },
  };
}

export function readStep6ReviewStorage(): Step6ReviewStoragePayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.step6Review);
    if (!raw) return null;
    return parseStep6ReviewStorage(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeStep6ReviewStorage(
  input: Step6ReviewStorageInput,
): boolean {
  if (typeof window === "undefined") return false;
  try {
    const sanitized = sanitizeStep6ReviewForStorage(input);
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step6Review,
      JSON.stringify(sanitized),
    );
    return true;
  } catch {
    return false;
  }
}

// =============================================================================
// Status reativo de validação por etapa (consumido por WizardStepHeader — T04-07)
// =============================================================================

export const wizardStepStatusEntrySchema = z.object({
  isValid: z.boolean(),
  blockingErrorsCount: z.number().int().min(0),
  warningsCount: z.number().int().min(0).default(0),
  updatedAt: z.number().int().min(0).optional(),
});

export const wizardStepStatusMapSchema = z.record(
  z.string(),
  wizardStepStatusEntrySchema,
);

export type WizardStepStatusEntry = z.output<typeof wizardStepStatusEntrySchema>;
export type WizardStepStatusMap = Record<string, WizardStepStatusEntry>;

export function readWizardStepStatuses(): WizardStepStatusMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.stepStatuses);
    if (!raw) return {};
    const parsed = wizardStepStatusMapSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

export function publishWizardStepStatus(
  stepId: number,
  status: Omit<WizardStepStatusEntry, "updatedAt">,
): void {
  if (typeof window === "undefined") return;
  try {
    const current = readWizardStepStatuses();
    const key = String(stepId);
    const prev = current[key];
    if (
      prev &&
      prev.isValid === status.isValid &&
      prev.blockingErrorsCount === status.blockingErrorsCount &&
      prev.warningsCount === status.warningsCount
    ) {
      return;
    }

    const next: WizardStepStatusMap = {
      ...current,
      [key]: {
        isValid: status.isValid,
        blockingErrorsCount: Math.max(0, status.blockingErrorsCount),
        warningsCount: Math.max(0, status.warningsCount),
        updatedAt: Date.now(),
      },
    };
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.stepStatuses,
      JSON.stringify(next),
    );
    window.dispatchEvent(new CustomEvent(WIZARD_STEP_STATUS_EVENT));
  } catch {
    // Ignora indisponibilidade de sessionStorage
  }
}
