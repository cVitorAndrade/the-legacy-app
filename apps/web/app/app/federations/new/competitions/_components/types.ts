import {
  COMPETITION_ACRONYM_MAX_LENGTH,
  COMPETITION_ACRONYM_MIN_LENGTH,
  COMPETITION_NAME_MAX_LENGTH,
  COMPETITION_NAME_MIN_LENGTH,
  DEFAULT_FEDERATION_TIMEZONE,
  HEX_COLOR_PATTERN,
  MAX_CLUBS,
  MAX_CLUBS_PER_LEAGUE,
  MAX_CUPS,
  MAX_DIVISIONS,
  MAX_POINTS_VALUE,
  MAX_QUALIFICATION_RULES_PER_CUP,
  MAX_ROUND_DURATION_DAYS,
  MIN_CLUBS,
  MIN_CLUBS_PER_LEAGUE,
  MIN_POINTS_VALUE,
  MIN_ROUND_DURATION_DAYS,
  POINTS_KNOCKOUT_MIN_CLUBS,
  POINTS_KNOCKOUT_QUALIFIER_OPTIONS,
  TIEBREAKER_IDS,
  WEEKDAYS,
  calculateCupTotalCycles,
  distributeClubsInitialPyramid,
  isSingleCycleCompetition,
  type CupCategory,
  type CupFormat,
  type LeagueFormat,
  type MissingOriginContingency,
  type RoundDateModel,
  type StartTrigger,
  type TiebreakerId,
  type Weekday,
} from "@repo/contracts";
import {
  INITIAL_TIEBREAKERS,
  WEEKDAY_OPTIONS,
  getActiveTiebreakerIds,
  normalizeTiebreakerId,
  normalizeTiebreakers,
  normalizeWeekday,
  normalizeWeekdaysList,
  type BracketSeedingMode,
  type CompetitionReference,
  type CupConfig,
  type CupEntryStage,
  type CupQualificationRule,
  type CupQualificationSourceType,
  type KnockoutLegs,
  type KnockoutTiebreak,
  type LeagueConfig,
  type MatchFormat,
  type ScheduleSettings,
  type TiebreakerCriterion,
  type WeekdayOption,
} from "../../_shared/step2-competitions-core";

export {
  COMPETITION_ACRONYM_MAX_LENGTH,
  COMPETITION_ACRONYM_MIN_LENGTH,
  COMPETITION_NAME_MAX_LENGTH,
  COMPETITION_NAME_MIN_LENGTH,
  DEFAULT_FEDERATION_TIMEZONE,
  HEX_COLOR_PATTERN,
  INITIAL_TIEBREAKERS,
  MAX_CLUBS,
  MAX_CLUBS_PER_LEAGUE,
  MAX_CUPS,
  MAX_DIVISIONS,
  MAX_POINTS_VALUE,
  MAX_QUALIFICATION_RULES_PER_CUP,
  MAX_ROUND_DURATION_DAYS,
  MIN_CLUBS,
  MIN_CLUBS_PER_LEAGUE,
  MIN_POINTS_VALUE,
  MIN_ROUND_DURATION_DAYS,
  POINTS_KNOCKOUT_MIN_CLUBS,
  POINTS_KNOCKOUT_QUALIFIER_OPTIONS,
  TIEBREAKER_IDS,
  WEEKDAYS,
  WEEKDAY_OPTIONS,
  getActiveTiebreakerIds,
  normalizeTiebreakerId,
  normalizeTiebreakers,
  normalizeWeekday,
  normalizeWeekdaysList,
};

export type {
  BracketSeedingMode,
  CompetitionReference,
  CupCategory,
  CupConfig,
  CupEntryStage,
  CupFormat,
  CupQualificationRule,
  CupQualificationSourceType,
  KnockoutLegs,
  KnockoutTiebreak,
  LeagueConfig,
  LeagueFormat,
  MatchFormat,
  MissingOriginContingency,
  RoundDateModel,
  ScheduleSettings,
  StartTrigger,
  TiebreakerCriterion,
  TiebreakerId,
  Weekday,
  WeekdayOption,
};

export interface TimezonePresetOption {
  readonly value: string;
  readonly label: string;
  readonly region: string;
}

