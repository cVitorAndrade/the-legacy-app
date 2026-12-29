import {
  ClubChangeRequest as PrismaClubChangeRequest,
  ClubDrawCheckin as PrismaClubDrawCheckin,
  ClubDrawSession as PrismaClubDrawSession,
  ClubPreferenceRequest as PrismaClubPreferenceRequest,
  FederationJoinRequest as PrismaFederationJoinRequest,
  Prisma,
} from '@repo/database';
import {
  CLUB_CHANGE_REQUEST_STATUSES,
  ClubChangeRequest,
  ClubChangeRequestStatus,
} from 'src/modules/federation/domain/entities/club-change-request.entity';
import { ClubDrawCheckin } from 'src/modules/federation/domain/entities/club-draw-checkin.entity';
import {
  CLUB_DRAW_SESSION_STATUSES,
  ClubDrawSession,
  ClubDrawSessionStatus,
} from 'src/modules/federation/domain/entities/club-draw-session.entity';
import {
  CLUB_PREFERENCE_REQUEST_STATUSES,
  ClubPreferenceRequest,
  ClubPreferenceRequestStatus,
} from 'src/modules/federation/domain/entities/club-preference-request.entity';
import {
  FEDERATION_JOIN_REQUEST_STATUSES,
  FederationJoinRequest,
  FederationJoinRequestStatus,
} from 'src/modules/federation/domain/entities/federation-join-request.entity';
import {
  CLUB_DRAW_MODES,
  ClubDrawMode,
} from 'src/modules/federation/domain/enums/federation.enum';
import { ClubDrawPairRecord } from 'src/modules/federation/domain/services/club-draw.service';
import { DomainError } from 'src/shared/domain/errors/domain.error';

const VALID_JOIN_STATUSES = new Set<string>(FEDERATION_JOIN_REQUEST_STATUSES);
const VALID_PREF_STATUSES = new Set<string>(CLUB_PREFERENCE_REQUEST_STATUSES);
const VALID_CHANGE_STATUSES = new Set<string>(CLUB_CHANGE_REQUEST_STATUSES);
const VALID_DRAW_STATUSES = new Set<string>(CLUB_DRAW_SESSION_STATUSES);
const VALID_DRAW_MODES = new Set<string>(CLUB_DRAW_MODES);

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

function parseIdArray(raw: Prisma.JsonValue, field: string): string[] {
  if (!Array.isArray(raw)) {
    throw new DomainError(
      `Campo ${field} da sessão de sorteio está corrompido no banco de dados.`,
      { code: 'INVALID_CLUB_DRAW_SESSION' },
    );
  }
  return raw.map((item) => {
    if (!isNonEmptyString(item)) {
      throw new DomainError(
        `Item de ${field} corrompido na sessão de sorteio.`,
        { code: 'INVALID_CLUB_DRAW_SESSION' },
      );
    }
    return item.trim();
  });
}

function parseDrawPairs(raw: Prisma.JsonValue): ClubDrawPairRecord[] {
  if (!Array.isArray(raw)) {
    throw new DomainError(
      'Campo pairsJson da sessão de sorteio está corrompido no banco de dados.',
      { code: 'INVALID_CLUB_DRAW_SESSION' },
    );
  }

  return raw.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new DomainError(
        'Item de pairsJson corrompido na sessão de sorteio.',
        { code: 'INVALID_CLUB_DRAW_SESSION' },
      );
    }
    const record = item as Record<string, unknown>;
    if (
      !isPositiveInteger(record.order) ||
      !isNonEmptyString(record.memberId) ||
      !isNonEmptyString(record.memberName) ||
      !isNonEmptyString(record.memberUsername) ||
      !isNonEmptyString(record.clubId) ||
      !isNonEmptyString(record.clubName) ||
      !isNonEmptyString(record.clubAbbreviation) ||
      !isNonEmptyString(record.divisionId) ||
      !isNonEmptyString(record.divisionName) ||
      !isPositiveInteger(record.divisionLevel) ||
      !isNonEmptyString(record.potLabel)
    ) {
      throw new DomainError(
        'Estrutura de par do sorteio corrompida no banco de dados.',
        { code: 'INVALID_CLUB_DRAW_SESSION' },
      );
    }

    return {
      order: record.order,
      memberId: record.memberId,
      memberName: record.memberName,
      memberUsername: record.memberUsername,
      clubId: record.clubId,
      clubName: record.clubName,
      clubAbbreviation: record.clubAbbreviation,
      divisionId: record.divisionId,
      divisionName: record.divisionName,
      divisionLevel: record.divisionLevel,
      potLabel: record.potLabel,
    };
  });
}

