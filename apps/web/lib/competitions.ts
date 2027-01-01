import {
  CUP_CATEGORIES,
  CUP_FORMATS,
  calculateLeagueTotalRounds,
  type CupCategory,
  type CupFormat,
  type KnockoutLegsFormat,
  type KnockoutTiebreakMode,
} from "@repo/contracts";
import type { OnboardingClub } from "../app/app/federations/_shared/club-assignment";
import type {
  CompetitionOption,
  OnboardingCup,
  TiebreakerCriterion,
} from "../types/competitions";
import type {
  DashboardCupSummary,
  DashboardDivisionSummary,
} from "../types/federation-dashboard";
import type {
  CompetitionZone,
  DivisionIndividualRankings,
  DivisionSummaryMetrics,
  EnrichedClubStandingRow,
  SplitRecordStats,
  StandingRankingSlug,
} from "../types/standings";
import { CUP_FORMAT_LABELS } from "./formatters";

/**
 * Regra: A17-11 / CMP-ZON-01 / CMP-PTS-01 — catálogo de critérios, validadores de rota e
 * construtores puros de competições reais a partir de `GET /federations/:id/dashboard`
 * (sem mocks, sem playoffs fictícios e sem imports cruzados entre `_components/`).
 */

export const TIEBREAKER_CRITERIA_CATALOG: readonly TiebreakerCriterion[] = [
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
      "Critério final obrigatório caso todas as métricas esportivas empatem.",
    enabled: true,
  },
];

export const CUP_FORMAT_SHORT_LABELS: Record<CupFormat, string> =
  CUP_FORMAT_LABELS;

export const KNOCKOUT_LEGS_LABELS: Record<KnockoutLegsFormat, string> = {
  single_leg: "Jogo Único",
  two_legs: "Ida e Volta",
};

export const KNOCKOUT_TIEBREAK_LABELS: Record<KnockoutTiebreakMode, string> = {
  extra_time_penalties: "Prorrogação + Pênaltis",
  penalties_direct: "Pênaltis Direto",
};

export const STANDING_RANKING_SLUGS: readonly StandingRankingSlug[] = [
  "scorers",
  "assists",
  "goalkeepers",
  "ratings",
  "discipline",
];

const STANDING_RANKING_SLUG_SET = new Set<string>(STANDING_RANKING_SLUGS);

export function isStandingRankingSlug(
  value: string,
): value is StandingRankingSlug {
  return STANDING_RANKING_SLUG_SET.has(value);
}

const VALID_CUP_CATEGORIES = new Set<string>(CUP_CATEGORIES);
const VALID_CUP_FORMATS = new Set<string>(CUP_FORMATS);

export function mapDashboardCupToOnboardingCup(
  cup: DashboardCupSummary,
): OnboardingCup {
  const category: CupCategory = VALID_CUP_CATEGORIES.has(cup.category)
    ? (cup.category as CupCategory)
    : "secondary";
  const cupFormat: CupFormat = VALID_CUP_FORMATS.has(cup.format)
    ? (cup.format as CupFormat)
    : "knockout";

  return {
    id: cup.id,
    name: cup.name,
    acronym: cup.acronym,
    category,
    cupFormat,
    totalSlots: cup.clubsCount,
    groupsCount: cupFormat === "groups_knockout" ? 2 : 0,
    advancePerGroup: cupFormat === "groups_knockout" ? 2 : 0,
    knockoutLegs: "single_leg",
    finalLegs: "single_leg",
    knockoutTiebreak: "extra_time_penalties",
    awayGoalsRule: false,
    thirdPlaceMatch: false,
    qualificationSummary: "Definida pelo regulamento da temporada",
  };
}

/**
 * Regra: A17-01 / A17-11 — constrói opções unificadas de competições reais (Ligas + Copas)
 * diretamente a partir da resposta de `GET /federations/:id/dashboard`, sem simular partidas.
 */
