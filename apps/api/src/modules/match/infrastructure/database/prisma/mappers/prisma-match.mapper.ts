import {
  type CardCountScope,
  type CompetitionRoundStatus,
  type ContractMatchEventType,
  type ContractMatchGoalStyle,
  type ContractMatchOutcomeKind,
  type ContractMatchRegistrationMethod,
  type ContractMatchScheduleStatus,
  type ContractMatchStatus,
  type MatchClassificationSource,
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
  type PlayerSuspensionResetRule,
  type PlayerSuspensionStatus,
} from '@repo/contracts';
import {
  Prisma,
  type CompetitionRound as PrismaCompetitionRound,
  type Match as PrismaMatch,
  type MatchConflict as PrismaMatchConflict,
  type MatchConflictAttachment as PrismaMatchConflictAttachment,
  type MatchConflictEvidenceRequest as PrismaMatchConflictEvidenceRequest,
  type MatchEvent as PrismaMatchEvent,
  type MatchPlayerAppearance as PrismaMatchPlayerAppearance,
  type MatchReport as PrismaMatchReport,
  type MatchReportAttachment as PrismaMatchReportAttachment,
  type PlayerSuspension as PrismaPlayerSuspension,
} from '@repo/database';
import {
  MatchConflict,
  MatchConflictAttachment,
  MatchConflictEvidenceRequest,
  type ConflictDiscrepancyItem,
} from 'src/modules/match/domain/entities/match-conflict.entity';
import { MatchEvent } from 'src/modules/match/domain/entities/match-event.entity';
import { MatchPlayerAppearance } from 'src/modules/match/domain/entities/match-player-appearance.entity';
import {
  MatchReport,
  type ProposedMatchEventInput,
  type ProposedPlayerAppearanceInput,
} from 'src/modules/match/domain/entities/match-report.entity';
import { MatchRound } from 'src/modules/match/domain/entities/match-round.entity';
import { Match } from 'src/modules/match/domain/entities/match.entity';
import { PlayerSuspension } from 'src/modules/match/domain/entities/player-suspension.entity';
import { type MatchAttachmentReadRecord } from 'src/modules/match/domain/repositories/match.repository';
import { JsonObject } from 'src/shared/domain/types/json.type';

function toNullableJsonObject(
  value: Prisma.JsonValue | null | undefined,
): JsonObject | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  return value as unknown as JsonObject;
}

function toJsonInputOrDbNull(
  value: unknown,
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput {
  if (value === null || value === undefined) {
    return Prisma.DbNull;
  }
  return value as Prisma.InputJsonValue;
}

function parseProposedEvents(
  raw: Prisma.JsonValue | null | undefined,
): ProposedMatchEventInput[] {
  if (!Array.isArray(raw)) return [];
  const items: ProposedMatchEventInput[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const rec = entry as Record<string, unknown>;
    if (typeof rec['clubId'] !== 'string' || typeof rec['type'] !== 'string') {
      continue;
    }
    items.push({
      clubId: rec['clubId'],
      playerId: typeof rec['playerId'] === 'string' ? rec['playerId'] : null,
      relatedPlayerId:
        typeof rec['relatedPlayerId'] === 'string'
          ? rec['relatedPlayerId']
          : null,
      type: rec['type'] as ContractMatchEventType,
      goalStyle:
        typeof rec['goalStyle'] === 'string'
          ? (rec['goalStyle'] as ContractMatchGoalStyle)
          : null,
      minute: typeof rec['minute'] === 'number' ? rec['minute'] : null,
    });
  }
  return items;
}

function parseProposedAppearances(
  raw: Prisma.JsonValue | null | undefined,
): ProposedPlayerAppearanceInput[] | null {
  if (!Array.isArray(raw)) return null;
  const items: ProposedPlayerAppearanceInput[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const rec = entry as Record<string, unknown>;
    if (
      typeof rec['clubId'] !== 'string' ||
      typeof rec['playerId'] !== 'string'
    ) {
      continue;
    }
    items.push({
      clubId: rec['clubId'],
      playerId: rec['playerId'],
      isStarter: rec['isStarter'] === true,
      participated: rec['participated'] !== false,
      playedPosition:
        typeof rec['playedPosition'] === 'string'
          ? rec['playedPosition']
          : null,
      isGoalkeeperAppearance: rec['isGoalkeeperAppearance'] === true,
      rating: typeof rec['rating'] === 'number' ? rec['rating'] : null,
      isMotm: rec['isMotm'] === true,
      source: rec['source'] === 'ai' ? 'ai' : 'manual',
    });
  }
  return items;
}

function parseDiscrepancies(
  raw: Prisma.JsonValue | null | undefined,
): ConflictDiscrepancyItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ConflictDiscrepancyItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const rec = entry as Record<string, unknown>;
    if (
      typeof rec['field'] !== 'string' ||
      typeof rec['summary'] !== 'string'
    ) {
      continue;
    }
    items.push({
      layer: rec['layer'] === 'layer2' ? 'layer2' : 'layer1',
      field: rec['field'],
      summary: rec['summary'],
    });
  }
  return items;
}

