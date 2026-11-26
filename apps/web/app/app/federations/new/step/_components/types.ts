export type LeagueFormat = "points" | "points_knockout";
export type MatchFormat = "single" | "round_trip";
export type CalendarGenerationMode = "auto" | "manual";
export type StartTrigger =
  | "date"
  | "after_round"
  | "after_competition"
  | "manual";
export type RoundDateModel = "manual" | "fixed" | "recurrent" | "none";
export type ExpireAction = "notify" | "wo" | "extend" | "not_played";
export type RegisterMode = "any" | "winner" | "admin";
export type ApprovalMode = "manual" | "auto_timed" | "auto_immediate";

export type CupCategory = "main" | "secondary" | "supercup" | "special";
export type CupFormat = "knockout" | "groups_knockout" | "league_knockout";
export type KnockoutLegs = "single_leg" | "two_legs";
export type KnockoutTiebreak = "extra_time_penalties" | "penalties_direct";
export type BracketSeedingMode = "random" | "seeded_ranking" | "fixed_bracket";

export type CupQualificationSourceType =
  | "league_positions"
  | "league_all"
  | "cup_champion"
  | "all_federation"
  | "manual_invite";

export type CupEntryStage = "initial" | "knockout_bye";

export type CupQualificationRule = {
  id: string;
  sourceType: CupQualificationSourceType;
  sourceCompetitionId: string;
  positionFrom: number;
  slotsCount: number;
  entryStage: CupEntryStage;
};

export type TiebreakerCriterion = {
  id: string;
  title: string;
  description: string;
};

export type RegistrationSettings = {
  registerMode: RegisterMode;
  autoConfirmMatchingScore: boolean;
  approvalMode: ApprovalMode;
  autoApprovalHours: number;
};

export type ScheduleSettings = {
  startTrigger: StartTrigger;
  startDateTime: string;
  startReferenceCompetitionId: string;
  startAfterRound: number;
  roundDateModel: RoundDateModel;
  roundDurationDays: number;
  roundOpeningWeekday: string;
  resultDeadlineHours: number;
  expireAction: ExpireAction;
  expireExtendHours: number;
  earlyDeadlineWarning: boolean;
  autoOpenNextRound: boolean;
};

export type CompetitionReference = {
  id: string;
  name: string;
  kind: "league" | "cup";
  color: string;
  clubsCount: number;
  badgeLabel: string;
};

export type LeagueConfig = ScheduleSettings &
  RegistrationSettings & {
    id: string;
    name: string;
    acronym: string;
    divisionLevel: number;
    clubsCount: number;
    color: string;
    leagueFormat: LeagueFormat;
    format: MatchFormat;
    playoffQualifiers: number;
    playoffLegs: KnockoutLegs;
    playoffFinalLegs: KnockoutLegs;
    pointsWin: number;
    pointsDraw: number;
    pointsLoss: number;
    calendarMode: CalendarGenerationMode;
    alternateHomeAway: boolean;
    tiebreakers: TiebreakerCriterion[];
    promotionSlots: number;
    promotionDestinationId: string;
    relegationSlots: number;
    relegationDestinationId: string;
    promotionPlayoffSlots: number;
    promotionPlayoffTarget: string;
    relegationPlayoffSlots: number;
  };

export type CupConfig = ScheduleSettings &
  RegistrationSettings & {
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
    tiebreakers: TiebreakerCriterion[];
    qualificationRules: CupQualificationRule[];
  };

export const WIZARD_STEPS = [
  { id: 1, label: "IMPORTAÇÃO DE BASE" },
  { id: 2, label: "COMPETIÇÕES & FORMATOS" },
  { id: 3, label: "REGRAS DE OVR" },
  { id: 4, label: "PRÉ-ALOCAÇÃO" },
  { id: 5, label: "REGRAS DE MERCADO" },
  { id: 6, label: "SORTEIO DO DRAFT" },
  { id: 7, label: "REVISÃO E DEPLOY" },
] as const;

export const INITIAL_TIEBREAKERS: TiebreakerCriterion[] = [
  {
    id: "wins",
    title: "Maior nº de Vitórias",
    description: "Prioriza a equipe com mais partidas vencidas no campeonato.",
  },
  {
    id: "goal_diff",
    title: "Saldo de Gols",
    description: "Diferença entre gols marcados e gols sofridos.",
  },
  {
    id: "goals_pro",
    title: "Gols Pró (Marcados)",
    description: "Total de gols marcados pela equipe.",
  },
  {
    id: "head_to_head",
    title: "Confronto Direto",
    description: "Resultados dos jogos entre as equipes empatadas.",
  },
  {
    id: "goals_against",
    title: "Menor nº de Gols Sofridos",
    description:
      "Prioriza a equipe que sofreu o menor número de gols na competição.",
  },
  {
    id: "yellow_cards",
    title: "Menor nº de Cartões Amarelos",
    description:
      "Prioriza a equipe com o menor número de cartões amarelos recebidos.",
  },
  {
    id: "red_cards",
    title: "Menor nº de Cartões Vermelhos",
    description:
      "Prioriza a equipe com o menor número de cartões vermelhos recebidos.",
  },
  {
    id: "draw",
    title: "Sorteio",
    description:
      "Último critério de desempate, realizado por sorteio quando todos os outros critérios permanecem iguais.",
  },
];