export const FEDERATION_TIMEZONE_PRESETS: readonly TimezonePresetOption[] = [
  {
    value: "America/Sao_Paulo",
    label: "Brasília (America/Sao_Paulo)",
    region: "Brasil • BRT/BRST",
  },
  {
    value: "America/Manaus",
    label: "Manaus (America/Manaus)",
    region: "Brasil • AMT",
  },
  {
    value: "America/Noronha",
    label: "Fernando de Noronha (America/Noronha)",
    region: "Brasil • FNT",
  },
  {
    value: "America/Rio_Branco",
    label: "Rio Branco (America/Rio_Branco)",
    region: "Brasil • ACT",
  },
  {
    value: "America/Argentina/Buenos_Aires",
    label: "Buenos Aires (America/Argentina/Buenos_Aires)",
    region: "América do Sul • ART",
  },
  {
    value: "America/Montevideo",
    label: "Montevidéu (America/Montevideo)",
    region: "América do Sul • UYT",
  },
  {
    value: "America/Santiago",
    label: "Santiago (America/Santiago)",
    region: "América do Sul • CLT",
  },
  {
    value: "Europe/Lisbon",
    label: "Lisboa (Europe/Lisbon)",
    region: "Europa • WET",
  },
  {
    value: "Europe/Madrid",
    label: "Madri (Europe/Madrid)",
    region: "Europa • CET",
  },
  {
    value: "Europe/London",
    label: "Londres (Europe/London)",
    region: "Europa • GMT",
  },
  {
    value: "America/New_York",
    label: "Nova York (America/New_York)",
    region: "América do Norte • EST",
  },
  {
    value: "UTC",
    label: "Tempo Universal Coordenado (UTC)",
    region: "Global • UTC+0",
  },
] as const;

export const CUP_CATEGORY_LABELS: Record<CupCategory, string> = {
  main: "Principal",
  secondary: "Secundária",
  supercup: "Supercopa",
  special: "Especial",
};

export const CUP_FORMAT_LABELS: Record<CupFormat, string> = {
  knockout: "Mata-mata Direto",
  groups_knockout: "Grupos + Mata-mata",
  league_knockout: "Pontos Corridos + Mata-mata",
};

export const MISSING_ORIGIN_CONTINGENCY_LABELS: Record<
  MissingOriginContingency,
  { title: string; shortTitle: string; description: string }
> = {
  MANUAL: {
    title: "Definir Manualmente",
    shortTitle: "Manual",
    description:
      "O organizador escolhe os clubes das vagas pendentes no painel administrativo em /standings antes de iniciar a copa.",
  },
  RANDOM: {
    title: "Sorteio Automático",
    shortTitle: "Sorteio",
    description:
      "O sistema sorteia deterministicamente clubes elegíveis da federação para preencher as vagas sem histórico prévio.",
  },
  SKIP: {
    title: "Pular Edição",
    shortTitle: "Pular Edição",
    description:
      "A copa não ocorre nesta temporada (edição pulada) e propaga o aviso/pulo para todas as copas dependentes.",
  },
};

export const CUP_SLOT_PRESETS = [2, 4, 8, 16, 32, 64] as const;

export type PresetColorOption = {
  hex: string;
  name: string;
};

export const COMPETITION_PRESET_COLORS: readonly PresetColorOption[] = [
  { hex: "#9cff93", name: "Verde Neon" },
  { hex: "#00e3fd", name: "Ciano Tático" },
  { hex: "#ffe333", name: "Amarelo Ouro" },
  { hex: "#ff6e81", name: "Coral Elite" },
  { hex: "#bf5af2", name: "Violeta Série A" },
  { hex: "#ff6b00", name: "Laranja Fogo" },
  { hex: "#2a8af6", name: "Azul Royal" },
  { hex: "#cbd5e1", name: "Prata Metálico" },
] as const;

export type DivisionVisualStyle = {
  badgeClass: string;
  dotClass: string;
  barClass: string;
  label: string;
};

const DIVISION_STYLES: DivisionVisualStyle[] = [
  {
    badgeClass:
      "bg-serie-1/10 text-serie-1 border-serie-1/40 shadow-serie-1/10",
    dotClass: "bg-serie-1",
    barClass: "bg-serie-1",
    label: "1ª Divisão",
  },
  {
    badgeClass:
      "bg-serie-2/10 text-serie-2 border-serie-2/40 shadow-serie-2/10",
    dotClass: "bg-serie-2",
    barClass: "bg-serie-2",
    label: "2ª Divisão",
  },
  {
    badgeClass:
      "bg-serie-3/10 text-serie-3 border-serie-3/40 shadow-serie-3/10",
    dotClass: "bg-serie-3",
    barClass: "bg-serie-3",
    label: "3ª Divisão",
  },
  {
    badgeClass:
      "bg-serie-4/10 text-serie-4 border-serie-4/40 shadow-serie-4/10",
    dotClass: "bg-serie-4",
    barClass: "bg-serie-4",
    label: "4ª Divisão",
  },
  {
    badgeClass:
      "bg-serie-5/10 text-serie-5 border-serie-5/40 shadow-serie-5/10",
    dotClass: "bg-serie-5",
    barClass: "bg-serie-5",
    label: "5ª Divisão",
  },
];

