import type {
  ConflictResolverRole,
  ResultApprovalMode,
  ResultDetailLevel,
  ResultRegisterMode,
} from "@repo/contracts";
import type { OnboardingClub } from "../app/app/federations/_shared/club-assignment";
import type { UserFederationRole } from "../app/app/federations/_shared/user-memberships";

export type {
  ConflictResolverRole,
  ResultApprovalMode,
  ResultDetailLevel,
  ResultRegisterMode,
};

/**
 * Regra: A18-17 / MAT-EVT-01 — tipos compartilhados de partidas/súmulas promovidos para `apps/web/types/matches.ts`.
 * `MatchEventType` reflete estritamente os 5 tipos persistidos (`goal | own_goal | yellow | second_yellow | red`), sem `'assist'` morto.
 */
export type MatchStatus =
  | "scheduled"
  | "pending_approval"
  | "confirmed"
  | "conflict";

export type MatchRegistrationMethod = "manual" | "ai_text" | "ai_image";

export type MatchEventType =
  | "goal"
  | "own_goal"
  | "yellow"
  | "second_yellow"
  | "red";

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
