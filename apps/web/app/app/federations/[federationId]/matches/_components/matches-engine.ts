import type {
  OnboardingClub,
  OnboardingDivision,
} from "../../../_shared/club-assignment";
import type { UserFederationRole } from "../../../_shared/user-memberships";

const PROTOTYPE_KICKOFF_SLOTS = [
  "Hoje • 21:00",
  "Amanhã • 20:30",
  "Sáb • 19:00",
  "Dom • 21:30",
] as const;

function deriveKickoffLabelForMatch(
  clubName: string,
  opponentName: string,
  roundOffset = 0,
): string {
  const seedNum = clubName.length + opponentName.length + roundOffset;
  return (
    PROTOTYPE_KICKOFF_SLOTS[seedNum % PROTOTYPE_KICKOFF_SLOTS.length] ??
    "Hoje • 21:00"
  );
}
import type {
  ConflictResolverRole,
  ResultApprovalMode,
  ResultDetailLevel,
  ResultRegisterMode,
} from "../../../new/market/_components/operations-types";
import type { OnboardingCup } from "../../onboarding/_components/onboarding-mock-data";
import {
  buildCupStandingsView,
  type CompetitionOption,
} from "../../standings/_components/cup-engine";

export type MatchStatus =
  | "scheduled"
  | "pending_approval"
  | "confirmed"
  | "conflict";

export type MatchRegistrationMethod = "manual" | "ai_text" | "ai_image";

export type MatchEventType =
  | "goal"
  | "assist"
  | "yellow"
  | "red"
  | "own_goal";

export type MatchGoalStyle = "normal" | "penalty" | "free_kick";

export type MatchOutcomeKind =
  | "normal"
  | "extra_time"
  | "penalties"
  | "wo_home"
  | "wo_away"
  | "wo_double"
  | "not_played";

export type MatchScheduleStatus = "unscheduled" | "proposed" | "agreed";

export type MatchesViewTab =
  | "my_agenda"
  | "calendar"
  | "approvals"
  | "conflicts";

export type MatchStatusFilter = "all" | MatchStatus;

export type ConflictVerdict =
  | "accept_home"
  | "accept_away"
  | "custom_score"
  | "wo_home"
  | "wo_away"
  | "wo_double";

export interface MatchRosterPlayer {
  id: string;
  name: string;
  position: string;
  overall: number;
  yellowCardsAccumulated: number;
  isSuspended: boolean;
  isAtCardRisk: boolean;
}

export interface MatchEvent {
  id: string;
  clubId: string;
  playerName: string;
  playerPosition?: string;
  type: MatchEventType;
  minute: number;
  relatedPlayerName?: string;
  goalStyle?: MatchGoalStyle;
}

export interface MatchEvidence {
  screenshotName: string | null;
  screenshotDataUrl?: string | null;
  note: string;
}

export interface MatchReportSubmission {
  reportedByClubId: string | null;
  reportedByName: string;
  reportedAtIso: string;
  homeScore: number;
  awayScore: number;
  penaltiesHome: number | null;
  penaltiesAway: number | null;
  events: MatchEvent[];
  method: MatchRegistrationMethod;
  evidence: MatchEvidence;
  isWalkoverRequest?: boolean;
  walkoverWinnerSide?: "home" | "away" | null;
}

export interface MatchConflictResolution {
  verdict: ConflictVerdict;
  officialHomeScore: number;
  officialAwayScore: number;
  outcomeKind: MatchOutcomeKind;
  resolvedBy: string;
  resolvedAtIso: string;
  justification: string;
}

export interface MatchConflictRecord {
  id: string;
  status: "open" | "resolved" | "dismissed";
  openedAtIso: string;
  openedByClubId: string | null;
  openedByName: string;
  reason: string;
  homeReport: MatchReportSubmission;
  awayReport: MatchReportSubmission;
  discrepancies: string[];
  resolution: MatchConflictResolution | null;
}

export interface MatchScheduleProposal {
  status: MatchScheduleStatus;
  proposedByClubId: string | null;
  dateLabel: string;
  timeLabel: string;
  serverRoom: string;
  note: string;
}

export interface MatchAuditEntry {
  id: string;
  action:
    | "match_scheduled"
    | "schedule_updated"
    | "report_submitted"
    | "report_confirmed"
    | "conflict_opened"
    | "conflict_resolved"
    | "wo_requested"
    | "wo_applied";
  actorName: string;
  summary: string;
  timestampIso: string;
}

export interface MatchTechnicalStats {
  possessionHome: number;
  shotsHome: number;
  shotsAway: number;
  shotsOnTargetHome: number;
  shotsOnTargetAway: number;
  foulsHome: number;
  foulsAway: number;
}

export interface MatchMotm {
  clubId: string;
  playerName: string;
  position: string;
  rating: number;
}

export interface MatchFixture {
  id: string;
  federationId: string;
  competitionId: string;
  competitionKind: "league" | "cup";
  competitionName: string;
  competitionAcronym: string;
  roundNumber: number;
  roundId: string;
  roundLabel: string;
  roundShortLabel: string;
  stageLabel: string;
  legNumber: 1 | 2 | null;
  isKnockoutDecider: boolean;
  homeClub: OnboardingClub;
  awayClub: OnboardingClub;
  status: MatchStatus;
  homeScore: number | null;
  awayScore: number | null;
  penaltiesHome: number | null;
  penaltiesAway: number | null;
  outcomeKind: MatchOutcomeKind;
  kickoffLabel: string;
  deadlineLabel: string;
  autoApprovalLabel: string | null;
  isDeadlineUrgent: boolean;
  isDeadlineExpired: boolean;
  schedule: MatchScheduleProposal;
  primaryReport: MatchReportSubmission | null;
  conflict: MatchConflictRecord | null;
  events: MatchEvent[];
  stats: MatchTechnicalStats | null;
  motm: MatchMotm | null;
  auditLog: MatchAuditEntry[];
  version: number;
}

export interface FederationMatchPolicy {
  registerMode: ResultRegisterMode;
  autoConfirmMatchingScore: boolean;
  resultDetailLevel: ResultDetailLevel;
  requireScoreScreenshot: boolean;
  approvalMode: ResultApprovalMode;
  autoApprovalHours: number;
  conflictResolver: ConflictResolverRole;
  woDefaultWinnerGoals: number;
  woFineEnabled: boolean;
  woFineAmount: number;
  currencySymbol: string;
}

export interface MatchRoundGroup {
  roundId: string;
  roundNumber: number;
  label: string;
  shortLabel: string;
  competitionId: string;
  competitionKind: "league" | "cup";
  isCurrent: boolean;
  confirmedCount: number;
  totalCount: number;
  deadlineLabel: string;
}

export interface MatchesKpiSummary {
  totalMatches: number;
  confirmedCount: number;
  scheduledCount: number;
  pendingApprovalCount: number;
  openConflictsCount: number;
  urgentDeadlinesCount: number;
  userPendingActionsCount: number;
  currentRoundLabel: string;
  currentRoundStatusLabel: string;
  currentRoundProgressPercent: number;
}

export interface MatchActionActor {
  clubId: string | null;
  displayName: string;
  role: UserFederationRole;
}

export type MatchDomainErrorCode =
  | "INVALID_SCORE"
  | "GOAL_COUNT_MISMATCH"
  | "PENALTIES_REQUIRED_FOR_TIE"
  | "PENALTIES_INVALID"
  | "SCREENSHOT_REQUIRED"
  | "FORBIDDEN_ROLE"
  | "INVALID_STATUS_TRANSITION"
  | "JUSTIFICATION_REQUIRED"
  | "SCHEDULE_FIELDS_REQUIRED";

export interface MatchValidationIssue {
  code: MatchDomainErrorCode;
  message: string;
}

export type MatchActionResult =
  | { ok: true; match: MatchFixture; message: string }
  | { ok: false; code: MatchDomainErrorCode; message: string };

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  scheduled: "Agendado",
  pending_approval: "Aguardando Aprovação",
  confirmed: "Confirmado",
  conflict: "Em Conflito",
};

export const REGISTRATION_METHOD_LABELS: Record<
  MatchRegistrationMethod,
  string
> = {
  manual: "Súmula Manual",
  ai_text: "Texto Rápido (IA)",
  ai_image: "Leitura de Print (IA)",
};

export const MATCH_OUTCOME_LABELS: Record<MatchOutcomeKind, string> = {
  normal: "Tempo Normal",
  extra_time: "Prorrogação",
  penalties: "Pênaltis",
  wo_home: "W.O. (Mandante)",
  wo_away: "W.O. (Visitante)",
  wo_double: "W.O. Duplo",
  not_played: "Não Realizada",
};

export const MATCHES_VIEW_DESCRIPTORS: ReadonlyArray<{
  key: MatchesViewTab;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    key: "my_agenda",
    label: "Minha Agenda",
    shortLabel: "Agenda",
    description: "Próximo confronto, ações imediatas e últimos resultados",
  },
  {
    key: "calendar",
    label: "Calendário & Rodadas",
    shortLabel: "Calendário",
    description: "Jogos por rodada da liga e fases das copas",
  },
  {
    key: "approvals",
    label: "Pendências & Aprovações",
    shortLabel: "Aprovações",
    description: "Súmulas aguardando confirmação e prazos críticos",
  },
  {
    key: "conflicts",
    label: "Conflitos & Arbitragem",
    shortLabel: "Conflitos",
    description: "Comparativo de relatos divergentes e veredito da comissão",
  },
] as const;

export function isMatchesViewTab(value: string): value is MatchesViewTab {
  return (
    value === "my_agenda" ||
    value === "calendar" ||
    value === "approvals" ||
    value === "conflicts"
  );
}

const CLUB_PES6_ROSTERS: Record<
  string,
  ReadonlyArray<{ name: string; position: string; overall: number }>
