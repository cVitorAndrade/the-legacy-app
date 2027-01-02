import { type FullMatchPolicy, type MatchConflictScope } from '@repo/contracts';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsPreDrawnRoster,
  shouldMaskClubRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';
import {
  MatchAttachmentReadRecord,
  MatchRepository,
} from '../../domain/repositories/match.repository';
import { MatchConflict } from '../../domain/entities/match-conflict.entity';
import { MatchEvent } from '../../domain/entities/match-event.entity';
import { MatchPlayerAppearance } from '../../domain/entities/match-player-appearance.entity';
import {
  MatchReport,
  ProposedMatchEventInput,
  ProposedPlayerAppearanceInput,
} from '../../domain/entities/match-report.entity';
import { MatchRound } from '../../domain/entities/match-round.entity';
import { Match } from '../../domain/entities/match.entity';
import {
  canActorApplyDirectWalkover,
  canActorComplementPendingReport,
  canActorConfirmPendingReport,
  canActorContestPendingReport,
  canActorHomologateDirectlyOnSubmit,
  canActorRectifyMatch,
  canActorRequestWalkover,
  canActorSubmitMatchReport,
  evaluateConflictArbitrationEligibility,
  isActorParticipantInMatch,
  isMatchAdminRole,
  type MatchPermissionActor,
  type MatchPermissionTarget,
} from '../../domain/services/match-permissions.policy';
import { type KnockoutLegContext } from '../../domain/services/match-report-validator.service';
import { isMatchDeadlineExpired } from '../../domain/services/round-timeline.service';
import {
  MatchClubSummaryDto,
  MatchKnockoutTieContextDto,
  MatchPermissionsDto,
  MatchSummaryItemDto,
} from '../dtos/match-response.dto';
import { MatchAttachmentInvalidError } from '../errors/match.errors';
import {
  MatchClubReadRecord,
  MatchCompetitionMetaRecord,
  MatchFederationMetaRecord,
  MatchKnockoutTieMetaRecord,
  MatchSeasonRecord,
  MatchStaffMemberRecord,
  MatchStageGroupMetaRecord,
} from '../ports/match-federation-read.port';

export function countNeutralArbitratorsForMatch(params: {
  readonly staffMembers: readonly MatchStaffMemberRecord[];
  readonly policy: FullMatchPolicy;
  readonly match: Pick<Match, 'homeClubId' | 'awayClubId'>;
  readonly excludeUserId: string;
}): number {
  const { staffMembers, policy, match, excludeUserId } = params;
  let count = 0;
  for (const member of staffMembers) {
    if (member.userId === excludeUserId) continue;
    const isEligibleRole =
      member.role === FederationMemberRole.OWNER ||
      member.role === FederationMemberRole.ADMIN ||
      (member.role === FederationMemberRole.COMMISSIONER &&
        policy.conflictResolver === 'admin_or_commissioner');
    if (!isEligibleRole) continue;
    if (
      member.clubId === match.homeClubId ||
      member.clubId === match.awayClubId
    ) {
      continue;
    }
    count += 1;
  }
  return count;
}

export function buildKnockoutLegContext(params: {
  readonly match: Match;
  readonly tie: MatchKnockoutTieMetaRecord | null;
  readonly tieMatches: readonly Match[];
}): KnockoutLegContext | null {
  const { match, tie, tieMatches } = params;
  if (!match.knockoutTieId || !tie) return null;

  const legNumber: 1 | 2 = match.legNumber === 2 ? 2 : 1;
  const isKnockoutDecider = tie.legsFormat === 'single_leg' || legNumber === 2;

  let leg1GoalsForCurrentHome = 0;
  let leg1GoalsForCurrentAway = 0;
  let leg1AwayGoalsForCurrentHome = 0;
  let leg1Confirmed = false;

  if (legNumber === 2) {
    const leg1 = tieMatches.find((m) => m.legNumber === 1);
    if (leg1 && leg1.status === 'confirmed') {
      leg1Confirmed = true;
      const h = leg1.homeScore ?? 0;
      const a = leg1.awayScore ?? 0;
      if (leg1.homeClubId === match.homeClubId) {
        leg1GoalsForCurrentHome = h;
        leg1GoalsForCurrentAway = a;
        leg1AwayGoalsForCurrentHome = 0;
      } else {
        leg1GoalsForCurrentHome = a;
        leg1GoalsForCurrentAway = h;
        leg1AwayGoalsForCurrentHome = a;
      }
    }
  }

  return {
    isKnockoutDecider,
    legsFormat: tie.legsFormat,
    legNumber,
    knockoutTiebreak: tie.knockoutTiebreak,
    awayGoalsRule: tie.awayGoalsRule,
    leg1GoalsForCurrentHome,
    leg1GoalsForCurrentAway,
    leg1AwayGoalsForCurrentHome,
    leg1Confirmed,
  };
}