export function getDivisionStyle(divisionLevel: number): DivisionVisualStyle {
  const style =
    DIVISION_STYLES[
      Math.max(0, Math.min(divisionLevel - 1, DIVISION_STYLES.length - 1))
    ];

  if (!style) {
    return {
      badgeClass: "bg-muted text-foreground border-border",
      dotClass: "bg-muted-foreground",
      barClass: "bg-muted-foreground",
      label: `${divisionLevel}ª Divisão`,
    };
  }

  return {
    ...style,
    label: `${divisionLevel}ª Divisão`,
  };
}

export function resolveSafeKnockoutQualifiers(
  clubsCount: number,
  preferred = 4,
): number {
  const validOptions = POINTS_KNOCKOUT_QUALIFIER_OPTIONS.filter(
    (opt) => opt <= clubsCount,
  );
  if (validOptions.length === 0) {
    return 2;
  }
  if (validOptions.includes(preferred as (typeof validOptions)[number])) {
    return preferred;
  }
  return validOptions[validOptions.length - 1] ?? 2;
}

export function computeSafeMovementSlots(
  upperCount: number,
  lowerCount: number,
): number {
  const maxByUpper = Math.max(0, upperCount - 1);
  const maxByLower = Math.max(0, lowerCount - 1);
  const maxShared = Math.min(maxByUpper, maxByLower);
  if (maxShared <= 0) return 0;
  const preferred = Math.min(4, Math.max(1, Math.floor(Math.min(upperCount, lowerCount) / 4)));
  return Math.min(preferred, maxShared);
}

export function createDefaultLeague(
  divisionLevel: number,
  options: {
    id: string;
    name?: string;
    acronym?: string;
    clubsCount?: number;
    clubIds?: string[];
    promotionDestinationId?: string;
    relegationDestinationId?: string;
    relegationSlots?: number;
    promotionSlots?: number;
  },
): LeagueConfig {
  const letters = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const letter = letters[divisionLevel - 1] ?? `${divisionLevel}`;
  const isTopDivision = divisionLevel === 1;
  const defaultColor =
    COMPETITION_PRESET_COLORS[
      (divisionLevel - 1) % COMPETITION_PRESET_COLORS.length
    ]?.hex ?? "#9cff93";

  const clubIds = options.clubIds ? [...options.clubIds] : [];
  const clubsCount =
    clubIds.length > 0 ? clubIds.length : (options.clubsCount ?? 16);

  const promotionSlots = isTopDivision
    ? 0
    : Math.min(options.promotionSlots ?? 0, Math.max(0, clubsCount - 1));
  const promotionDestinationId =
    isTopDivision || promotionSlots === 0
      ? "none"
      : (options.promotionDestinationId ?? "none");

  const relegationSlots = Math.min(
    options.relegationSlots ?? 0,
    Math.max(0, clubsCount - 1 - promotionSlots),
  );
  const relegationDestinationId =
    relegationSlots === 0
      ? "none"
      : (options.relegationDestinationId ?? "none");

  return {
    id: options.id,
    name:
      options.name ?? (isTopDivision ? "Série A Elite" : `Série ${letter}`),
    acronym: options.acronym ?? (isTopDivision ? "SAE" : `SR${letter}`),
    divisionLevel,
    clubsCount,
    clubIds,
    color: defaultColor,
    leagueFormat: "points",
    format: "round_trip",
    knockoutQualifiers: resolveSafeKnockoutQualifiers(clubsCount, 4),
    knockoutLegs: "two_legs",
    knockoutFinalLegs: "single_leg",
    knockoutTiebreak: "extra_time_penalties",
    knockoutAwayGoalsRule: false,
    knockoutThirdPlaceMatch: false,
    pointsWin: 3,
    pointsDraw: 1,
    pointsLoss: 0,
    alternateHomeAway: true,
    tiebreakers: INITIAL_TIEBREAKERS.map((item) => ({ ...item })),
    promotionSlots,
    promotionDestinationId,
    relegationSlots,
    relegationDestinationId,
    startTrigger: "manual",
    startDateTime: "",
    startReferenceCompetitionId: "none",
    startReferenceCompetitionIds: [],
    startAfterRound: 1,
    roundDateModel: "recurrent",
    roundDurationDays: 7,
    roundOpeningWeekdays: ["mon"],
    autoOpenNextRound: false,
  };
}