> = {
  pal: [
    { name: "Marcos", position: "GK", overall: 84 },
    { name: "Gamarra", position: "CB", overall: 84 },
    { name: "Daniel", position: "RB", overall: 80 },
    { name: "Corrêa", position: "DMF", overall: 81 },
    { name: "Marcinho", position: "AMF", overall: 82 },
    { name: "Juninho Paulista", position: "AMF", overall: 83 },
    { name: "Edmundo", position: "CF", overall: 85 },
    { name: "Enílton", position: "CF", overall: 79 },
  ],
  rma: [
    { name: "Casillas", position: "GK", overall: 92 },
    { name: "Roberto Carlos", position: "LB", overall: 90 },
    { name: "Sergio Ramos", position: "RB", overall: 86 },
    { name: "Cannavaro", position: "CB", overall: 91 },
    { name: "Beckham", position: "RMF", overall: 89 },
    { name: "Zidane", position: "AMF", overall: 95 },
    { name: "Raúl", position: "SS", overall: 90 },
    { name: "Ronaldo", position: "CF", overall: 95 },
  ],
  bar: [
    { name: "Valdés", position: "GK", overall: 86 },
    { name: "Puyol", position: "CB", overall: 91 },
    { name: "Márquez", position: "CB", overall: 87 },
    { name: "Xavi", position: "CMF", overall: 90 },
    { name: "Deco", position: "AMF", overall: 90 },
    { name: "Messi", position: "RWF", overall: 88 },
    { name: "Ronaldinho", position: "SS", overall: 98 },
    { name: "Eto'o", position: "CF", overall: 93 },
  ],
  atm: [
    { name: "Leo Franco", position: "GK", overall: 84 },
    { name: "Perea", position: "CB", overall: 83 },
    { name: "Pablo Ibáñez", position: "CB", overall: 83 },
    { name: "Costinha", position: "DMF", overall: 83 },
    { name: "Maxi Rodríguez", position: "RMF", overall: 85 },
    { name: "Petrov", position: "LMF", overall: 84 },
    { name: "Agüero", position: "SS", overall: 84 },
    { name: "Fernando Torres", position: "CF", overall: 89 },
  ],
  mci: [
    { name: "David James", position: "GK", overall: 83 },
    { name: "Dunne", position: "CB", overall: 83 },
    { name: "Distin", position: "CB", overall: 83 },
    { name: "Barton", position: "CMF", overall: 82 },
    { name: "Reyna", position: "CMF", overall: 82 },
    { name: "Sinclair", position: "RMF", overall: 81 },
    { name: "Vassell", position: "SS", overall: 83 },
    { name: "Andy Cole", position: "CF", overall: 85 },
  ],
  mun: [
    { name: "Van der Sar", position: "GK", overall: 90 },
    { name: "Ferdinand", position: "CB", overall: 89 },
    { name: "Vidić", position: "CB", overall: 87 },
    { name: "Scholes", position: "CMF", overall: 89 },
    { name: "Giggs", position: "LMF", overall: 89 },
    { name: "Cristiano Ronaldo", position: "RWF", overall: 90 },
    { name: "Saha", position: "CF", overall: 86 },
    { name: "Rooney", position: "CF", overall: 91 },
  ],
  liv: [
    { name: "Reina", position: "GK", overall: 86 },
    { name: "Carragher", position: "CB", overall: 86 },
    { name: "Hyypiä", position: "CB", overall: 84 },
    { name: "Xabi Alonso", position: "DMF", overall: 88 },
    { name: "Gerrard", position: "CMF", overall: 92 },
    { name: "Luis García", position: "AMF", overall: 85 },
    { name: "Kuyt", position: "SS", overall: 84 },
    { name: "Crouch", position: "CF", overall: 84 },
  ],
  che: [
    { name: "Cech", position: "GK", overall: 92 },
    { name: "Terry", position: "CB", overall: 92 },
    { name: "Carvalho", position: "CB", overall: 88 },
    { name: "Makelele", position: "DMF", overall: 88 },
    { name: "Essien", position: "CMF", overall: 88 },
    { name: "Lampard", position: "CMF", overall: 92 },
    { name: "Robben", position: "LWF", overall: 89 },
    { name: "Drogba", position: "CF", overall: 91 },
  ],
  ars: [
    { name: "Lehmann", position: "GK", overall: 87 },
    { name: "Kolo Touré", position: "CB", overall: 86 },
    { name: "Gallas", position: "CB", overall: 88 },
    { name: "Gilberto Silva", position: "DMF", overall: 86 },
    { name: "Fàbregas", position: "CMF", overall: 87 },
    { name: "Rosický", position: "AMF", overall: 87 },
    { name: "Van Persie", position: "SS", overall: 87 },
    { name: "Henry", position: "CF", overall: 97 },
  ],
  tot: [
    { name: "Robinson", position: "GK", overall: 84 },
    { name: "Ledley King", position: "CB", overall: 86 },
    { name: "Dawson", position: "CB", overall: 82 },
    { name: "Zokora", position: "DMF", overall: 83 },
    { name: "Jenas", position: "CMF", overall: 83 },
    { name: "Lennon", position: "RMF", overall: 84 },
    { name: "Robbie Keane", position: "SS", overall: 86 },
    { name: "Berbatov", position: "CF", overall: 87 },
  ],
  bay: [
    { name: "Oliver Kahn", position: "GK", overall: 91 },
    { name: "Lúcio", position: "CB", overall: 89 },
    { name: "Lahm", position: "LB", overall: 86 },
    { name: "Van Bommel", position: "DMF", overall: 85 },
    { name: "Schweinsteiger", position: "RMF", overall: 85 },
    { name: "Ballack", position: "AMF", overall: 90 },
    { name: "Podolski", position: "SS", overall: 86 },
    { name: "Makaay", position: "CF", overall: 88 },
  ],
  bvb: [
    { name: "Weidenfeller", position: "GK", overall: 84 },
    { name: "Metzelder", position: "CB", overall: 84 },
    { name: "Wörns", position: "CB", overall: 82 },
    { name: "Kehl", position: "DMF", overall: 84 },
    { name: "Kringe", position: "CMF", overall: 81 },
    { name: "Pienaar", position: "AMF", overall: 82 },
    { name: "Frei", position: "CF", overall: 84 },
    { name: "Koller", position: "CF", overall: 85 },
  ],
  juv: [
    { name: "Buffon", position: "GK", overall: 96 },
    { name: "Cannavaro", position: "CB", overall: 93 },
    { name: "Zambrotta", position: "RB", overall: 89 },
    { name: "Emerson", position: "DMF", overall: 88 },
    { name: "Camoranesi", position: "RMF", overall: 87 },
    { name: "Nedvěd", position: "AMF", overall: 92 },
    { name: "Del Piero", position: "SS", overall: 91 },
    { name: "Trezeguet", position: "CF", overall: 91 },
  ],
  int: [
    { name: "Júlio César", position: "GK", overall: 88 },
    { name: "Zanetti", position: "RB", overall: 90 },
    { name: "Samuel", position: "CB", overall: 89 },
    { name: "Cambiasso", position: "DMF", overall: 88 },
    { name: "Vieira", position: "DMF", overall: 90 },
    { name: "Figo", position: "RWF", overall: 89 },
    { name: "Ibrahimović", position: "CF", overall: 92 },
    { name: "Adriano", position: "CF", overall: 96 },
  ],
  mil: [
    { name: "Dida", position: "GK", overall: 89 },
    { name: "Nesta", position: "CB", overall: 94 },
    { name: "Maldini", position: "CB", overall: 91 },
    { name: "Pirlo", position: "DMF", overall: 90 },
    { name: "Gattuso", position: "DMF", overall: 88 },
    { name: "Seedorf", position: "CMF", overall: 89 },
    { name: "Kaká", position: "AMF", overall: 93 },
    { name: "Shevchenko", position: "CF", overall: 94 },
  ],
  psg: [
    { name: "Landreau", position: "GK", overall: 85 },
    { name: "Yepes", position: "CB", overall: 84 },
    { name: "Armand", position: "LB", overall: 82 },
    { name: "Cissé", position: "DMF", overall: 81 },
    { name: "Rothen", position: "LMF", overall: 84 },
    { name: "Kalou", position: "SS", overall: 83 },
    { name: "Frau", position: "CF", overall: 82 },
    { name: "Pauleta", position: "CF", overall: 87 },
  ],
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

export function buildFederationMatchPolicy(params: {
  federationId: string;
  currencySymbol?: string;
}): FederationMatchPolicy {
  const { federationId, currencySymbol = "€" } = params;
  const requireScoreScreenshot = federationId === "5" || federationId === "1";

  return {
    registerMode: "any",
    autoConfirmMatchingScore: true,
    resultDetailLevel: "full_with_cards",
    requireScoreScreenshot,
    approvalMode: "auto_timed",
    autoApprovalHours: 24,
    conflictResolver: "admin_or_commissioner",
    woDefaultWinnerGoals: 3,
    woFineEnabled: true,
    woFineAmount: 1_000_000,
    currencySymbol,
  };
}

export function getClubMatchRoster(
  club: OnboardingClub,
  federationId: string,
): MatchRosterPlayer[] {
  const baseList = CLUB_PES6_ROSTERS[club.id];
  const rawPlayers = baseList
    ? baseList.map((player, idx) => ({
        id: `${club.id}-p-${idx + 1}`,
        ...player,
      }))
    : club.highlightPlayers.length > 0
      ? club.highlightPlayers.map((p) => ({
          id: p.id,
          name: p.name,
          position: p.position,
          overall: p.overall,
        }))
      : [
          {
            id: `${club.id}-gk`,
            name: `Goleiro (${club.abbreviation})`,
            position: "GK",
            overall: 82,
          },
          {
            id: `${club.id}-cb`,
            name: `Zagueiro (${club.abbreviation})`,
            position: "CB",
            overall: 82,
          },
          {
            id: `${club.id}-cmf`,
            name: `Capitão (${club.abbreviation})`,
            position: "CMF",
            overall: 84,
          },
          {
            id: `${club.id}-cf`,
            name: `Camisa 9 (${club.abbreviation})`,
            position: "CF",
            overall: 85,
          },
        ];

  return rawPlayers.map((player, index) => {
    const pSeed = `${federationId}:${club.id}:${player.id}`;
    const isDefender = ["CB", "RB", "LB", "DMF"].includes(player.position);
    const yellowCardsAccumulated =
      player.position === "GK"
        ? 0
        : isDefender
          ? seededInt(`${pSeed}:yc`, 1, 2)
          : seededInt(`${pSeed}:yc`, 0, 2);
    const isSuspended =
      index === 1 && seededInt(`${pSeed}:susp`, 0, 4) === 0;
    const isAtCardRisk = !isSuspended && yellowCardsAccumulated === 2;

    return {
      ...player,
      yellowCardsAccumulated,
      isSuspended,
      isAtCardRisk,
    };
  });
}

export interface RoundRobinPairing {
  homeClub: OnboardingClub;
  awayClub: OnboardingClub;
}

/**
 * Gera tabela de turno e returno (método de Berger) garantindo
 * 1 partida por clube em cada rodada sem confrontos repetidos no turno.
 */
export function generateRoundRobinRounds(
  clubs: readonly OnboardingClub[],
): RoundRobinPairing[][] {
  if (clubs.length < 2) return [];

  const list: Array<OnboardingClub | null> = [...clubs];
  if (list.length % 2 === 1) {
    list.push(null);
  }

  const n = list.length;
  const half = n / 2;
  const firstHalfRounds: RoundRobinPairing[][] = [];

  const rotating = list.slice(1);
  const fixed = list[0] ?? null;

  for (let roundIdx = 0; roundIdx < n - 1; roundIdx += 1) {
    const pairings: RoundRobinPairing[] = [];
    const roundArray: Array<OnboardingClub | null> = [fixed, ...rotating];

    for (let i = 0; i < half; i += 1) {
      const sideA = roundArray[i] ?? null;
      const sideB = roundArray[n - 1 - i] ?? null;
      if (!sideA || !sideB) continue;

      const swapHome =
        i === 0 ? roundIdx % 2 === 1 : (roundIdx + i) % 2 === 1;
      pairings.push(
        swapHome
          ? { homeClub: sideB, awayClub: sideA }
          : { homeClub: sideA, awayClub: sideB },
      );
    }

    firstHalfRounds.push(pairings);
    const last = rotating.pop() ?? null;
    rotating.unshift(last);
  }

  const secondHalfRounds: RoundRobinPairing[][] = firstHalfRounds.map((round) =>
    round.map((pair) => ({
      homeClub: pair.awayClub,
      awayClub: pair.homeClub,
    })),
  );

  return [...firstHalfRounds, ...secondHalfRounds];
}

function buildDeterministicEventsForMatch(params: {
  seed: string;
  matchId: string;
  homeClub: OnboardingClub;
  awayClub: OnboardingClub;
  homeScore: number;
  awayScore: number;
  federationId: string;
}): {
  events: MatchEvent[];
  stats: MatchTechnicalStats;
  motm: MatchMotm;
} {
  const {
    seed,
    matchId,
    homeClub,
    awayClub,
    homeScore,
    awayScore,
    federationId,
  } = params;

  const homeRoster = getClubMatchRoster(homeClub, federationId);
  const awayRoster = getClubMatchRoster(awayClub, federationId);
  const homeOutfield = homeRoster.filter((p) => p.position !== "GK");
  const awayOutfield = awayRoster.filter((p) => p.position !== "GK");

  const events: MatchEvent[] = [];

  const generateGoals = (
    clubId: string,
    outfield: readonly MatchRosterPlayer[],
    goals: number,
    sideKey: string,
  ) => {
    const attackers = outfield.filter((p) =>
      ["CF", "SS", "LWF", "RWF", "AMF", "CMF", "RMF", "LMF"].includes(
        p.position,
      ),
    );
    const pool = attackers.length > 0 ? attackers : outfield;
    if (pool.length === 0) return;

    for (let i = 0; i < goals; i += 1) {
      const scorer =
        pool[seededInt(`${seed}:${sideKey}:sc:${i}`, 0, pool.length - 1)]!;
      const assisterCandidates = pool.filter((p) => p.id !== scorer.id);
      const hasAssist =
        assisterCandidates.length > 0 &&
        seededInt(`${seed}:${sideKey}:hasA:${i}`, 0, 3) !== 0;
      const assister = hasAssist
        ? assisterCandidates[
            seededInt(
              `${seed}:${sideKey}:as:${i}`,
              0,
              assisterCandidates.length - 1,
            )
          ]
        : undefined;
      const minute = seededInt(`${seed}:${sideKey}:min:${i}`, 5, 89);
      const styleRoll = seededInt(`${seed}:${sideKey}:st:${i}`, 0, 9);
      const goalStyle: MatchGoalStyle =
        styleRoll === 0 ? "penalty" : styleRoll === 1 ? "free_kick" : "normal";

      events.push({
        id: `${matchId}-ev-${sideKey}-g-${i + 1}`,
        clubId,
        playerName: scorer.name,
        playerPosition: scorer.position,
        type: "goal",
        minute,
        relatedPlayerName:
          goalStyle === "normal" ? assister?.name : undefined,
        goalStyle,
      });
    }
  };

  generateGoals(homeClub.id, homeOutfield, homeScore, "h");
  generateGoals(awayClub.id, awayOutfield, awayScore, "a");

  // Cartões realistas
  const homeYellows = seededInt(`${seed}:hy`, 0, 2);
  const awayYellows = seededInt(`${seed}:ay`, 0, 2);
  const addCards = (
    clubId: string,
    outfield: readonly MatchRosterPlayer[],
    count: number,
    sideKey: string,
  ) => {
    if (outfield.length === 0) return;
    for (let i = 0; i < count; i += 1) {
      const player =
        outfield[seededInt(`${seed}:${sideKey}:yc:${i}`, 0, outfield.length - 1)]!;
      const minute = seededInt(`${seed}:${sideKey}:ymin:${i}`, 18, 88);
      events.push({
        id: `${matchId}-ev-${sideKey}-y-${i + 1}`,
        clubId,
        playerName: player.name,
        playerPosition: player.position,
        type: "yellow",
        minute,
      });
    }
  };

  addCards(homeClub.id, homeOutfield, homeYellows, "h");
  addCards(awayClub.id, awayOutfield, awayYellows, "a");

  if (seededInt(`${seed}:red-chance`, 0, 7) === 0 && awayOutfield.length > 0) {
    const redPlayer = awayOutfield[0]!;
    events.push({
      id: `${matchId}-ev-red-1`,
      clubId: awayClub.id,
      playerName: redPlayer.name,
      playerPosition: redPlayer.position,
      type: "red",
      minute: seededInt(`${seed}:rmin`, 62, 87),
    });
  }

  events.sort((a, b) => a.minute - b.minute);

  const possessionHome = seededInt(`${seed}:poss`, 42, 60);
  const shotsHome = Math.max(homeScore + 2, seededInt(`${seed}:sh`, 6, 16));
  const shotsAway = Math.max(awayScore + 2, seededInt(`${seed}:sa`, 5, 15));
  const shotsOnTargetHome = Math.min(
    shotsHome,
    Math.max(homeScore, seededInt(`${seed}:soth`, homeScore + 1, homeScore + 5)),
  );
  const shotsOnTargetAway = Math.min(
    shotsAway,
    Math.max(awayScore, seededInt(`${seed}:sota`, awayScore + 1, awayScore + 5)),
  );

  const winningSideClubId =
    homeScore >= awayScore ? homeClub.id : awayClub.id;
  const winningGoalEvent = events.find(
    (ev) => ev.type === "goal" && ev.clubId === winningSideClubId,
  );
  const fallbackPool =
    winningSideClubId === homeClub.id ? homeRoster : awayRoster;
  const fallbackPlayer = fallbackPool[fallbackPool.length - 1] ?? {
    name: "Craque da Partida",
    position: "AMF",
  };

  const motm: MatchMotm = {
    clubId: winningSideClubId,
    playerName: winningGoalEvent?.playerName ?? fallbackPlayer.name,
    position: winningGoalEvent?.playerPosition ?? fallbackPlayer.position,
    rating: Number(
      (7.4 + seededInt(`${seed}:motm-r`, 0, 14) / 10).toFixed(1),
    ),
  };

  return {
    events,
    stats: {
      possessionHome,
      shotsHome,
      shotsAway,
      shotsOnTargetHome,
      shotsOnTargetAway,
      foulsHome: seededInt(`${seed}:fh`, 5, 14),
      foulsAway: seededInt(`${seed}:fa`, 5, 15),
    },
    motm,
  };
}

function simulateLeagueMatchScore(
  seed: string,
  home: OnboardingClub,
  away: OnboardingClub,
): { homeScore: number; awayScore: number } {
  const homeOvr = home.averageOvr ?? 82;
  const awayOvr = away.averageOvr ?? 82;
  const diff = homeOvr - awayOvr;

  const baseH = seededInt(`${seed}:h`, 0, 3);
  const baseA = seededInt(`${seed}:a`, 0, 3);
  const hBoost = diff >= 1.2 && seededInt(`${seed}:hb`, 0, 2) === 0 ? 1 : 0;
  const aBoost = diff <= -1.2 && seededInt(`${seed}:ab`, 0, 2) === 0 ? 1 : 0;

  return {
    homeScore: Math.min(5, baseH + hBoost),
    awayScore: Math.min(5, baseA + aBoost),
  };
}

export function computeReportDiscrepancies(
  homeReport: MatchReportSubmission,
  awayReport: MatchReportSubmission,
  homeClubName: string,
  awayClubName: string,
): string[] {
  const discrepancies: string[] = [];

  if (
    homeReport.homeScore !== awayReport.homeScore ||
    homeReport.awayScore !== awayReport.awayScore
  ) {
    discrepancies.push(
      `Placar divergente: ${homeClubName} informou ${homeReport.homeScore}×${homeReport.awayScore}, enquanto ${awayClubName} informou ${awayReport.homeScore}×${awayReport.awayScore}.`,
    );
  }

  if (
    homeReport.penaltiesHome !== awayReport.penaltiesHome ||
    homeReport.penaltiesAway !== awayReport.penaltiesAway
  ) {
    discrepancies.push(
      `Disputa de pênaltis divergente (${homeReport.penaltiesHome ?? "—"}×${homeReport.penaltiesAway ?? "—"} vs ${awayReport.penaltiesHome ?? "—"}×${awayReport.penaltiesAway ?? "—"}).`,
    );
  }

  const homeGoalsList = homeReport.events
    .filter((ev) => ev.type === "goal" || ev.type === "own_goal")
    .map((ev) => `${ev.clubId}:${ev.playerName}`)
    .sort()
    .join("|");
  const awayGoalsList = awayReport.events
    .filter((ev) => ev.type === "goal" || ev.type === "own_goal")
    .map((ev) => `${ev.clubId}:${ev.playerName}`)
    .sort()
    .join("|");

  if (homeGoalsList !== awayGoalsList) {
    discrepancies.push("Autores de gols divergem entre as duas súmulas.");
  }

  const homeCardsCount = homeReport.events.filter(
    (ev) => ev.type === "yellow" || ev.type === "red",
  ).length;
  const awayCardsCount = awayReport.events.filter(
    (ev) => ev.type === "yellow" || ev.type === "red",
  ).length;

  if (homeCardsCount !== awayCardsCount) {
    discrepancies.push(
      `Cartões disciplinares divergem (${homeCardsCount} registrado(s) pelo mandante vs ${awayCardsCount} pelo visitante).`,
    );
  }

  if (discrepancies.length === 0) {
    discrepancies.push(
      "Divergência registrada nas observações/evidências da súmula.",
    );
  }

  return discrepancies;
}

export interface FederationMatchesDataset {
  matches: MatchFixture[];
  policy: FederationMatchPolicy;
  hasSeasonStarted: boolean;
  isDraftLocked: boolean;
  currentLeagueRoundByDivisionId: Record<string, number>;
}

/**
 * Constrói o dataset determinístico completo da Central de Jogos
 * unificando todas as divisões (Berger round-robin) e todas as copas (sincronizadas com cup-engine).
 */
export function buildFederationMatchesDataset(params: {
  federationId: string;
  divisions: readonly OnboardingDivision[];
  cups: readonly OnboardingCup[];
  clubs: readonly OnboardingClub[];
  userClubId: string | null;
  isLiveDraftPending: boolean;
  currencySymbol?: string;
}): FederationMatchesDataset {
  const {
    federationId,
    divisions,
    cups,
    clubs,
    userClubId,
    isLiveDraftPending,
    currencySymbol = "€",
  } = params;

  const policy = buildFederationMatchPolicy({ federationId, currencySymbol });

  if (isLiveDraftPending) {
    return {
      matches: [],
      policy,
      hasSeasonStarted: false,
      isDraftLocked: true,
      currentLeagueRoundByDivisionId: {},
    };
  }

  const matches: MatchFixture[] = [];
  const currentLeagueRoundByDivisionId: Record<string, number> = {};
  let hasAnyPlayedMatch = false;

  // 1. Jogos das Ligas / Divisões
  for (const division of divisions) {
    const divClubs = clubs.filter((c) => c.divisionId === division.id);
    if (divClubs.length < 2) continue;

    const allRounds = generateRoundRobinRounds(divClubs);
    const totalRounds = allRounds.length;
    const maxPlayed = divClubs.reduce(
      (acc, club) => Math.max(acc, club.standing?.played ?? 0),
      0,
    );
    const hasStarted = maxPlayed > 0;
    if (hasStarted) hasAnyPlayedMatch = true;

    const currentActiveRound = hasStarted
      ? Math.min(totalRounds, maxPlayed + 1)
      : 1;
    currentLeagueRoundByDivisionId[division.id] = currentActiveRound;

    const minRoundToRender = hasStarted ? Math.max(1, maxPlayed - 2) : 1;
    const maxRoundToRender = hasStarted
      ? Math.min(totalRounds, currentActiveRound + 3)
      : Math.min(totalRounds, 4);

    let seededPendingCreated = false;
    let seededConflictCreated = false;

    for (
      let roundNum = minRoundToRender;
      roundNum <= maxRoundToRender;
      roundNum += 1
    ) {
      const roundPairings = allRounds[roundNum - 1];
      if (!roundPairings) continue;

      const roundId = `${division.id}-r${roundNum}`;
      const roundLabel = `Rodada ${String(roundNum).padStart(2, "0")}`;
      const roundShortLabel = `R${String(roundNum).padStart(2, "0")}`;
      const roundHasUserMatch =
        userClubId !== null &&
        roundPairings.some(
          (p) => p.homeClub.id === userClubId || p.awayClub.id === userClubId,
        );

      roundPairings.forEach((pair, matchIdx) => {
        const matchId = `m-${federationId}-${division.id}-r${roundNum}-${pair.homeClub.id}-${pair.awayClub.id}`;
        const seed = `${federationId}:${division.id}:r${roundNum}:${pair.homeClub.id}:${pair.awayClub.id}`;
        const involvesUser =
          userClubId !== null &&
          (pair.homeClub.id === userClubId || pair.awayClub.id === userClubId);

        const isPastRound = hasStarted && roundNum < maxPlayed;
        const isLastPlayedRound = hasStarted && roundNum === maxPlayed;
        const isCurrentRound = roundNum === currentActiveRound;

        const baseKickoff = deriveKickoffLabelForMatch(
          pair.homeClub.name,
          pair.awayClub.name,
          roundNum - currentActiveRound,
        );

        if (isPastRound || isLastPlayedRound) {
          const { homeScore, awayScore } = simulateLeagueMatchScore(
            seed,
            pair.homeClub,
            pair.awayClub,
          );
          const { events, stats, motm } = buildDeterministicEventsForMatch({
            seed,
            matchId,
            homeClub: pair.homeClub,
            awayClub: pair.awayClub,
            homeScore,
            awayScore,
            federationId,
          });

          const opponentClubForUser =
            userClubId === pair.homeClub.id ? pair.awayClub : pair.homeClub;

          // Na última rodada disputada (ex.: Rodada 10), semeia 1 aprovação pendente (priorizando o clube do usuário quando estiver na rodada) e 1 conflito aberto
          if (
            isLastPlayedRound &&
            !seededPendingCreated &&
            (roundHasUserMatch ? involvesUser : matchIdx === 0)
          ) {
            seededPendingCreated = true;
            const reporterClub = involvesUser
              ? opponentClubForUser
              : pair.homeClub;
            const reporterName =
              reporterClub.managerName ?? `Técnico ${reporterClub.abbreviation}`;

            const report: MatchReportSubmission = {
              reportedByClubId: reporterClub.id,
              reportedByName: reporterName,
              reportedAtIso: "2026-12-03T22:15:00.000Z",
              homeScore,
              awayScore,
              penaltiesHome: null,
              penaltiesAway: null,
              events,
              method: "manual",
              evidence: {
                screenshotName: `pes6_${pair.homeClub.abbreviation.toLowerCase()}_vs_${pair.awayClub.abbreviation.toLowerCase()}_r${roundNum}.png`,
                note: "Jogo fluido no servidor PES6J (ping 28ms). Placar conferido ao apito final.",
              },
            };

            matches.push({
              id: matchId,
              federationId,
              competitionId: division.id,
              competitionKind: "league",
              competitionName: division.name,
              competitionAcronym: division.acronym,
              roundNumber: roundNum,
              roundId,
              roundLabel,
              roundShortLabel,
              stageLabel: roundLabel,
              legNumber: null,
              isKnockoutDecider: false,
              homeClub: pair.homeClub,
              awayClub: pair.awayClub,
              status: "pending_approval",
              homeScore,
              awayScore,
              penaltiesHome: null,
              penaltiesAway: null,
              outcomeKind: "normal",
              kickoffLabel: "Ontem • 22:00",
              deadlineLabel: "Auto-aprovação em 14h",
              autoApprovalLabel: "Auto-aprova em 14h sem contestação",
              isDeadlineUrgent: true,
              isDeadlineExpired: false,
              schedule: {
                status: "agreed",
                proposedByClubId: pair.homeClub.id,
                dateLabel: "Ontem",
                timeLabel: "22:00",
                serverRoom: "PES6J Brasil • Sala Legacy #02",
                note: "Horário confirmado pelos dois técnicos.",
              },
              primaryReport: report,
              conflict: null,
              events,
              stats,
              motm,
              auditLog: [
                {
                  id: `${matchId}-a2`,
                  action: "report_submitted",
                  actorName: reporterName,
                  summary: `${reporterName} (${reporterClub.abbreviation}) registrou ${pair.homeClub.abbreviation} ${homeScore}×${awayScore} ${pair.awayClub.abbreviation} com print anexado.`,
                  timestampIso: "2026-12-03T22:15:00.000Z",
                },
                {
                  id: `${matchId}-a1`,
                  action: "match_scheduled",
                  actorName: "Calendário Oficial",
                  summary: `Confronto oficial aberto para a ${roundLabel} de ${division.name}.`,
                  timestampIso: "2026-11-30T12:00:00.000Z",
                },
              ],
              version: 2,
            });
            return;
          }

          if (isLastPlayedRound && !seededConflictCreated && !involvesUser) {
            seededConflictCreated = true;
            const altAwayScore = awayScore + 1;
            const homeReporter =
              pair.homeClub.managerName ?? `Téc. ${pair.homeClub.abbreviation}`;
            const awayReporter =
              pair.awayClub.managerName ?? `Téc. ${pair.awayClub.abbreviation}`;

            const homeReport: MatchReportSubmission = {
              reportedByClubId: pair.homeClub.id,
              reportedByName: homeReporter,
              reportedAtIso: "2026-12-03T21:10:00.000Z",
              homeScore,
              awayScore,
              penaltiesHome: null,
              penaltiesAway: null,
              events,
              method: "manual",
              evidence: {
                screenshotName: `print_mandante_${pair.homeClub.abbreviation.toLowerCase()}_r${roundNum}.png`,
                note: "Conexão caiu aos 89' após o apito final; placar encerrado conforme print.",
              },
            };

            const altEventsResult = buildDeterministicEventsForMatch({
              seed: `${seed}:alt`,
              matchId: `${matchId}-alt`,
              homeClub: pair.homeClub,
              awayClub: pair.awayClub,
              homeScore,
              awayScore: altAwayScore,
              federationId,
            });

            const awayReport: MatchReportSubmission = {
              reportedByClubId: pair.awayClub.id,
              reportedByName: awayReporter,
              reportedAtIso: "2026-12-03T21:38:00.000Z",
              homeScore,
              awayScore: altAwayScore,
              penaltiesHome: null,
              penaltiesAway: null,
              events: altEventsResult.events,
              method: "ai_image",
              evidence: {
                screenshotName: `print_visitante_${pair.awayClub.abbreviation.toLowerCase()}_r${roundNum}.png`,
                note: "Marquei o gol aos 87' antes do disconnect do host. Segue print da tabela de gols do PES 6.",
              },
            };

            const discrepancies = computeReportDiscrepancies(
              homeReport,
              awayReport,
              pair.homeClub.name,
              pair.awayClub.name,
            );

            matches.push({
              id: matchId,
              federationId,
              competitionId: division.id,
              competitionKind: "league",
              competitionName: division.name,
              competitionAcronym: division.acronym,
              roundNumber: roundNum,
              roundId,
              roundLabel,
              roundShortLabel,
              stageLabel: roundLabel,
              legNumber: null,
              isKnockoutDecider: false,
              homeClub: pair.homeClub,
              awayClub: pair.awayClub,
              status: "conflict",
              homeScore: null,
              awayScore: null,
              penaltiesHome: null,
              penaltiesAway: null,
              outcomeKind: "normal",
              kickoffLabel: "Ontem • 21:00",
              deadlineLabel: "Em julgamento pela comissão",
              autoApprovalLabel: null,
              isDeadlineUrgent: true,
              isDeadlineExpired: false,
              schedule: {
                status: "agreed",
                proposedByClubId: pair.homeClub.id,
                dateLabel: "Ontem",
                timeLabel: "21:00",
                serverRoom: "PES6J Brasil • Sala Legacy #05",
                note: "",
              },
              primaryReport: homeReport,
              conflict: {
                id: `conf-${matchId}`,
                status: "open",
                openedAtIso: "2026-12-03T21:38:00.000Z",
                openedByClubId: pair.awayClub.id,
                openedByName: awayReporter,
                reason:
                  "Divergência de placar após queda de conexão nos minutos finais do 2º tempo.",
                homeReport,
                awayReport,
                discrepancies,
                resolution: null,
              },
              events,
              stats,
              motm: null,
              auditLog: [
                {
                  id: `${matchId}-a3`,
                  action: "conflict_opened",
                  actorName: awayReporter,
                  summary: `${awayReporter} (${pair.awayClub.abbreviation}) contestou a súmula informando ${homeScore}×${altAwayScore}.`,
                  timestampIso: "2026-12-03T21:38:00.000Z",
                },
                {
                  id: `${matchId}-a2`,
                  action: "report_submitted",
                  actorName: homeReporter,
                  summary: `${homeReporter} (${pair.homeClub.abbreviation}) enviou súmula inicial ${homeScore}×${awayScore}.`,
                  timestampIso: "2026-12-03T21:10:00.000Z",
                },
              ],
              version: 3,
            });
            return;
          }

          // Partida Confirmada
          const confirmedReporter =
            pair.homeClub.managerName ?? `Téc. ${pair.homeClub.abbreviation}`;
          const confirmedApprover =
            pair.awayClub.managerName ?? `Téc. ${pair.awayClub.abbreviation}`;

          matches.push({
            id: matchId,
            federationId,
            competitionId: division.id,
            competitionKind: "league",
            competitionName: division.name,
            competitionAcronym: division.acronym,
            roundNumber: roundNum,
            roundId,
            roundLabel,
            roundShortLabel,
            stageLabel: roundLabel,
            legNumber: null,
            isKnockoutDecider: false,
            homeClub: pair.homeClub,
            awayClub: pair.awayClub,
            status: "confirmed",
            homeScore,
            awayScore,
            penaltiesHome: null,
            penaltiesAway: null,
            outcomeKind: "normal",
            kickoffLabel: `${roundLabel} • Encerrado`,
            deadlineLabel: "Homologado",
            autoApprovalLabel: null,
            isDeadlineUrgent: false,
            isDeadlineExpired: false,
            schedule: {
              status: "agreed",
              proposedByClubId: pair.homeClub.id,
              dateLabel: roundLabel,
              timeLabel: "21:00",
              serverRoom: "PES6J Brasil • Sala Oficial",
              note: "",
            },
            primaryReport: {
              reportedByClubId: pair.homeClub.id,
              reportedByName: confirmedReporter,
              reportedAtIso: "2026-12-01T21:45:00.000Z",
              homeScore,
              awayScore,
              penaltiesHome: null,
              penaltiesAway: null,
              events,
              method: matchIdx % 3 === 0 ? "ai_image" : "manual",
              evidence: {
                screenshotName: `sumula_${pair.homeClub.abbreviation.toLowerCase()}_${pair.awayClub.abbreviation.toLowerCase()}_r${roundNum}.png`,
                note: "Súmula oficial homologada.",
              },
            },
            conflict: null,
            events,
            stats,
            motm,
            auditLog: [
              {
                id: `${matchId}-a2`,
                action: "report_confirmed",
                actorName: confirmedApprover,
                summary: `${confirmedApprover} (${pair.awayClub.abbreviation}) confirmou o placar oficial ${homeScore}×${awayScore}.`,
                timestampIso: "2026-12-01T22:02:00.000Z",
              },
              {
                id: `${matchId}-a1`,
                action: "report_submitted",
                actorName: confirmedReporter,
                summary: `${confirmedReporter} (${pair.homeClub.abbreviation}) enviou a súmula completa.`,
                timestampIso: "2026-12-01T21:45:00.000Z",
              },
            ],
            version: 2,
          });
          return;
        }

        // Partidas Agendadas (Rodada Atual ou Futuras)
        const isExpiredMock =
          isCurrentRound && !involvesUser && matchIdx === roundPairings.length - 1;
        const isUrgentMock =
          isCurrentRound && (involvesUser || matchIdx === 1 || isExpiredMock);

        const scheduleProposal: MatchScheduleProposal = involvesUser && isCurrentRound
          ? {
              status: "agreed",
              proposedByClubId: pair.homeClub.id,
              dateLabel: "Hoje",
              timeLabel: "21:00",
              serverRoom: "PES6J Brasil • Sala Legacy #04",
              note: "Combinado no Discord da federação. 10 min de tolerância.",
            }
          : isCurrentRound && matchIdx % 2 === 0
            ? {
                status: "proposed",
                proposedByClubId: pair.homeClub.id,
                dateLabel: "Amanhã",
                timeLabel: "20:30",
                serverRoom: "PES6J Brasil • Sala Legacy #07",
                note: "Disponível entre 20:30 e 22:30.",
              }
            : {
                status: "unscheduled",
                proposedByClubId: null,
                dateLabel: "",
                timeLabel: "",
                serverRoom: "",
                note: "",
              };

        matches.push({
          id: matchId,
          federationId,
          competitionId: division.id,
          competitionKind: "league",
          competitionName: division.name,
          competitionAcronym: division.acronym,
          roundNumber: roundNum,
          roundId,
          roundLabel,
          roundShortLabel,
          stageLabel: roundLabel,
          legNumber: null,
          isKnockoutDecider: false,
          homeClub: pair.homeClub,
          awayClub: pair.awayClub,
          status: "scheduled",
          homeScore: null,
          awayScore: null,
          penaltiesHome: null,
          penaltiesAway: null,
          outcomeKind: "normal",
          kickoffLabel:
            scheduleProposal.status !== "unscheduled"
              ? `${scheduleProposal.dateLabel} • ${scheduleProposal.timeLabel}`
              : isCurrentRound
                ? baseKickoff
                : `${roundLabel} • A agendar`,
          deadlineLabel: isExpiredMock
            ? "Prazo expirado • W.O. disponível"
            : isCurrentRound
              ? involvesUser
                ? "Prazo fecha em 18h"
                : matchIdx === 1
                  ? "Prazo fecha em 5h"
                  : "Prazo fecha em 2d"
              : `Abre após ${String(roundNum - 1).padStart(2, "0")}ª rodada`,
          autoApprovalLabel: null,
          isDeadlineUrgent: isUrgentMock,
          isDeadlineExpired: isExpiredMock,
          schedule: scheduleProposal,
          primaryReport: null,
          conflict: null,
          events: [],
          stats: null,
          motm: null,
          auditLog: [
            {
              id: `${matchId}-a1`,
              action: "match_scheduled",
              actorName: "Calendário Oficial",
              summary: `Partida gerada no calendário da ${roundLabel} (${division.name}).`,
              timestampIso: "2026-11-30T12:00:00.000Z",
            },
          ],
          version: 1,
        });
      });
    }
  }

  // 2. Jogos das Copas (sincronizados diretamente com cup-engine.ts!)
  for (const cup of cups) {
    const cupView = buildCupStandingsView({
      federationId,
      cup,
      allCups: cups,
      clubs,
      userClubId,
      isLiveDraftPending,
      includeRankings: false,
    });

    if (cupView.hasStarted) hasAnyPlayedMatch = true;

    cupView.rounds.forEach((round, roundIndex) => {
      const roundNumber = roundIndex + 1;
      const roundId = `${cup.id}-${round.id}`;

      round.ties.forEach((tie) => {
        if (!tie.homeClub || !tie.awayClub) return;

        tie.legs.forEach((leg) => {
          if (leg.status === "tbd") return;

          const legHomeClub =
            leg.homeClubId === tie.homeClub?.id
              ? tie.homeClub
              : leg.homeClubId === tie.awayClub?.id
                ? tie.awayClub
                : tie.homeClub;
          const legAwayClub =
            leg.awayClubId === tie.awayClub?.id
              ? tie.awayClub
              : leg.awayClubId === tie.homeClub?.id
                ? tie.homeClub
                : tie.awayClub;

          if (!legHomeClub || !legAwayClub) return;

          const matchId = `m-${federationId}-${cup.id}-${tie.id}-leg${leg.legNumber}`;
          const isFinished =
            leg.status === "finished" &&
            leg.homeScore !== null &&
            leg.awayScore !== null;
          const isDecider =
            tie.legs.length === 1 || leg.legNumber === 2;

          let events: MatchEvent[] = [];
          let stats: MatchTechnicalStats | null = null;
          let motm: MatchMotm | null = null;

          if (isFinished) {
            const generated = buildDeterministicEventsForMatch({
              seed: `cup:${matchId}`,
              matchId,
              homeClub: legHomeClub,
              awayClub: legAwayClub,
              homeScore: leg.homeScore!,
              awayScore: leg.awayScore!,
              federationId,
            });
            events = generated.events;
            stats = generated.stats;
            motm = generated.motm;
          }

          const hasPenalties =
            isFinished &&
            isDecider &&
            tie.penaltiesHome !== null &&
            tie.penaltiesAway !== null;

          // Em jogos de volta, o mando é invertido; mapeia pênaltis do confronto para o mandante/visitante desta perna
          const legIsOriginalOrder = legHomeClub.id === tie.homeClub?.id;
          const legPenaltiesHome = hasPenalties
            ? legIsOriginalOrder
              ? tie.penaltiesHome
              : tie.penaltiesAway
            : null;
          const legPenaltiesAway = hasPenalties
            ? legIsOriginalOrder
              ? tie.penaltiesAway
              : tie.penaltiesHome
            : null;

          const outcomeKind: MatchOutcomeKind = hasPenalties
            ? "penalties"
            : isFinished && isDecider && tie.decidedBy === "extra_time"
              ? "extra_time"
              : "normal";

          matches.push({
            id: matchId,
            federationId,
            competitionId: cup.id,
            competitionKind: "cup",
            competitionName: cup.name,
            competitionAcronym: cup.acronym,
            roundNumber,
            roundId,
            roundLabel: round.name,
            roundShortLabel: round.shortName,
            stageLabel: `${round.shortName} • ${leg.label}`,
            legNumber: leg.legNumber,
            isKnockoutDecider: isDecider,
            homeClub: legHomeClub,
            awayClub: legAwayClub,
            status: isFinished ? "confirmed" : "scheduled",
            homeScore: isFinished ? leg.homeScore : null,
            awayScore: isFinished ? leg.awayScore : null,
            penaltiesHome: legPenaltiesHome,
            penaltiesAway: legPenaltiesAway,
            outcomeKind,
            kickoffLabel: isFinished
              ? `${round.shortName} • Encerrado`
              : deriveKickoffLabelForMatch(
                  legHomeClub.name,
                  legAwayClub.name,
                  leg.legNumber,
                ),
            deadlineLabel: isFinished
              ? "Homologado"
              : "Prazo da fase fecha em 36h",
            autoApprovalLabel: null,
            isDeadlineUrgent:
              !isFinished &&
              (legHomeClub.id === userClubId || legAwayClub.id === userClubId),
            isDeadlineExpired: false,
            schedule: isFinished
              ? {
                  status: "agreed",
                  proposedByClubId: legHomeClub.id,
                  dateLabel: round.shortName,
                  timeLabel: "21:30",
                  serverRoom: "PES6J Brasil • Copa Oficial",
                  note: "",
                }
              : {
                  status: "unscheduled",
                  proposedByClubId: null,
                  dateLabel: "",
                  timeLabel: "",
                  serverRoom: "",
                  note: "",
                },
            primaryReport: isFinished
              ? {
                  reportedByClubId: legHomeClub.id,
                  reportedByName:
                    legHomeClub.managerName ?? `Téc. ${legHomeClub.abbreviation}`,
                  reportedAtIso: "2026-12-02T22:10:00.000Z",
                  homeScore: leg.homeScore!,
                  awayScore: leg.awayScore!,
                  penaltiesHome: legPenaltiesHome,
                  penaltiesAway: legPenaltiesAway,
                  events,
                  method: "manual",
                  evidence: {
                    screenshotName: `copa_${tie.tieCode.toLowerCase()}_j${leg.legNumber}.png`,
                    note: `Chave ${tie.tieCode} (${cup.name}).`,
                  },
                }
              : null,
            conflict: null,
            events,
            stats,
            motm,
            auditLog: [
              {
                id: `${matchId}-a1`,
                action: isFinished ? "report_confirmed" : "match_scheduled",
                actorName: "Coordenação de Copa",
                summary: isFinished
                  ? `${round.name} (${leg.label}) homologada: ${legHomeClub.abbreviation} ${leg.homeScore}×${leg.awayScore} ${legAwayClub.abbreviation}.`
                  : `Confronto ${tie.tieCode} (${leg.label}) definido na chave da ${cup.name}.`,
                timestampIso: "2026-12-02T22:10:00.000Z",
              },
            ],
            version: isFinished ? 2 : 1,
          });
        });
      });
    });
  }

  return {
    matches,
    policy,
    hasSeasonStarted: hasAnyPlayedMatch,
    isDraftLocked: false,
    currentLeagueRoundByDivisionId,
  };
}

export function canActorManageMatch(
  match: MatchFixture,
  actor: MatchActionActor,
): boolean {
  if (actor.role !== "member") return true;
  if (!actor.clubId) return false;
  return (
    match.homeClub.id === actor.clubId || match.awayClub.id === actor.clubId
  );
}

export function canActorResolveConflict(
  policy: FederationMatchPolicy,
  role: UserFederationRole,
): boolean {
  if (role === "owner" || role === "admin") return true;
  if (role === "commissioner") {
    return policy.conflictResolver === "admin_or_commissioner";
  }
  return false;
}

export function canActorConfirmPendingReport(
  match: MatchFixture,
  actor: MatchActionActor,
): boolean {
  if (match.status !== "pending_approval") return false;
  if (actor.role !== "member") return true;
  if (!actor.clubId) return false;
  const isParticipant =
    match.homeClub.id === actor.clubId || match.awayClub.id === actor.clubId;
  if (!isParticipant) return false;
  return match.primaryReport?.reportedByClubId !== actor.clubId;
}

export function isPendingReportSentByActorClub(
  match: MatchFixture,
  actor: MatchActionActor,
): boolean {
  return (
    match.status === "pending_approval" &&
    actor.clubId !== null &&
    match.primaryReport?.reportedByClubId === actor.clubId
  );
}

export function canActorContestPendingReport(
  match: MatchFixture,
  actor: MatchActionActor,
): boolean {
  if (match.status !== "pending_approval") return false;
  if (isPendingReportSentByActorClub(match, actor)) return false;
  return canActorConfirmPendingReport(match, actor);
}

function resolveHomeAndAwayReports(
  match: MatchFixture,
  primary: MatchReportSubmission,
  counter: MatchReportSubmission,
): { homeReport: MatchReportSubmission; awayReport: MatchReportSubmission } {
  if (primary.reportedByClubId === match.homeClub.id) {
    return { homeReport: primary, awayReport: counter };
  }
  if (primary.reportedByClubId === match.awayClub.id) {
    return { homeReport: counter, awayReport: primary };
  }
  if (counter.reportedByClubId === match.homeClub.id) {
    return { homeReport: counter, awayReport: primary };
  }
  if (counter.reportedByClubId === match.awayClub.id) {
    return { homeReport: primary, awayReport: counter };
  }
  return { homeReport: primary, awayReport: counter };
}

export function validateMatchReportSubmission(params: {
  match: MatchFixture;
  submission: MatchReportSubmission;
  policy: FederationMatchPolicy;
  actorRole: UserFederationRole;
}): MatchValidationIssue[] {
  const { match, submission, policy, actorRole } = params;
  const issues: MatchValidationIssue[] = [];

  if (
    !Number.isInteger(submission.homeScore) ||
    !Number.isInteger(submission.awayScore) ||
    submission.homeScore < 0 ||
    submission.awayScore < 0 ||
    submission.homeScore > 30 ||
    submission.awayScore > 30
  ) {
    issues.push({
      code: "INVALID_SCORE",
      message: "Informe placares inteiros válidos entre 0 e 30.",
    });
  }

  // Validação de pênaltis em jogos eliminatórios decisivos
  if (submission.penaltiesHome !== null || submission.penaltiesAway !== null) {
    const pHome = submission.penaltiesHome;
    const pAway = submission.penaltiesAway;
    if (
      pHome === null ||
      pAway === null ||
      !Number.isInteger(pHome) ||
      !Number.isInteger(pAway) ||
      pHome < 0 ||
      pAway < 0 ||
      pHome === pAway
    ) {
      issues.push({
        code: "PENALTIES_INVALID",
        message:
          "Na disputa por pênaltis, informe placares válidos e com um vencedor definido.",
      });
    }
  } else if (
    match.isKnockoutDecider &&
    match.legNumber === 1 &&
    submission.homeScore === submission.awayScore
  ) {
    issues.push({
      code: "PENALTIES_REQUIRED_FOR_TIE",
      message:
        "Jogo único eliminatório empatado exige o placar da disputa por pênaltis.",
    });
  }

  // Em súmula com gols ou completa, soma de gols (incluindo gols contra) deve bater com o placar
  if (
    !submission.isWalkoverRequest &&
    policy.resultDetailLevel !== "score_only"
  ) {
    let countedHomeGoals = 0;
    let countedAwayGoals = 0;

    for (const ev of submission.events) {
      if (ev.type === "goal") {
        if (ev.clubId === match.homeClub.id) countedHomeGoals += 1;
        if (ev.clubId === match.awayClub.id) countedAwayGoals += 1;
      } else if (ev.type === "own_goal") {
        // Gol contra soma para o adversário
        if (ev.clubId === match.homeClub.id) countedAwayGoals += 1;
        if (ev.clubId === match.awayClub.id) countedHomeGoals += 1;
      }
    }

    if (
      countedHomeGoals !== submission.homeScore ||
      countedAwayGoals !== submission.awayScore
    ) {
      issues.push({
        code: "GOAL_COUNT_MISMATCH",
        message: `Os gols lançados na súmula (${countedHomeGoals}×${countedAwayGoals}) devem corresponder exatamente ao placar informado (${submission.homeScore}×${submission.awayScore}).`,
      });
    }
  }

  if (
    policy.requireScoreScreenshot &&
    actorRole === "member" &&
    !submission.evidence.screenshotName
  ) {
    issues.push({
      code: "SCREENSHOT_REQUIRED",
      message:
        "Esta federação exige o print da tela final do PES 6 para enviar a súmula.",
    });
  }

  return issues;
}

export function submitMatchReport(params: {
  match: MatchFixture;
  submission: MatchReportSubmission;
  policy: FederationMatchPolicy;
  actor: MatchActionActor;
  nowIso: string;
  homologateDirectly?: boolean;
}): MatchActionResult {
  const {
    match,
    submission,
    policy,
    actor,
    nowIso,
    homologateDirectly = false,
  } = params;

  if (!canActorManageMatch(match, actor)) {
    return {
      ok: false,
      code: "FORBIDDEN_ROLE",
      message: "Apenas os técnicos participantes ou a comissão podem registrar esta partida.",
    };
  }

  if (match.status !== "scheduled" && match.status !== "pending_approval") {
    return {
      ok: false,
      code: "INVALID_STATUS_TRANSITION",
      message: "Esta partida não está aberta para novo envio de súmula.",
    };
  }

  const issues = validateMatchReportSubmission({
    match,
    submission,
    policy,
    actorRole: actor.role,
  });
  if (issues.length > 0) {
    return {
      ok: false,
      code: issues[0]!.code,
      message: issues[0]!.message,
    };
  }

  // Se já existe um relato pendente do adversário:
  if (
    match.status === "pending_approval" &&
    match.primaryReport &&
    match.primaryReport.reportedByClubId !== submission.reportedByClubId
  ) {
    const existing = match.primaryReport;
    const sameScore =
      existing.homeScore === submission.homeScore &&
      existing.awayScore === submission.awayScore &&
      existing.penaltiesHome === submission.penaltiesHome &&
      existing.penaltiesAway === submission.penaltiesAway;

    const { homeReport, awayReport } = resolveHomeAndAwayReports(
      match,
      existing,
      submission,
    );
    const discrepancies = computeReportDiscrepancies(
      homeReport,
      awayReport,
      match.homeClub.name,
      match.awayClub.name,
    );

    const exactMatch =
      sameScore &&
      discrepancies.length === 1 &&
      discrepancies[0]!.includes("observações");

    if (policy.autoConfirmMatchingScore && exactMatch) {
      return confirmPendingMatchReport({
        match,
        actor,
        nowIso,
      });
    }

    return openMatchConflict({
      match,
      counterReport: submission,
      reason:
        submission.evidence.note.trim() ||
        "Relato divergente enviado pelo adversário na conferência da súmula.",
      actor,
      nowIso,
    });
  }

  const isStaffDirectConfirm = actor.role !== "member" && homologateDirectly;
  const shouldConfirmImmediately = isStaffDirectConfirm;

  const hasPenalties =
    submission.penaltiesHome !== null && submission.penaltiesAway !== null;
  const outcomeKind: MatchOutcomeKind = hasPenalties ? "penalties" : "normal";

  const sortedEvents = [...submission.events].sort(
    (a, b) => a.minute - b.minute,
  );

  const auditEntry: MatchAuditEntry = {
    id: `${match.id}-audit-${match.version + 1}`,
    action: shouldConfirmImmediately ? "report_confirmed" : "report_submitted",
    actorName: actor.displayName,
    summary: shouldConfirmImmediately
      ? `${actor.displayName} homologou diretamente ${match.homeClub.abbreviation} ${submission.homeScore}×${submission.awayScore} ${match.awayClub.abbreviation} (${REGISTRATION_METHOD_LABELS[submission.method]}).`
      : `${actor.displayName} enviou súmula ${match.homeClub.abbreviation} ${submission.homeScore}×${submission.awayScore} ${match.awayClub.abbreviation} (${REGISTRATION_METHOD_LABELS[submission.method]}).`,
    timestampIso: nowIso,
  };

  const nextMatch: MatchFixture = {
    ...match,
    status: shouldConfirmImmediately ? "confirmed" : "pending_approval",
    homeScore: submission.homeScore,
    awayScore: submission.awayScore,
    penaltiesHome: submission.penaltiesHome,
    penaltiesAway: submission.penaltiesAway,
    outcomeKind,
    deadlineLabel: shouldConfirmImmediately
      ? "Homologado"
      : policy.approvalMode === "auto_timed"
        ? `Auto-aprovação em ${policy.autoApprovalHours}h`
        : "Aguardando revisão do admin",
    autoApprovalLabel:
      !shouldConfirmImmediately && policy.approvalMode === "auto_timed"
        ? `Auto-aprova em ${policy.autoApprovalHours}h sem contestação`
        : null,
    isDeadlineUrgent: !shouldConfirmImmediately,
    isDeadlineExpired: false,
    primaryReport: {
      ...submission,
      events: sortedEvents,
      reportedAtIso: nowIso,
    },
    events: sortedEvents,
    auditLog: [auditEntry, ...match.auditLog],
    version: match.version + 1,
  };

  return {
    ok: true,
    match: nextMatch,
    message: shouldConfirmImmediately
      ? `Resultado ${match.homeClub.abbreviation} ${submission.homeScore}×${submission.awayScore} ${match.awayClub.abbreviation} homologado oficialmente.`
      : `Súmula enviada! Aguardando confirmação do adversário ou auto-aprovação (${policy.autoApprovalHours}h).`,
  };
}

export function confirmPendingMatchReport(params: {
  match: MatchFixture;
  actor: MatchActionActor;
  nowIso: string;
}): MatchActionResult {
  const { match, actor, nowIso } = params;

  if (!canActorConfirmPendingReport(match, actor)) {
    return {
      ok: false,
      code: "FORBIDDEN_ROLE",
      message:
        "Apenas o adversário ou um membro da comissão pode confirmar esta súmula.",
    };
  }

  const report = match.primaryReport;
  if (!report) {
    return {
      ok: false,
      code: "INVALID_STATUS_TRANSITION",
      message: "Não há súmula pendente para confirmar nesta partida.",
    };
  }

  const auditEntry: MatchAuditEntry = {
    id: `${match.id}-audit-${match.version + 1}`,
    action: "report_confirmed",
    actorName: actor.displayName,
    summary: `${actor.displayName} confirmou e homologou o resultado ${match.homeClub.abbreviation} ${report.homeScore}×${report.awayScore} ${match.awayClub.abbreviation}.`,
    timestampIso: nowIso,
  };

  const nextMatch: MatchFixture = {
    ...match,
    status: "confirmed",
    homeScore: report.homeScore,
    awayScore: report.awayScore,
    penaltiesHome: report.penaltiesHome,
    penaltiesAway: report.penaltiesAway,
    outcomeKind: report.isWalkoverRequest
      ? report.walkoverWinnerSide === "home"
        ? "wo_home"
        : "wo_away"
      : report.penaltiesHome !== null
        ? "penalties"
        : "normal",
    deadlineLabel: "Homologado",
    autoApprovalLabel: null,
    isDeadlineUrgent: false,
    isDeadlineExpired: false,
    auditLog: [auditEntry, ...match.auditLog],
    version: match.version + 1,
  };

  return {
    ok: true,
    match: nextMatch,
    message: `Partida ${match.homeClub.abbreviation} ${report.homeScore}×${report.awayScore} ${match.awayClub.abbreviation} confirmada com sucesso!`,
  };
}

export function openMatchConflict(params: {
  match: MatchFixture;
  counterReport: MatchReportSubmission;
  reason: string;
  actor: MatchActionActor;
  nowIso: string;
}): MatchActionResult {
  const { match, counterReport, reason, actor, nowIso } = params;

  if (!canActorManageMatch(match, actor)) {
    return {
      ok: false,
      code: "FORBIDDEN_ROLE",
      message: "Você não tem permissão para contestar esta partida.",
    };
  }

  if (match.status !== "pending_approval" || !match.primaryReport) {
    return {
      ok: false,
      code: "INVALID_STATUS_TRANSITION",
      message: "Só é possível abrir conflito sobre uma súmula pendente.",
    };
  }

  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    return {
      ok: false,
      code: "JUSTIFICATION_REQUIRED",
      message: "Explique o motivo da contestação para orientar a comissão.",
    };
  }

  const primary = match.primaryReport;
  const stampedCounterReport: MatchReportSubmission = {
    ...counterReport,
    reportedAtIso: nowIso,
    events: [...counterReport.events].sort((a, b) => a.minute - b.minute),
  };
  const { homeReport, awayReport } = resolveHomeAndAwayReports(
    match,
    primary,
    stampedCounterReport,
  );

  const discrepancies = computeReportDiscrepancies(
    homeReport,
    awayReport,
    match.homeClub.name,
    match.awayClub.name,
  );

  const conflict: MatchConflictRecord = {
    id: `conf-${match.id}-v${match.version + 1}`,
    status: "open",
    openedAtIso: nowIso,
    openedByClubId: actor.clubId,
    openedByName: actor.displayName,
    reason: trimmedReason,
    homeReport,
    awayReport,
    discrepancies,
    resolution: null,
  };

  const auditEntry: MatchAuditEntry = {
    id: `${match.id}-audit-${match.version + 1}`,
    action: "conflict_opened",
    actorName: actor.displayName,
    summary: `${actor.displayName} contestou a súmula enviando ${match.homeClub.abbreviation} ${counterReport.homeScore}×${counterReport.awayScore} ${match.awayClub.abbreviation}. Conflito encaminhado à comissão.`,
    timestampIso: nowIso,
  };

  return {
    ok: true,
    match: {
      ...match,
      status: "conflict",
      homeScore: null,
      awayScore: null,
      deadlineLabel: "Em julgamento pela comissão",
      autoApprovalLabel: null,
      isDeadlineUrgent: true,
      conflict,
      auditLog: [auditEntry, ...match.auditLog],
      version: match.version + 1,
    },
    message:
      "Contestação registrada! O confronto foi enviado para a sala de Conflitos & Arbitragem.",
  };
}

