import {
  type CompetitionRoundStatus,
  type ContractMatchEventType,
  type ContractMatchGoalStyle,
  type ContractMatchOutcomeKind,
  type ContractMatchRegistrationMethod,
  type ContractMatchScheduleStatus,
  type ContractMatchStatus,
  type FullMatchPolicy,
  type MatchConflictEvidenceRequestStatus,
  type MatchConflictEvidenceTargetSide,
  type MatchConflictScope,
  type MatchConflictStatus,
  type MatchConflictVerdict,
  type MatchProofMimeType,
  type MatchProofScreenType,
  type MatchReportRole,
  type MatchWalkoverSide,
  type PlayerSuspensionReason,
  type PlayerSuspensionStatus,
} from '@repo/contracts';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { type ConflictDiscrepancyItem } from '../../domain/entities/match-conflict.entity';

export interface MatchClubSummaryDto {
  readonly id: string;
  readonly name: string;
  readonly abbreviation: string;
  readonly logoUrl: string;
  readonly primaryColor: string | null;
  readonly managerId: string | null;
  readonly managerName: string | null;
  readonly isOccupied: boolean;
  readonly isEconomyFrozen: boolean;
  readonly isRosterMasked: boolean;
  readonly averageOvr: number | null;
  readonly woCountInSeason: number;
}

export interface MatchKnockoutTieContextDto {
  readonly tieId: string;
  readonly tieCode: string;
  readonly roundName: string;
  readonly roundShortName: string;
  readonly legsFormat: 'single_leg' | 'two_legs';
  readonly legNumber: number;
  readonly knockoutTiebreak: 'extra_time_penalties' | 'penalties_direct';
  readonly awayGoalsRule: boolean;
  readonly isKnockoutDecider: boolean;
  readonly leg1MatchId: string | null;
  readonly leg1HomeScore: number | null;
  readonly leg1AwayScore: number | null;
  readonly aggregateHome: number | null;
  readonly aggregateAway: number | null;
  readonly winnerClubId: string | null;
  readonly decidedBy: string | null;
}

export interface MatchRoundDto {
  readonly id: string;
  readonly competitionId: string;
  readonly stageId: string;
  readonly roundNumber: number;
  readonly label: string;
  readonly status: CompetitionRoundStatus;
  readonly opensAt: string | null;
  readonly closesAt: string | null;
  readonly graceEndsAt: string | null;
  readonly extendedClosesAt: string | null;
  readonly effectiveClosesAt: string | null;
  readonly closedAt: string | null;
  readonly payrollBilledAt: string | null;
  readonly trainingProcessedAt: string | null;
  readonly totalMatches: number;
  readonly confirmedMatches: number;
  readonly pendingApprovalMatches: number;
  readonly conflictMatches: number;
  readonly version: number;
}

export interface MatchEventDto {
  readonly id: string;
  readonly clubId: string;
  readonly playerId: string | null;
  readonly playerName: string | null;
  readonly relatedPlayerId: string | null;
  readonly relatedPlayerName: string | null;
  readonly type: ContractMatchEventType;
  readonly goalStyle: ContractMatchGoalStyle | null;
  readonly minute: number | null;
}

export interface MatchPlayerAppearanceDto {
  readonly id: string;
  readonly clubId: string;
  readonly playerId: string;
  readonly playerName: string | null;
  readonly isStarter: boolean;
  readonly participated: boolean;
  readonly playedPosition: string | null;
  readonly isGoalkeeperAppearance: boolean;
  readonly rating: number | null;
  readonly isMotm: boolean;
  readonly flaggedSuspendedIrregular: boolean;
  readonly source: 'ai' | 'manual';
}

export interface MatchAttachmentSummaryDto {
  readonly id: string;
  readonly reportId: string | null;
  readonly uploadedByUserId: string;
  readonly status: 'pending' | 'linked';
  readonly screenType: MatchProofScreenType;
  readonly classifiedBy: 'ai' | 'manual';
  readonly mimeType: MatchProofMimeType;
  readonly sizeBytes: number;
  readonly originalFileName: string | null;
  readonly createdAt: string;
}