export function createDefaultCup(options: {
  id: string;
  name: string;
  acronym: string;
  category?: CupCategory;
  color?: string;
  totalSlots?: number;
  cupFormat?: CupFormat;
  leagueStageQualifiers?: number;
  startTrigger?: StartTrigger;
  startReferenceCompetitionId?: string;
  startReferenceCompetitionIds?: string[];
  startAfterRound?: number;
  missingOriginContingency?: MissingOriginContingency | null;
  qualificationRules?: CupQualificationRule[];
}): CupConfig {
  const totalSlots = Math.max(MIN_CLUBS, options.totalSlots ?? 16);
  const cupFormat = options.cupFormat ?? "knockout";
  const maxGroups = Math.max(2, Math.floor(totalSlots / 2));
  const groupsCount = Math.min(4, maxGroups);
  const clubsPerGroup = Math.max(1, Math.floor(totalSlots / groupsCount));
  const advancePerGroup = Math.max(1, Math.min(2, clubsPerGroup - 1 || 1));
  const defaultQualifiers =
    options.leagueStageQualifiers ??
    resolveSafeKnockoutQualifiers(
      totalSlots,
      totalSlots <= 4 ? 2 : totalSlots <= 8 ? 4 : 8,
    );

  const startReferenceCompetitionIds =
    options.startReferenceCompetitionIds ?? [];
  const startTrigger: StartTrigger =
    options.startTrigger ??
    (startReferenceCompetitionIds.length > 0
      ? "after_competition"
      : options.startReferenceCompetitionId &&
          options.startReferenceCompetitionId !== "none"
        ? "after_round"
        : "manual");

  const qualificationRules = options.qualificationRules ?? [];
  const totalCycles = calculateCupTotalCycles({
    cupFormat,
    totalSlots,
    groupsCount,
    advancePerGroup,
    groupStageMatchFormat: "round_trip",
    leagueStageQualifiers: defaultQualifiers,
    qualificationRules,
    knockoutLegs: "two_legs",
    finalLegs: "single_leg",
  });
  const defaultRoundDateModel: RoundDateModel = isSingleCycleCompetition(
    totalCycles,
  )
    ? "fixed"
    : "recurrent";

  return {
    id: options.id,
    name: options.name,
    acronym: options.acronym,
    category: options.category ?? "secondary",
    color: options.color ?? "#00e3fd",
    totalSlots,
    cupFormat,
    groupsCount,
    advancePerGroup,
    groupStageMatchFormat: "round_trip",
    leagueStageQualifiers: defaultQualifiers,
    pointsWin: 3,
    pointsDraw: 1,
    pointsLoss: 0,
    knockoutLegs: "two_legs",
    finalLegs: "single_leg",
    knockoutTiebreak: "extra_time_penalties",
    awayGoalsRule: false,
    seedingMode: "seeded_ranking",
    thirdPlaceMatch: false,
    // Regra: CMP-QLF-02 (7C-2) — nasce null (sem default silencioso "MANUAL")
    missingOriginContingency: options.missingOriginContingency ?? null,
    tiebreakers: INITIAL_TIEBREAKERS.map((item) => ({ ...item })),
    qualificationRules,
    startTrigger,
    startDateTime: "",
    startReferenceCompetitionId:
      options.startReferenceCompetitionId ?? "none",
    startReferenceCompetitionIds,
    startAfterRound: options.startAfterRound ?? 1,
    roundDateModel: defaultRoundDateModel,
    roundDurationDays: 7,
    roundOpeningWeekdays: ["wed"],
    autoOpenNextRound: false,
  };
}

/**
 * Regra: CMP-DIV-01, CMP-QLF-01, CMP-CAL-02 (A05 #5, A06 #5, A07 #1)
 * Cria estrutura inicial 100% válida em 1 clique para qualquer `2 <= N <= 140`:
 * - `D = min(5, ceil(N / 20))` divisões equilibradas com `clubIds` reais e acesso/descenso seguros;
 * - `Copa Nacional` em `knockout` direto com `all_federation` (`totalSlots = N`, `startTrigger = "manual"`).
 */
