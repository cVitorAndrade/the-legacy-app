import { type CompetitionRoundStatus } from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import {
  MatchComplementAlreadySubmittedError,
  MatchIdempotencyConflictError,
  MatchStatusInvalidError,
} from 'src/modules/match/application/errors/match.errors';
import {
  MatchConflict,
  MatchConflictAttachment,
  MatchConflictEvidenceRequest,
} from 'src/modules/match/domain/entities/match-conflict.entity';
import { MatchEvent } from 'src/modules/match/domain/entities/match-event.entity';
import { MatchPlayerAppearance } from 'src/modules/match/domain/entities/match-player-appearance.entity';
import { MatchReport } from 'src/modules/match/domain/entities/match-report.entity';
import { MatchRound } from 'src/modules/match/domain/entities/match-round.entity';
import { Match } from 'src/modules/match/domain/entities/match.entity';
import { PlayerSuspension } from 'src/modules/match/domain/entities/player-suspension.entity';
import {
  MatchAttachmentReadRecord,
  MatchConflictRepository,
  MatchListFilter,
  MatchListPage,
  MatchRepository,
  MatchRoundRepository,
  MatchSweeperCandidate,
  PlayerSuspensionRepository,
  RoundSweeperCandidate,
} from 'src/modules/match/domain/repositories/match.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaMatchMapper } from '../mappers/prisma-match.mapper';

function extractP2002Tokens(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  const candidate = error as {
    code?: unknown;
    message?: unknown;
    meta?: {
      target?: unknown;
      constraint?: unknown;
      driverAdapterError?: {
        cause?: {
          originalMessage?: unknown;
          constraint?: {
            fields?: unknown;
            index?: unknown;
          };
        };
      };
    };
  };
  if (candidate.code !== 'P2002') return null;
  const parts: string[] = [];
  if (Array.isArray(candidate.meta?.target)) {
    for (const item of candidate.meta.target) {
      if (typeof item === 'string') parts.push(item);
    }
  } else if (typeof candidate.meta?.target === 'string') {
    parts.push(candidate.meta.target);
  }
  if (typeof candidate.meta?.constraint === 'string') {
    parts.push(candidate.meta.constraint);
  }
  const adapterCause = candidate.meta?.driverAdapterError?.cause;
  const adapterConstraint = adapterCause?.constraint;
  if (Array.isArray(adapterConstraint?.fields)) {
    for (const field of adapterConstraint.fields) {
      if (typeof field === 'string') parts.push(field);
    }
  }
  if (typeof adapterConstraint?.index === 'string') {
    parts.push(adapterConstraint.index);
  }
  if (typeof adapterCause?.originalMessage === 'string') {
    parts.push(adapterCause.originalMessage);
  }
  if (typeof candidate.message === 'string') {
    parts.push(candidate.message);
  }
  return parts.join(' ').toLowerCase();
}

