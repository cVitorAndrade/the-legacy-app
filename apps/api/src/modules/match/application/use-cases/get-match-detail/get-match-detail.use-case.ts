import { extractFullMatchPolicy } from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsPreDrawnRoster,
  shouldMaskClubRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import {
  MatchConflictRepository,
  MatchRepository,
  MatchRoundRepository,
  PlayerSuspensionRepository,
} from '../../../domain/repositories/match.repository';
import {
  computeYellowCardAccumulationState,
  detectIrregularSuspendedPlayers,
  type ConfirmedMatchForDisciplineTimeline,
} from '../../../domain/services/match-discipline.service';
import {
  ActiveSuspensionItemDto,
  MatchConflictDto,
  MatchDetailResponseDto,
  MatchReportDto,
} from '../../dtos/match-response.dto';
import {
  MatchFederationNotFoundError,
  MatchNotFoundError,
} from '../../errors/match.errors';
import { MatchFederationReadPort } from '../../ports/match-federation-read.port';
import { buildMatchSummaryItemDto } from '../../services/match-context-helper';

export interface GetMatchDetailRequest {
  readonly federationId: string;
  readonly matchId: string;
  readonly viewerUserId: string;
  readonly viewerRole: FederationMemberRole;
  readonly viewerClubId: string | null;
}

/**
 * Regra: PLT-TEN-01, FED-MEM-02, MAT-RPT-01, MAT-DIS-01, MAT-AUT-01 (A18-01, A18-07, A18-14)
 */
@Injectable()
export class GetMatchDetailUseCase {
  constructor(
    private readonly federationReadPort: MatchFederationReadPort,
    private readonly matchRepository: MatchRepository,
    private readonly conflictRepository: MatchConflictRepository,
    private readonly suspensionRepository: PlayerSuspensionRepository,
    private readonly roundRepository: MatchRoundRepository,
    private readonly clock: Clock,
  ) {}

