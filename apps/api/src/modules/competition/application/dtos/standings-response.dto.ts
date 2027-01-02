import {
  type CompetitionParticipantOriginType,
  type CompetitionRoundStatus,
  type ContractMatchOutcomeKind,
  type ContractMatchStatus,
  type ContractStandingRankingSlug,
  type ContractTableScopeFilter,
  type DisciplineRankingMode,
  type KnockoutDecidedBy,
  type KnockoutLegsFormat,
  type KnockoutRoundType,
  type KnockoutTieStatus,
  type LeagueMatchFormat,
  type MissingOriginContingency,
  type MvpRankingMode,
  type PlayerRatingsMode,
  type QualificationEntryStage,
  type ResultDetailLevel,
  type TiebreakerId,
  type TrophyCategory,
} from '@repo/contracts';
import {
  type CompetitionFormat,
  type CompetitionKind,
  type CompetitionStageType,
  type CompetitionStatus,
  type CupCategory,
} from 'src/modules/competition/domain/enums/competition.enum';
import { type StandingFormOutcome } from 'src/modules/competition/domain/entities/stage-standing.entity';
import {
  type ClubFairPlayItemDto,
  type CompetitionTopLeadersDto,
  type PlayerRankingItemDto,
} from 'src/modules/competition/domain/services/rankings-calculator.service';
import { type CompetitionZoneDto } from 'src/modules/competition/domain/services/standings-calculator.service';
import { type FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';

export interface StandingsClubDto {
  readonly id: string;
  readonly name: string;
  readonly abbreviation: string;
  readonly logoUrl: string;
  readonly primaryColor: string | null;
  readonly divisionId: string | null;
  readonly managerId: string | null;
  readonly managerName: string | null;
  readonly managerUsername: string | null;
  readonly isOccupied: boolean;
  /** Mascarado (`null`) para clubes vagos quando `FED-MEM-02` (`hidePreDrawnRoster`) está ativo. */
  readonly averageOvr: number | null;
}

export interface StandingsRecentMatchDto {
  readonly id: string;
  readonly outcome: StandingFormOutcome;
  readonly roundLabel: string;
  readonly clubAbbreviation: string;
  readonly clubName: string;
  readonly opponentAbbreviation: string;
  readonly opponentName: string;
  readonly clubScore: number;
  readonly opponentScore: number;
  readonly isHome: boolean;
  readonly outcomeKind: ContractMatchOutcomeKind;
}

export interface StandingSplitStatsDto {
  readonly played: number;
  readonly won: number;
  readonly drawn: number;
  readonly lost: number;
  readonly goalsFor: number;
  readonly goalsAgainst: number;
  readonly goalDifference: number;
  readonly points: number;
  readonly winRate: number | null;
  readonly form: readonly StandingFormOutcome[];
  readonly recentMatches: readonly StandingsRecentMatchDto[];
}

export interface StandingTableRowDto {
  readonly club: StandingsClubDto;
  readonly position: number;
  readonly officialPosition: number;
  readonly previousRank: number | null;
  readonly positionDelta: number;
  readonly played: number;
  readonly won: number;
  readonly drawn: number;
  readonly lost: number;
  readonly goalsFor: number;
  readonly goalsAgainst: number;
  readonly goalDifference: number;
  readonly points: number;
  readonly pointsDeduction: number;
  readonly winRate: number | null;
  readonly form: readonly StandingFormOutcome[];
  readonly recentMatches: readonly StandingsRecentMatchDto[];
  readonly home: StandingSplitStatsDto;
  readonly away: StandingSplitStatsDto;
  readonly yellowCards: number;
  readonly secondYellowCards: number;
  readonly redCards: number;
  readonly zones: readonly CompetitionZoneDto[];
  readonly primaryZone: CompetitionZoneDto | null;
  readonly isOfficialLeader: boolean;
}

export interface CupGroupStandingDto {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly order: number;
  readonly rows: readonly StandingTableRowDto[];
}

export interface KnockoutLegMatchDto {
  readonly matchId: string | null;
  readonly legNumber: 1 | 2;
  readonly label: string;
  readonly homeClubId: string | null;
  readonly awayClubId: string | null;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly penaltiesHome: number | null;
  readonly penaltiesAway: number | null;
  readonly outcomeKind: ContractMatchOutcomeKind | null;
  readonly status: ContractMatchStatus | 'tbd';
}

export interface KnockoutTieDto {
  readonly id: string;
  readonly roundId: string;
  readonly roundName: string;
  readonly tieCode: string;
  readonly slotOrder: number;
  readonly status: KnockoutTieStatus;
  readonly isBye: boolean;
  readonly homeClub: StandingsClubDto | null;
  readonly awayClub: StandingsClubDto | null;
  readonly homeSeedLabel: string;
  readonly awaySeedLabel: string;
  readonly legs: readonly KnockoutLegMatchDto[];
  readonly aggregateHome: number | null;
  readonly aggregateAway: number | null;
  readonly penaltiesHome: number | null;
  readonly penaltiesAway: number | null;
  readonly decidedBy: KnockoutDecidedBy | null;
  readonly winnerClubId: string | null;
  readonly loserClubId: string | null;
  readonly nextTieId: string | null;
  readonly loserNextTieId: string | null;
}

export interface KnockoutRoundDto {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly roundOrder: number;
  readonly roundType: KnockoutRoundType;
  readonly legsFormat: KnockoutLegsFormat;
  readonly isThirdPlace: boolean;
  readonly ties: readonly KnockoutTieDto[];
}

export interface CompetitionParticipantItemDto {
  readonly id: string;
  readonly club: StandingsClubDto;
  readonly qualificationRuleId: string | null;
  readonly originType: CompetitionParticipantOriginType;
  readonly originPosition: number | null;
  readonly manualOrder: number | null;
  readonly seedRank: number | null;
  readonly entryStage: QualificationEntryStage;
  readonly drawSeed: string | null;
  readonly confirmedAtIso: string;
}

export interface CompetitionContingencyStatusDto {
  readonly missingOriginContingency: MissingOriginContingency | null;
  readonly hasPendingOrigins: boolean;
  readonly pendingOriginReasons: readonly string[];
  readonly totalSlots: number;
  readonly resolvedCount: number;
  readonly missingManualInviteSlots: number;
  readonly missingContingencySlots: number;
  readonly missingInitialSlots: number;
  readonly missingByeSlots: number;
  readonly needsManualSelection: boolean;
  readonly needsRandomDraw: boolean;
  readonly canStart: boolean;
}

export interface CompetitionRoundSummaryDto {
  readonly id: string;
  readonly stageId: string;
  readonly roundNumber: number;
  readonly label: string;
  readonly status: CompetitionRoundStatus;
  readonly opensAtIso: string | null;
  readonly closesAtIso: string | null;
  readonly graceEndsAtIso: string | null;
  readonly extendedClosesAtIso: string | null;
}

export interface CompetitionTrophyDto {
  readonly id: string;
  readonly competitionId: string | null;
  readonly competitionSeriesId: string | null;
  readonly category: TrophyCategory;
  readonly title: string;
  readonly trophyAssetUrl: string | null;
  readonly clubId: string | null;
  readonly clubName: string | null;
  readonly playerId: string | null;
  readonly awardedAtIso: string;
}

export interface CompetitionStageDescriptorDto {
  readonly id: string;
  readonly order: number;
  readonly name: string;
  readonly type: CompetitionStageType;
  readonly status: CompetitionStatus;
}

export interface CompetitionOptionMetaDto {
  readonly id: string;
  readonly seriesId: string;
  readonly kind: CompetitionKind;
  readonly category: CupCategory | null;
  readonly name: string;
  readonly acronym: string;
  readonly color: string;
  readonly divisionLevel: number | null;
  readonly format: CompetitionFormat;
  readonly matchFormat: LeagueMatchFormat | null;
  readonly clubsCount: number;
  readonly totalRounds: number | null;
  readonly status: CompetitionStatus;
  readonly hasUserClub: boolean;
  readonly missingOriginContingency: MissingOriginContingency | null;
  readonly hasPendingAdminAction: boolean;
  readonly canStart: boolean;
  readonly stages: readonly CompetitionStageDescriptorDto[];
}

export interface CompetitionStandingsSummaryDto {
  readonly hasStarted: boolean;
  readonly currentRound: number;
  readonly totalRounds: number;
  readonly seasonProgressPercent: number;
  readonly totalMatchesPlayed: number;
  readonly totalMatchesScheduled: number;
  readonly totalGoals: number;
  readonly goalsPerMatch: number;
  readonly clubsRemaining: number;
  readonly championClub: StandingsClubDto | null;
  readonly bestAttack: { club: StandingsClubDto; goalsFor: number } | null;
  readonly bestDefense: {
    club: StandingsClubDto;
    goalsAgainst: number;
  } | null;
  readonly bestHome: { club: StandingsClubDto; points: number } | null;
  readonly bestAway: { club: StandingsClubDto; points: number } | null;
}

export interface CompetitionStandingsDetailResponseDto {
  readonly federationId: string;
  readonly season: {
    readonly id: string;
    readonly number: number;
    readonly name: string;
    readonly status: string;
  };
  readonly competition: {
    readonly id: string;
    readonly seriesId: string;
    readonly kind: CompetitionKind;
    readonly category: CupCategory | null;
    readonly name: string;
    readonly acronym: string;
    readonly color: string;
    readonly divisionLevel: number | null;
    readonly format: CompetitionFormat;
    readonly matchFormat: LeagueMatchFormat | null;
    readonly clubsCount: number;
    readonly status: CompetitionStatus;
    readonly pointsWin: number;
    readonly pointsDraw: number;
    readonly pointsLoss: number;
    readonly tiebreakers: readonly TiebreakerId[];
    readonly knockoutLegs: KnockoutLegsFormat | null;
    readonly finalLegs: KnockoutLegsFormat | null;
    readonly awayGoalsRule: boolean;
    readonly thirdPlaceMatch: boolean;
    readonly trophyName: string | null;
    readonly trophyAssetUrl: string | null;
    readonly stages: readonly CompetitionStageDescriptorDto[];
  };
  readonly scope: ContractTableScopeFilter;
  readonly activeStageId: string | null;
  readonly zones: readonly CompetitionZoneDto[];
  readonly standings: readonly StandingTableRowDto[];
  readonly groups: readonly CupGroupStandingDto[];
  readonly knockoutRounds: readonly KnockoutRoundDto[];
  readonly rounds: readonly CompetitionRoundSummaryDto[];
  readonly participants: readonly CompetitionParticipantItemDto[];
  readonly contingency: CompetitionContingencyStatusDto | null;
  readonly summary: CompetitionStandingsSummaryDto;
  readonly topLeaders: CompetitionTopLeadersDto;
  readonly trophies: readonly CompetitionTrophyDto[];
  readonly availableRankings: readonly ContractStandingRankingSlug[];
  readonly mvpModes: readonly MvpRankingMode[];
  readonly resultDetailLevel: ResultDetailLevel;
  readonly playerRatingsMode: PlayerRatingsMode;
  readonly actorRole: FederationMemberRole;
  readonly canManageCompetitions: boolean;
  readonly eligibleSeasonClubs: readonly StandingsClubDto[];
}

export interface FederationStandingsOverviewResponseDto {
  readonly federation: {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly timezone: string;
  };
  readonly actorRole: FederationMemberRole;
  readonly viewerClubId: string | null;
  readonly canManageCompetitions: boolean;
  readonly seasons: ReadonlyArray<{
    readonly id: string;
    readonly number: number;
    readonly name: string;
    readonly status: string;
  }>;
  readonly selectedSeason: {
    readonly id: string;
    readonly number: number;
    readonly name: string;
    readonly status: string;
    readonly isLiveDraftPending: boolean;
  } | null;
  readonly resultDetailLevel: ResultDetailLevel;
  readonly playerRatingsMode: PlayerRatingsMode;
  readonly availableRankings: readonly ContractStandingRankingSlug[];
  readonly mvpModes: readonly MvpRankingMode[];
  readonly competitions: readonly CompetitionOptionMetaDto[];
  readonly activeCompetition: CompetitionStandingsDetailResponseDto | null;
  readonly trophies: readonly CompetitionTrophyDto[];
}

export interface CompetitionRankingResponseDto {
  readonly federationId: string;
  readonly competitionId: string;
  readonly competitionName: string;
  readonly competitionColor: string;
  readonly seasonId: string;
  readonly seasonName: string;
  readonly slug: ContractStandingRankingSlug;
  readonly available: boolean;
  readonly unavailableReason: string | null;
  readonly recommendFullMode: boolean;
  readonly resultDetailLevel: ResultDetailLevel;
  readonly playerRatingsMode: PlayerRatingsMode;
  readonly availableRankings: readonly ContractStandingRankingSlug[];
  readonly mvpModes: readonly MvpRankingMode[];
  readonly mvpMode: MvpRankingMode;
  readonly disciplineMode: DisciplineRankingMode;
  readonly maxClubMatches: number;
  readonly minMatchesRequired: number;
  readonly pagination: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
  };
  readonly items: readonly PlayerRankingItemDto[];
  readonly fairPlayClubs: readonly ClubFairPlayItemDto[];
}

export interface DashboardClubStandingSnapshotDto {
  readonly position: number;
  readonly played: number;
  readonly points: number;
  readonly wins: number;
  readonly draws: number;
  readonly losses: number;
}