export const WEEKDAYS = [
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
  "Domingo",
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

export const CUP_SLOT_PRESETS = [4, 8, 16, 32, 64] as const;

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

export function createDefaultLeague(
  divisionLevel: number,
  options: {
    id: string;
    name?: string;
    acronym?: string;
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

  return {
    id: options.id,
    name:
      options.name ?? (isTopDivision ? "Série A Elite" : `Série ${letter}`),
    acronym: options.acronym ?? (isTopDivision ? "SAE" : `SR${letter}`),
    divisionLevel,
    clubsCount: 20,
    color: defaultColor,
    leagueFormat: "points",
    format: "round_trip",
    playoffQualifiers: 4,
    playoffLegs: "two_legs",
    playoffFinalLegs: "single_leg",
    pointsWin: 3,
    pointsDraw: 1,
    pointsLoss: 0,
    calendarMode: "auto",
    alternateHomeAway: true,
    tiebreakers: INITIAL_TIEBREAKERS.map((item) => ({ ...item })),
    promotionSlots: options.promotionSlots ?? (isTopDivision ? 0 : 4),
    promotionDestinationId: options.promotionDestinationId ?? "none",
    relegationSlots: options.relegationSlots ?? 0,
    relegationDestinationId: options.relegationDestinationId ?? "none",
    promotionPlayoffSlots: 0,
    promotionPlayoffTarget: "zone_relegation_above",
    relegationPlayoffSlots: 0,
    startTrigger: "date",
    startDateTime: "",
    startReferenceCompetitionId: "none",
    startAfterRound: 5,
    roundDateModel: "recurrent",
    roundDurationDays: 7,
    roundOpeningWeekday: "Segunda-feira",
    resultDeadlineHours: 72,
    expireAction: "notify",
    expireExtendHours: 24,
    earlyDeadlineWarning: true,
    autoOpenNextRound: false,
    registerMode: "any",
    autoConfirmMatchingScore: true,
    approvalMode: "auto_timed",
    autoApprovalHours: 24,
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
  startReferenceCompetitionId?: string;
  qualificationRules?: CupQualificationRule[];
}): CupConfig {
  const totalSlots = options.totalSlots ?? 16;
  const defaultQualifiers =
    options.leagueStageQualifiers ??
    (totalSlots <= 4 ? 2 : totalSlots <= 8 ? 4 : 8);

  return {
    id: options.id,
    name: options.name,
    acronym: options.acronym,
    category: options.category ?? "secondary",
    color: options.color ?? "#00e3fd",
    totalSlots,
    cupFormat: options.cupFormat ?? "knockout",
    groupsCount: Math.min(4, Math.max(2, Math.floor(totalSlots / 2))),
    advancePerGroup: 2,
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
    tiebreakers: INITIAL_TIEBREAKERS.map((item) => ({ ...item })),
    qualificationRules: options.qualificationRules ?? [],
    startTrigger:
      options.startReferenceCompetitionId &&
      options.startReferenceCompetitionId !== "none"
        ? "after_round"
        : "date",
    startDateTime: "",
    startReferenceCompetitionId:
      options.startReferenceCompetitionId ?? "none",
    startAfterRound: 4,
    roundDateModel: "recurrent",
    roundDurationDays: 7,
    roundOpeningWeekday: "Quarta-feira",
    resultDeadlineHours: 72,
    expireAction: "notify",
    expireExtendHours: 24,
    earlyDeadlineWarning: true,
    autoOpenNextRound: false,
    registerMode: "any",
    autoConfirmMatchingScore: true,
    approvalMode: "auto_timed",
    autoApprovalHours: 24,
  };
}

export const INITIAL_LEAGUES: LeagueConfig[] = [
  createDefaultLeague(1, {
    id: "league-serie-a",
    name: "Série A Elite",
    acronym: "SAE",
    promotionSlots: 0,
    relegationSlots: 4,
    relegationDestinationId: "league-serie-b",
  }),
  createDefaultLeague(2, {
    id: "league-serie-b",
    name: "Série B",
    acronym: "SRB",
    promotionSlots: 4,
    promotionDestinationId: "league-serie-a",
    relegationSlots: 0,
    relegationDestinationId: "none",
  }),
];

export const INITIAL_CUPS: CupConfig[] = [
  createDefaultCup({
    id: "cup-nacional",
    name: "Copa Nacional",
    acronym: "CPN",
    category: "main",
    color: "#00e3fd",
    totalSlots: 16,
    cupFormat: "knockout",
    startReferenceCompetitionId: "league-serie-a",
    qualificationRules: [
      {
        id: "qual-1",
        sourceType: "league_positions",
        sourceCompetitionId: "league-serie-a",
        positionFrom: 1,
        slotsCount: 8,
        entryStage: "initial",
      },
      {
        id: "qual-2",
        sourceType: "league_positions",
        sourceCompetitionId: "league-serie-b",
        positionFrom: 1,
        slotsCount: 8,
        entryStage: "initial",
      },
    ],
  }),
];
