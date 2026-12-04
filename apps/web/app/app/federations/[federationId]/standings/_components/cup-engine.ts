import type {
  OnboardingClub,
  OnboardingDivision,
} from "../../../_shared/club-assignment";
import type {
  CupFormat,
  KnockoutLegs,
  KnockoutTiebreak,
} from "../../../new/competitions/_components/types";
import type { OnboardingCup } from "../../onboarding/_components/onboarding-mock-data";
import {
  buildDivisionIndividualRankings,
  type CompetitionZone,
  type DivisionIndividualRankings,
  type EnrichedClubStandingRow,
  type FormOutcome,
  type RecentFormMatch,
  type ZoneTone,
} from "./standings-engine";

export type CompetitionOption =
  | {
      kind: "league";
      id: string;
      name: string;
      acronym: string;
      division: OnboardingDivision;
      clubsCount: number;
      hasUserClub: boolean;
      statusLabel: string;
      subtitle: string;
    }
  | {
      kind: "cup";
      id: string;
      name: string;
      acronym: string;
      cup: OnboardingCup;
      clubsCount: number;
      hasUserClub: boolean;
      statusLabel: string;
      subtitle: string;
    };

export type CupTieStatus = "finished" | "in_progress" | "scheduled" | "tbd";

export type CupDecidedBy =
  | "regular"
  | "extra_time"
  | "penalties"
  | "away_goals"
  | null;

export interface CupMatchLeg {
  legNumber: 1 | 2;
  label: string;
  homeClubId: string | null;
  awayClubId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  status: "finished" | "scheduled" | "tbd";
  scorersHome: string[];
  scorersAway: string[];
}

export interface CupKnockoutTie {
  id: string;
  roundId: string;
  roundName: string;
  tieCode: string;
  status: CupTieStatus;
  homeClub: OnboardingClub | null;
  awayClub: OnboardingClub | null;
  homeSeedLabel: string;
  awaySeedLabel: string;
  legs: CupMatchLeg[];
  aggregateHome: number | null;
  aggregateAway: number | null;
  penaltiesHome: number | null;
  penaltiesAway: number | null;
  decidedBy: CupDecidedBy;
  winnerClubId: string | null;
  loserClubId: string | null;
  nextRoundTieLabel: string | null;
}

export interface CupKnockoutRound {
  id: string;
  name: string;
  shortName: string;
  stageOrder: number;
  legsFormat: KnockoutLegs;
  ties: CupKnockoutTie[];
}

export interface CupGroupRow {
  club: OnboardingClub;
  position: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: FormOutcome[];
  recentMatches: RecentFormMatch[];
  zone: CompetitionZone | null;
}

export interface CupGroupStanding {
  id: string;
  name: string;
  shortName: string;
  rows: CupGroupRow[];
}

export type CupUserClubStateKind =
  | "champion"
  | "alive_knockout"
  | "alive_groups"
  | "eliminated_knockout"
  | "eliminated_groups"
  | "not_participating"
  | "pre_season";

export interface CupUserClubStatus {
  kind: CupUserClubStateKind;
  club: OnboardingClub | null;
  stageLabel: string;
  headline: string;
  detail: string;
  tone: ZoneTone;
  activeTieId: string | null;
}

export interface CupSummaryMetrics {
  hasStarted: boolean;
  currentStageLabel: string;
  totalClubs: number;
  clubsRemaining: number;
  totalMatchesPlayed: number;
  totalGoals: number;
  goalsPerMatch: number;
  topAttackClub: { club: OnboardingClub; goalsFor: number } | null;
}

export interface CupStandingsView {
  cup: OnboardingCup;
  format: CupFormat;
  hasStarted: boolean;
  currentStageLabel: string;
  participatingClubs: OnboardingClub[];
  groups: CupGroupStanding[];
  groupZones: CompetitionZone[];
  leaguePhaseRows: EnrichedClubStandingRow[];
  leaguePhaseZones: CompetitionZone[];
  rounds: CupKnockoutRound[];
  championClub: OnboardingClub | null;
  userClubStatus: CupUserClubStatus;
  summary: CupSummaryMetrics;
  rankings: DivisionIndividualRankings;
}

export const CUP_FORMAT_SHORT_LABELS: Record<CupFormat, string> = {
  knockout: "Mata-Mata Direto",
  groups_knockout: "Grupos + Mata-Mata",
  league_knockout: "Liga + Mata-Mata",
};

export const KNOCKOUT_LEGS_LABELS: Record<KnockoutLegs, string> = {
  single_leg: "Jogo Único",
  two_legs: "Ida e Volta",
};

export const KNOCKOUT_TIEBREAK_LABELS: Record<KnockoutTiebreak, string> = {
  extra_time_penalties: "Prorrogação + Pênaltis",
  penalties_direct: "Pênaltis Direto",
};