@Injectable()
export class PrismaMatchRepository implements MatchRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async findById(federationId: string, matchId: string): Promise<Match | null> {
    const raw = await this.prismaService.match.findFirst({
      where: { id: matchId, federationId },
    });
    return raw ? PrismaMatchMapper.toMatchDomain(raw) : null;
  }

  async lockMatchForUpdate(
    federationId: string,
    matchId: string,
  ): Promise<Match | null> {
    // Regra: consistencia-e-concorrencia, PLT-TEN-01 — lock pessimista escopado por tenant
    const lockedIds = await this.prismaService.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`SELECT "id" FROM "matches" WHERE "id" = ${matchId} AND "federationId" = ${federationId} FOR UPDATE`,
    );
    if (lockedIds.length === 0) return null;
    return this.findById(federationId, matchId);
  }

  async saveWithOptimisticLock(
    match: Match,
    expectedVersion: number,
  ): Promise<boolean> {
    const updated = await this.prismaService.match.updateMany({
      where: {
        id: match.id,
        federationId: match.federationId,
        version: expectedVersion,
      },
      data: PrismaMatchMapper.toMatchUpdateData(match),
    });
    return updated.count > 0;
  }

  async listPaginated(filter: MatchListFilter): Promise<MatchListPage> {
    const andClauses: Prisma.MatchWhereInput[] = [
      { federationId: filter.federationId, seasonId: filter.seasonId },
    ];
    if (filter.competitionId) {
      andClauses.push({ competitionId: filter.competitionId });
    }
    if (filter.stageId) {
      andClauses.push({ stageId: filter.stageId });
    }
    if (filter.roundNumber !== undefined) {
      andClauses.push({ roundNumber: filter.roundNumber });
    }
    if (filter.groupId) {
      andClauses.push({ groupId: filter.groupId });
    }
    if (filter.status) {
      andClauses.push({ status: filter.status });
    }
    if (filter.clubId) {
      andClauses.push({
        OR: [{ homeClubId: filter.clubId }, { awayClubId: filter.clubId }],
      });
    }
    if (filter.clubIdsSearch && filter.clubIdsSearch.length > 0) {
      andClauses.push({
        OR: [
          { homeClubId: { in: [...filter.clubIdsSearch] } },
          { awayClubId: { in: [...filter.clubIdsSearch] } },
        ],
      });
    }

    const where: Prisma.MatchWhereInput = { AND: andClauses };
    const skip = Math.max(0, (filter.page - 1) * filter.limit);

    const [total, rows] = await Promise.all([
      this.prismaService.match.count({ where }),
      this.prismaService.match.findMany({
        where,
        orderBy: [
          { roundNumber: 'asc' },
          { legNumber: 'asc' },
          { createdAt: 'asc' },
          { id: 'asc' },
        ],
        skip,
        take: filter.limit,
      }),
    ]);

    return {
      total,
      items: rows.map((r) => PrismaMatchMapper.toMatchDomain(r)),
    };
  }

  async listBySeason(
    federationId: string,
    seasonId: string,
    competitionId?: string,
  ): Promise<Match[]> {
    const rows = await this.prismaService.match.findMany({
      where: {
        federationId,
        seasonId,
        ...(competitionId ? { competitionId } : {}),
      },
      orderBy: [{ roundNumber: 'asc' }, { legNumber: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toMatchDomain(r));
  }

  async listByRound(
    federationId: string,
    competitionRoundId: string,
  ): Promise<Match[]> {
    const rows = await this.prismaService.match.findMany({
      where: { federationId, competitionRoundId },
      orderBy: [{ legNumber: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toMatchDomain(r));
  }

  async listByKnockoutTie(
    federationId: string,
    knockoutTieId: string,
  ): Promise<Match[]> {
    const rows = await this.prismaService.match.findMany({
      where: { federationId, knockoutTieId },
      orderBy: [{ legNumber: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toMatchDomain(r));
  }

  async countUnconfirmedInRound(
    federationId: string,
    competitionRoundId: string,
  ): Promise<number> {
    return this.prismaService.match.count({
      where: {
        federationId,
        competitionRoundId,
        status: { not: 'confirmed' },
      },
    });
  }

  async countUnconfirmedInStage(
    federationId: string,
    stageId: string,
  ): Promise<number> {
    return this.prismaService.match.count({
      where: {
        federationId,
        stageId,
        status: { not: 'confirmed' },
      },
    });
  }

  async findReportsByMatch(
    federationId: string,
    matchId: string,
  ): Promise<MatchReport[]> {
    const rows = await this.prismaService.matchReport.findMany({
      where: { federationId, matchId },
      orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toReportDomain(r));
  }

  async findReportByIdempotencyKey(
    federationId: string,
    idempotencyKey: string,
  ): Promise<MatchReport | null> {
    const raw = await this.prismaService.matchReport.findUnique({
      where: {
        federationId_idempotencyKey: {
          federationId,
          idempotencyKey,
        },
      },
    });
    return raw ? PrismaMatchMapper.toReportDomain(raw) : null;
  }

  async createReport(report: MatchReport): Promise<void> {
    try {
      await this.prismaService.matchReport.create({
        data: PrismaMatchMapper.toReportPersistence(report),
      });
    } catch (error: unknown) {
      const tokens = extractP2002Tokens(error);
      if (tokens !== null) {
        if (tokens.includes('single_complement')) {
          throw new MatchComplementAlreadySubmittedError();
        }
        if (tokens.includes('idempotencykey')) {
          throw new MatchIdempotencyConflictError(report.idempotencyKey);
        }
      }
      throw error;
    }
  }

  async findAttachmentsByMatch(
    federationId: string,
    matchId: string,
  ): Promise<MatchAttachmentReadRecord[]> {
    const rows = await this.prismaService.matchReportAttachment.findMany({
      where: { federationId, matchId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toAttachmentReadRecord(r));
  }

  async findPendingAttachmentsByIds(
    federationId: string,
    matchId: string,
    attachmentIds: readonly string[],
  ): Promise<MatchAttachmentReadRecord[]> {
    if (attachmentIds.length === 0) return [];
    const rows = await this.prismaService.matchReportAttachment.findMany({
      where: {
        federationId,
        matchId,
        id: { in: [...attachmentIds] },
        status: 'pending',
      },
    });
    return rows.map((r) => PrismaMatchMapper.toAttachmentReadRecord(r));
  }

  async linkAttachmentsToReport(params: {
    federationId: string;
    matchId: string;
    reportId: string;
    attachmentIds: readonly string[];
    updatedAt: Date;
  }): Promise<number> {
    if (params.attachmentIds.length === 0) return 0;
    const res = await this.prismaService.matchReportAttachment.updateMany({
      where: {
        federationId: params.federationId,
        matchId: params.matchId,
        id: { in: [...params.attachmentIds] },
        status: 'pending',
      },
      data: {
        status: 'linked',
        reportId: params.reportId,
        expiresAt: null,
        updatedAt: params.updatedAt,
      },
    });
    return res.count;
  }

  async findEventsByMatch(
    federationId: string,
    matchId: string,
  ): Promise<MatchEvent[]> {
    const rows = await this.prismaService.matchEvent.findMany({
      where: { federationId, matchId },
      orderBy: [{ minute: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toEventDomain(r));
  }

  async findCardEventsBySeason(
    federationId: string,
    seasonId: string,
    competitionId?: string,
  ): Promise<
    Array<{
      readonly id: string;
      readonly matchId: string;
      readonly competitionId: string;
      readonly stageId: string;
      readonly roundNumber: number | null;
      readonly clubId: string;
      readonly playerId: string;
      readonly type: 'yellow' | 'second_yellow' | 'red';
      readonly confirmedAt: Date;
    }>
  > {
    const rows = await this.prismaService.matchEvent.findMany({
      where: {
        federationId,
        seasonId,
        type: { in: ['yellow', 'second_yellow', 'red'] },
        playerId: { not: null },
        match: {
          federationId,
          seasonId,
          status: 'confirmed',
          ...(competitionId ? { competitionId } : {}),
        },
      },
      select: {
        id: true,
        matchId: true,
        clubId: true,
        playerId: true,
        type: true,
        match: {
          select: {
            competitionId: true,
            stageId: true,
            roundNumber: true,
            confirmedAt: true,
            updatedAt: true,
          },
        },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    return rows
      .filter((r): r is typeof r & { playerId: string } => r.playerId !== null)
      .map((r) => ({
        id: r.id,
        matchId: r.matchId,
        competitionId: r.match.competitionId,
        stageId: r.match.stageId,
        roundNumber: r.match.roundNumber,
        clubId: r.clubId,
        playerId: r.playerId,
        type: r.type as 'yellow' | 'second_yellow' | 'red',
        confirmedAt: r.match.confirmedAt ?? r.match.updatedAt,
      }));
  }

  async replaceEventsForMatch(
    federationId: string,
    matchId: string,
    events: readonly MatchEvent[],
  ): Promise<void> {
    await this.prismaService.matchEvent.deleteMany({
      where: { federationId, matchId },
    });
    if (events.length > 0) {
      await this.prismaService.matchEvent.createMany({
        data: events.map((e) => PrismaMatchMapper.toEventPersistence(e)),
      });
    }
  }

  async findAppearancesByMatch(
    federationId: string,
    matchId: string,
  ): Promise<MatchPlayerAppearance[]> {
    const rows = await this.prismaService.matchPlayerAppearance.findMany({
      where: { federationId, matchId },
      orderBy: [{ clubId: 'asc' }, { isStarter: 'desc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toAppearanceDomain(r));
  }

  async replaceAppearancesForMatch(
    federationId: string,
    matchId: string,
    appearances: readonly MatchPlayerAppearance[],
  ): Promise<void> {
    await this.prismaService.matchPlayerAppearance.deleteMany({
      where: { federationId, matchId },
    });
    if (appearances.length > 0) {
      await this.prismaService.matchPlayerAppearance.createMany({
        data: appearances.map((a) =>
          PrismaMatchMapper.toAppearancePersistence(a),
        ),
      });
    }
  }

  async findDueAutoApprovalMatches(
    now: Date,
    limit: number,
  ): Promise<MatchSweeperCandidate[]> {
    const rows = await this.prismaService.match.findMany({
      where: {
        status: 'pending_approval',
        autoApprovalAt: { lte: now },
      },
      select: {
        id: true,
        federationId: true,
        seasonId: true,
        competitionId: true,
      },
      orderBy: [{ autoApprovalAt: 'asc' }, { id: 'asc' }],
      take: limit,
    });
    return rows;
  }
}

@Injectable()
export class PrismaMatchConflictRepository implements MatchConflictRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async findById(
    federationId: string,
    conflictId: string,
  ): Promise<MatchConflict | null> {
    const raw = await this.prismaService.matchConflict.findFirst({
      where: { id: conflictId, federationId },
    });
    return raw ? PrismaMatchMapper.toConflictDomain(raw) : null;
  }

  async findOpenByMatch(
    federationId: string,
    matchId: string,
  ): Promise<MatchConflict | null> {
    const raw = await this.prismaService.matchConflict.findFirst({
      where: { federationId, matchId, status: 'open' },
    });
    return raw ? PrismaMatchMapper.toConflictDomain(raw) : null;
  }

  async listByMatch(
    federationId: string,
    matchId: string,
  ): Promise<MatchConflict[]> {
    const rows = await this.prismaService.matchConflict.findMany({
      where: { federationId, matchId },
      orderBy: [{ openedAt: 'desc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toConflictDomain(r));
  }

  async listOpenBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<MatchConflict[]> {
    const rows = await this.prismaService.matchConflict.findMany({
      where: { federationId, seasonId, status: 'open' },
      orderBy: [{ openedAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toConflictDomain(r));
  }

  async create(conflict: MatchConflict): Promise<void> {
    try {
      await this.prismaService.matchConflict.create({
        data: PrismaMatchMapper.toConflictPersistence(conflict),
      });
    } catch (error: unknown) {
      const tokens = extractP2002Tokens(error);
      if (tokens !== null && tokens.includes('single_open')) {
        throw new MatchStatusInvalidError(
          'Esta partida já possui um conflito de arbitragem aberto.',
        );
      }
      throw error;
    }
  }

  async saveWithOptimisticLock(
    conflict: MatchConflict,
    expectedVersion: number,
  ): Promise<boolean> {
    const updated = await this.prismaService.matchConflict.updateMany({
      where: {
        id: conflict.id,
        federationId: conflict.federationId,
        version: expectedVersion,
      },
      data: {
        status: conflict.status,
        resolvedByUserId: conflict.resolvedByUserId,
        isSelfArbitration: conflict.isSelfArbitration,
        verdict: conflict.verdict,
        officialEventsJson:
          conflict.officialEvents === null
            ? Prisma.DbNull
            : (conflict.officialEvents as unknown as Prisma.InputJsonValue),
        justification: conflict.justification,
        resolvedAt: conflict.resolvedAt,
        version: conflict.version,
        updatedAt: conflict.updatedAt,
      },
    });
    return updated.count > 0;
  }

  async listEvidenceRequestsByConflict(
    federationId: string,
    conflictId: string,
  ): Promise<MatchConflictEvidenceRequest[]> {
    const rows = await this.prismaService.matchConflictEvidenceRequest.findMany(
      {
        where: { federationId, conflictId },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      },
    );
    return rows.map((r) => PrismaMatchMapper.toEvidenceRequestDomain(r));
  }

  async findEvidenceRequestById(
    federationId: string,
    evidenceRequestId: string,
  ): Promise<MatchConflictEvidenceRequest | null> {
    const raw = await this.prismaService.matchConflictEvidenceRequest.findFirst(
      {
        where: { id: evidenceRequestId, federationId },
      },
    );
    return raw ? PrismaMatchMapper.toEvidenceRequestDomain(raw) : null;
  }

  async createEvidenceRequest(
    request: MatchConflictEvidenceRequest,
  ): Promise<void> {
    await this.prismaService.matchConflictEvidenceRequest.create({
      data: PrismaMatchMapper.toEvidenceRequestPersistence(request),
    });
  }

  async markEvidenceRequestFulfilled(params: {
    federationId: string;
    evidenceRequestId: string;
    fulfilledAt: Date;
  }): Promise<void> {
    await this.prismaService.matchConflictEvidenceRequest.updateMany({
      where: {
        id: params.evidenceRequestId,
        federationId: params.federationId,
        status: 'pending',
      },
      data: {
        status: 'fulfilled',
        fulfilledAt: params.fulfilledAt,
        updatedAt: params.fulfilledAt,
      },
    });
  }

  async listAttachmentsByConflict(
    federationId: string,
    conflictId: string,
  ): Promise<MatchConflictAttachment[]> {
    const rows = await this.prismaService.matchConflictAttachment.findMany({
      where: { federationId, conflictId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toConflictAttachmentDomain(r));
  }

  async createAttachment(attachment: MatchConflictAttachment): Promise<void> {
    await this.prismaService.matchConflictAttachment.create({
      data: PrismaMatchMapper.toConflictAttachmentPersistence(attachment),
    });
  }
}

@Injectable()
export class PrismaPlayerSuspensionRepository
  implements PlayerSuspensionRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async listBySeason(
    federationId: string,
    seasonId: string,
    competitionId?: string | null,
  ): Promise<PlayerSuspension[]> {
    const rows = await this.prismaService.playerSuspension.findMany({
      where: {
        federationId,
        seasonId,
        ...(competitionId !== undefined ? { competitionId } : {}),
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toSuspensionDomain(r));
  }

  async listActiveForClubs(params: {
    federationId: string;
    seasonId: string;
    clubIds: readonly string[];
    competitionId?: string | null;
  }): Promise<PlayerSuspension[]> {
    if (params.clubIds.length === 0) return [];
    const rows = await this.prismaService.playerSuspension.findMany({
      where: {
        federationId: params.federationId,
        seasonId: params.seasonId,
        clubId: { in: [...params.clubIds] },
        status: 'active',
        ...(params.competitionId !== undefined
          ? { competitionId: params.competitionId }
          : {}),
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toSuspensionDomain(r));
  }

  async createMany(suspensions: readonly PlayerSuspension[]): Promise<void> {
    if (suspensions.length === 0) return;
    await this.prismaService.playerSuspension.createMany({
      data: suspensions.map((s) =>
        PrismaMatchMapper.toSuspensionPersistence(s),
      ),
    });
  }

  async saveMany(suspensions: readonly PlayerSuspension[]): Promise<void> {
    for (const s of suspensions) {
      await this.prismaService.playerSuspension.updateMany({
        where: { id: s.id, federationId: s.federationId },
        data: {
          matchesServed: s.matchesServed,
          status: s.status,
          resetRuleApplied: s.resetRuleApplied,
          resolvedAt: s.resolvedAt,
          version: s.version,
          updatedAt: s.updatedAt,
        },
      });
    }
  }

  async deleteBySourceMatch(
    federationId: string,
    sourceMatchId: string,
  ): Promise<void> {
    await this.prismaService.playerSuspension.deleteMany({
      where: { federationId, sourceMatchId },
    });
  }
}

@Injectable()
export class PrismaMatchRoundRepository implements MatchRoundRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async findById(
    federationId: string,
    roundId: string,
  ): Promise<MatchRound | null> {
    const raw = await this.prismaService.competitionRound.findFirst({
      where: { id: roundId, federationId },
    });
    return raw ? PrismaMatchMapper.toRoundDomain(raw) : null;
  }

  async lockRoundForUpdate(
    federationId: string,
    roundId: string,
  ): Promise<MatchRound | null> {
    const lockedIds = await this.prismaService.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`SELECT "id" FROM "competition_rounds" WHERE "id" = ${roundId} AND "federationId" = ${federationId} FOR UPDATE`,
    );
    if (lockedIds.length === 0) return null;
    return this.findById(federationId, roundId);
  }

  async listByCompetition(
    federationId: string,
    competitionId: string,
  ): Promise<MatchRound[]> {
    const rows = await this.prismaService.competitionRound.findMany({
      where: { federationId, competitionId },
      orderBy: [{ roundNumber: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toRoundDomain(r));
  }

  async listByStage(
    federationId: string,
    stageId: string,
  ): Promise<MatchRound[]> {
    const rows = await this.prismaService.competitionRound.findMany({
      where: { federationId, stageId },
      orderBy: [{ roundNumber: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => PrismaMatchMapper.toRoundDomain(r));
  }

  async listBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<MatchRound[]> {
    const rows = await this.prismaService.competitionRound.findMany({
      where: { federationId, seasonId },
      orderBy: [
        { competitionId: 'asc' },
        { roundNumber: 'asc' },
        { id: 'asc' },
      ],
    });
    return rows.map((r) => PrismaMatchMapper.toRoundDomain(r));
  }

  async findNextRoundInStage(
    federationId: string,
    stageId: string,
    currentRoundNumber: number,
  ): Promise<MatchRound | null> {
    const raw = await this.prismaService.competitionRound.findFirst({
      where: {
        federationId,
        stageId,
        roundNumber: { gt: currentRoundNumber },
      },
      orderBy: [{ roundNumber: 'asc' }, { id: 'asc' }],
    });
    return raw ? PrismaMatchMapper.toRoundDomain(raw) : null;
  }

  async saveWithOptimisticLock(
    round: MatchRound,
    expectedVersion: number,
  ): Promise<boolean> {
    const updated = await this.prismaService.competitionRound.updateMany({
      where: {
        id: round.id,
        federationId: round.federationId,
        version: expectedVersion,
      },
      data: {
        opensAt: round.opensAt,
        closesAt: round.closesAt,
        graceEndsAt: round.graceEndsAt,
        extendedClosesAt: round.extendedClosesAt,
        status: round.status,
        closedAt: round.closedAt,
        payrollBilledAt: round.payrollBilledAt,
        trainingProcessedAt: round.trainingProcessedAt,
        version: round.version,
        updatedAt: round.updatedAt,
      },
    });
    return updated.count > 0;
  }

  async findDueRoundsForTransition(
    now: Date,
    limit: number,
    excludeRoundIds?: readonly string[],
  ): Promise<RoundSweeperCandidate[]> {
    const rows = await this.prismaService.competitionRound.findMany({
      where: {
        ...(excludeRoundIds && excludeRoundIds.length > 0
          ? { id: { notIn: [...excludeRoundIds] } }
          : {}),
        OR: [
          { status: 'open', closesAt: { lte: now } },
          { status: 'grace', graceEndsAt: { lte: now } },
          { status: 'extended', extendedClosesAt: { lte: now } },
        ],
      },
      select: {
        id: true,
        federationId: true,
        seasonId: true,
        competitionId: true,
        stageId: true,
        status: true,
      },
      orderBy: [{ closesAt: 'asc' }, { id: 'asc' }],
      take: limit,
    });
    return rows.map((r) => ({
      ...r,
      status: r.status as CompetitionRoundStatus,
    }));
  }
}