  async execute(
    request: GetMatchDetailRequest,
  ): Promise<MatchDetailResponseDto> {
    const [fedMeta, match] = await Promise.all([
      this.federationReadPort.findFederationMeta(request.federationId),
      this.matchRepository.findById(request.federationId, request.matchId),
    ]);
    if (!fedMeta) {
      throw new MatchFederationNotFoundError();
    }
    if (!match) {
      throw new MatchNotFoundError(request.matchId);
    }

    const seasons = await this.federationReadPort.listSeasonsByFederation(
      request.federationId,
    );
    const season = seasons.find((s) => s.id === match.seasonId);
    if (!season) {
      throw new MatchNotFoundError(request.matchId);
    }

    const policy = extractFullMatchPolicy(
      season.operationsConfig,
      season.financesConfig,
      { economyModel: fedMeta.economyModel },
    );

    const [
      competitions,
      clubs,
      round,
      reports,
      attachments,
      events,
      appearances,
      conflicts,
      tiesMap,
      groupsMap,
      tieMatches,
      rosterPlayers,
      activeSuspensions,
      seasonMatches,
      seasonCardEvents,
      staffMembers,
    ] = await Promise.all([
      this.federationReadPort.listSeasonCompetitions(
        request.federationId,
        season.id,
      ),
      this.federationReadPort.listSeasonClubs(request.federationId, season.id),
      match.competitionRoundId
        ? this.roundRepository.findById(
            request.federationId,
            match.competitionRoundId,
          )
        : Promise.resolve(null),
      this.matchRepository.findReportsByMatch(request.federationId, match.id),
      this.matchRepository.findAttachmentsByMatch(
        request.federationId,
        match.id,
      ),
      this.matchRepository.findEventsByMatch(request.federationId, match.id),
      this.matchRepository.findAppearancesByMatch(
        request.federationId,
        match.id,
      ),
      this.conflictRepository.listByMatch(request.federationId, match.id),
      this.federationReadPort.listKnockoutTiesBySeason(
        request.federationId,
        season.id,
      ),
      this.federationReadPort.listStageGroupsBySeason(
        request.federationId,
        season.id,
      ),
      match.knockoutTieId
        ? this.matchRepository.listByKnockoutTie(
            request.federationId,
            match.knockoutTieId,
          )
        : Promise.resolve([]),
      this.federationReadPort.listSeasonClubPlayers(
        request.federationId,
        season.id,
        [match.homeClubId, match.awayClubId],
      ),
      this.suspensionRepository.listActiveForClubs({
        federationId: request.federationId,
        seasonId: season.id,
        clubIds: [match.homeClubId, match.awayClubId],
        competitionId:
          policy.cardCountScope === 'per_competition'
            ? match.competitionId
            : null,
      }),
      this.matchRepository.listBySeason(request.federationId, season.id),
      this.matchRepository.findCardEventsBySeason(
        request.federationId,
        season.id,
        policy.cardCountScope === 'per_competition'
          ? match.competitionId
          : undefined,
      ),
      this.federationReadPort.listFederationStaffMembers(request.federationId),
    ]);

    const competition = competitions.find((c) => c.id === match.competitionId);
    const clubsById = new Map(clubs.map((c) => [c.id, c]));
    const playerNameById = new Map(
      rosterPlayers.map((p) => [p.playerId, p.name]),
    );

    const woCountByClubId = new Map<string, number>();
    for (const m of seasonMatches) {
      if (m.status !== 'confirmed') continue;
      if (m.outcomeKind === 'wo_home') {
        woCountByClubId.set(
          m.awayClubId,
          (woCountByClubId.get(m.awayClubId) ?? 0) + 1,
        );
      } else if (m.outcomeKind === 'wo_away') {
        woCountByClubId.set(
          m.homeClubId,
          (woCountByClubId.get(m.homeClubId) ?? 0) + 1,
        );
      } else if (m.outcomeKind === 'wo_double') {
        woCountByClubId.set(
          m.homeClubId,
          (woCountByClubId.get(m.homeClubId) ?? 0) + 1,
        );
        woCountByClubId.set(
          m.awayClubId,
          (woCountByClubId.get(m.awayClubId) ?? 0) + 1,
        );
      }
    }

    // Evidências e anexos de cada conflito
    const conflictDetails = await Promise.all(
      conflicts.map(async (c) => {
        const [evReqs, cAtts] = await Promise.all([
          this.conflictRepository.listEvidenceRequestsByConflict(
            request.federationId,
            c.id,
          ),
          this.conflictRepository.listAttachmentsByConflict(
            request.federationId,
            c.id,
          ),
        ]);
        return { conflict: c, evReqs, cAtts };
      }),
    );

    const userIds = new Set<string>();
    for (const r of reports) userIds.add(r.submittedByUserId);
    for (const item of conflictDetails) {
      userIds.add(item.conflict.openedByUserId);
      if (item.conflict.resolvedByUserId) {
        userIds.add(item.conflict.resolvedByUserId);
      }
      for (const req of item.evReqs) userIds.add(req.requestedByUserId);
      for (const att of item.cAtts) userIds.add(att.uploadedByUserId);
    }
    const userNameById = await this.federationReadPort.findUserNamesByIds(
      Array.from(userIds),
    );

    const openConflict = conflicts.find((c) => c.status === 'open') ?? null;
    const primaryReport =
      reports.find((r) => r.reportRole === 'complement') ??
      reports.find((r) => r.reportRole === 'primary') ??
      reports[0] ??
      null;

    // Escalação irregular detectada em eventos confirmados/propostos e appearances
    const irregularFromEvents = detectIrregularSuspendedPlayers({
      activeSuspensions: activeSuspensions.filter(
        (s) => s.sourceMatchId !== match.id,
      ),
      events:
        events.length > 0
          ? events
          : (primaryReport?.proposedEvents.map((e) => ({
              playerId: e.playerId,
              relatedPlayerId: e.relatedPlayerId ?? null,
            })) ?? []),
      appearances:
        appearances.length > 0
          ? appearances
          : (primaryReport?.proposedAppearances?.map((a) => ({
              playerId: a.playerId,
              participated: a.participated,
            })) ?? []),
    });
    const irregularFromFlags = appearances
      .filter((a) => a.flaggedSuspendedIrregular)
      .map((a) => a.playerId);
    const irregularIds = Array.from(
      new Set([...irregularFromEvents, ...irregularFromFlags]),
    ).sort();

    // Acumulador real de cartões amarelos por clube
    const stageTypeById = new Map<
      string,
      'LEAGUE' | 'GROUP_STAGE' | 'KNOCKOUT'
    >();
    for (const c of competitions) {
      for (const s of c.stages) {
        stageTypeById.set(s.id, s.type);
      }
    }
    const confirmedTimeline: ConfirmedMatchForDisciplineTimeline[] =
      seasonMatches
        .filter((m) => m.status === 'confirmed')
        .map((m) => ({
          id: m.id,
          competitionId: m.competitionId,
          stageId: m.stageId,
          stageType: stageTypeById.get(m.stageId) ?? 'LEAGUE',
          roundNumber: m.roundNumber,
          knockoutRoundId: m.knockoutTieId
            ? (tiesMap.get(m.knockoutTieId)?.roundId ?? null)
            : null,
          homeClubId: m.homeClubId,
          awayClubId: m.awayClubId,
          outcomeKind: m.outcomeKind,
          confirmedAt: m.confirmedAt ?? m.updatedAt,
        }));

    const homeYellows = computeYellowCardAccumulationState({
      policy,
      clubId: match.homeClubId,
      competitionId: match.competitionId,
      confirmedMatchesInScope: confirmedTimeline,
      cardEventsInScope: seasonCardEvents,
    });
    const awayYellows = computeYellowCardAccumulationState({
      policy,
      clubId: match.awayClubId,
      competitionId: match.competitionId,
      confirmedMatchesInScope: confirmedTimeline,
      cardEventsInScope: seasonCardEvents,
    });

    const suspensionByPlayerId = new Map(
      activeSuspensions
        .filter((s) => s.status === 'active' && s.sourceMatchId !== match.id)
        .map((s) => [s.playerId, s]),
    );

    const isPreDrawnRoster =
      season.status !== 'finished' && deriveIsPreDrawnRoster(season);
    const isClubMasked = (clubId: string) =>
      shouldMaskClubRoster({
        hidePreDrawnRoster: fedMeta.hidePreDrawnRoster,
        isPreDrawnRoster,
        assignmentMode: fedMeta.assignmentMode,
        viewerRole: request.viewerRole,
        viewerClubId: request.viewerClubId,
        clubId,
        isOccupied: clubsById.get(clubId)?.isOccupied ?? false,
      });

    const mapRoster = (
      clubId: string,
      yellowMap: ReturnType<typeof computeYellowCardAccumulationState>,
    ) => {
      // Regra: FED-MEM-02 (A18-14) — oculta elenco de clube vago mascarado para não-admin
      if (isClubMasked(clubId)) return [];
      return rosterPlayers
        .filter((p) => p.clubId === clubId)
        .sort((a, b) => a.shirtNumber - b.shirtNumber)
        .map((p) => {
          const susp = suspensionByPlayerId.get(p.playerId);
          const yellow = yellowMap.get(p.playerId);
          return {
            playerId: p.playerId,
            name: p.name,
            shirtName: p.shirtName,
            shirtNumber: p.shirtNumber,
            position: p.registeredPosition,
            overall: p.overall,
            isSuspended: Boolean(susp),
            suspensionSummary: susp
              ? `SUSPENSO (${susp.matchesServed}/${susp.matchesRequired} — ${susp.reason})`
              : null,
            yellowCardsAccumulated: yellow?.yellowCardsAccumulated ?? 0,
            isAtCardRisk: yellow?.isAtCardRisk ?? false,
          };
        });
    };

    const now = this.clock.now();
    const summaryDto = buildMatchSummaryItemDto({
      match,
      fedMeta,
      season,
      policy,
      competition,
      round,
      group: match.groupId ? (groupsMap.get(match.groupId) ?? null) : null,
      tie: match.knockoutTieId
        ? (tiesMap.get(match.knockoutTieId) ?? null)
        : null,
      tieMatches,
      clubsById,
      woCountByClubId,
      primaryReport,
      openConflict,
      irregularSuspendedPlayerIds: irregularIds,
      actor: {
        userId: request.viewerUserId,
        role: request.viewerRole,
        clubId: request.viewerClubId,
      },
      staffMembers,
      now,
    });

    const reportDtos: MatchReportDto[] = reports.map((r) => ({
      id: r.id,
      submittedByUserId: r.submittedByUserId,
      submittedByName: userNameById.get(r.submittedByUserId) ?? 'Usuário',
      submittedByClubId: r.submittedByClubId,
      reportRole: r.reportRole,
      homeScore: r.homeScore,
      awayScore: r.awayScore,
      penaltiesHome: r.penaltiesHome,
      penaltiesAway: r.penaltiesAway,
      proposedEvents: r.proposedEvents.map((ev) => ({
        clubId: ev.clubId,
        playerId: ev.playerId,
        relatedPlayerId: ev.relatedPlayerId ?? null,
        type: ev.type,
        goalStyle: ev.goalStyle ?? null,
        minute: ev.minute ?? null,
      })),
      motmPlayerId: r.motmPlayerId,
      technicalStatsJson: r.technicalStatsJson,
      note: r.note,
      isWalkoverRequest: r.isWalkoverRequest,
      walkoverWinnerSide: r.walkoverWinnerSide,
      method: r.method,
      submittedAt: r.submittedAt.toISOString(),
      attachments: attachments
        .filter((a) => a.reportId === r.id)
        .map((a) => ({
          id: a.id,
          reportId: a.reportId,
          uploadedByUserId: a.uploadedByUserId,
          status: a.status,
          screenType: a.screenType,
          classifiedBy: a.classifiedBy,
          mimeType: a.mimeType,
          sizeBytes: a.sizeBytes,
          originalFileName: a.originalFileName,
          createdAt: a.createdAt.toISOString(),
        })),
    }));

    const conflictDtos: MatchConflictDto[] = conflictDetails.map(
      ({ conflict, evReqs, cAtts }) => ({
        id: conflict.id,
        scope: conflict.scope,
        homeReportId: conflict.homeReportId,
        awayReportId: conflict.awayReportId,
        openedByUserId: conflict.openedByUserId,
        openedByName: userNameById.get(conflict.openedByUserId) ?? 'Usuário',
        openedByClubId: conflict.openedByClubId,
        reason: conflict.reason,
        discrepancies: conflict.discrepancies,
        status: conflict.status,
        resolvedByUserId: conflict.resolvedByUserId,
        resolvedByName: conflict.resolvedByUserId
          ? (userNameById.get(conflict.resolvedByUserId) ?? 'Comissão')
          : null,
        isSelfArbitration: conflict.isSelfArbitration,
        verdict: conflict.verdict,
        justification: conflict.justification,
        version: conflict.version,
        openedAt: conflict.openedAt.toISOString(),
        resolvedAt: conflict.resolvedAt?.toISOString() ?? null,
        evidenceRequests: evReqs.map((er) => ({
          id: er.id,
          requestedByUserId: er.requestedByUserId,
          requestedByName: userNameById.get(er.requestedByUserId) ?? 'Comissão',
          targetClubId: er.targetClubId,
          targetSide: er.targetSide,
          message: er.message,
          status: er.status,
          dueAt: er.dueAt?.toISOString() ?? null,
          fulfilledAt: er.fulfilledAt?.toISOString() ?? null,
          createdAt: er.createdAt.toISOString(),
        })),
        attachments: cAtts.map((ca) => ({
          id: ca.id,
          evidenceRequestId: ca.evidenceRequestId,
          uploadedByUserId: ca.uploadedByUserId,
          uploadedByName: userNameById.get(ca.uploadedByUserId) ?? 'Usuário',
          uploadedByClubId: ca.uploadedByClubId,
          mimeType: ca.mimeType,
          sizeBytes: ca.sizeBytes,
          originalFileName: ca.originalFileName,
          note: ca.note,
          createdAt: ca.createdAt.toISOString(),
        })),
      }),
    );

    const mapSusp = (clubId: string): ActiveSuspensionItemDto[] =>
      activeSuspensions
        .filter((s) => s.clubId === clubId && s.status === 'active')
        .map((s) => ({
          id: s.id,
          playerId: s.playerId,
          playerName: playerNameById.get(s.playerId) ?? null,
          clubId: s.clubId,
          competitionId: s.competitionId,
          reason: s.reason,
          matchesRequired: s.matchesRequired,
          matchesServed: s.matchesServed,
          remainingMatches: s.remainingMatches,
          status: s.status,
        }));

    return {
      federationId: fedMeta.id,
      timezone: fedMeta.timezone,
      seasonId: season.id,
      seasonStatus: season.status,
      policy,
      match: summaryDto,
      technicalStats: match.technicalStatsJson,
      reports: reportDtos,
      events: events.map((e) => ({
        id: e.id,
        clubId: e.clubId,
        playerId: e.playerId,
        playerName: e.playerId
          ? (playerNameById.get(e.playerId) ?? null)
          : null,
        relatedPlayerId: e.relatedPlayerId,
        relatedPlayerName: e.relatedPlayerId
          ? (playerNameById.get(e.relatedPlayerId) ?? null)
          : null,
        type: e.type,
        goalStyle: e.goalStyle,
        minute: e.minute,
      })),
      appearances: appearances.map((a) => ({
        id: a.id,
        clubId: a.clubId,
        playerId: a.playerId,
        playerName: playerNameById.get(a.playerId) ?? null,
        isStarter: a.isStarter,
        participated: a.participated,
        playedPosition: a.playedPosition,
        isGoalkeeperAppearance: a.isGoalkeeperAppearance,
        rating: a.rating,
        isMotm: a.isMotm,
        flaggedSuspendedIrregular: a.flaggedSuspendedIrregular,
        source: a.source,
      })),
      conflicts: conflictDtos,
      homeActiveSuspensions: mapSusp(match.homeClubId),
      awayActiveSuspensions: mapSusp(match.awayClubId),
      homeRoster: mapRoster(match.homeClubId, homeYellows),
      awayRoster: mapRoster(match.awayClubId, awayYellows),
    };
  }
}
