import type {
  DraftRoomConfigSnapshot,
  DraftSimulationResult,
  DraftTurnSlot,
} from '@repo/draft-core';
import { DraftSession as PrismaDraftSession, Prisma } from '@repo/database';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { DraftSession } from '../../../../domain/entities/draft-session.entity';
import {
  DRAFT_MODES,
  DRAFT_SESSION_KINDS,
  DRAFT_SESSION_STATUSES,
  DraftSessionKind,
  DraftSessionMode,
  DraftSessionStatus,
} from '../../../../domain/enums/draft.enum';

const VALID_KINDS = new Set<string>(DRAFT_SESSION_KINDS);
const VALID_MODES = new Set<string>(DRAFT_MODES);
const VALID_STATUSES = new Set<string>(DRAFT_SESSION_STATUSES);

function assertRecord(
  raw: Prisma.JsonValue,
  field: string,
): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DomainError(
      `Campo JSON "${field}" corrompido em draft_sessions.`,
      { code: 'CORRUPTED_DRAFT_SESSION' },
    );
  }
  return raw as Record<string, unknown>;
}

function assertArray(raw: Prisma.JsonValue, field: string): unknown[] {
  if (!Array.isArray(raw)) {
    throw new DomainError(
      `Campo JSON "${field}" corrompido em draft_sessions (array esperado).`,
      { code: 'CORRUPTED_DRAFT_SESSION' },
    );
  }
  return raw;
}

export class PrismaDraftSessionMapper {
  static toDomain(raw: PrismaDraftSession): DraftSession {
    if (!VALID_KINDS.has(raw.kind)) {
      throw new DomainError(`kind corrompido em draft_sessions: ${raw.kind}`, {
        code: 'CORRUPTED_DRAFT_SESSION',
      });
    }
    if (!VALID_MODES.has(raw.mode)) {
      throw new DomainError(`mode corrompido em draft_sessions: ${raw.mode}`, {
        code: 'CORRUPTED_DRAFT_SESSION',
      });
    }
    if (!VALID_STATUSES.has(raw.status)) {
      throw new DomainError(
        `status corrompido em draft_sessions: ${raw.status}`,
        { code: 'CORRUPTED_DRAFT_SESSION' },
      );
    }

    const configObj = assertRecord(
      raw.configSnapshotJson,
      'configSnapshotJson',
    );
    const clubOrderArr = assertArray(raw.clubOrderJson, 'clubOrderJson');
    const scheduleArr = assertArray(raw.scheduleJson, 'scheduleJson');

    const clubOrder: string[] = [];
    for (const item of clubOrderArr) {
      if (typeof item !== 'string') {
        throw new DomainError(
          'Elemento inválido em clubOrderJson de draft_sessions.',
          { code: 'CORRUPTED_DRAFT_SESSION' },
        );
      }
      clubOrder.push(item);
    }

    const balancedPreview =
      raw.balancedPreviewJson !== null &&
      typeof raw.balancedPreviewJson === 'object' &&
      !Array.isArray(raw.balancedPreviewJson)
        ? (raw.balancedPreviewJson as unknown as DraftSimulationResult)
        : null;

    return new DraftSession(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        kind: raw.kind as DraftSessionKind,
        mode: raw.mode as DraftSessionMode,
        status: raw.status as DraftSessionStatus,
        allowVacantClubs: raw.allowVacantClubs,
        configVersion: raw.configVersion,
        configSnapshot: configObj as unknown as DraftRoomConfigSnapshot,
        snapshotFingerprint: raw.snapshotFingerprint,
        serverNonce: raw.serverNonce ?? null,
        clubOrder,
        schedule: scheduleArr as unknown as DraftTurnSlot[],
        currentSlotIndex: raw.currentSlotIndex,
        turnStartedAt: raw.turnStartedAt,
        turnEndsAt: raw.turnEndsAt,
        pausedRemainingMs: raw.pausedRemainingMs,
        rerollCount: raw.rerollCount,
        balancedPreview,
        sequence: raw.sequence,
        version: raw.version,
        startedAt: raw.startedAt,
        completedAt: raw.completedAt,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toPersistence(
    session: DraftSession,
  ): Prisma.DraftSessionUncheckedCreateInput {
    return {
      id: session.id,
      federationId: session.federationId,
      seasonId: session.seasonId,
      kind: session.kind,
      mode: session.mode,
      status: session.status,
      allowVacantClubs: session.allowVacantClubs,
      configVersion: session.configVersion,
      configSnapshotJson:
        session.configSnapshot as unknown as Prisma.InputJsonValue,
      snapshotFingerprint: session.snapshotFingerprint,
      serverNonce: session.serverNonce,
      clubOrderJson: session.clubOrder as unknown as Prisma.InputJsonValue,
      scheduleJson: session.schedule as unknown as Prisma.InputJsonValue,
      currentSlotIndex: session.currentSlotIndex,
      turnStartedAt: session.turnStartedAt,
      turnEndsAt: session.turnEndsAt,
      pausedRemainingMs: session.pausedRemainingMs,
      rerollCount: session.rerollCount,
      balancedPreviewJson:
        session.balancedPreview !== null
          ? (session.balancedPreview as unknown as Prisma.InputJsonValue)
          : Prisma.DbNull,
      sequence: session.sequence,
      version: session.version,
      startedAt: session.startedAt,
      completedAt: session.completedAt,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
  }
}