export function resolveMatchConflict(params: {
  match: MatchFixture;
  policy: FederationMatchPolicy;
  verdict: ConflictVerdict;
  customHomeScore?: number;
  customAwayScore?: number;
  justification: string;
  actor: MatchActionActor;
  nowIso: string;
}): MatchActionResult {
  const {
    match,
    policy,
    verdict,
    customHomeScore,
    customAwayScore,
    justification,
    actor,
    nowIso,
  } = params;

  if (!canActorResolveConflict(policy, actor.role)) {
    return {
      ok: false,
      code: "FORBIDDEN_ROLE",
      message:
        "Apenas organizadores, administradores ou comissários autorizados podem julgar conflitos.",
    };
  }

  if (match.status !== "conflict" || !match.conflict) {
    return {
      ok: false,
      code: "INVALID_STATUS_TRANSITION",
      message: "Esta partida não possui conflito aberto para julgamento.",
    };
  }

  const cleanJustification = justification.trim();
  if (cleanJustification.length < 8) {
    return {
      ok: false,
      code: "JUSTIFICATION_REQUIRED",
      message:
        "Informe uma justificativa oficial da comissão (mínimo 8 caracteres) para registro em auditoria.",
    };
  }

  let officialHomeScore = 0;
  let officialAwayScore = 0;
  let officialEvents: MatchEvent[] = [];
  let officialPenaltiesHome: number | null = null;
  let officialPenaltiesAway: number | null = null;
  let outcomeKind: MatchOutcomeKind = "normal";

  switch (verdict) {
    case "accept_home": {
      const rep = match.conflict.homeReport;
      officialHomeScore = rep.homeScore;
      officialAwayScore = rep.awayScore;
      officialEvents = rep.events;
      officialPenaltiesHome = rep.penaltiesHome;
      officialPenaltiesAway = rep.penaltiesAway;
      outcomeKind = rep.penaltiesHome !== null ? "penalties" : "normal";
      break;
    }
    case "accept_away": {
      const rep = match.conflict.awayReport;
      officialHomeScore = rep.homeScore;
      officialAwayScore = rep.awayScore;
      officialEvents = rep.events;
      officialPenaltiesHome = rep.penaltiesHome;
      officialPenaltiesAway = rep.penaltiesAway;
      outcomeKind = rep.penaltiesHome !== null ? "penalties" : "normal";
      break;
    }
    case "custom_score": {
      if (
        customHomeScore === undefined ||
        customAwayScore === undefined ||
        !Number.isInteger(customHomeScore) ||
        !Number.isInteger(customAwayScore) ||
        customHomeScore < 0 ||
        customAwayScore < 0 ||
        customHomeScore > 30 ||
        customAwayScore > 30
      ) {
        return {
          ok: false,
          code: "INVALID_SCORE",
          message: "Informe um placar oficial válido para arbitrar o confronto.",
        };
      }
      officialHomeScore = customHomeScore;
      officialAwayScore = customAwayScore;
      officialEvents = [];
      outcomeKind = "normal";
      break;
    }
    case "wo_home": {
      officialHomeScore = policy.woDefaultWinnerGoals;
      officialAwayScore = 0;
      officialEvents = [];
      outcomeKind = "wo_home";
      break;
    }
    case "wo_away": {
      officialHomeScore = 0;
      officialAwayScore = policy.woDefaultWinnerGoals;
      officialEvents = [];
      outcomeKind = "wo_away";
      break;
    }
    case "wo_double": {
      officialHomeScore = 0;
      officialAwayScore = 0;
      officialEvents = [];
      outcomeKind = "wo_double";
      break;
    }
  }

  const resolvedConflict: MatchConflictRecord = {
    ...match.conflict,
    status: "resolved",
    resolution: {
      verdict,
      officialHomeScore,
      officialAwayScore,
      outcomeKind,
      resolvedBy: actor.displayName,
      resolvedAtIso: nowIso,
      justification: cleanJustification,
    },
  };

  const auditEntry: MatchAuditEntry = {
    id: `${match.id}-audit-${match.version + 1}`,
    action: "conflict_resolved",
    actorName: actor.displayName,
    summary: `Arbitragem encerrada por ${actor.displayName}: placar oficial ${match.homeClub.abbreviation} ${officialHomeScore}×${officialAwayScore} ${match.awayClub.abbreviation} (${MATCH_OUTCOME_LABELS[outcomeKind]}). Motivo: ${cleanJustification}`,
    timestampIso: nowIso,
  };

  return {
    ok: true,
    match: {
      ...match,
      status: "confirmed",
      homeScore: officialHomeScore,
      awayScore: officialAwayScore,
      penaltiesHome: officialPenaltiesHome,
      penaltiesAway: officialPenaltiesAway,
      outcomeKind,
      events: officialEvents,
      deadlineLabel: "Arbitrado e homologado",
      autoApprovalLabel: null,
      isDeadlineUrgent: false,
      isDeadlineExpired: false,
      conflict: resolvedConflict,
      auditLog: [auditEntry, ...match.auditLog],
      version: match.version + 1,
    },
    message: `Conflito resolvido! Placar oficial homologado em ${match.homeClub.abbreviation} ${officialHomeScore}×${officialAwayScore} ${match.awayClub.abbreviation}.`,
  };
}