export function buildKnockoutTieContextDto(params: {
  readonly match: Match;
  readonly tie: MatchKnockoutTieMetaRecord | null;
  readonly tieMatches: readonly Match[];
}): MatchKnockoutTieContextDto | null {
  const { match, tie, tieMatches } = params;
  if (!match.knockoutTieId || !tie) return null;
  const leg1 = tieMatches.find((m) => m.legNumber === 1) ?? null;
  const legNumber = match.legNumber === 2 ? 2 : 1;
  const isKnockoutDecider = tie.legsFormat === 'single_leg' || legNumber === 2;

  return {
    tieId: tie.id,
    tieCode: tie.tieCode,
    roundName: tie.roundName,
    roundShortName: tie.roundShortName,
    legsFormat: tie.legsFormat,
    legNumber,
    knockoutTiebreak: tie.knockoutTiebreak,
    awayGoalsRule: tie.awayGoalsRule,
    isKnockoutDecider,
    leg1MatchId: leg1?.id ?? null,
    leg1HomeScore: leg1?.homeScore ?? null,
    leg1AwayScore: leg1?.awayScore ?? null,
    aggregateHome: tie.aggregateHome,
    aggregateAway: tie.aggregateAway,
    winnerClubId: tie.winnerClubId,
    decidedBy: tie.decidedBy,
  };
}

export function buildClubSummaryDto(params: {
  readonly club: MatchClubReadRecord | undefined;
  readonly clubId: string;
  readonly fedMeta: MatchFederationMetaRecord;
  readonly season: MatchSeasonRecord;
  readonly viewerRole: FederationMemberRole;
  readonly viewerClubId: string | null;
  readonly woCountByClubId: ReadonlyMap<string, number>;
}): MatchClubSummaryDto {
  const {
    club,
    clubId,
    fedMeta,
    season,
    viewerRole,
    viewerClubId,
    woCountByClubId,
  } = params;
  const isOccupied = club?.isOccupied ?? false;
  const masked = shouldMaskClubRoster({
    hidePreDrawnRoster: fedMeta.hidePreDrawnRoster,
    isPreDrawnRoster:
      season.status !== 'finished' && deriveIsPreDrawnRoster(season),
    assignmentMode: fedMeta.assignmentMode,
    viewerRole,
    viewerClubId,
    clubId,
    isOccupied,
  });

  return {
    id: clubId,
    name: club?.name ?? 'Clube',
    abbreviation: club?.abbreviation ?? 'CLB',
    logoUrl: club?.logoUrl ?? '',
    primaryColor: club?.primaryColor ?? null,
    managerId: club?.managerId ?? null,
    managerName: club?.managerName ?? null,
    isOccupied,
    isEconomyFrozen: club?.isEconomyFrozen ?? true,
    isRosterMasked: masked,
    // Regra: FED-MEM-02 (A18-14) — nunca vaza averageOvr de clube vago mascarado
    averageOvr: masked ? null : (club?.averageOvr ?? null),
    woCountInSeason: woCountByClubId.get(clubId) ?? 0,
  };
}