function fnv1a32(input: string, initialSeed = 0x811c9dc5): number {
  let hash = initialSeed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function seededInt(seed: string, min: number, max: number): number {
  if (max <= min) return min;
  return min + (fnv1a32(seed) % (max - min + 1));
}

function highestPowerOfTwoAtMost(value: number): number {
  let power = 1;
  while (power * 2 <= value) {
    power *= 2;
  }
  return power;
}

function pickScorerNamesForClub(
  club: OnboardingClub,
  goals: number,
  seed: string,
): string[] {
  if (goals <= 0) return [];
  const candidates = club.highlightPlayers.filter((p) => p.position !== "GK");
  const pool =
    candidates.length > 0
      ? candidates.map((p) => p.name)
      : [`Camisa 9 (${club.abbreviation})`, `Camisa 10 (${club.abbreviation})`];

  const scorers: string[] = [];
  for (let i = 0; i < goals; i += 1) {
    const idx = seededInt(`${seed}:sc:${i}`, 0, pool.length - 1);
    const minute = seededInt(`${seed}:min:${i}`, 6, 89);
    scorers.push(`${pool[idx]!} (${minute}')`);
  }
  return scorers;
}

function simulateDeterministicMatchScore(params: {
  seed: string;
  home: OnboardingClub;
  away: OnboardingClub;
}): { homeGoals: number; awayGoals: number } {
  const { seed, home, away } = params;
  const homeOvr = home.averageOvr ?? 82;
  const awayOvr = away.averageOvr ?? 82;
  const ovrDiff = homeOvr - awayOvr;

  const homeBase = seededInt(`${seed}:h`, 0, 3);
  const awayBase = seededInt(`${seed}:a`, 0, 3);

  const homeBoost = ovrDiff >= 1.5 && seededInt(`${seed}:hb`, 0, 2) === 0 ? 1 : 0;
  const awayBoost = ovrDiff <= -1.5 && seededInt(`${seed}:ab`, 0, 2) === 0 ? 1 : 0;

  return {
    homeGoals: Math.min(4, homeBase + homeBoost),
    awayGoals: Math.min(4, awayBase + awayBoost),
  };
}

function getCupParticipatingClubs(params: {
  clubs: readonly OnboardingClub[];
  cup: OnboardingCup;
  userClubId: string | null;
}): OnboardingClub[] {
  const { clubs, cup, userClubId } = params;
  if (clubs.length === 0) return [];

  // Ordena por divisão e campanha para selecionar participantes de forma realista
  const sorted = [...clubs].sort((a, b) => {
    if (a.divisionLevel !== b.divisionLevel) {
      return a.divisionLevel - b.divisionLevel;
    }
    const posA = a.standing?.position ?? 99;
    const posB = b.standing?.position ?? 99;
    if (posA !== posB) return posA - posB;
    return a.name.localeCompare(b.name, "pt-BR");
  });

  const targetSize = Math.min(sorted.length, Math.max(4, cup.totalSlots));
  const selected = sorted.slice(0, targetSize);

  // Se o clube do usuário estiver na federação e a copa couber, garante presença caso seja a copa principal
  if (
    userClubId &&
    cup.category === "main" &&
    !selected.some((c) => c.id === userClubId)
  ) {
    const userClub = sorted.find((c) => c.id === userClubId);
    if (userClub && selected.length > 0) {
      selected[selected.length - 1] = userClub;
    }
  }

  return selected;
}

function getRoundNaming(teamsInRound: number): {
  id: string;
  name: string;
  shortName: string;
  codePrefix: string;
} {
  if (teamsInRound <= 2) {
    return {
      id: "final",
      name: "Grande Final",
      shortName: "Final",
      codePrefix: "FIN",
    };
  }
  if (teamsInRound <= 4) {
    return {
      id: "semi",
      name: "Semifinais",
      shortName: "Semifinais",
      codePrefix: "SF",
    };
  }
  if (teamsInRound <= 8) {
    return {
      id: "quarter",
      name: "Quartas de Final",
      shortName: "Quartas",
      codePrefix: "QF",
    };
  }
  return {
    id: "round_of_16",
    name: "Oitavas de Final",
    shortName: "Oitavas",
    codePrefix: "OF",
  };
}

interface ClubCupSplitAccumulator {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  form: FormOutcome[];
  recentMatches: RecentFormMatch[];
}

interface ClubCupAccumulator {
  club: OnboardingClub;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  form: FormOutcome[];
  recentMatches: RecentFormMatch[];
  home: ClubCupSplitAccumulator;
  away: ClubCupSplitAccumulator;
}

function createEmptySplitAccumulator(): ClubCupSplitAccumulator {
  return {
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    form: [],
    recentMatches: [],
  };
}

function createClubCupAccumulator(club: OnboardingClub): ClubCupAccumulator {
  return {
    club,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    form: [],
    recentMatches: [],
    home: createEmptySplitAccumulator(),
    away: createEmptySplitAccumulator(),
  };
}

function recordMatchIntoAccumulator(
  map: Map<string, ClubCupAccumulator>,
  home: OnboardingClub,
  away: OnboardingClub,
  homeGoals: number,
  awayGoals: number,
  roundLabel?: string,
): void {
  const homeAcc = map.get(home.id);
  const awayAcc = map.get(away.id);
  if (!homeAcc || !awayAcc) return;

  homeAcc.played += 1;
  awayAcc.played += 1;
  homeAcc.goalsFor += homeGoals;
  homeAcc.goalsAgainst += awayGoals;
  awayAcc.goalsFor += awayGoals;
  awayAcc.goalsAgainst += homeGoals;

  homeAcc.home.played += 1;
  homeAcc.home.goalsFor += homeGoals;
  homeAcc.home.goalsAgainst += awayGoals;

  awayAcc.away.played += 1;
  awayAcc.away.goalsFor += awayGoals;
  awayAcc.away.goalsAgainst += homeGoals;

  const homeOutcome: FormOutcome =
    homeGoals > awayGoals ? "W" : homeGoals < awayGoals ? "L" : "D";
  const awayOutcome: FormOutcome =
    awayGoals > homeGoals ? "W" : awayGoals < homeGoals ? "L" : "D";

  const homeMatch: RecentFormMatch = {
    id: `${home.id}-${away.id}-h-${homeAcc.played}`,
    outcome: homeOutcome,
    roundLabel: roundLabel ?? `Jogo ${String(homeAcc.played).padStart(2, "0")}`,
    clubAbbreviation: home.abbreviation,
    clubName: home.name,
    opponentAbbreviation: away.abbreviation,
    opponentName: away.name,
    clubScore: homeGoals,
    opponentScore: awayGoals,
    isHome: true,
  };

  const awayMatch: RecentFormMatch = {
    id: `${away.id}-${home.id}-a-${awayAcc.played}`,
    outcome: awayOutcome,
    roundLabel: roundLabel ?? `Jogo ${String(awayAcc.played).padStart(2, "0")}`,
    clubAbbreviation: away.abbreviation,
    clubName: away.name,
    opponentAbbreviation: home.abbreviation,
    opponentName: home.name,
    clubScore: awayGoals,
    opponentScore: homeGoals,
    isHome: false,
  };

  homeAcc.recentMatches.push(homeMatch);
  homeAcc.home.recentMatches.push(homeMatch);
  awayAcc.recentMatches.push(awayMatch);
  awayAcc.away.recentMatches.push(awayMatch);

  if (homeGoals > awayGoals) {
    homeAcc.wins += 1;
    awayAcc.losses += 1;
    homeAcc.form.push("W");
    awayAcc.form.push("L");

    homeAcc.home.wins += 1;
    homeAcc.home.form.push("W");
    awayAcc.away.losses += 1;
    awayAcc.away.form.push("L");
  } else if (homeGoals < awayGoals) {
    awayAcc.wins += 1;
    homeAcc.losses += 1;
    awayAcc.form.push("W");
    homeAcc.form.push("L");

    awayAcc.away.wins += 1;
    awayAcc.away.form.push("W");
    homeAcc.home.losses += 1;
    homeAcc.home.form.push("L");
  } else {
    homeAcc.draws += 1;
    awayAcc.draws += 1;
    homeAcc.form.push("D");
    awayAcc.form.push("D");

    homeAcc.home.draws += 1;
    homeAcc.home.form.push("D");
    awayAcc.away.draws += 1;
    awayAcc.away.form.push("D");
  }
}

function recordExtraTimeGoalIntoAccumulator(
  map: Map<string, ClubCupAccumulator>,
  scorerClubId: string,
  concederClubId: string,
): void {
  const scorer = map.get(scorerClubId);
  const conceder = map.get(concederClubId);
  if (scorer) {
    scorer.goalsFor += 1;
  }
  if (conceder) {
    conceder.goalsAgainst += 1;
  }
}

function buildGroupZones(params: {
  groupSize: number;
  advancePerGroup: number;
  secondaryCupName: string | null;
}): CompetitionZone[] {
  const { groupSize, advancePerGroup, secondaryCupName } = params;
  const zones: CompetitionZone[] = [];
  const advEnd = Math.min(advancePerGroup, Math.max(1, groupSize - 1));

  zones.push({
    id: "cup-group-advance",
    kind: "primary_cup",
    label: "Classificado para o Mata-Mata",
    shortLabel: "MAT",
    description: `Os ${advEnd} melhores de cada grupo avançam diretamente à fase eliminatória.`,
    fromPosition: 1,
    toPosition: advEnd,
    tone: "primary",
  });

  let elimStart = advEnd + 1;
  if (secondaryCupName && groupSize >= 4 && advEnd + 1 < groupSize) {
    zones.push({
      id: "cup-group-transfer",
      kind: "secondary_cup",
      label: `Repescagem • ${secondaryCupName}`,
      shortLabel: "TRN",
      description: `O 3º colocado do grupo migra para a fase eliminatória da ${secondaryCupName}.`,
      fromPosition: advEnd + 1,
      toPosition: advEnd + 1,
      tone: "secondary",
    });
    elimStart = advEnd + 2;
  }

  if (elimStart <= groupSize) {
    zones.push({
      id: "cup-group-eliminated",
      kind: "relegation",
      label: "Eliminado na Fase de Grupos",
      shortLabel: "ELIM",
      description: "Clubes encerram participação nesta edição ao fim da fase de grupos.",
      fromPosition: elimStart,
      toPosition: groupSize,
      tone: "tertiary",
    });
  }

  return zones;
}

function simulateTieOutcome(params: {
  seed: string;
  tieId: string;
  roundId: string;
  roundName: string;
  tieCode: string;
  homeClub: OnboardingClub | null;
  awayClub: OnboardingClub | null;
  homeSeedLabel: string;
  awaySeedLabel: string;
  legsFormat: KnockoutLegs;
  awayGoalsRule: boolean;
  tiebreak: KnockoutTiebreak;
  desiredStatus: CupTieStatus;
  nextRoundTieLabel: string | null;
  forcePenaltiesIfPossible?: boolean;
  accumulators: Map<string, ClubCupAccumulator>;
}): CupKnockoutTie {
  const {
    seed,
    tieId,
    roundId,
    roundName,
    tieCode,
    homeClub,
    awayClub,
    homeSeedLabel,
    awaySeedLabel,
    legsFormat,
    awayGoalsRule,
    tiebreak,
    desiredStatus,
    nextRoundTieLabel,
    forcePenaltiesIfPossible = false,
    accumulators,
  } = params;

  const isTwoLegs = legsFormat === "two_legs";

  if (!homeClub || !awayClub || desiredStatus === "tbd") {
    const emptyLegs: CupMatchLeg[] = isTwoLegs
      ? [
          {
            legNumber: 1,
            label: "Jogo de Ida",
            homeClubId: homeClub?.id ?? null,
            awayClubId: awayClub?.id ?? null,
            homeScore: null,
            awayScore: null,
            status: "tbd",
            scorersHome: [],
            scorersAway: [],
          },
          {
            legNumber: 2,
            label: "Jogo de Volta",
            homeClubId: awayClub?.id ?? null,
            awayClubId: homeClub?.id ?? null,
            homeScore: null,
            awayScore: null,
            status: "tbd",
            scorersHome: [],
            scorersAway: [],
          },
        ]
      : [
          {
            legNumber: 1,
            label: "Jogo Único",
            homeClubId: homeClub?.id ?? null,
            awayClubId: awayClub?.id ?? null,
            homeScore: null,
            awayScore: null,
            status: "tbd",
            scorersHome: [],
            scorersAway: [],
          },
        ];

    return {
      id: tieId,
      roundId,
      roundName,
      tieCode,
      status: "tbd",
      homeClub,
      awayClub,
      homeSeedLabel,
      awaySeedLabel,
      legs: emptyLegs,
      aggregateHome: null,
      aggregateAway: null,
      penaltiesHome: null,
      penaltiesAway: null,
      decidedBy: null,
      winnerClubId: null,
      loserClubId: null,
      nextRoundTieLabel,
    };
  }

  if (desiredStatus === "scheduled") {
    const scheduledLegs: CupMatchLeg[] = isTwoLegs
      ? [
          {
            legNumber: 1,
            label: "Jogo de Ida",
            homeClubId: homeClub.id,
            awayClubId: awayClub.id,
            homeScore: null,
            awayScore: null,
            status: "scheduled",
            scorersHome: [],
            scorersAway: [],
          },
          {
            legNumber: 2,
            label: "Jogo de Volta",
            homeClubId: awayClub.id,
            awayClubId: homeClub.id,
            homeScore: null,
            awayScore: null,
            status: "scheduled",
            scorersHome: [],
            scorersAway: [],
          },
        ]
      : [
          {
            legNumber: 1,
            label: "Jogo Único",
            homeClubId: homeClub.id,
            awayClubId: awayClub.id,
            homeScore: null,
            awayScore: null,
            status: "scheduled",
            scorersHome: [],
            scorersAway: [],
          },
        ];

    return {
      id: tieId,
      roundId,
      roundName,
      tieCode,
      status: "scheduled",
      homeClub,
      awayClub,
      homeSeedLabel,
      awaySeedLabel,
      legs: scheduledLegs,
      aggregateHome: null,
      aggregateAway: null,
      penaltiesHome: null,
      penaltiesAway: null,
      decidedBy: null,
      winnerClubId: null,
      loserClubId: null,
      nextRoundTieLabel,
    };
  }

  // Jogo 1 (Ida ou Jogo Único)
  const leg1Score = simulateDeterministicMatchScore({
    seed: `${seed}:leg1`,
    home: homeClub,
    away: awayClub,
  });

  if (desiredStatus === "in_progress" && isTwoLegs) {
    recordMatchIntoAccumulator(
      accumulators,
      homeClub,
      awayClub,
      leg1Score.homeGoals,
      leg1Score.awayGoals,
    );

    const legs: CupMatchLeg[] = [
      {
        legNumber: 1,
        label: "Jogo de Ida",
        homeClubId: homeClub.id,
        awayClubId: awayClub.id,
        homeScore: leg1Score.homeGoals,
        awayScore: leg1Score.awayGoals,
        status: "finished",
        scorersHome: pickScorerNamesForClub(
          homeClub,
          leg1Score.homeGoals,
          `${seed}:l1h`,
        ),
        scorersAway: pickScorerNamesForClub(
          awayClub,
          leg1Score.awayGoals,
          `${seed}:l1a`,
        ),
      },
      {
        legNumber: 2,
        label: "Jogo de Volta",
        homeClubId: awayClub.id,
        awayClubId: homeClub.id,
        homeScore: null,
        awayScore: null,
        status: "scheduled",
        scorersHome: [],
        scorersAway: [],
      },
    ];

    return {
      id: tieId,
      roundId,
      roundName,
      tieCode,
      status: "in_progress",
      homeClub,
      awayClub,
      homeSeedLabel,
      awaySeedLabel,
      legs,
      aggregateHome: leg1Score.homeGoals,
      aggregateAway: leg1Score.awayGoals,
      penaltiesHome: null,
      penaltiesAway: null,
      decidedBy: null,
      winnerClubId: null,
      loserClubId: null,
      nextRoundTieLabel,
    };
  }

  // Confronto Encerrado
  let aggregateHome = leg1Score.homeGoals;
  let aggregateAway = leg1Score.awayGoals;
  const legs: CupMatchLeg[] = [];

  if (isTwoLegs) {
    const leg2Raw = simulateDeterministicMatchScore({
      seed: `${seed}:leg2`,
      home: awayClub,
      away: homeClub,
    });

    // Quando solicitado para enriquecer a visualização, cria um empate agregado para demonstrar pênaltis
    let leg2HomeGoalsForAwayClub = leg2Raw.homeGoals;
    let leg2AwayGoalsForHomeClub = leg2Raw.awayGoals;

    if (forcePenaltiesIfPossible) {
      leg2HomeGoalsForAwayClub = leg1Score.homeGoals;
      leg2AwayGoalsForHomeClub = leg1Score.awayGoals;
    }

    recordMatchIntoAccumulator(
      accumulators,
      homeClub,
      awayClub,
      leg1Score.homeGoals,
      leg1Score.awayGoals,
    );
    recordMatchIntoAccumulator(
      accumulators,
      awayClub,
      homeClub,
      leg2HomeGoalsForAwayClub,
      leg2AwayGoalsForHomeClub,
    );

    aggregateHome = leg1Score.homeGoals + leg2AwayGoalsForHomeClub;
    aggregateAway = leg1Score.awayGoals + leg2HomeGoalsForAwayClub;

    legs.push(
      {
        legNumber: 1,
        label: "Jogo de Ida",
        homeClubId: homeClub.id,
        awayClubId: awayClub.id,
        homeScore: leg1Score.homeGoals,
        awayScore: leg1Score.awayGoals,
        status: "finished",
        scorersHome: pickScorerNamesForClub(
          homeClub,
          leg1Score.homeGoals,
          `${seed}:l1h`,
        ),
        scorersAway: pickScorerNamesForClub(
          awayClub,
          leg1Score.awayGoals,
          `${seed}:l1a`,
        ),
      },
      {
        legNumber: 2,
        label: "Jogo de Volta",
        homeClubId: awayClub.id,
        awayClubId: homeClub.id,
        homeScore: leg2HomeGoalsForAwayClub,
        awayScore: leg2AwayGoalsForHomeClub,
        status: "finished",
        scorersHome: pickScorerNamesForClub(
          awayClub,
          leg2HomeGoalsForAwayClub,
          `${seed}:l2h`,
        ),
        scorersAway: pickScorerNamesForClub(
          homeClub,
          leg2AwayGoalsForHomeClub,
          `${seed}:l2a`,
        ),
      },
    );
  } else {
    const singleHome = forcePenaltiesIfPossible ? 1 : leg1Score.homeGoals;
    const singleAway = forcePenaltiesIfPossible ? 1 : leg1Score.awayGoals;

    recordMatchIntoAccumulator(
      accumulators,
      homeClub,
      awayClub,
      singleHome,
      singleAway,
    );

    aggregateHome = singleHome;
    aggregateAway = singleAway;

    legs.push({
      legNumber: 1,
      label: "Jogo Único",
      homeClubId: homeClub.id,
      awayClubId: awayClub.id,
      homeScore: singleHome,
      awayScore: singleAway,
      status: "finished",
      scorersHome: pickScorerNamesForClub(homeClub, singleHome, `${seed}:sh`),
      scorersAway: pickScorerNamesForClub(awayClub, singleAway, `${seed}:sa`),
    });
  }

  let winnerClubId: string;
  let loserClubId: string;
  let decidedBy: CupDecidedBy = "regular";
  let penaltiesHome: number | null = null;
  let penaltiesAway: number | null = null;

  if (aggregateHome > aggregateAway) {
    winnerClubId = homeClub.id;
    loserClubId = awayClub.id;
  } else if (aggregateAway > aggregateHome) {
    winnerClubId = awayClub.id;
    loserClubId = homeClub.id;
  } else if (isTwoLegs && awayGoalsRule && legs[0] && legs[1]) {
    const awayGoalsHomeClub = legs[1].awayScore ?? 0;
    const awayGoalsAwayClub = legs[0].awayScore ?? 0;
    if (awayGoalsHomeClub !== awayGoalsAwayClub) {
      winnerClubId =
        awayGoalsHomeClub > awayGoalsAwayClub ? homeClub.id : awayClub.id;
      loserClubId = winnerClubId === homeClub.id ? awayClub.id : homeClub.id;
      decidedBy = "away_goals";
    } else {
      const homeWinsPen = seededInt(`${seed}:penw`, 0, 1) === 0;
      const winScore = seededInt(`${seed}:pens`, 4, 5);
      const loseScore = winScore - 1;
      penaltiesHome = homeWinsPen ? winScore : loseScore;
      penaltiesAway = homeWinsPen ? loseScore : winScore;
      winnerClubId = homeWinsPen ? homeClub.id : awayClub.id;
      loserClubId = homeWinsPen ? awayClub.id : homeClub.id;
      decidedBy = "penalties";
    }
  } else {
    const homeWinsTiebreak = seededInt(`${seed}:tbw`, 0, 1) === 0;
    if (
      tiebreak === "extra_time_penalties" &&
      !forcePenaltiesIfPossible &&
      seededInt(`${seed}:et`, 0, 1) === 0
    ) {
      const lastLeg = legs[legs.length - 1];
      if (homeWinsTiebreak) {
        aggregateHome += 1;
        winnerClubId = homeClub.id;
        loserClubId = awayClub.id;
        recordExtraTimeGoalIntoAccumulator(accumulators, homeClub.id, awayClub.id);
        if (lastLeg) {
          const extraScorer =
            pickScorerNamesForClub(homeClub, 1, `${seed}:etg`)[0]?.replace(
              /\(\d+'\)$/,
              "(108' prorr.)",
            ) ?? `Gol Prorrogação (${homeClub.abbreviation})`;
          if (lastLeg.homeClubId === homeClub.id) {
            lastLeg.homeScore = (lastLeg.homeScore ?? 0) + 1;
            lastLeg.scorersHome.push(extraScorer);
          } else {
            lastLeg.awayScore = (lastLeg.awayScore ?? 0) + 1;
            lastLeg.scorersAway.push(extraScorer);
          }
        }
      } else {
        aggregateAway += 1;
        winnerClubId = awayClub.id;
        loserClubId = homeClub.id;
        recordExtraTimeGoalIntoAccumulator(accumulators, awayClub.id, homeClub.id);
        if (lastLeg) {
          const extraScorer =
            pickScorerNamesForClub(awayClub, 1, `${seed}:etg`)[0]?.replace(
              /\(\d+'\)$/,
              "(108' prorr.)",
            ) ?? `Gol Prorrogação (${awayClub.abbreviation})`;
          if (lastLeg.homeClubId === awayClub.id) {
            lastLeg.homeScore = (lastLeg.homeScore ?? 0) + 1;
            lastLeg.scorersHome.push(extraScorer);
          } else {
            lastLeg.awayScore = (lastLeg.awayScore ?? 0) + 1;
            lastLeg.scorersAway.push(extraScorer);
          }
        }
      }
      decidedBy = "extra_time";
    } else {
      const winScore = seededInt(`${seed}:pens`, 4, 5);
      const loseScore = winScore - 1;
      penaltiesHome = homeWinsTiebreak ? winScore : loseScore;
      penaltiesAway = homeWinsTiebreak ? loseScore : winScore;
      winnerClubId = homeWinsTiebreak ? homeClub.id : awayClub.id;
      loserClubId = homeWinsTiebreak ? awayClub.id : homeClub.id;
      decidedBy = "penalties";
    }
  }

  return {
    id: tieId,
    roundId,
    roundName,
    tieCode,
    status: "finished",
    homeClub,
    awayClub,
    homeSeedLabel,
    awaySeedLabel,
    legs,
    aggregateHome,
    aggregateAway,
    penaltiesHome,
    penaltiesAway,
    decidedBy,
    winnerClubId,
    loserClubId,
    nextRoundTieLabel,
  };
}

function buildKnockoutBracket(params: {
  federationId: string;
  cup: OnboardingCup;
  initialSeeds: ReadonlyArray<{ club: OnboardingClub; seedLabel: string }>;
  hasStarted: boolean;
  accumulators: Map<string, ClubCupAccumulator>;
}): {
  rounds: CupKnockoutRound[];
  currentStageLabel: string;
  championClub: OnboardingClub | null;
} {
  const { federationId, cup, initialSeeds, hasStarted, accumulators } = params;
  const bracketSize = Math.max(
    2,
    Math.min(16, highestPowerOfTwoAtMost(initialSeeds.length)),
  );
  const seeded = initialSeeds.slice(0, bracketSize);

  const totalRounds = Math.round(Math.log2(bracketSize));
  const rounds: CupKnockoutRound[] = [];

  // Define quantas rodadas já foram concluídas e qual está em andamento
  const completedRoundsCount = !hasStarted
    ? 0
    : totalRounds >= 4
      ? 1 // Oitavas encerradas, Quartas em andamento
      : totalRounds === 3
        ? 1 // Quartas encerradas, Semifinais em andamento
        : totalRounds === 2
          ? 1 // Semifinais encerradas, Final agendada
          : 0;

  let currentSlotSources: Array<{
    club: OnboardingClub | null;
    seedLabel: string;
  }> = seeded.map((item) => ({ club: item.club, seedLabel: item.seedLabel }));

  for (let roundIdx = 0; roundIdx < totalRounds; roundIdx += 1) {
    const teamsInRound = bracketSize / 2 ** roundIdx;
    const naming = getRoundNaming(teamsInRound);
    const isFinal = teamsInRound === 2;
    const legsFormat = isFinal ? cup.finalLegs : cup.knockoutLegs;
    const tieCount = teamsInRound / 2;

    const nextNaming = !isFinal ? getRoundNaming(teamsInRound / 2) : null;
    const ties: CupKnockoutTie[] = [];
    const nextRoundSources: Array<{
      club: OnboardingClub | null;
      seedLabel: string;
    }> = [];

    for (let t = 0; t < tieCount; t += 1) {
      const homeSlot = currentSlotSources[t * 2] ?? {
        club: null,
        seedLabel: "A definir",
      };
      const awaySlot = currentSlotSources[t * 2 + 1] ?? {
        club: null,
        seedLabel: "A definir",
      };

      const tieCode = isFinal ? "FINAL" : `${naming.codePrefix}${t + 1}`;
      const tieId = `${cup.id}-${naming.id}-${t + 1}`;
      const nextTieNumber = Math.floor(t / 2) + 1;
      const nextRoundTieLabel = nextNaming
        ? nextNaming.id === "final"
          ? "Avança para a Grande Final"
          : `Avança para ${nextNaming.shortName} ${String(nextTieNumber).padStart(2, "0")}`
        : "Conquista o título da competição";

      let desiredStatus: CupTieStatus;
      if (!hasStarted) {
        desiredStatus = roundIdx === 0 ? "scheduled" : "tbd";
      } else if (roundIdx < completedRoundsCount) {
        desiredStatus = "finished";
      } else if (roundIdx === completedRoundsCount) {
        if (isFinal) {
          desiredStatus = "scheduled";
        } else if (legsFormat === "two_legs") {
          // Metade dos confrontos da rodada ativa com ida realizada e metade agendada ou encerrada
          desiredStatus =
            tieCount >= 4 && t < 2
              ? "finished"
              : t % 2 === 0
                ? "in_progress"
                : "scheduled";
        } else {
          desiredStatus = t === 0 && tieCount >= 2 ? "finished" : "scheduled";
        }
      } else {
        desiredStatus = "tbd";
      }

      const forcePenalties =
        desiredStatus === "finished" &&
        roundIdx === 0 &&
        t === tieCount - 1 &&
        tieCount >= 2;

      const tie = simulateTieOutcome({
        seed: `${federationId}:${cup.id}:${tieId}`,
        tieId,
        roundId: naming.id,
        roundName: naming.name,
        tieCode,
        homeClub: homeSlot.club,
        awayClub: awaySlot.club,
        homeSeedLabel: homeSlot.seedLabel,
        awaySeedLabel: awaySlot.seedLabel,
        legsFormat,
        awayGoalsRule: cup.awayGoalsRule,
        tiebreak: cup.knockoutTiebreak,
        desiredStatus,
        nextRoundTieLabel,
        forcePenaltiesIfPossible: forcePenalties,
        accumulators,
      });

      ties.push(tie);

      const winnerClub =
        tie.winnerClubId === tie.homeClub?.id
          ? tie.homeClub
          : tie.winnerClubId === tie.awayClub?.id
            ? tie.awayClub
            : null;

      nextRoundSources.push({
        club: winnerClub,
        seedLabel: winnerClub
          ? `${winnerClub.abbreviation} (${tieCode})`
          : `Venc. ${tieCode}`,
      });
    }

    rounds.push({
      id: naming.id,
      name: naming.name,
      shortName: naming.shortName,
      stageOrder: roundIdx + 1,
      legsFormat,
      ties,
    });

    currentSlotSources = nextRoundSources;
  }

  const finalRound = rounds[rounds.length - 1];
  const finalTie = finalRound?.ties[0];
  const championClub =
    finalTie?.winnerClubId === finalTie?.homeClub?.id
      ? (finalTie?.homeClub ?? null)
      : finalTie?.winnerClubId === finalTie?.awayClub?.id
        ? (finalTie?.awayClub ?? null)
        : null;

  let currentStageLabel = "Pré-Temporada";
  if (hasStarted) {
    if (championClub) {
      currentStageLabel = "Encerrada";
    } else {
      const activeRound =
        rounds.find((r) =>
          r.ties.some(
            (tie) => tie.status === "in_progress" || tie.status === "scheduled",
          ),
        ) ?? rounds[rounds.length - 1];
      currentStageLabel = activeRound?.name ?? "Mata-Mata";
    }
  }

  return { rounds, currentStageLabel, championClub };
}

function buildUserCupStatus(params: {
  userClubId: string | null;
  participatingClubs: readonly OnboardingClub[];
  hasStarted: boolean;
  groups: readonly CupGroupStanding[];
  leaguePhaseRows: readonly EnrichedClubStandingRow[];
  rounds: readonly CupKnockoutRound[];
  championClub: OnboardingClub | null;
}): CupUserClubStatus {
  const {
    userClubId,
    participatingClubs,
    hasStarted,
    groups,
    leaguePhaseRows,
    rounds,
    championClub,
  } = params;

  const userClub = userClubId
    ? (participatingClubs.find((club) => club.id === userClubId) ?? null)
    : null;

  if (!userClub) {
    return {
      kind: "not_participating",
      club: null,
      stageLabel: "Espectador",
      headline: "Seu clube não disputa esta competição",
      detail:
        "Você pode acompanhar a classificação, o chaveamento e os rankings individuais desta edição normalmente.",
      tone: "secondary",
      activeTieId: null,
    };
  }

  if (!hasStarted) {
    return {
      kind: "pre_season",
      club: userClub,
      stageLabel: "Pré-Temporada",
      headline: `${userClub.name} garantido nesta edição`,
      detail:
        "Os confrontos iniciais já estão mapeados. Os placares serão computados assim que a primeira rodada oficial começar.",
      tone: "secondary",
      activeTieId: null,
    };
  }

  if (championClub?.id === userClub.id) {
    return {
      kind: "champion",
      club: userClub,
      stageLabel: "Campeão",
      headline: `${userClub.name} conquistou a taça!`,
      detail: "Campanha impecável até a grande final da temporada.",
      tone: "quaternary",
      activeTieId: rounds[rounds.length - 1]?.ties[0]?.id ?? null,
    };
  }

  // Procura nos confrontos do mata-mata (da fase mais avançada para a inicial)
  for (let i = rounds.length - 1; i >= 0; i -= 1) {
    const round = rounds[i]!;
    const tie = round.ties.find(
      (item) =>
        item.homeClub?.id === userClub.id || item.awayClub?.id === userClub.id,
    );
    if (!tie) continue;

    const opponent =
      tie.homeClub?.id === userClub.id ? tie.awayClub : tie.homeClub;
    const opponentName = opponent?.name ?? "Adversário a definir";

    const roundPrep = round.id === "final" ? "na" : "nas";

    if (tie.loserClubId === userClub.id) {
      const scoreSummary =
        tie.aggregateHome !== null && tie.aggregateAway !== null
          ? ` (${tie.aggregateHome}–${tie.aggregateAway}${
              tie.penaltiesHome !== null && tie.penaltiesAway !== null
                ? ` • ${tie.penaltiesHome}–${tie.penaltiesAway} pên.`
                : ""
            })`
          : "";
      return {
        kind: "eliminated_knockout",
        club: userClub,
        stageLabel: `Eliminado • ${round.shortName}`,
        headline: `${userClub.name} caiu ${roundPrep} ${round.name}`,
        detail: `Superado por ${opponentName}${scoreSummary}.`,
        tone: "tertiary",
        activeTieId: tie.id,
      };
    }

    if (tie.status === "in_progress" || tie.status === "scheduled") {
      const partial =
        tie.status === "in_progress" &&
        tie.aggregateHome !== null &&
        tie.aggregateAway !== null
          ? ` • Parcial da ida: ${tie.homeClub?.abbreviation ?? ""} ${tie.aggregateHome}–${tie.aggregateAway} ${tie.awayClub?.abbreviation ?? ""}`
          : " • Duelo agendado";

      return {
        kind: "alive_knockout",
        club: userClub,
        stageLabel: `Vivo • ${round.shortName}`,
        headline: `${userClub.name} está ${roundPrep} ${round.name}`,
        detail: `Confronto contra ${opponentName}${partial}.`,
        tone: "primary",
        activeTieId: tie.id,
      };
    }

    if (tie.winnerClubId === userClub.id) {
      return {
        kind: "alive_knockout",
        club: userClub,
        stageLabel: `Classificado • ${round.shortName}`,
        headline: `${userClub.name} avançou de fase!`,
        detail: `Venceu ${opponentName} e aguarda o próximo confronto da chave.`,
        tone: "primary",
        activeTieId: tie.id,
      };
    }
  }

  // Se não entrou no mata-mata, checa fase de grupos
  for (const group of groups) {
    const row = group.rows.find((r) => r.club.id === userClub.id);
    if (!row) continue;

    if (row.zone?.kind === "primary_cup") {
      return {
        kind: "alive_groups",
        club: userClub,
        stageLabel: `${group.shortName} • ${row.position}º`,
        headline: `${userClub.name} na zona de classificação do ${group.name}`,
        detail: `${row.points} pts (${row.wins}V ${row.draws}E ${row.losses}D) • SG ${row.goalDifference >= 0 ? `+${row.goalDifference}` : row.goalDifference}.`,
        tone: "primary",
        activeTieId: null,
      };
    }

    return {
      kind: "eliminated_groups",
      club: userClub,
      stageLabel: `${group.shortName} • ${row.position}º`,
      headline: `${userClub.name} encerrado na Fase de Grupos`,
      detail: `Terminou em ${row.position}º no ${group.name} com ${row.points} pts${row.zone?.kind === "secondary_cup" ? ` (${row.zone.label})` : ""}.`,
      tone: row.zone?.kind === "secondary_cup" ? "secondary" : "tertiary",
      activeTieId: null,
    };
  }

  // Checa Fase de Liga (formato league_knockout)
  const leagueRow = leaguePhaseRows.find((r) => r.club.id === userClub.id);
  if (leagueRow) {
    if (leagueRow.zone?.kind === "relegation") {
      return {
        kind: "eliminated_groups",
        club: userClub,
        stageLabel: `Eliminado • ${leagueRow.position}º`,
        headline: `${userClub.name} eliminado na Fase de Liga`,
        detail: `Terminou em ${leagueRow.position}º lugar com ${leagueRow.points} pts (${leagueRow.wins}V ${leagueRow.draws}E ${leagueRow.losses}D).`,
        tone: "tertiary",
        activeTieId: null,
      };
    }
    return {
      kind: "alive_groups",
      club: userClub,
      stageLabel: `Fase de Liga • ${leagueRow.position}º`,
      headline: `${userClub.name} classificado na Fase de Liga`,
      detail: `${leagueRow.points} pts (${leagueRow.wins}V ${leagueRow.draws}E ${leagueRow.losses}D) • ${leagueRow.zone?.label ?? "Zona de avanço"}.`,
      tone: leagueRow.zone?.tone ?? "primary",
      activeTieId: null,
    };
  }

  return {
    kind: "alive_groups",
    club: userClub,
    stageLabel: "Em disputa",
    headline: `${userClub.name} em disputa na competição`,
    detail: "Acompanhe o desempenho rodada a rodada.",
    tone: "primary",
    activeTieId: null,
  };
}

/**
 * Constrói a visão completa de uma Copa (Fase de Grupos, Fase de Liga, Chaveamento Mata-Mata,
 * situação do clube do usuário, métricas de resumo e rankings individuais da copa).
 */
export function buildCupStandingsView(params: {
  federationId: string;
  cup: OnboardingCup;
  allCups: readonly OnboardingCup[];
  clubs: readonly OnboardingClub[];
  userClubId: string | null;
  isLiveDraftPending?: boolean;
  includeRankings?: boolean;
}): CupStandingsView {
  const {
    federationId,
    cup,
    allCups,
    clubs,
    userClubId,
    isLiveDraftPending = false,
    includeRankings = true,
  } = params;

  const participatingClubs = getCupParticipatingClubs({
    clubs,
    cup,
    userClubId,
  });
  const hasStarted =
    !isLiveDraftPending &&
    participatingClubs.some((club) => (club.standing?.played ?? 0) > 0);

  const accumulators = new Map<string, ClubCupAccumulator>();
  for (const club of participatingClubs) {
    accumulators.set(club.id, createClubCupAccumulator(club));
  }

  const secondaryCup =
    allCups.find((candidate) => candidate.id !== cup.id) ?? null;

  const groups: CupGroupStanding[] = [];
  let groupZones: CompetitionZone[] = [];
  let leaguePhaseRows: EnrichedClubStandingRow[] = [];
  let leaguePhaseZones: CompetitionZone[] = [];
  let knockoutSeeds: Array<{ club: OnboardingClub; seedLabel: string }> = [];

  if (cup.cupFormat === "groups_knockout" && participatingClubs.length >= 4) {
    // Sempre potência de 2 (4 grupos para >= 12 clubes, 2 grupos para < 12) para que 100% dos classificados avancem à chave
    const effectiveGroups = participatingClubs.length >= 12 ? 4 : 2;
    const groupLetters = ["A", "B", "C", "D", "E", "F", "G", "H"];

    const buckets: OnboardingClub[][] = Array.from(
      { length: effectiveGroups },
      () => [],
    );

    // Distribuição em potes (serpentina) para equilibrar os grupos
    participatingClubs.forEach((club, index) => {
      const pot = Math.floor(index / effectiveGroups);
      const offset = index % effectiveGroups;
      const bucketIdx =
        pot % 2 === 0 ? offset : effectiveGroups - 1 - offset;
      buckets[bucketIdx]!.push(club);
    });

    const maxGroupSize = buckets.reduce((acc, b) => Math.max(acc, b.length), 0);
    groupZones = buildGroupZones({
      groupSize: maxGroupSize,
      advancePerGroup: cup.advancePerGroup,
      secondaryCupName: secondaryCup?.name ?? null,
    });

    const qualifiersByGroup: Array<{
      first: OnboardingClub;
      second: OnboardingClub | null;
      letter: string;
    }> = [];

    buckets.forEach((groupClubs, gIdx) => {
      const letter = groupLetters[gIdx] ?? String(gIdx + 1);
      const groupId = `${cup.id}-grp-${letter.toLowerCase()}`;

      const localAcc = new Map<string, ClubCupAccumulator>();
      for (const club of groupClubs) {
        localAcc.set(club.id, createClubCupAccumulator(club));
      }

      if (hasStarted) {
        // Turno primeiro e depois Returno (alternando adversários no histórico dos Últ. 5)
        for (let i = 0; i < groupClubs.length; i += 1) {
          for (let j = i + 1; j < groupClubs.length; j += 1) {
            const clubA = groupClubs[i]!;
            const clubB = groupClubs[j]!;

            const leg1 = simulateDeterministicMatchScore({
              seed: `${federationId}:${groupId}:r1:${clubA.id}:${clubB.id}`,
              home: clubA,
              away: clubB,
            });
            recordMatchIntoAccumulator(
              localAcc,
              clubA,
              clubB,
              leg1.homeGoals,
              leg1.awayGoals,
              `Grupo ${letter} • Turno`,
            );
            recordMatchIntoAccumulator(
              accumulators,
              clubA,
              clubB,
              leg1.homeGoals,
              leg1.awayGoals,
              `Grupo ${letter} • Turno`,
            );
          }
        }

        for (let i = 0; i < groupClubs.length; i += 1) {
          for (let j = i + 1; j < groupClubs.length; j += 1) {
            const clubA = groupClubs[i]!;
            const clubB = groupClubs[j]!;

            const leg2 = simulateDeterministicMatchScore({
              seed: `${federationId}:${groupId}:r2:${clubB.id}:${clubA.id}`,
              home: clubB,
              away: clubA,
            });
            recordMatchIntoAccumulator(
              localAcc,
              clubB,
              clubA,
              leg2.homeGoals,
              leg2.awayGoals,
              `Grupo ${letter} • Returno`,
            );
            recordMatchIntoAccumulator(
              accumulators,
              clubB,
              clubA,
              leg2.homeGoals,
              leg2.awayGoals,
              `Grupo ${letter} • Returno`,
            );
          }
        }
      }

      const sortedRows = Array.from(localAcc.values())
        .map((acc) => ({
          club: acc.club,
          played: acc.played,
          wins: acc.wins,
          draws: acc.draws,
          losses: acc.losses,
          goalsFor: acc.goalsFor,
          goalsAgainst: acc.goalsAgainst,
          goalDifference: acc.goalsFor - acc.goalsAgainst,
          points: acc.wins * 3 + acc.draws,
          form: acc.form.slice(-5),
          recentMatches: acc.recentMatches.slice(-5),
        }))
        .sort(
          (a, b) =>
            b.points - a.points ||
            b.wins - a.wins ||
            b.goalDifference - a.goalDifference ||
            b.goalsFor - a.goalsFor ||
            a.club.name.localeCompare(b.club.name, "pt-BR"),
        )
        .map((entry, idx): CupGroupRow => {
          const position = idx + 1;
          const zone =
            groupZones.find(
              (z) => position >= z.fromPosition && position <= z.toPosition,
            ) ?? null;
          return {
            ...entry,
            position,
            zone,
          };
        });

      groups.push({
        id: groupId,
        name: `Grupo ${letter}`,
        shortName: `Grp ${letter}`,
        rows: sortedRows,
      });

      if (sortedRows[0]) {
        qualifiersByGroup.push({
          first: sortedRows[0].club,
          second: sortedRows[1]?.club ?? null,
          letter,
        });
      }
    });

    // Cruzamento clássico (1º A vs 2º B, 1º C vs 2º D, 1º B vs 2º A, 1º D vs 2º C)
    if (qualifiersByGroup.length >= 4) {
      const [gA, gB, gC, gD] = qualifiersByGroup;
      if (gA && gB && gC && gD && gA.second && gB.second && gC.second && gD.second) {
        knockoutSeeds = [
          { club: gA.first, seedLabel: `1º Grp ${gA.letter}` },
          { club: gB.second, seedLabel: `2º Grp ${gB.letter}` },
          { club: gC.first, seedLabel: `1º Grp ${gC.letter}` },
          { club: gD.second, seedLabel: `2º Grp ${gD.letter}` },
          { club: gB.first, seedLabel: `1º Grp ${gB.letter}` },
          { club: gA.second, seedLabel: `2º Grp ${gA.letter}` },
          { club: gD.first, seedLabel: `1º Grp ${gD.letter}` },
          { club: gC.second, seedLabel: `2º Grp ${gC.letter}` },
        ];
      }
    } else if (qualifiersByGroup.length >= 2) {
      const [gA, gB] = qualifiersByGroup;
      if (gA && gB && gA.second && gB.second) {
        knockoutSeeds = [
          { club: gA.first, seedLabel: `1º Grp ${gA.letter}` },
          { club: gB.second, seedLabel: `2º Grp ${gB.letter}` },
          { club: gB.first, seedLabel: `1º Grp ${gB.letter}` },
          { club: gA.second, seedLabel: `2º Grp ${gA.letter}` },
        ];
      }
    }
  } else if (cup.cupFormat === "league_knockout" && participatingClubs.length >= 4) {
    const total = participatingClubs.length;
    const directSlots = Math.max(2, Math.min(4, Math.floor(total / 2)));
    const playoffEnd = Math.min(total - 1, directSlots + Math.min(4, Math.floor(total / 4)));

    leaguePhaseZones = [
      {
        id: `${cup.id}-lp-direct`,
        kind: "primary_cup",
        label: "Classificação Direta • Mata-Mata",
        shortLabel: "DIRETO",
        description: "Avança diretamente para a fase eliminatória principal.",
        fromPosition: 1,
        toPosition: directSlots,
        tone: "primary",
      },
    ];
    if (playoffEnd > directSlots) {
      leaguePhaseZones.push({
        id: `${cup.id}-lp-playoff`,
        kind: "promotion_playoff",
        label: "Playoffs da Copa",
        shortLabel: "PLAYOFF",
        description: "Disputa repescagem eliminatória pelas vagas finais.",
        fromPosition: directSlots + 1,
        toPosition: playoffEnd,
        tone: "quaternary",
      });
    }
    if (playoffEnd < total) {
      leaguePhaseZones.push({
        id: `${cup.id}-lp-elim`,
        kind: "relegation",
        label: "Eliminado na Fase de Liga",
        shortLabel: "ELIM",
        description: "Não avança para o mata-mata desta edição.",
        fromPosition: playoffEnd + 1,
        toPosition: total,
        tone: "tertiary",
      });
    }

    const roundsToPlay = Math.min(6, Math.max(2, total - 1));
    if (hasStarted) {
      for (let r = 0; r < roundsToPlay; r += 1) {
        for (let i = 0; i < Math.floor(total / 2); i += 1) {
          const home = participatingClubs[(i + r) % total]!;
          const away = participatingClubs[(total - 1 - i + r) % total]!;
          if (home.id === away.id) continue;
          const res = simulateDeterministicMatchScore({
            seed: `${federationId}:${cup.id}:lp:${r}:${home.id}:${away.id}`,
            home,
            away,
          });
          recordMatchIntoAccumulator(
            accumulators,
            home,
            away,
            res.homeGoals,
            res.awayGoals,
            `Rodada ${String(r + 1).padStart(2, "0")}`,
          );
        }
      }
    }

    const sortedAcc = Array.from(accumulators.values()).sort(
      (a, b) =>
        b.wins * 3 + b.draws - (a.wins * 3 + a.draws) ||
        b.wins - a.wins ||
        b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) ||
        b.goalsFor - a.goalsFor ||
        a.club.name.localeCompare(b.club.name, "pt-BR"),
    );

    leaguePhaseRows = sortedAcc.map((acc, idx) => {
      const position = idx + 1;
      const points = acc.wins * 3 + acc.draws;
      const goalDifference = acc.goalsFor - acc.goalsAgainst;
      const winRate =
        acc.played > 0 ? Math.round((points / (acc.played * 3)) * 100) : null;
      const form = acc.form.slice(-5);
      const zone =
        leaguePhaseZones.find(
          (z) => position >= z.fromPosition && position <= z.toPosition,
        ) ?? null;

      const homePoints = acc.home.wins * 3 + acc.home.draws;
      const awayPoints = acc.away.wins * 3 + acc.away.draws;

      return {
        club: acc.club,
        position,
        previousPosition: position,
        positionDelta: 0,
        played: acc.played,
        wins: acc.wins,
        draws: acc.draws,
        losses: acc.losses,
        goalsFor: acc.goalsFor,
        goalsAgainst: acc.goalsAgainst,
        goalDifference,
        points,
        winRate,
        form,
        recentMatches: acc.recentMatches.slice(-5),
        home: {
          played: acc.home.played,
          wins: acc.home.wins,
          draws: acc.home.draws,
          losses: acc.home.losses,
          goalsFor: acc.home.goalsFor,
          goalsAgainst: acc.home.goalsAgainst,
          goalDifference: acc.home.goalsFor - acc.home.goalsAgainst,
          points: homePoints,
          winRate:
            acc.home.played > 0
              ? Math.round((homePoints / (acc.home.played * 3)) * 100)
              : null,
          form: acc.home.form.slice(-5),
          recentMatches: acc.home.recentMatches.slice(-5),
        },
        away: {
          played: acc.away.played,
          wins: acc.away.wins,
          draws: acc.away.draws,
          losses: acc.away.losses,
          goalsFor: acc.away.goalsFor,
          goalsAgainst: acc.away.goalsAgainst,
          goalDifference: acc.away.goalsFor - acc.away.goalsAgainst,
          points: awayPoints,
          winRate:
            acc.away.played > 0
              ? Math.round((awayPoints / (acc.away.played * 3)) * 100)
              : null,
          form: acc.away.form.slice(-5),
          recentMatches: acc.away.recentMatches.slice(-5),
        },
        yellowCards:
          acc.played > 0
            ? acc.played + seededInt(`${cup.id}:yc:${acc.club.id}`, 1, 5)
            : 0,
        redCards:
          acc.played > 0 ? seededInt(`${cup.id}:rc:${acc.club.id}`, 0, 1) : 0,
        zone,
      };
    });

    const qualifiedCount = leaguePhaseRows.filter(
      (r) => r.zone?.kind !== "relegation",
    ).length;
    const knockoutCutoff = Math.max(
      2,
      Math.min(8, highestPowerOfTwoAtMost(Math.max(2, qualifiedCount))),
    );
    knockoutSeeds = leaguePhaseRows.slice(0, knockoutCutoff).map((r) => ({
      club: r.club,
      seedLabel: `${r.position}º Liga`,
    }));
  } else {
    // Mata-Mata Direto: pareamento 1º vs último, 2º vs penúltimo...
    const bracketSize = Math.max(
      2,
      Math.min(16, highestPowerOfTwoAtMost(participatingClubs.length)),
    );
    const sliced = participatingClubs.slice(0, bracketSize);
    for (let i = 0; i < bracketSize / 2; i += 1) {
      const high = sliced[i]!;
      const low = sliced[bracketSize - 1 - i]!;
      knockoutSeeds.push(
        { club: high, seedLabel: `Seed #${i + 1}` },
        { club: low, seedLabel: `Seed #${bracketSize - i}` },
      );
    }
  }

  const { rounds, currentStageLabel, championClub } = buildKnockoutBracket({
    federationId,
    cup,
    initialSeeds: knockoutSeeds,
    hasStarted,
    accumulators,
  });

  // Constrói linhas enriquecidas da copa para reaproveitar o motor de rankings individuais
  const cupEnrichedRows: EnrichedClubStandingRow[] = Array.from(
    accumulators.values(),
  )
    .sort(
      (a, b) =>
        b.wins * 3 + b.draws - (a.wins * 3 + a.draws) ||
        b.goalsFor - a.goalsFor ||
        a.club.name.localeCompare(b.club.name, "pt-BR"),
    )
    .map((acc, idx) => {
      const points = acc.wins * 3 + acc.draws;
      const goalDifference = acc.goalsFor - acc.goalsAgainst;
      const winRate =
        acc.played > 0 ? Math.round((points / (acc.played * 3)) * 100) : null;
      const form = acc.form.slice(-5);

      return {
        club: {
          ...acc.club,
          divisionId: cup.id,
          divisionName: cup.name,
        },
        position: idx + 1,
        previousPosition: idx + 1,
        positionDelta: 0,
        played: acc.played,
        wins: acc.wins,
        draws: acc.draws,
        losses: acc.losses,
        goalsFor: acc.goalsFor,
        goalsAgainst: acc.goalsAgainst,
        goalDifference,
        points,
        winRate,
        form,
        recentMatches: acc.recentMatches.slice(-5),
        home: {
          played: acc.played,
          wins: acc.wins,
          draws: acc.draws,
          losses: acc.losses,
          goalsFor: acc.goalsFor,
          goalsAgainst: acc.goalsAgainst,
          goalDifference,
          points,
          winRate,
          form,
          recentMatches: acc.recentMatches.slice(-5),
        },
        away: {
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
        },
        yellowCards:
          acc.played > 0
            ? acc.played + seededInt(`${federationId}:${cup.id}:yc:${acc.club.id}`, 0, 4)
            : 0,
        redCards:
          acc.played > 0
            ? seededInt(`${federationId}:${cup.id}:rc:${acc.club.id}`, 0, 1)
            : 0,
        zone: null,
      };
    });

  const rankings: DivisionIndividualRankings = includeRankings
    ? buildDivisionIndividualRankings({
        federationId: `${federationId}:${cup.id}`,
        rows: cupEnrichedRows,
        isLiveDraftPending: !hasStarted,
      })
    : {
        hasSeasonStarted: hasStarted,
        topScorers: [],
        topAssists: [],
        topGoalkeepers: [],
        topRatings: [],
        disciplinePlayers: [],
        clubFairPlay: [],
      };

  // Métricas consolidadas da copa
  const totalClubMatches = Array.from(accumulators.values()).reduce(
    (acc, item) => acc + item.played,
    0,
  );
  const totalMatchesPlayed = Math.round(totalClubMatches / 2);
  const totalGoals = Array.from(accumulators.values()).reduce(
    (acc, item) => acc + item.goalsFor,
    0,
  );
  const goalsPerMatch =
    totalMatchesPlayed > 0
      ? Number((totalGoals / totalMatchesPlayed).toFixed(2))
      : 0;

  const eliminatedIds = new Set<string>();
  for (const group of groups) {
    for (const row of group.rows) {
      if (row.zone?.kind !== "primary_cup") {
        eliminatedIds.add(row.club.id);
      }
    }
  }
  for (const row of leaguePhaseRows) {
    if (row.zone?.kind === "relegation") {
      eliminatedIds.add(row.club.id);
    }
  }
  for (const round of rounds) {
    for (const tie of round.ties) {
      if (tie.loserClubId) {
        eliminatedIds.add(tie.loserClubId);
      }
    }
  }

  const clubsRemaining = !hasStarted
    ? participatingClubs.length
    : championClub
      ? 1
      : Math.max(1, participatingClubs.length - eliminatedIds.size);

  const topAttackEntry = hasStarted
    ? Array.from(accumulators.values()).sort(
        (a, b) =>
          b.goalsFor - a.goalsFor ||
          a.club.name.localeCompare(b.club.name, "pt-BR"),
      )[0] ?? null
    : null;

  const userClubStatus = buildUserCupStatus({
    userClubId,
    participatingClubs,
    hasStarted,
    groups,
    leaguePhaseRows,
    rounds,
    championClub,
  });

  return {
    cup,
    format: cup.cupFormat,
    hasStarted,
    currentStageLabel,
    participatingClubs,
    groups,
    groupZones,
    leaguePhaseRows,
    leaguePhaseZones,
    rounds,
    championClub,
    userClubStatus,
    summary: {
      hasStarted,
      currentStageLabel,
      totalClubs: participatingClubs.length,
      clubsRemaining,
      totalMatchesPlayed,
      totalGoals,
      goalsPerMatch,
      topAttackClub: topAttackEntry
        ? { club: topAttackEntry.club, goalsFor: topAttackEntry.goalsFor }
        : null,
    },
    rankings,
  };
}

/**
 * Monta a lista unificada de competições da federação (Ligas/Divisões + Copas)
 * para o seletor de competições da tela de Classificação.
 */
export function buildFederationCompetitionOptions(params: {
  federationId: string;
  divisions: readonly OnboardingDivision[];
  cups: readonly OnboardingCup[];
  clubs: readonly OnboardingClub[];
  userClubId: string | null;
  isLiveDraftPending?: boolean;
}): CompetitionOption[] {
  const {
    federationId,
    divisions,
    cups,
    clubs,
    userClubId,
    isLiveDraftPending = false,
  } = params;

  const options: CompetitionOption[] = [];

  for (const division of divisions) {
    const divClubs = clubs.filter((club) => club.divisionId === division.id);
    const hasUserClub =
      userClubId !== null && divClubs.some((club) => club.id === userClubId);
    const maxPlayed = divClubs.reduce(
      (acc, club) => Math.max(acc, club.standing?.played ?? 0),
      0,
    );

    options.push({
      kind: "league",
      id: division.id,
      name: division.name,
      acronym: division.acronym,
      division,
      clubsCount: divClubs.length,
      hasUserClub,
      statusLabel:
        maxPlayed > 0 && !isLiveDraftPending
          ? `Rodada ${String(maxPlayed).padStart(2, "0")}`
          : "Pré-Temporada",
      subtitle: `${division.divisionLevel}ª Divisão • ${divClubs.length} clubes`,
    });
  }

  for (const cup of cups) {
    const preview = buildCupStandingsView({
      federationId,
      cup,
      allCups: cups,
      clubs,
      userClubId,
      isLiveDraftPending,
      includeRankings: false,
    });

    options.push({
      kind: "cup",
      id: cup.id,
      name: cup.name,
      acronym: cup.acronym,
      cup,
      clubsCount: preview.participatingClubs.length,
      hasUserClub:
        userClubId !== null &&
        preview.participatingClubs.some((club) => club.id === userClubId),
      statusLabel: preview.currentStageLabel,
      subtitle: `${CUP_FORMAT_SHORT_LABELS[cup.cupFormat]} • ${preview.participatingClubs.length} clubes`,
    });
  }

  return options;
}