export function buildDashboardCompetitionOptions(params: {
  divisions: readonly DashboardDivisionSummary[];
  cups: readonly DashboardCupSummary[];
  clubs: readonly OnboardingClub[];
  userClubId: string | null;
  isLiveDraftPending: boolean;
  seasonStatus: string | null;
}): CompetitionOption[] {
  const {
    divisions,
    cups,
    clubs,
    userClubId,
    isLiveDraftPending,
    seasonStatus,
  } = params;

  const statusBase = isLiveDraftPending
    ? "Aguardando Draft"
    : seasonStatus === "finished"
      ? "Temporada Encerrada"
      : "Pré-Temporada";

  const options: CompetitionOption[] = [];

  for (const division of divisions) {
    const divClubs = clubs.filter((club) => club.divisionId === division.id);
    const hasUserClub =
      userClubId !== null && divClubs.some((club) => club.id === userClubId);
    const count = divClubs.length > 0 ? divClubs.length : division.clubsCount;

    options.push({
      kind: "league",
      id: division.id,
      name: division.name,
      acronym: division.acronym,
      division,
      clubsCount: count,
      hasUserClub,
      statusLabel: statusBase,
      subtitle: `${division.divisionLevel}ª Divisão • ${count} clubes`,
    });
  }

  for (const cupSummary of cups) {
    const cup = mapDashboardCupToOnboardingCup(cupSummary);
    options.push({
      kind: "cup",
      id: cup.id,
      name: cup.name,
      acronym: cup.acronym,
      cup,
      clubsCount: cup.totalSlots,
      hasUserClub: false,
      statusLabel: statusBase,
      subtitle: `${CUP_FORMAT_LABELS[cup.cupFormat]} • ${cup.totalSlots} vagas`,
    });
  }

  return options;
}

const EMPTY_SPLIT_RECORD: SplitRecordStats = {
  played: 0,
  wins: 0,
  draws: 0,
  losses: 0,
  goalsFor: 0,
  goalsAgainst: 0,
  goalDifference: 0,
  points: 0,
  winRate: null,
  form: [],
  recentMatches: [],
};

export const EMPTY_DIVISION_RANKINGS: DivisionIndividualRankings = {
  hasSeasonStarted: false,
  topScorers: [],
  topAssists: [],
  topGoalkeepers: [],
  topRatings: [],
  disciplinePlayers: [],
  clubFairPlay: [],
};

/**
 * Regra: CMP-ZON-01 / Premissa #1 (Zero Playoffs) — projeta exclusivamente as zonas reais
 * configuradas na divisão (`knockoutQualifiers`, `promotionSlots`, `relegationSlots`),
 * nunca inventando playoffs ou rebaixamento em liga única.
 */
export function buildRealDivisionZones(params: {
  division: DashboardDivisionSummary;
  totalClubs: number;
}): CompetitionZone[] {
  const { division, totalClubs } = params;
  if (totalClubs <= 0) {
    return [];
  }

  const zones: CompetitionZone[] = [];
  let topCursor = 1;
  const promotionSlots =
    typeof division.promotionSlots === "number" && division.promotionSlots > 0
      ? division.promotionSlots
      : 0;
  const knockoutQualifiers =
    division.format === "points_knockout" &&
    typeof division.knockoutQualifiers === "number" &&
    division.knockoutQualifiers > 0
      ? division.knockoutQualifiers
      : 0;

  if (knockoutQualifiers > 0) {
    const toPosition = Math.min(totalClubs, knockoutQualifiers);
    const promotionIncludedInKnockout =
      promotionSlots > 0 && promotionSlots <= toPosition;
    zones.push({
      id: `${division.id}-knockout`,
      kind: "primary_cup",
      label: promotionIncludedInKnockout
        ? "Mata-Mata & Acesso"
        : "Mata-Mata Final",
      shortLabel: `G${toPosition}`,
      description: promotionIncludedInKnockout
        ? `Classificação para o Mata-Mata Final e vagas de acesso direto (${promotionSlots}) de ${division.name}.`
        : `Classificação para o Mata-Mata Final de ${division.name}.`,
      fromPosition: 1,
      toPosition,
      tone: "primary",
    });
    topCursor = toPosition + 1;
  }

  if (promotionSlots > 0 && promotionSlots >= topCursor && topCursor <= totalClubs) {
    const toPosition = Math.min(totalClubs, promotionSlots);
    const shortLabel =
      topCursor === 1
        ? `A${toPosition}`
        : topCursor === toPosition
          ? `A${toPosition}`
          : `A${topCursor}-${toPosition}`;
    zones.push({
      id: `${division.id}-promotion`,
      kind: "promotion",
      label: "Zona de Acesso",
      shortLabel,
      description: `Acesso direto à divisão superior ao término de ${division.name}.`,
      fromPosition: topCursor,
      toPosition,
      tone: "secondary",
    });
    topCursor = toPosition + 1;
  }

  if (
    typeof division.relegationSlots === "number" &&
    division.relegationSlots > 0
  ) {
    const fromPosition = Math.max(
      topCursor,
      totalClubs - division.relegationSlots + 1,
    );
    if (fromPosition <= totalClubs) {
      zones.push({
        id: `${division.id}-relegation`,
        kind: "relegation",
        label: "Zona de Rebaixamento",
        shortLabel: `Z${totalClubs - fromPosition + 1}`,
        description: `Rebaixamento direto à divisão inferior ao término de ${division.name}.`,
        fromPosition,
        toPosition: totalClubs,
        tone: "tertiary",
      });
    }
  }

  return zones;
}