export interface MatchReportDto {
  readonly id: string;
  readonly submittedByUserId: string;
  readonly submittedByName: string;
  readonly submittedByClubId: string | null;
  readonly reportRole: MatchReportRole;
  readonly homeScore: number;
  readonly awayScore: number;
  readonly penaltiesHome: number | null;
  readonly penaltiesAway: number | null;
  readonly proposedEvents: ReadonlyArray<{
    readonly clubId: string;
    readonly playerId: string | null;
    readonly relatedPlayerId: string | null;
    readonly type: ContractMatchEventType;
    readonly goalStyle: ContractMatchGoalStyle | null;
    readonly minute: number | null;
  }>;
  readonly motmPlayerId: string | null;
  readonly technicalStatsJson: JsonObject | null;
  readonly note: string | null;
  readonly isWalkoverRequest: boolean;
  readonly walkoverWinnerSide: MatchWalkoverSide | null;
  readonly method: ContractMatchRegistrationMethod;
  readonly submittedAt: string;
  readonly attachments: MatchAttachmentSummaryDto[];
}

export interface MatchConflictEvidenceRequestDto {
  readonly id: string;
  readonly requestedByUserId: string;
  readonly requestedByName: string;
  readonly targetClubId: string | null;
  readonly targetSide: MatchConflictEvidenceTargetSide;
  readonly message: string;
  readonly status: MatchConflictEvidenceRequestStatus;
  readonly dueAt: string | null;
  readonly fulfilledAt: string | null;
  readonly createdAt: string;
}

export interface MatchConflictAttachmentDto {
  readonly id: string;
  readonly evidenceRequestId: string | null;
  readonly uploadedByUserId: string;
  readonly uploadedByName: string;
  readonly uploadedByClubId: string | null;
  readonly mimeType: MatchProofMimeType;
  readonly sizeBytes: number;
  readonly originalFileName: string | null;
  readonly note: string | null;
  readonly createdAt: string;
}

export interface MatchConflictDto {
  readonly id: string;
  readonly scope: MatchConflictScope;
  readonly homeReportId: string | null;
  readonly awayReportId: string | null;
  readonly openedByUserId: string;
  readonly openedByName: string;
  readonly openedByClubId: string | null;
  readonly reason: string | null;
  readonly discrepancies: readonly ConflictDiscrepancyItem[];
  readonly status: MatchConflictStatus;
  readonly resolvedByUserId: string | null;
  readonly resolvedByName: string | null;
  readonly isSelfArbitration: boolean;
  readonly verdict: MatchConflictVerdict | null;
  readonly justification: string | null;
  readonly version: number;
  readonly openedAt: string;
  readonly resolvedAt: string | null;
  readonly evidenceRequests: MatchConflictEvidenceRequestDto[];
  readonly attachments: MatchConflictAttachmentDto[];
}

export interface MatchPermissionsDto {
  readonly canSubmitReport: boolean;
  readonly canHomologateDirectly: boolean;
  readonly canConfirmPendingReport: boolean;
  readonly canComplementPendingReport: boolean;
  readonly canContestPendingReport: boolean;
  readonly canRequestWalkover: boolean;
  readonly canApplyDirectWalkover: boolean;
  readonly canSchedule: boolean;
  readonly canAcceptScheduleProposal: boolean;
  readonly canResolveConflict: boolean;
  readonly canResolveConflictAsSelfArbitration: boolean;
  readonly canApplyConflictWalkover: boolean;
  readonly canRequestConflictEvidence: boolean;
  readonly canUploadConflictEvidence: boolean;
  readonly canRectify: boolean;
}

export interface MatchSummaryItemDto {
  readonly id: string;
  readonly seasonId: string;
  readonly competitionId: string;
  readonly competitionName: string;
  readonly competitionAcronym: string;
  readonly competitionKind: 'league' | 'cup';
  readonly competitionColor: string;
  readonly stageId: string;
  readonly stageName: string;
  readonly stageType: 'LEAGUE' | 'GROUP_STAGE' | 'KNOCKOUT';
  readonly groupId: string | null;
  readonly groupName: string | null;
  readonly competitionRoundId: string | null;
  readonly roundNumber: number | null;
  readonly roundLabel: string | null;
  readonly roundStatus: CompetitionRoundStatus | null;
  readonly homeClub: MatchClubSummaryDto;
  readonly awayClub: MatchClubSummaryDto;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly penaltiesHome: number | null;
  readonly penaltiesAway: number | null;
  readonly outcomeKind: ContractMatchOutcomeKind;
  readonly status: ContractMatchStatus;
  readonly isWalkoverPending: boolean;
  readonly registrationMethod: ContractMatchRegistrationMethod | null;
  readonly scheduleStatus: ContractMatchScheduleStatus;
  readonly scheduledAt: string | null;
  readonly proposedByClubId: string | null;
  readonly serverRoom: string | null;
  readonly scheduleNote: string | null;
  readonly opensAt: string | null;
  readonly closesAt: string | null;
  readonly graceEndsAt: string | null;
  readonly extendedClosesAt: string | null;
  readonly autoApprovalAt: string | null;
  readonly isDeadlineExpired: boolean;
  readonly hasComplementSubmitted: boolean;
  readonly confirmedAt: string | null;
  readonly rectifiedAt: string | null;
  readonly motmPlayerId: string | null;
  readonly hasIrregularSuspensionAlert: boolean;
  readonly irregularSuspendedPlayerIds: string[];
  readonly knockoutContext: MatchKnockoutTieContextDto | null;
  readonly openConflictId: string | null;
  readonly openConflictScope: MatchConflictScope | null;
  readonly version: number;
  readonly permissions: MatchPermissionsDto;
}