export class PrismaMatchMapper {
  static toMatchDomain(raw: PrismaMatch): Match {
    return new Match(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        competitionId: raw.competitionId,
        stageId: raw.stageId,
        competitionRoundId: raw.competitionRoundId,
        groupId: raw.groupId,
        knockoutTieId: raw.knockoutTieId,
        legNumber: raw.legNumber,
        roundNumber: raw.roundNumber,
        homeClubId: raw.homeClubId,
        awayClubId: raw.awayClubId,
        homeScore: raw.homeScore,
        awayScore: raw.awayScore,
        penaltiesHome: raw.penaltiesHome,
        penaltiesAway: raw.penaltiesAway,
        outcomeKind: raw.outcomeKind as ContractMatchOutcomeKind,
        status: raw.status as ContractMatchStatus,
        registrationMethod:
          raw.registrationMethod as ContractMatchRegistrationMethod | null,
        scheduleStatus: raw.scheduleStatus as ContractMatchScheduleStatus,
        scheduledAt: raw.scheduledAt,
        proposedByClubId: raw.proposedByClubId,
        serverRoom: raw.serverRoom,
        scheduleNote: raw.scheduleNote,
        autoApprovalAt: raw.autoApprovalAt,
        complementSubmittedAt: raw.complementSubmittedAt,
        complementSubmittedByUserId: raw.complementSubmittedByUserId,
        confirmedAt: raw.confirmedAt,
        rectifiedAt: raw.rectifiedAt,
        rectifiedByUserId: raw.rectifiedByUserId,
        motmPlayerId: raw.motmPlayerId,
        technicalStatsJson: toNullableJsonObject(raw.technicalStatsJson),
        version: raw.version,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toMatchUpdateData(match: Match): Prisma.MatchUncheckedUpdateManyInput {
    return {
      homeScore: match.homeScore,
      awayScore: match.awayScore,
      penaltiesHome: match.penaltiesHome,
      penaltiesAway: match.penaltiesAway,
      outcomeKind: match.outcomeKind,
      status: match.status,
      registrationMethod: match.registrationMethod,
      scheduleStatus: match.scheduleStatus,
      scheduledAt: match.scheduledAt,
      proposedByClubId: match.proposedByClubId,
      serverRoom: match.serverRoom,
      scheduleNote: match.scheduleNote,
      autoApprovalAt: match.autoApprovalAt,
      complementSubmittedAt: match.complementSubmittedAt,
      complementSubmittedByUserId: match.complementSubmittedByUserId,
      confirmedAt: match.confirmedAt,
      rectifiedAt: match.rectifiedAt,
      rectifiedByUserId: match.rectifiedByUserId,
      motmPlayerId: match.motmPlayerId,
      technicalStatsJson: toJsonInputOrDbNull(match.technicalStatsJson),
      version: match.version,
      updatedAt: match.updatedAt,
    };
  }

  static toReportDomain(raw: PrismaMatchReport): MatchReport {
    return new MatchReport(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        matchId: raw.matchId,
        submittedByUserId: raw.submittedByUserId,
        submittedByClubId: raw.submittedByClubId,
        reportRole: raw.reportRole as MatchReportRole,
        homeScore: raw.homeScore,
        awayScore: raw.awayScore,
        penaltiesHome: raw.penaltiesHome,
        penaltiesAway: raw.penaltiesAway,
        proposedEvents: parseProposedEvents(raw.proposedEventsJson),
        proposedAppearances: parseProposedAppearances(
          raw.proposedAppearancesJson,
        ),
        motmPlayerId: raw.motmPlayerId,
        technicalStatsJson: toNullableJsonObject(raw.technicalStatsJson),
        note: raw.note,
        isWalkoverRequest: raw.isWalkoverRequest,
        walkoverWinnerSide: raw.walkoverWinnerSide as MatchWalkoverSide | null,
        method: raw.method as ContractMatchRegistrationMethod,
        idempotencyKey: raw.idempotencyKey,
        submittedAt: raw.submittedAt,
        createdAt: raw.createdAt,
      },
      raw.id,
    );
  }

  static toReportPersistence(
    report: MatchReport,
  ): Prisma.MatchReportUncheckedCreateInput {
    return {
      id: report.id,
      federationId: report.federationId,
      seasonId: report.seasonId,
      matchId: report.matchId,
      submittedByUserId: report.submittedByUserId,
      submittedByClubId: report.submittedByClubId,
      reportRole: report.reportRole,
      homeScore: report.homeScore,
      awayScore: report.awayScore,
      penaltiesHome: report.penaltiesHome,
      penaltiesAway: report.penaltiesAway,
      proposedEventsJson:
        report.proposedEvents as unknown as Prisma.InputJsonValue,
      proposedAppearancesJson: toJsonInputOrDbNull(report.proposedAppearances),
      motmPlayerId: report.motmPlayerId,
      technicalStatsJson: toJsonInputOrDbNull(report.technicalStatsJson),
      note: report.note,
      isWalkoverRequest: report.isWalkoverRequest,
      walkoverWinnerSide: report.walkoverWinnerSide,
      method: report.method,
      idempotencyKey: report.idempotencyKey,
      submittedAt: report.submittedAt,
      createdAt: report.createdAt,
    };
  }

  static toAttachmentReadRecord(
    raw: PrismaMatchReportAttachment,
  ): MatchAttachmentReadRecord {
    return {
      id: raw.id,
      federationId: raw.federationId,
      seasonId: raw.seasonId,
      matchId: raw.matchId,
      reportId: raw.reportId,
      uploadedByUserId: raw.uploadedByUserId,
      status: raw.status === 'linked' ? 'linked' : 'pending',
      screenType: raw.screenType as MatchProofScreenType,
      classifiedBy: raw.classifiedBy === 'ai' ? 'ai' : 'manual',
      storageKey: raw.storageKey,
      mimeType: raw.mimeType as MatchProofMimeType,
      sizeBytes: raw.sizeBytes,
      sha256: raw.sha256,
      originalFileName: raw.originalFileName,
      createdAt: raw.createdAt,
    };
  }

  static toEventDomain(raw: PrismaMatchEvent): MatchEvent {
    return new MatchEvent(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        matchId: raw.matchId,
        clubId: raw.clubId,
        playerId: raw.playerId,
        relatedPlayerId: raw.relatedPlayerId,
        type: raw.type as ContractMatchEventType,
        goalStyle: raw.goalStyle as ContractMatchGoalStyle | null,
        minute: raw.minute,
        createdAt: raw.createdAt,
      },
      raw.id,
    );
  }