export function buildMatchPermissionsDto(params: {
  readonly policy: FullMatchPolicy;
  readonly seasonStatus: 'draft' | 'active' | 'finished';
  readonly actor: MatchPermissionActor;
  readonly match: Match;
  readonly round: MatchRound | null;
  readonly primaryReport: MatchReport | null;
  readonly openConflict: MatchConflict | null;
  readonly staffMembers: readonly MatchStaffMemberRecord[];
  readonly now: Date;
}): MatchPermissionsDto {
  const {
    policy,
    seasonStatus,
    actor,
    match,
    round,
    primaryReport,
    openConflict,
    staffMembers,
    now,
  } = params;

  if (seasonStatus !== 'active') {
    return {
      canSubmitReport: false,
      canHomologateDirectly: false,
      canConfirmPendingReport: false,
      canComplementPendingReport: false,
      canContestPendingReport: false,
      canRequestWalkover: false,
      canApplyDirectWalkover: false,
      canSchedule: false,
      canAcceptScheduleProposal: false,
      canResolveConflict: false,
      canResolveConflictAsSelfArbitration: false,
      canApplyConflictWalkover: false,
      canRequestConflictEvidence: false,
      canUploadConflictEvidence: false,
      canRectify: false,
    };
  }

  const deadlineExpired = isMatchDeadlineExpired(round, now);
  const roundIsOpen = round === null || round.isOpenForPlay;

  const target: MatchPermissionTarget = {
    homeClubId: match.homeClubId,
    awayClubId: match.awayClubId,
    status: match.status,
    isKnockout: match.isKnockout,
    roundIsOpen,
    isDeadlineExpired: deadlineExpired,
    primaryReportSubmittedByClubId: primaryReport?.submittedByClubId ?? null,
    primaryReportSubmittedByUserId: primaryReport?.submittedByUserId ?? null,
    hasComplementSubmitted: match.complementSubmittedAt !== null,
  };

  const playsInMatch = isActorParticipantInMatch(actor, match);
  const isAdmin = isMatchAdminRole(actor.role);
  const canSchedule =
    match.status === 'scheduled' && roundIsOpen && (playsInMatch || isAdmin);
  const canAcceptScheduleProposal =
    match.status === 'scheduled' &&
    match.scheduleStatus === 'proposed' &&
    playsInMatch &&
    match.proposedByClubId !== null &&
    match.proposedByClubId !== actor.clubId;

  const neutralCount = countNeutralArbitratorsForMatch({
    staffMembers,
    policy,
    match,
    excludeUserId: actor.userId,
  });

  const conflictScope: MatchConflictScope = openConflict?.scope ?? 'layer1';
  const arbitration = openConflict
    ? evaluateConflictArbitrationEligibility({
        policy,
        actor,
        match,
        conflictScope,
        neutralArbitratorsCount: neutralCount,
      })
    : null;

  const canApplyConflictWalkover =
    Boolean(arbitration?.allowed) && isAdmin && conflictScope === 'layer1';

  return {
    canSubmitReport: canActorSubmitMatchReport(policy, actor, target),
    canHomologateDirectly: canActorHomologateDirectlyOnSubmit(
      policy,
      actor,
      target,
    ),
    canConfirmPendingReport: canActorConfirmPendingReport(
      policy,
      actor,
      target,
    ),
    canComplementPendingReport: canActorComplementPendingReport(actor, target),
    canContestPendingReport: canActorContestPendingReport(actor, target),
    canRequestWalkover: canActorRequestWalkover(policy, actor, target),
    canApplyDirectWalkover: canActorApplyDirectWalkover(actor, target),
    canSchedule,
    canAcceptScheduleProposal,
    canResolveConflict: Boolean(arbitration?.allowed),
    canResolveConflictAsSelfArbitration: Boolean(
      arbitration?.allowed && arbitration.isSelfArbitration,
    ),
    canApplyConflictWalkover,
    canRequestConflictEvidence: Boolean(arbitration?.allowed),
    canUploadConflictEvidence:
      openConflict !== null && (playsInMatch || Boolean(arbitration?.allowed)),
    canRectify:
      match.status === 'confirmed' && canActorRectifyMatch(actor, seasonStatus),
  };
}