export interface ActiveSuspensionItemDto {
  readonly id: string;
  readonly playerId: string;
  readonly playerName: string | null;
  readonly clubId: string;
  readonly competitionId: string | null;
  readonly reason: PlayerSuspensionReason;
  readonly matchesRequired: number;
  readonly matchesServed: number;
  readonly remainingMatches: number;
  readonly status: PlayerSuspensionStatus;
}

export interface MatchDetailResponseDto {
  readonly federationId: string;
  readonly timezone: string;
  readonly seasonId: string;
  readonly seasonStatus: 'draft' | 'active' | 'finished';
  readonly policy: FullMatchPolicy;
  readonly match: MatchSummaryItemDto;
  readonly technicalStats: JsonObject | null;
  readonly reports: MatchReportDto[];
  readonly events: MatchEventDto[];
  readonly appearances: MatchPlayerAppearanceDto[];
  readonly conflicts: MatchConflictDto[];
  readonly homeActiveSuspensions: ActiveSuspensionItemDto[];
  readonly awayActiveSuspensions: ActiveSuspensionItemDto[];
  readonly homeRoster: ReadonlyArray<{
    readonly playerId: string;
    readonly name: string;
    readonly shirtName: string | null;
    readonly shirtNumber: number;
    readonly position: string;
    readonly overall: number;
    readonly isSuspended: boolean;
    readonly suspensionSummary: string | null;
    readonly yellowCardsAccumulated: number;
    readonly isAtCardRisk: boolean;
  }>;
  readonly awayRoster: ReadonlyArray<{
    readonly playerId: string;
    readonly name: string;
    readonly shirtName: string | null;
    readonly shirtNumber: number;
    readonly position: string;
    readonly overall: number;
    readonly isSuspended: boolean;
    readonly suspensionSummary: string | null;
    readonly yellowCardsAccumulated: number;
    readonly isAtCardRisk: boolean;
  }>;
}

export interface FederationMatchesOverviewResponseDto {
  readonly federationId: string;
  readonly federationName: string;
  readonly timezone: string;
  readonly connectionType: string | null;
  readonly viewerRole: string;
  readonly viewerClubId: string | null;
  readonly canManageRounds: boolean;
  readonly season: {
    readonly id: string;
    readonly number: number;
    readonly name: string;
    readonly status: 'draft' | 'active' | 'finished';
  };
  readonly seasons: ReadonlyArray<{
    readonly id: string;
    readonly number: number;
    readonly name: string;
    readonly status: 'draft' | 'active' | 'finished';
  }>;
  readonly policy: FullMatchPolicy;
  readonly competitions: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly acronym: string;
    readonly kind: 'league' | 'cup';
    readonly format: string;
    readonly color: string;
    readonly status: string;
    readonly divisionLevel: number | null;
    readonly activeRoundNumber: number | null;
    readonly totalRounds: number;
  }>;
  readonly rounds: MatchRoundDto[];
  readonly kpis: {
    readonly scopeLabel: string;
    readonly activeRoundLabel: string | null;
    readonly activeRoundCompletedCount: number;
    readonly activeRoundTotalCount: number;
    readonly activeRoundProgressPercent: number;
    readonly seasonCompletedCount: number;
    readonly seasonTotalCount: number;
    readonly pendingApprovalsCount: number;
    readonly openConflictsCount: number;
    readonly myPendingActionsCount: number;
    readonly woSeasonLimitAlertsCount: number;
  };
  readonly activeSuspensions: ActiveSuspensionItemDto[];
  readonly woAlertsByClub: ReadonlyArray<{
    readonly clubId: string;
    readonly clubName: string;
    readonly woCount: number;
    readonly limit: number;
  }>;
  readonly pagination: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
  };
  readonly matches: MatchSummaryItemDto[];
}