export function applyOrRequestWalkover(params: {
  match: MatchFixture;
  winnerSide: "home" | "away" | "double";
  reason: string;
  screenshotName: string | null;
  policy: FederationMatchPolicy;
  actor: MatchActionActor;
  nowIso: string;
}): MatchActionResult {
  const {
    match,
    winnerSide,
    reason,
    screenshotName,
    policy,
    actor,
    nowIso,
  } = params;

  if (!canActorManageMatch(match, actor)) {
    return {
      ok: false,
      code: "FORBIDDEN_ROLE",
      message: "Você não tem permissão para solicitar ou aplicar W.O. neste jogo.",
    };
  }

  if (match.status !== "scheduled") {
    return {
      ok: false,
      code: "INVALID_STATUS_TRANSITION",
      message: "W.O. só pode ser aplicado em jogos ainda não encerrados.",
    };
  }

  const cleanReason = reason.trim();
  if (cleanReason.length < 6) {
    return {
      ok: false,
      code: "JUSTIFICATION_REQUIRED",
      message:
        "Informe o motivo do W.O. (ex.: ausência do adversário após 15 min na sala).",
    };
  }

  const isStaff = actor.role !== "member";
  if (winnerSide === "double" && !isStaff) {
    return {
      ok: false,
      code: "FORBIDDEN_ROLE",
      message: "Somente a administração pode aplicar W.O. duplo.",
    };
  }

  const homeScore = winnerSide === "home" ? policy.woDefaultWinnerGoals : 0;
  const awayScore = winnerSide === "away" ? policy.woDefaultWinnerGoals : 0;
  const outcomeKind: MatchOutcomeKind =
    winnerSide === "home"
      ? "wo_home"
      : winnerSide === "away"
        ? "wo_away"
        : "wo_double";

  // Regra oficial: W.O. nunca gera gols individuais nem clean sheet
  const report: MatchReportSubmission = {
    reportedByClubId: actor.clubId,
    reportedByName: actor.displayName,
    reportedAtIso: nowIso,
    homeScore,
    awayScore,
    penaltiesHome: null,
    penaltiesAway: null,
    events: [],
    method: "manual",
    evidence: {
      screenshotName,
      note: cleanReason,
    },
    isWalkoverRequest: true,
    walkoverWinnerSide: winnerSide === "double" ? null : winnerSide,
  };

  if (isStaff) {
    const auditEntry: MatchAuditEntry = {
      id: `${match.id}-audit-${match.version + 1}`,
      action: "wo_applied",
      actorName: actor.displayName,
      summary: `${actor.displayName} aplicou ${MATCH_OUTCOME_LABELS[outcomeKind]} (${homeScore}×${awayScore}). Motivo: ${cleanReason}`,
      timestampIso: nowIso,
    };

    return {
      ok: true,
      match: {
        ...match,
        status: "confirmed",
        homeScore,
        awayScore,
        penaltiesHome: null,
        penaltiesAway: null,
        outcomeKind,
        events: [],
        motm: null,
        stats: null,
        deadlineLabel: "Encerrado por W.O.",
        autoApprovalLabel: null,
        isDeadlineUrgent: false,
        isDeadlineExpired: false,
        primaryReport: report,
        auditLog: [auditEntry, ...match.auditLog],
        version: match.version + 1,
      },
      message: `${MATCH_OUTCOME_LABELS[outcomeKind]} aplicado oficialmente (${homeScore}×${awayScore}).`,
    };
  }

  // Técnico solicita W.O. unilateral → entra em pending_approval
  const auditEntry: MatchAuditEntry = {
    id: `${match.id}-audit-${match.version + 1}`,
    action: "wo_requested",
    actorName: actor.displayName,
    summary: `${actor.displayName} solicitou W.O. unilateral (${homeScore}×${awayScore}). Motivo: ${cleanReason}`,
    timestampIso: nowIso,
  };

  return {
    ok: true,
    match: {
      ...match,
      status: "pending_approval",
      homeScore,
      awayScore,
      penaltiesHome: null,
      penaltiesAway: null,
      outcomeKind,
      events: [],
      deadlineLabel: `W.O. em análise (${policy.autoApprovalHours}h)`,
      autoApprovalLabel: `Homologa W.O. em ${policy.autoApprovalHours}h sem contestação`,
      isDeadlineUrgent: true,
      primaryReport: report,
      auditLog: [auditEntry, ...match.auditLog],
      version: match.version + 1,
    },
    message:
      "Solicitação de W.O. enviada! O adversário e a comissão foram notificados.",
  };
}

