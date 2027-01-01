import type { OnboardingClub } from "../app/app/federations/_shared/club-assignment";
import type {
  CupFormat,
  KnockoutLegs,
  OnboardingCup,
} from "./competitions";

/**
 * Regra: A17-11 — tipos compartilhados de Classificação, Copas e Rankings Individuais.
 */
export type StandingRankingSlug =
  | "scorers"
  | "assists"
  | "goalkeepers"
  | "ratings"
  | "discipline";

export type StandingNavKey = "table" | StandingRankingSlug;

export type TableScopeFilter = "overall" | "home" | "away";

export type FormOutcome = "W" | "D" | "L";

export interface RecentFormMatch {
  id: string;
  outcome: FormOutcome;
  roundLabel: string;
  clubAbbreviation: string;
  clubName: string;
  opponentAbbreviation: string;
  opponentName: string;
  clubScore: number;
  opponentScore: number;
  isHome: boolean;
}

export type ZoneTone =
  | "primary"
  | "secondary"
  | "quaternary"
  | "violet"
  | "orange"
  | "tertiary";

export type CompetitionZoneKind =
  | "primary_cup"
  | "secondary_cup"
  | "promotion"
  | "promotion_playoff"
  | "relegation_playoff"
  | "relegation";

export interface CompetitionZone {
  id: string;
  kind: CompetitionZoneKind;
  label: string;
  shortLabel: string;
  description: string;
  fromPosition: number;
  toPosition: number;
  tone: ZoneTone;
}

export interface SplitRecordStats {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  winRate: number | null;
  form: FormOutcome[];
  recentMatches: RecentFormMatch[];
}

export interface EnrichedClubStandingRow {
  club: OnboardingClub;
  position: number;
  previousPosition: number;
  positionDelta: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  winRate: number | null;
  form: FormOutcome[];
  recentMatches: RecentFormMatch[];
  home: SplitRecordStats;
  away: SplitRecordStats;
  yellowCards: number;
  redCards: number;
  zone: CompetitionZone | null;
}

export interface PlayerRankingEntry {
  id: string;
  name: string;
  position: string;
  overall: number;
  clubId: string;
  clubName: string;
  clubAbbreviation: string;
  clubLogoUrl: string;
  divisionId: string;
  matchesPlayed: number;
  goals: number;
  penalties: number;
  freeKicks: number;
  assists: number;
  goalContributions: number;
  goalsPerMatch: number;
  assistsPerMatch: number;
  keyPassesPerMatch: number;
  cleanSheets: number;
  goalsConceded: number;
  goalsConcededPerMatch: number;
  saves: number;
  penaltiesSaved: number;
  averageRating: number;
  motmAwards: number;
  yellowCards: number;
  redCards: number;
  foulsCommitted: number;
  disciplinePoints: number;
  isSuspendedNextMatch: boolean;
  isAtCardRisk: boolean;
}

export interface ClubFairPlayEntry {
  clubId: string;
  clubName: string;
  clubAbbreviation: string;
  clubLogoUrl: string;
  managerName: string | null;
  positionInLeague: number;
  played: number;
  yellowCards: number;
  redCards: number;
  disciplinePoints: number;
  cardsPerMatch: number;
  fairPlayScore: number;
}

export interface DivisionSummaryMetrics {
  hasSeasonStarted: boolean;
  currentRound: number;
  totalRounds: number;
  seasonProgressPercent: number;
  totalGoals: number;
  goalsPerMatch: number;
  bestAttack: EnrichedClubStandingRow | null;
  bestDefense: EnrichedClubStandingRow | null;
  bestHome: EnrichedClubStandingRow | null;
  bestAway: EnrichedClubStandingRow | null;
}

export interface DivisionIndividualRankings {
  hasSeasonStarted: boolean;
  topScorers: PlayerRankingEntry[];
  topAssists: PlayerRankingEntry[];
  topGoalkeepers: PlayerRankingEntry[];
  topRatings: PlayerRankingEntry[];
  disciplinePlayers: PlayerRankingEntry[];
  clubFairPlay: ClubFairPlayEntry[];
}

export interface StandingNavDescriptor {
  key: StandingNavKey;
  slug: StandingRankingSlug | null;
  label: string;
  shortLabel: string;
  description: string;
}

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