export function buildMatchSummaryItemDto(params: {
  readonly match: Match;
  readonly fedMeta: MatchFederationMetaRecord;
  readonly season: MatchSeasonRecord;
  readonly policy: FullMatchPolicy;
  readonly competition: MatchCompetitionMetaRecord | undefined;
  readonly round: MatchRound | null;
  readonly group: MatchStageGroupMetaRecord | null;
  readonly tie: MatchKnockoutTieMetaRecord | null;
  readonly tieMatches: readonly Match[];
  readonly clubsById: ReadonlyMap<string, MatchClubReadRecord>;
  readonly woCountByClubId: ReadonlyMap<string, number>;
  readonly primaryReport: MatchReport | null;
  readonly openConflict: MatchConflict | null;
  readonly irregularSuspendedPlayerIds: readonly string[];
  readonly actor: MatchPermissionActor;
  readonly staffMembers: readonly MatchStaffMemberRecord[];
  readonly now: Date;
}): MatchSummaryItemDto {
  const {
    match,
    fedMeta,
    season,
    policy,
    competition,
    round,
    group,
    tie,
    tieMatches,
    clubsById,
    woCountByClubId,
    primaryReport,
    openConflict,
    irregularSuspendedPlayerIds,
    actor,
    staffMembers,
    now,
  } = params;

  const stage = competition?.stages.find((s) => s.id === match.stageId);
  const deadlineExpired = isMatchDeadlineExpired(round, now);

  return {
    id: match.id,
    seasonId: match.seasonId,
    competitionId: match.competitionId,
    competitionName: competition?.name ?? 'Competição',
    competitionAcronym: competition?.acronym ?? 'CMP',
    competitionKind: competition?.kind ?? 'league',
    competitionColor: competition?.color ?? '#38BDF8',
    stageId: match.stageId,
    stageName: stage?.name ?? 'Fase',
    stageType: stage?.type ?? 'LEAGUE',
    groupId: match.groupId,
    groupName: group?.name ?? null,
    competitionRoundId: match.competitionRoundId,
    roundNumber: match.roundNumber,
    roundLabel:
      round?.label ??
      (match.roundNumber ? `Rodada ${match.roundNumber}` : null),
    roundStatus: round?.status ?? null,
    homeClub: buildClubSummaryDto({
      club: clubsById.get(match.homeClubId),
      clubId: match.homeClubId,
      fedMeta,
      season,
      viewerRole: actor.role,
      viewerClubId: actor.clubId,
      woCountByClubId,
    }),
    awayClub: buildClubSummaryDto({
      club: clubsById.get(match.awayClubId),
      clubId: match.awayClubId,
      fedMeta,
      season,
      viewerRole: actor.role,
      viewerClubId: actor.clubId,
      woCountByClubId,
    }),
    homeScore: match.homeScore,
    awayScore: match.awayScore,
    penaltiesHome: match.penaltiesHome,
    penaltiesAway: match.penaltiesAway,
    outcomeKind: match.outcomeKind,
    status: match.status,
    isWalkoverPending:
      match.status === 'pending_approval' &&
      (primaryReport?.isWalkoverRequest === true ||
        match.outcomeKind === 'wo_home' ||
        match.outcomeKind === 'wo_away'),
    registrationMethod: match.registrationMethod,
    scheduleStatus: match.scheduleStatus,
    scheduledAt: match.scheduledAt?.toISOString() ?? null,
    proposedByClubId: match.proposedByClubId,
    serverRoom: match.serverRoom,
    scheduleNote: match.scheduleNote,
    opensAt: round?.opensAt?.toISOString() ?? null,
    closesAt: round?.closesAt?.toISOString() ?? null,
    graceEndsAt: round?.graceEndsAt?.toISOString() ?? null,
    extendedClosesAt: round?.extendedClosesAt?.toISOString() ?? null,
    autoApprovalAt: match.autoApprovalAt?.toISOString() ?? null,
    isDeadlineExpired: deadlineExpired,
    hasComplementSubmitted: match.complementSubmittedAt !== null,
    confirmedAt: match.confirmedAt?.toISOString() ?? null,
    rectifiedAt: match.rectifiedAt?.toISOString() ?? null,
    motmPlayerId: match.motmPlayerId,
    hasIrregularSuspensionAlert: irregularSuspendedPlayerIds.length > 0,
    irregularSuspendedPlayerIds: [...irregularSuspendedPlayerIds],
    knockoutContext: buildKnockoutTieContextDto({ match, tie, tieMatches }),
    openConflictId: openConflict?.id ?? null,
    openConflictScope: openConflict?.scope ?? null,
    version: match.version,
    permissions: buildMatchPermissionsDto({
      policy,
      seasonStatus: season.status,
      actor,
      match,
      round,
      primaryReport,
      openConflict,
      staffMembers,
      now,
    }),
  };
}