export function proposeOrConfirmMatchSchedule(params: {
  match: MatchFixture;
  dateLabel: string;
  timeLabel: string;
  serverRoom: string;
  note: string;
  confirmDirectly?: boolean;
  actor: MatchActionActor;
  nowIso: string;
}): MatchActionResult {
  const {
    match,
    dateLabel,
    timeLabel,
    serverRoom,
    note,
    confirmDirectly = false,
    actor,
    nowIso,
  } = params;

  if (!canActorManageMatch(match, actor)) {
    return {
      ok: false,
      code: "FORBIDDEN_ROLE",
      message: "Apenas os técnicos participantes ou a comissão podem agendar este jogo.",
    };
  }

  if (match.status !== "scheduled") {
    return {
      ok: false,
      code: "INVALID_STATUS_TRANSITION",
      message: "Só é possível alterar o agendamento de partidas ainda não jogadas.",
    };
  }

  const cleanDate = dateLabel.trim();
  const cleanTime = timeLabel.trim();
  const cleanRoom = serverRoom.trim() || "PES6J Brasil • Sala Oficial";

  if (!cleanDate || !cleanTime) {
    return {
      ok: false,
      code: "SCHEDULE_FIELDS_REQUIRED",
      message: "Informe o dia e o horário desejados para a partida.",
    };
  }

  const isAgreeingExistingProposal =
    confirmDirectly ||
    actor.role !== "member" ||
    (match.schedule.status === "proposed" &&
      match.schedule.proposedByClubId !== actor.clubId &&
      match.schedule.dateLabel === cleanDate &&
      match.schedule.timeLabel === cleanTime);

  const nextStatus: MatchScheduleStatus = isAgreeingExistingProposal
    ? "agreed"
    : "proposed";

  const auditEntry: MatchAuditEntry = {
    id: `${match.id}-audit-${match.version + 1}`,
    action: "schedule_updated",
    actorName: actor.displayName,
    summary:
      nextStatus === "agreed"
        ? `${actor.displayName} confirmou o horário da partida para ${cleanDate} às ${cleanTime} (${cleanRoom}).`
        : `${actor.displayName} propôs jogar em ${cleanDate} às ${cleanTime} (${cleanRoom}).`,
    timestampIso: nowIso,
  };

  return {
    ok: true,
    match: {
      ...match,
      kickoffLabel: `${cleanDate} • ${cleanTime}`,
      schedule: {
        status: nextStatus,
        proposedByClubId: actor.clubId,
        dateLabel: cleanDate,
        timeLabel: cleanTime,
        serverRoom: cleanRoom,
        note: note.trim(),
      },
      auditLog: [auditEntry, ...match.auditLog],
      version: match.version + 1,
    },
    message:
      nextStatus === "agreed"
        ? `Horário confirmado: ${cleanDate} às ${cleanTime}!`
        : `Proposta de horário enviada ao adversário (${cleanDate} • ${cleanTime}).`,
  };
}