  static toEventPersistence(
    event: MatchEvent,
  ): Prisma.MatchEventCreateManyInput {
    return {
      id: event.id,
      federationId: event.federationId,
      seasonId: event.seasonId,
      matchId: event.matchId,
      clubId: event.clubId,
      playerId: event.playerId,
      relatedPlayerId: event.relatedPlayerId,
      type: event.type,
      goalStyle: event.goalStyle,
      minute: event.minute,
      createdAt: event.createdAt,
    };
  }

  static toAppearanceDomain(
    raw: PrismaMatchPlayerAppearance,
  ): MatchPlayerAppearance {
    return new MatchPlayerAppearance(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        matchId: raw.matchId,
        clubId: raw.clubId,
        playerId: raw.playerId,
        isStarter: raw.isStarter,
        participated: raw.participated,
        playedPosition: raw.playedPosition,
        isGoalkeeperAppearance: raw.isGoalkeeperAppearance,
        rating: raw.rating !== null ? Number(raw.rating) : null,
        isMotm: raw.isMotm,
        flaggedSuspendedIrregular: raw.flaggedSuspendedIrregular,
        source: raw.source as MatchClassificationSource,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toAppearancePersistence(
    app: MatchPlayerAppearance,
  ): Prisma.MatchPlayerAppearanceCreateManyInput {
    return {
      id: app.id,
      federationId: app.federationId,
      seasonId: app.seasonId,
      matchId: app.matchId,
      clubId: app.clubId,
      playerId: app.playerId,
      isStarter: app.isStarter,
      participated: app.participated,
      playedPosition: app.playedPosition,
      isGoalkeeperAppearance: app.isGoalkeeperAppearance,
      rating: app.rating !== null ? new Prisma.Decimal(app.rating) : null,
      isMotm: app.isMotm,
      flaggedSuspendedIrregular: app.flaggedSuspendedIrregular,
      source: app.source,
      createdAt: app.createdAt,
      updatedAt: app.updatedAt,
    };
  }

  static toConflictDomain(raw: PrismaMatchConflict): MatchConflict {
    return new MatchConflict(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        matchId: raw.matchId,
        scope: raw.scope as MatchConflictScope,
        homeReportId: raw.homeReportId,
        awayReportId: raw.awayReportId,
        openedByUserId: raw.openedByUserId,
        openedByClubId: raw.openedByClubId,
        reason: raw.reason,
        discrepancies: parseDiscrepancies(raw.discrepanciesJson),
        status: raw.status as MatchConflictStatus,
        resolvedByUserId: raw.resolvedByUserId,
        isSelfArbitration: raw.isSelfArbitration,
        verdict: raw.verdict as MatchConflictVerdict | null,
        officialEvents: raw.officialEventsJson
          ? parseProposedEvents(raw.officialEventsJson)
          : null,
        justification: raw.justification,
        version: raw.version,
        openedAt: raw.openedAt,
        resolvedAt: raw.resolvedAt,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toConflictPersistence(
    conflict: MatchConflict,
  ): Prisma.MatchConflictUncheckedCreateInput {
    return {
      id: conflict.id,
      federationId: conflict.federationId,
      seasonId: conflict.seasonId,
      matchId: conflict.matchId,
      scope: conflict.scope,
      homeReportId: conflict.homeReportId,
      awayReportId: conflict.awayReportId,
      openedByUserId: conflict.openedByUserId,
      openedByClubId: conflict.openedByClubId,
      reason: conflict.reason,
      discrepanciesJson:
        conflict.discrepancies as unknown as Prisma.InputJsonValue,
      status: conflict.status,
      resolvedByUserId: conflict.resolvedByUserId,
      isSelfArbitration: conflict.isSelfArbitration,
      verdict: conflict.verdict,
      officialEventsJson: toJsonInputOrDbNull(conflict.officialEvents),
      justification: conflict.justification,
      version: conflict.version,
      openedAt: conflict.openedAt,
      resolvedAt: conflict.resolvedAt,
      createdAt: conflict.createdAt,
      updatedAt: conflict.updatedAt,
    };
  }

  static toEvidenceRequestDomain(
    raw: PrismaMatchConflictEvidenceRequest,
  ): MatchConflictEvidenceRequest {
    return new MatchConflictEvidenceRequest(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        matchId: raw.matchId,
        conflictId: raw.conflictId,
        requestedByUserId: raw.requestedByUserId,
        targetClubId: raw.targetClubId,
        targetSide: raw.targetSide as MatchConflictEvidenceTargetSide,
        message: raw.message,
        status: raw.status as MatchConflictEvidenceRequestStatus,
        dueAt: raw.dueAt,
        fulfilledAt: raw.fulfilledAt,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toEvidenceRequestPersistence(
    req: MatchConflictEvidenceRequest,
  ): Prisma.MatchConflictEvidenceRequestUncheckedCreateInput {
    return {
      id: req.id,
      federationId: req.federationId,
      seasonId: req.seasonId,
      matchId: req.matchId,
      conflictId: req.conflictId,
      requestedByUserId: req.requestedByUserId,
      targetClubId: req.targetClubId,
      targetSide: req.targetSide,
      message: req.message,
      status: req.status,
      dueAt: req.dueAt,
      fulfilledAt: req.fulfilledAt,
      createdAt: req.createdAt,
      updatedAt: req.updatedAt,
    };
  }

  static toConflictAttachmentDomain(
    raw: PrismaMatchConflictAttachment,
  ): MatchConflictAttachment {
    return new MatchConflictAttachment(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        matchId: raw.matchId,
        conflictId: raw.conflictId,
        evidenceRequestId: raw.evidenceRequestId,
        uploadedByUserId: raw.uploadedByUserId,
        uploadedByClubId: raw.uploadedByClubId,
        storageKey: raw.storageKey,
        mimeType: raw.mimeType as MatchProofMimeType,
        sizeBytes: raw.sizeBytes,
        sha256: raw.sha256,
        originalFileName: raw.originalFileName,
        note: raw.note,
        createdAt: raw.createdAt,
      },
      raw.id,
    );
  }

  static toConflictAttachmentPersistence(
    att: MatchConflictAttachment,
  ): Prisma.MatchConflictAttachmentUncheckedCreateInput {
    return {
      id: att.id,
      federationId: att.federationId,
      seasonId: att.seasonId,
      matchId: att.matchId,
      conflictId: att.conflictId,
      evidenceRequestId: att.evidenceRequestId,
      uploadedByUserId: att.uploadedByUserId,
      uploadedByClubId: att.uploadedByClubId,
      storageKey: att.storageKey,
      mimeType: att.mimeType,
      sizeBytes: att.sizeBytes,
      sha256: att.sha256,
      originalFileName: att.originalFileName,
      note: att.note,
      createdAt: att.createdAt,
    };
  }

  static toSuspensionDomain(raw: PrismaPlayerSuspension): PlayerSuspension {
    return new PlayerSuspension(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        competitionId: raw.competitionId,
        playerId: raw.playerId,
        clubId: raw.clubId,
        sourceMatchId: raw.sourceMatchId,
        sourceEventId: raw.sourceEventId,
        reason: raw.reason as PlayerSuspensionReason,
        cardScopeApplied: raw.cardScopeApplied as CardCountScope,
        matchesRequired: raw.matchesRequired,
        matchesServed: raw.matchesServed,
        status: raw.status as PlayerSuspensionStatus,
        resetRuleApplied:
          raw.resetRuleApplied as PlayerSuspensionResetRule | null,
        version: raw.version,
        createdAt: raw.createdAt,
        resolvedAt: raw.resolvedAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toSuspensionPersistence(
    susp: PlayerSuspension,
  ): Prisma.PlayerSuspensionCreateManyInput {
    return {
      id: susp.id,
      federationId: susp.federationId,
      seasonId: susp.seasonId,
      competitionId: susp.competitionId,
      playerId: susp.playerId,
      clubId: susp.clubId,
      sourceMatchId: susp.sourceMatchId,
      sourceEventId: susp.sourceEventId,
      reason: susp.reason,
      cardScopeApplied: susp.cardScopeApplied,
      matchesRequired: susp.matchesRequired,
      matchesServed: susp.matchesServed,
      status: susp.status,
      resetRuleApplied: susp.resetRuleApplied,
      version: susp.version,
      createdAt: susp.createdAt,
      resolvedAt: susp.resolvedAt,
      updatedAt: susp.updatedAt,
    };
  }

  static toRoundDomain(raw: PrismaCompetitionRound): MatchRound {
    return new MatchRound(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        competitionId: raw.competitionId,
        stageId: raw.stageId,
        roundNumber: raw.roundNumber,
        label: raw.label,
        opensAt: raw.opensAt,
        closesAt: raw.closesAt,
        graceEndsAt: raw.graceEndsAt,
        extendedClosesAt: raw.extendedClosesAt,
        status: raw.status as CompetitionRoundStatus,
        closedAt: raw.closedAt,
        payrollBilledAt: raw.payrollBilledAt,
        trainingProcessedAt: raw.trainingProcessedAt,
        version: raw.version,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }
}