/**
 * Regra: MAT-RPT-01, PLT-TEN-01 — Valida que todos os `attachmentIds` pertencem
 * a `(federationId, matchId, actorUserId)` e estão `status === 'pending'` antes de vincular ao relatório.
 */
export async function validatePendingAttachmentsForActor(params: {
  readonly matchRepository: MatchRepository;
  readonly federationId: string;
  readonly matchId: string;
  readonly actorUserId: string;
  readonly attachmentIds: readonly string[];
}): Promise<MatchAttachmentReadRecord[]> {
  const uniqueIds = Array.from(
    new Set(params.attachmentIds.map((id) => id.trim()).filter(Boolean)),
  );
  if (uniqueIds.length === 0) return [];

  const found = await params.matchRepository.findPendingAttachmentsByIds(
    params.federationId,
    params.matchId,
    uniqueIds,
  );

  if (found.length !== uniqueIds.length) {
    throw new MatchAttachmentInvalidError(
      'Um ou mais prints informados não existem, já foram vinculados ou pertencem a outra partida.',
    );
  }

  for (const att of found) {
    if (
      att.uploadedByUserId !== params.actorUserId ||
      att.status !== 'pending'
    ) {
      throw new MatchAttachmentInvalidError(
        'Apenas prints pendentes enviados pelo próprio usuário podem ser vinculados a esta súmula.',
      );
    }
  }

  return found;
}

export function buildOfficialEventsFromProposed(params: {
  readonly federationId: string;
  readonly seasonId: string;
  readonly matchId: string;
  readonly proposedEvents: readonly ProposedMatchEventInput[];
  readonly now: Date;
  readonly generateId: () => string;
}): MatchEvent[] {
  return params.proposedEvents.map(
    (ev) =>
      new MatchEvent(
        {
          federationId: params.federationId,
          seasonId: params.seasonId,
          matchId: params.matchId,
          clubId: ev.clubId,
          playerId: ev.playerId,
          relatedPlayerId: ev.relatedPlayerId ?? null,
          type: ev.type,
          goalStyle: ev.goalStyle ?? null,
          minute: ev.minute ?? null,
          createdAt: params.now,
        },
        params.generateId(),
      ),
  );
}

export function buildOfficialAppearancesFromProposed(params: {
  readonly federationId: string;
  readonly seasonId: string;
  readonly matchId: string;
  readonly proposedAppearances: readonly ProposedPlayerAppearanceInput[] | null;
  readonly motmPlayerId: string | null;
  readonly now: Date;
  readonly generateId: () => string;
}): MatchPlayerAppearance[] {
  if (!params.proposedAppearances || params.proposedAppearances.length === 0) {
    return [];
  }
  return params.proposedAppearances.map(
    (app) =>
      new MatchPlayerAppearance(
        {
          federationId: params.federationId,
          seasonId: params.seasonId,
          matchId: params.matchId,
          clubId: app.clubId,
          playerId: app.playerId,
          isStarter: app.isStarter,
          participated: app.participated,
          playedPosition: app.playedPosition ?? null,
          isGoalkeeperAppearance: app.isGoalkeeperAppearance === true,
          rating: app.rating ?? null,
          // Regra: MAT-RPT-01 — garante estritamente no máximo 1 MOTM na partida (evita violação `mapp_single_motm_per_match_key`)
          isMotm:
            params.motmPlayerId !== null
              ? app.playerId === params.motmPlayerId
              : app.isMotm === true,
          flaggedSuspendedIrregular: false,
          source: app.source,
          createdAt: params.now,
          updatedAt: params.now,
        },
        params.generateId(),
      ),
  );
}