export function createInitialCompetitionsForClubs(
  selectedClubIds: readonly string[],
): { leagues: LeagueConfig[]; cups: CupConfig[] } {
  const uniqueClubIds = Array.from(new Set(selectedClubIds));
  const totalClubs = uniqueClubIds.length;

  const fallbackIds =
    totalClubs >= MIN_CLUBS
      ? uniqueClubIds.slice(0, MAX_CLUBS)
      : Array.from({ length: 16 }, (_, idx) => `club-${idx + 1}`);

  const buckets = distributeClubsInitialPyramid(fallbackIds);
  const effectiveBuckets = buckets.length > 0 ? buckets : [fallbackIds];
  const letters = ["a", "b", "c", "d", "e"];

  const leagueIds = effectiveBuckets.map(
    (_, idx) => `league-serie-${letters[idx] ?? idx + 1}`,
  );

  const leagues: LeagueConfig[] = effectiveBuckets.map((clubIds, idx) => {
    const divisionLevel = idx + 1;
    const isTop = idx === 0;
    const isBottom = idx === effectiveBuckets.length - 1;
    const upperId = !isTop ? leagueIds[idx - 1] : undefined;
    const lowerId = !isBottom ? leagueIds[idx + 1] : undefined;
    const upperCount = !isTop ? (effectiveBuckets[idx - 1]?.length ?? 0) : 0;
    const lowerCount = !isBottom ? (effectiveBuckets[idx + 1]?.length ?? 0) : 0;

    let promotionSlots =
      !isTop && upperId
        ? computeSafeMovementSlots(upperCount, clubIds.length)
        : 0;
    let relegationSlots =
      !isBottom && lowerId
        ? computeSafeMovementSlots(clubIds.length, lowerCount)
        : 0;

    // Garante sempre `promotionSlots + relegationSlots < clubIds.length`
    if (promotionSlots + relegationSlots >= clubIds.length) {
      const maxCombined = Math.max(0, clubIds.length - 1);
      if (relegationSlots > maxCombined - promotionSlots) {
        relegationSlots = Math.max(0, maxCombined - promotionSlots);
      }
      if (promotionSlots > maxCombined - relegationSlots) {
        promotionSlots = Math.max(0, maxCombined - relegationSlots);
      }
    }

    return createDefaultLeague(divisionLevel, {
      id: leagueIds[idx]!,
      clubIds,
      clubsCount: clubIds.length,
      promotionSlots,
      promotionDestinationId: promotionSlots > 0 && upperId ? upperId : "none",
      relegationSlots,
      relegationDestinationId:
        relegationSlots > 0 && lowerId ? lowerId : "none",
    });
  });

  // Garante simetria estrita de acesso/descenso entre divisões adjacentes
  for (let i = 0; i < leagues.length - 1; i += 1) {
    const upper = leagues[i]!;
    const lower = leagues[i + 1]!;
    const synced = Math.min(upper.relegationSlots, lower.promotionSlots);
    upper.relegationSlots = synced;
    upper.relegationDestinationId = synced > 0 ? lower.id : "none";
    lower.promotionSlots = synced;
    lower.promotionDestinationId = synced > 0 ? upper.id : "none";
  }

  const effectiveTotal = leagues.reduce((sum, l) => sum + l.clubsCount, 0);

  const cups: CupConfig[] = [
    createDefaultCup({
      id: "cup-nacional",
      name: "Copa Nacional",
      acronym: "CPN",
      category: "main",
      color: "#00e3fd",
      totalSlots: effectiveTotal,
      cupFormat: "knockout",
      startTrigger: "manual",
      qualificationRules: [
        {
          id: "qual-1",
          sourceType: "all_federation",
          sourceCompetitionId: "all",
          positionFrom: 1,
          slotsCount: effectiveTotal,
          entryStage: "initial",
        },
      ],
    }),
  ];

  return { leagues, cups };
}

const DEFAULT_INITIAL_COMPETITIONS = createInitialCompetitionsForClubs(
  Array.from({ length: 16 }, (_, idx) => `default-club-${idx + 1}`),
);

export const INITIAL_LEAGUES: LeagueConfig[] =
  DEFAULT_INITIAL_COMPETITIONS.leagues;

export const INITIAL_CUPS: CupConfig[] = DEFAULT_INITIAL_COMPETITIONS.cups;