/**
 * Regra: A17-01 / FED-MEM-02 / CMP-FMT-01 — monta tabela honesta de pré-temporada (0 jogos, 0 gols, 0 cartões)
 * a partir dos clubes reais retornados por `GET /federations/:id/dashboard`, preservando o mascaramento server-side
 * de `averageOvr` (`FED-MEM-02`) e sem fabricar resultados ou estatísticas.
 */
export function buildPreSeasonDivisionTableFromDashboard(params: {
  division: DashboardDivisionSummary;
  clubs: readonly OnboardingClub[];
}): {
  rows: EnrichedClubStandingRow[];
  zones: CompetitionZone[];
  summary: DivisionSummaryMetrics;
} {
  const { division, clubs } = params;
  const divisionClubs = clubs.filter((club) => club.divisionId === division.id);

  const sortedClubs = [...divisionClubs].sort((a, b) => {
    const ovrA = a.averageOvr ?? -1;
    const ovrB = b.averageOvr ?? -1;
    if (ovrA !== ovrB) return ovrB - ovrA;
    return a.name.localeCompare(b.name, "pt-BR");
  });

  const zones = buildRealDivisionZones({
    division,
    totalClubs: sortedClubs.length,
  });

  const rows: EnrichedClubStandingRow[] = sortedClubs.map((club, index) => {
    const position = index + 1;
    const zone =
      zones.find(
        (candidate) =>
          position >= candidate.fromPosition &&
          position <= candidate.toPosition,
      ) ?? null;

    return {
      club,
      position,
      previousPosition: position,
      positionDelta: 0,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0,
      winRate: null,
      form: [],
      recentMatches: [],
      home: { ...EMPTY_SPLIT_RECORD, form: [], recentMatches: [] },
      away: { ...EMPTY_SPLIT_RECORD, form: [], recentMatches: [] },
      yellowCards: 0,
      redCards: 0,
      zone,
    };
  });

  const computedRounds =
    typeof division.totalRounds === "number" && division.totalRounds > 0
      ? division.totalRounds
      : calculateLeagueTotalRounds(
          sortedClubs.length > 0 ? sortedClubs.length : division.clubsCount,
          division.matchFormat ?? "round_trip",
        );

  const summary: DivisionSummaryMetrics = {
    hasSeasonStarted: false,
    currentRound: 0,
    totalRounds: computedRounds,
    seasonProgressPercent: 0,
    totalGoals: 0,
    goalsPerMatch: 0,
    bestAttack: null,
    bestDefense: null,
    bestHome: null,
    bestAway: null,
  };

  return { rows, zones, summary };
}