export interface ParsedQuickMatchDraft {
  homeScore: number | null;
  awayScore: number | null;
  events: MatchEvent[];
  warnings: string[];
}

function normalizeToken(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Parser determinístico de texto livre (WhatsApp / Discord) para o fluxo `ai_text`.
 * Extrai placar (`2x1`, `2-1`, `2:1`), gols, assistências, cartões e minutos
 * comparando com os elencos dos clubes da partida.
 */
export function parseQuickMatchText(params: {
  rawText: string;
  match: MatchFixture;
  homePlayers: readonly MatchRosterPlayer[];
  awayPlayers: readonly MatchRosterPlayer[];
}): ParsedQuickMatchDraft {
  const { rawText, match, homePlayers, awayPlayers } = params;
  const warnings: string[] = [];
  const events: MatchEvent[] = [];

  const text = rawText.trim();
  if (!text) {
    return {
      homeScore: null,
      awayScore: null,
      events: [],
      warnings: ["Cole ou digite o resumo da partida para fazer a leitura."],
    };
  }

  // 1. Extrai primeiro placar no formato `2x1`, `2 x 1`, `2-1`, `2:1`
  const scoreRegex = /(\d{1,2})\s*[xX×:\-–]\s*(\d{1,2})/;
  const scoreMatch = scoreRegex.exec(text);
  let homeScore: number | null = null;
  let awayScore: number | null = null;

  if (scoreMatch) {
    const firstNum = Number.parseInt(scoreMatch[1]!, 10);
    const secondNum = Number.parseInt(scoreMatch[2]!, 10);

    // Verifica se o visitante foi mencionado antes do mandante na linha do placar
    const beforeScore = normalizeToken(text.slice(0, scoreMatch.index));
    const homePos = Math.max(
      beforeScore.lastIndexOf(normalizeToken(match.homeClub.name)),
      beforeScore.lastIndexOf(normalizeToken(match.homeClub.abbreviation)),
    );
    const awayPos = Math.max(
      beforeScore.lastIndexOf(normalizeToken(match.awayClub.name)),
      beforeScore.lastIndexOf(normalizeToken(match.awayClub.abbreviation)),
    );

    if (awayPos > homePos && homePos === -1) {
      homeScore = secondNum;
      awayScore = firstNum;
    } else {
      homeScore = firstNum;
      awayScore = secondNum;
    }
  } else {
    warnings.push(
      "Não foi possível identificar o placar (use formato como 2x1 ou 2-1).",
    );
  }

  // 2. Mapeia atletas dos dois elencos por nome completo ou último sobrenome
  const indexedPlayers = [
    ...homePlayers.map((p) => ({ clubId: match.homeClub.id, player: p })),
    ...awayPlayers.map((p) => ({ clubId: match.awayClub.id, player: p })),
  ];

  // Divide em segmentos por quebra de linha, ponto e vírgula, barra vertical ou vírgula
  const segments = text
    .split(/[\n;|,]+/)
    .map((seg) => seg.trim())
    .filter(Boolean);

  let mode: "goal" | "yellow" | "red" = "goal";
  let eventSeq = 1;

  for (const segment of segments) {
    const normSeg = normalizeToken(segment);
    if (
      normSeg.includes("vermelho") ||
      normSeg.includes("expuls") ||
      /\bcv\b/.test(normSeg)
    ) {
      mode = "red";
    } else if (normSeg.includes("amarelo") || /\bca\b/.test(normSeg)) {
      mode = "yellow";
    } else if (normSeg.includes("gol")) {
      mode = "goal";
    }

    // Extrai assistência explícita entre parênteses: "(assist Del Piero)" ou "(ass. Zidane)"
    const assistMatch = /\((?:assist\.?|ass\.?|passe)\s+([^)]+)\)/i.exec(
      segment,
    );
    const cleanedSegment = assistMatch
      ? segment.replace(assistMatch[0], " ")
      : segment;
    const normClean = normalizeToken(cleanedSegment);

    const matchedEntry = indexedPlayers.find(({ player }) => {
      const fullNorm = normalizeToken(player.name);
      const lastWord = fullNorm.split(/\s+/).pop() ?? fullNorm;
      return (
        normClean.includes(fullNorm) ||
        (lastWord.length >= 4 && normClean.includes(lastWord))
      );
    });

    if (!matchedEntry) continue;

    // Extrai todos os minutos mencionados no segmento (ex: "23' 68' 105'" => gols no tempo normal ou prorrogação)
    const minutesMatches = Array.from(cleanedSegment.matchAll(/(\d{1,3})\s*'/g))
      .map((m) => Number.parseInt(m[1]!, 10))
      .filter((min) => min >= 1 && min <= 120);

    const multiplierMatch = /(\d)x\b/i.exec(cleanedSegment);
    const repeatCount =
      minutesMatches.length > 0
        ? minutesMatches.length
        : multiplierMatch
          ? Math.min(5, Number.parseInt(multiplierMatch[1]!, 10))
          : 1;

    let assisterName: string | undefined;
    if (assistMatch?.[1] && mode === "goal") {
      const normAssist = normalizeToken(assistMatch[1]);
      const matchedAssist = indexedPlayers.find(
        ({ clubId, player }) =>
          clubId === matchedEntry.clubId &&
          player.id !== matchedEntry.player.id &&
          (normAssist.includes(normalizeToken(player.name)) ||
            normalizeToken(player.name).includes(normAssist)),
      );
      assisterName = matchedAssist?.player.name ?? assistMatch[1].trim();
    }

    const isPenalty =
      normClean.includes("(p)") || normClean.includes("penalt");
    const isFreeKick =
      normClean.includes("(f)") || normClean.includes("falta");

    for (let i = 0; i < repeatCount; i += 1) {
      const minute = minutesMatches[i] ?? Math.min(89, 15 + eventSeq * 12);
      events.push({
        id: `parsed-ev-${eventSeq}`,
        clubId: matchedEntry.clubId,
        playerName: matchedEntry.player.name,
        playerPosition: matchedEntry.player.position,
        type: mode,
        minute,
        relatedPlayerName: mode === "goal" ? assisterName : undefined,
        goalStyle:
          mode === "goal"
            ? isPenalty
              ? "penalty"
              : isFreeKick
                ? "free_kick"
                : "normal"
            : undefined,
      });
      eventSeq += 1;
    }
  }

  if (homeScore !== null && awayScore !== null) {
    const parsedHomeGoals = events.filter(
      (ev) => ev.type === "goal" && ev.clubId === match.homeClub.id,
    ).length;
    const parsedAwayGoals = events.filter(
      (ev) => ev.type === "goal" && ev.clubId === match.awayClub.id,
    ).length;

    if (parsedHomeGoals !== homeScore || parsedAwayGoals !== awayScore) {
      warnings.push(
        `Autores reconhecidos (${parsedHomeGoals}×${parsedAwayGoals}) diferem do placar (${homeScore}×${awayScore}). Revise na aba Manual antes de confirmar.`,
      );
    }
  }

  return {
    homeScore,
    awayScore,
    events,
    warnings,
  };
}

export function getAvailableRoundsForMatches(params: {
  matches: readonly MatchFixture[];
  competitionId: string | "all";
  currentLeagueRoundByDivisionId: Record<string, number>;
}): MatchRoundGroup[] {
  const { matches, competitionId, currentLeagueRoundByDivisionId } = params;

  const filtered =
    competitionId === "all"
      ? matches
      : matches.filter((m) => m.competitionId === competitionId);

  const grouped = new Map<
    string,
    {
      roundId: string;
      roundNumber: number;
      label: string;
      shortLabel: string;
      competitionId: string;
      competitionKind: "league" | "cup";
      confirmedCount: number;
      pendingCount: number;
      conflictCount: number;
      expiredCount: number;
      urgentDeadlineLabel: string | null;
      scheduledDeadlineLabel: string | null;
      totalCount: number;
    }
  >();

  for (const match of filtered) {
    const key =
      competitionId === "all"
        ? `${match.competitionId}:${match.roundId}`
        : match.roundId;
    const existing = grouped.get(key);
    const label =
      competitionId === "all"
        ? `${match.competitionAcronym} • ${match.roundLabel}`
        : match.roundLabel;
    const shortLabel = match.roundShortLabel;

    if (existing) {
      existing.totalCount += 1;
      if (match.status === "confirmed") existing.confirmedCount += 1;
      if (match.status === "pending_approval") existing.pendingCount += 1;
      if (match.status === "conflict") existing.conflictCount += 1;
      if (match.status === "scheduled") {
        if (match.isDeadlineExpired) existing.expiredCount += 1;
        if (match.isDeadlineUrgent && !existing.urgentDeadlineLabel) {
          existing.urgentDeadlineLabel = match.deadlineLabel;
        }
        if (!existing.scheduledDeadlineLabel) {
          existing.scheduledDeadlineLabel = match.deadlineLabel;
        }
      }
    } else {
      grouped.set(key, {
        roundId: match.roundId,
        roundNumber: match.roundNumber,
        label,
        shortLabel:
          competitionId === "all"
            ? `${match.competitionAcronym} ${shortLabel}`
            : shortLabel,
        competitionId: match.competitionId,
        competitionKind: match.competitionKind,
        confirmedCount: match.status === "confirmed" ? 1 : 0,
        pendingCount: match.status === "pending_approval" ? 1 : 0,
        conflictCount: match.status === "conflict" ? 1 : 0,
        expiredCount:
          match.status === "scheduled" && match.isDeadlineExpired ? 1 : 0,
        urgentDeadlineLabel:
          match.status === "scheduled" && match.isDeadlineUrgent
            ? match.deadlineLabel
            : null,
        scheduledDeadlineLabel:
          match.status === "scheduled" ? match.deadlineLabel : null,
        totalCount: 1,
      });
    }
  }

  return Array.from(grouped.values())
    .sort((a, b) => {
      if (a.competitionKind !== b.competitionKind) {
        return a.competitionKind === "league" ? -1 : 1;
      }
      if (a.competitionId !== b.competitionId) {
        return a.competitionId.localeCompare(b.competitionId);
      }
      return a.roundNumber - b.roundNumber;
    })
    .map((group) => {
      const targetLeagueRound =
        currentLeagueRoundByDivisionId[group.competitionId];
      const isCurrent =
        group.competitionKind === "league"
          ? group.roundNumber === targetLeagueRound
          : group.confirmedCount < group.totalCount;

      let deadlineLabel = "Homologada";
      if (group.confirmedCount < group.totalCount) {
        if (group.conflictCount > 0) {
          deadlineLabel = `${group.conflictCount} conflito(s) em arbitragem`;
        } else if (group.expiredCount > 0) {
          deadlineLabel = `${group.expiredCount} prazo(s) expirado(s)`;
        } else if (group.pendingCount > 0) {
          deadlineLabel = `${group.pendingCount} súmula(s) aguardando aprovação`;
        } else {
          deadlineLabel =
            group.urgentDeadlineLabel ??
            group.scheduledDeadlineLabel ??
            "Em andamento";
        }
      }

      return {
        roundId: group.roundId,
        roundNumber: group.roundNumber,
        label: group.label,
        shortLabel: group.shortLabel,
        competitionId: group.competitionId,
        competitionKind: group.competitionKind,
        isCurrent,
        confirmedCount: group.confirmedCount,
        totalCount: group.totalCount,
        deadlineLabel,
      };
    });
}

export function computeMatchesKpiSummary(params: {
  matches: readonly MatchFixture[];
  userClubId: string | null;
  actorRole: UserFederationRole;
  activeCompetition: CompetitionOption | null;
  currentLeagueRoundByDivisionId: Record<string, number>;
}): MatchesKpiSummary {
  const {
    matches,
    userClubId,
    actorRole,
    activeCompetition,
    currentLeagueRoundByDivisionId,
  } = params;

  let confirmedCount = 0;
  let scheduledCount = 0;
  let pendingApprovalCount = 0;
  let openConflictsCount = 0;
  let urgentDeadlinesCount = 0;
  let userPendingActionsCount = 0;

  for (const match of matches) {
    if (match.status === "confirmed") confirmedCount += 1;
    if (match.status === "scheduled") scheduledCount += 1;
    if (match.status === "pending_approval") pendingApprovalCount += 1;
    if (match.status === "conflict") openConflictsCount += 1;
    if (
      match.status === "scheduled" &&
      (match.isDeadlineUrgent || match.isDeadlineExpired)
    ) {
      urgentDeadlinesCount += 1;
    }

    const involvesUser =
      userClubId !== null &&
      (match.homeClub.id === userClubId || match.awayClub.id === userClubId);

    if (userClubId !== null) {
      if (
        involvesUser &&
        ((match.status === "pending_approval" &&
          match.primaryReport?.reportedByClubId !== userClubId) ||
          match.status === "conflict")
      ) {
        userPendingActionsCount += 1;
      }
    } else if (
      actorRole !== "member" &&
      (match.status === "pending_approval" || match.status === "conflict")
    ) {
      userPendingActionsCount += 1;
    }
  }

  let currentRoundLabel = "Pré-Temporada";
  let currentRoundStatusLabel = "Pré-Temporada";
  let currentRoundProgressPercent = 0;

  if (matches.length > 0) {
    if (activeCompetition?.kind === "league") {
      const currentRoundNum =
        currentLeagueRoundByDivisionId[activeCompetition.id] ?? 1;
      const roundMatches = matches.filter(
        (m) =>
          m.competitionId === activeCompetition.id &&
          m.roundNumber === currentRoundNum,
      );
      const roundDone = roundMatches.filter(
        (m) => m.status === "confirmed",
      ).length;
      currentRoundLabel = `Rodada ${String(currentRoundNum).padStart(2, "0")}`;
      currentRoundStatusLabel =
        roundMatches.length > 0 && roundDone === roundMatches.length
          ? `${currentRoundLabel} Encerrada`
          : `${currentRoundLabel} Aberta`;
      currentRoundProgressPercent =
        roundMatches.length > 0
          ? Math.round((roundDone / roundMatches.length) * 100)
          : 0;
    } else if (activeCompetition?.kind === "cup") {
      const cupMatches = matches.filter(
        (m) => m.competitionId === activeCompetition.id,
      );
      const cupDone = cupMatches.filter((m) => m.status === "confirmed").length;
      currentRoundLabel = activeCompetition.statusLabel;
      currentRoundStatusLabel =
        cupMatches.length > 0 && cupDone === cupMatches.length
          ? `${activeCompetition.acronym} • Encerrada`
          : `${activeCompetition.acronym} • ${activeCompetition.statusLabel}`;
      currentRoundProgressPercent =
        cupMatches.length > 0
          ? Math.round((cupDone / cupMatches.length) * 100)
          : 0;
    } else {
      const firstDivId = Object.keys(currentLeagueRoundByDivisionId)[0];
      const currentRoundNum = firstDivId
        ? currentLeagueRoundByDivisionId[firstDivId]!
        : 1;
      currentRoundLabel = `Rodada ${String(currentRoundNum).padStart(2, "0")}`;
      currentRoundStatusLabel = `${currentRoundLabel} Aberta`;
      currentRoundProgressPercent = Math.round(
        (confirmedCount / matches.length) * 100,
      );
    }
  }

  return {
    totalMatches: matches.length,
    confirmedCount,
    scheduledCount,
    pendingApprovalCount,
    openConflictsCount,
    urgentDeadlinesCount,
    userPendingActionsCount,
    currentRoundLabel,
    currentRoundStatusLabel,
    currentRoundProgressPercent,
  };
}