export class PrismaFederationOnboardingMapper {
  static toJoinRequestPersistence(
    entity: FederationJoinRequest,
  ): Prisma.FederationJoinRequestUncheckedCreateInput {
    return {
      id: entity.id,
      federationId: entity.federationId,
      userId: entity.userId,
      message: entity.message,
      status: entity.status,
      reviewedByUserId: entity.reviewedByUserId,
      reviewedAt: entity.reviewedAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toJoinRequestDomain(
    raw: PrismaFederationJoinRequest,
  ): FederationJoinRequest {
    if (!VALID_JOIN_STATUSES.has(raw.status)) {
      throw new DomainError(
        `status corrompido em federation_join_requests: "${raw.status}".`,
        { code: 'INVALID_JOIN_REQUEST' },
      );
    }

    return new FederationJoinRequest(
      {
        federationId: raw.federationId,
        userId: raw.userId,
        message: raw.message,
        status: raw.status as FederationJoinRequestStatus,
        reviewedByUserId: raw.reviewedByUserId,
        reviewedAt: raw.reviewedAt,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toPreferenceRequestPersistence(
    entity: ClubPreferenceRequest,
  ): Prisma.ClubPreferenceRequestUncheckedCreateInput {
    return {
      id: entity.id,
      federationId: entity.federationId,
      seasonId: entity.seasonId,
      memberId: entity.memberId,
      preferredClubIds: entity.preferredClubIds,
      anyAvailableClub: entity.anyAvailableClub,
      note: entity.note,
      status: entity.status,
      assignedClubId: entity.assignedClubId,
      resolvedByUserId: entity.resolvedByUserId,
      resolvedAt: entity.resolvedAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toPreferenceRequestDomain(
    raw: PrismaClubPreferenceRequest,
  ): ClubPreferenceRequest {
    if (!VALID_PREF_STATUSES.has(raw.status)) {
      throw new DomainError(
        `status corrompido em club_preference_requests: "${raw.status}".`,
        { code: 'INVALID_CLUB_PREFERENCE_REQUEST' },
      );
    }

    return new ClubPreferenceRequest(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        memberId: raw.memberId,
        preferredClubIds: raw.preferredClubIds,
        anyAvailableClub: raw.anyAvailableClub,
        note: raw.note,
        status: raw.status as ClubPreferenceRequestStatus,
        assignedClubId: raw.assignedClubId,
        resolvedByUserId: raw.resolvedByUserId,
        resolvedAt: raw.resolvedAt,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toChangeRequestPersistence(
    entity: ClubChangeRequest,
  ): Prisma.ClubChangeRequestUncheckedCreateInput {
    return {
      id: entity.id,
      federationId: entity.federationId,
      seasonId: entity.seasonId,
      memberId: entity.memberId,
      currentClubId: entity.currentClubId,
      requestedClubId: entity.requestedClubId,
      reason: entity.reason,
      status: entity.status,
      reviewedByUserId: entity.reviewedByUserId,
      reviewedAt: entity.reviewedAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toChangeRequestDomain(
    raw: PrismaClubChangeRequest,
  ): ClubChangeRequest {
    if (!VALID_CHANGE_STATUSES.has(raw.status)) {
      throw new DomainError(
        `status corrompido em club_change_requests: "${raw.status}".`,
        { code: 'INVALID_CLUB_CHANGE_REQUEST' },
      );
    }

    return new ClubChangeRequest(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        memberId: raw.memberId,
        currentClubId: raw.currentClubId,
        requestedClubId: raw.requestedClubId,
        reason: raw.reason,
        status: raw.status as ClubChangeRequestStatus,
        reviewedByUserId: raw.reviewedByUserId,
        reviewedAt: raw.reviewedAt,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toDrawSessionPersistence(
    entity: ClubDrawSession,
  ): Prisma.ClubDrawSessionUncheckedCreateInput {
    return {
      id: entity.id,
      federationId: entity.federationId,
      seasonId: entity.seasonId,
      roundNumber: entity.roundNumber,
      drawMode: entity.drawMode,
      seed: entity.seed,
      serverNonce: entity.serverNonce,
      fingerprint: entity.fingerprint,
      respectDivisions: entity.respectDivisions,
      status: entity.status,
      pairsJson: entity.pairs as unknown as Prisma.InputJsonValue,
      unassignedClubIdsJson:
        entity.unassignedClubIds as unknown as Prisma.InputJsonValue,
      unassignedMemberIdsJson:
        entity.unassignedMemberIds as unknown as Prisma.InputJsonValue,
      executedByUserId: entity.executedByUserId,
      executedAt: entity.executedAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toDrawSessionDomain(raw: PrismaClubDrawSession): ClubDrawSession {
    if (!VALID_DRAW_STATUSES.has(raw.status)) {
      throw new DomainError(
        `status corrompido em club_draw_sessions: "${raw.status}".`,
        { code: 'INVALID_CLUB_DRAW_SESSION' },
      );
    }
    if (!VALID_DRAW_MODES.has(raw.drawMode)) {
      throw new DomainError(
        `drawMode corrompido em club_draw_sessions: "${raw.drawMode}".`,
        { code: 'INVALID_CLUB_DRAW_SESSION' },
      );
    }

    return new ClubDrawSession(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        roundNumber: raw.roundNumber,
        drawMode: raw.drawMode as ClubDrawMode,
        seed: raw.seed,
        serverNonce: raw.serverNonce,
        fingerprint: raw.fingerprint,
        respectDivisions: raw.respectDivisions,
        status: raw.status as ClubDrawSessionStatus,
        pairs: parseDrawPairs(raw.pairsJson),
        unassignedClubIds: parseIdArray(
          raw.unassignedClubIdsJson,
          'unassignedClubIdsJson',
        ),
        unassignedMemberIds: parseIdArray(
          raw.unassignedMemberIdsJson,
          'unassignedMemberIdsJson',
        ),
        executedByUserId: raw.executedByUserId,
        executedAt: raw.executedAt,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toDrawCheckinPersistence(
    entity: ClubDrawCheckin,
  ): Prisma.ClubDrawCheckinUncheckedCreateInput {
    return {
      id: entity.id,
      federationId: entity.federationId,
      sessionId: entity.sessionId,
      memberId: entity.memberId,
      potDivisionId: entity.potDivisionId,
      checkedInAt: entity.checkedInAt,
    };
  }

  static toDrawCheckinDomain(raw: PrismaClubDrawCheckin): ClubDrawCheckin {
    return new ClubDrawCheckin(
      {
        federationId: raw.federationId,
        sessionId: raw.sessionId,
        memberId: raw.memberId,
        potDivisionId: raw.potDivisionId,
        checkedInAt: raw.checkedInAt,
      },
      raw.id,
    );
  }
}
