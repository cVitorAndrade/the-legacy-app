import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import { DraftConflictError } from 'src/modules/draft/application/errors/draft.errors';
import { DraftSession } from 'src/modules/draft/domain/entities/draft-session.entity';
import {
  DRAFT_AUCTION_LOT_STATUSES,
  DRAFT_PICK_ORIGINS,
  DraftAuctionLotStatus,
  DraftPickOrigin,
  DraftSessionKind,
} from 'src/modules/draft/domain/enums/draft.enum';
import {
  DraftAuctionBidPersistedRecord,
  DraftAuctionLotPersistedRecord,
  DraftPickPersistedRecord,
  DraftRoomEventPersistedRecord,
  DraftRoomRepository,
  DraftShortlistPersistedRecord,
  ExpiredDraftTimerCandidate,
} from 'src/modules/draft/domain/repositories/draft-room.repository';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaDraftSessionMapper } from '../mappers/prisma-draft-session.mapper';

const VALID_ORIGINS = new Set<string>(DRAFT_PICK_ORIGINS);
const VALID_LOT_STATUSES = new Set<string>(DRAFT_AUCTION_LOT_STATUSES);
const VALID_ACTOR_ROLES = new Set<string>([
  'owner',
  'admin',
  'commissioner',
  'member',
  'system',
]);

function toJsonObject(raw: Prisma.JsonValue | null | undefined): JsonObject {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  return raw as unknown as JsonObject;
}

function parseOrigin(raw: string): DraftPickOrigin {
  if (!VALID_ORIGINS.has(raw)) {
    throw new DomainError(`origin corrompido em draft_picks: "${raw}"`, {
      code: 'CORRUPTED_DRAFT_PICK',
    });
  }
  return raw as DraftPickOrigin;
}

function parseLotStatus(raw: string): DraftAuctionLotStatus {
  if (!VALID_LOT_STATUSES.has(raw)) {
    throw new DomainError(`status corrompido em draft_auction_lots: "${raw}"`, {
      code: 'CORRUPTED_DRAFT_LOT',
    });
  }
  return raw as DraftAuctionLotStatus;
}

function parseActorRole(
  raw: string,
): 'owner' | 'admin' | 'commissioner' | 'member' | 'system' {
  if (!VALID_ACTOR_ROLES.has(raw)) {
    return 'system';
  }
  return raw as 'owner' | 'admin' | 'commissioner' | 'member' | 'system';
}

function parseStringArray(raw: Prisma.JsonValue): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string');
}

@Injectable()
export class PrismaDraftRoomRepository implements DraftRoomRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async findSessionBySeasonAndKind(params: {
    federationId: string;
    seasonId: string;
    kind: DraftSessionKind;
  }): Promise<DraftSession | null> {
    const raw = await this.prismaService.draftSession.findFirst({
      where: {
        federationId: params.federationId,
        seasonId: params.seasonId,
        kind: params.kind,
      },
    });
    return raw ? PrismaDraftSessionMapper.toDomain(raw) : null;
  }

  /**
   * Regra: DRF-TMO-01 / AUC-LIQ-01 (A14-10) — consulta leve para o sweeper periódico
   * localizar sessões `live` com turno vencido e lotes `open` com prazo expirado.
   */
  async findExpiredLiveSessionsAndLots(params: {
    now: Date;
    limit?: number;
  }): Promise<ExpiredDraftTimerCandidate[]> {
    const take = Math.max(1, Math.min(params.limit ?? 50, 200));

    const [expiredLots, expiredSessions] = await Promise.all([
      this.prismaService.draftAuctionLot.findMany({
        where: {
          status: 'open',
          endsAt: { lte: params.now },
          session: { status: 'live' },
        },
        select: {
          id: true,
          federationId: true,
          sessionId: true,
          endsAt: true,
          session: { select: { seasonId: true } },
        },
        orderBy: { endsAt: 'asc' },
        take,
      }),
      this.prismaService.draftSession.findMany({
        where: {
          status: 'live',
          turnEndsAt: { lte: params.now },
          auctionLots: { none: { status: 'open' } },
        },
        select: {
          id: true,
          federationId: true,
          seasonId: true,
          currentSlotIndex: true,
          turnEndsAt: true,
        },
        orderBy: { turnEndsAt: 'asc' },
        take,
      }),
    ]);

    const candidates: ExpiredDraftTimerCandidate[] = [
      ...expiredLots.map(
        (lot): ExpiredDraftTimerCandidate => ({
          kind: 'auction_lot_close',
          federationId: lot.federationId,
          seasonId: lot.session.seasonId,
          sessionId: lot.sessionId,
          lotId: lot.id,
          dueAt: lot.endsAt,
        }),
      ),
      ...expiredSessions
        .filter((s): s is typeof s & { turnEndsAt: Date } =>
          Boolean(s.turnEndsAt),
        )
        .map(
          (session): ExpiredDraftTimerCandidate => ({
            kind: 'turn_timeout',
            federationId: session.federationId,
            seasonId: session.seasonId,
            sessionId: session.id,
            slotIndex: session.currentSlotIndex,
            dueAt: session.turnEndsAt,
          }),
        ),
    ];

    candidates.sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
    return candidates.slice(0, take);
  }

  /**
   * Regra: AUC-CON-01 / consistencia-e-concorrencia — lock pessimista `SELECT ... FOR UPDATE`
   * serializando picks, nomeações, lances, timeouts e transições na sessão de draft.
   */
  async lockSessionForUpdate(params: {
    federationId: string;
    sessionId: string;
  }): Promise<DraftSession | null> {
    await this.prismaService.$queryRaw`
      SELECT id
      FROM draft_sessions
      WHERE id = ${params.sessionId}
        AND "federationId" = ${params.federationId}
      FOR UPDATE
    `;

    const raw = await this.prismaService.draftSession.findFirst({
      where: {
        id: params.sessionId,
        federationId: params.federationId,
      },
    });
    return raw ? PrismaDraftSessionMapper.toDomain(raw) : null;
  }

  async createSession(session: DraftSession): Promise<void> {
    try {
      await this.prismaService.draftSession.create({
        data: PrismaDraftSessionMapper.toPersistence(session),
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DraftConflictError(
          'Sessão de draft já inicializada para esta temporada.',
          'DRAFT_SESSION_ALREADY_EXISTS',
        );
      }
      throw error;
    }
  }

  async saveSession(session: DraftSession): Promise<void> {
    const persisted = PrismaDraftSessionMapper.toPersistence(session);
    await this.prismaService.draftSession.update({
      where: {
        id: session.id,
        federationId: session.federationId,
      },
      data: {
        mode: persisted.mode,
        status: persisted.status,
        allowVacantClubs: persisted.allowVacantClubs,
        configVersion: persisted.configVersion,
        configSnapshotJson: persisted.configSnapshotJson,
        snapshotFingerprint: persisted.snapshotFingerprint,
        serverNonce: persisted.serverNonce,
        clubOrderJson: persisted.clubOrderJson,
        scheduleJson: persisted.scheduleJson,
        currentSlotIndex: persisted.currentSlotIndex,
        turnStartedAt: persisted.turnStartedAt,
        turnEndsAt: persisted.turnEndsAt,
        pausedRemainingMs: persisted.pausedRemainingMs,
        rerollCount: persisted.rerollCount,
        balancedPreviewJson: persisted.balancedPreviewJson,
        sequence: persisted.sequence,
        version: persisted.version,
        startedAt: persisted.startedAt,
        completedAt: persisted.completedAt,
        updatedAt: persisted.updatedAt,
      },
    });
  }

  async findPickByIdempotencyKey(params: {
    federationId: string;
    idempotencyKey: string;
  }): Promise<DraftPickPersistedRecord | null> {
    // Regra: AUC-BID-05, PLT-TEN-01 (T05-01) — busca escopada por tenant (sem oráculo/DoS cross-tenant)
    const raw = await this.prismaService.draftPick.findUnique({
      where: {
        federationId_idempotencyKey: {
          federationId: params.federationId,
          idempotencyKey: params.idempotencyKey,
        },
      },
    });
    if (!raw) return null;
    return {
      id: raw.id,
      federationId: raw.federationId,
      sessionId: raw.sessionId,
      seasonId: raw.seasonId,
      slotIndex: raw.slotIndex,
      overallPickNumber: raw.overallPickNumber,
      roundNumber: raw.roundNumber,
      clubId: raw.clubId,
      playerId: raw.playerId,
      origin: parseOrigin(raw.origin),
      winningBid: raw.winningBid,
      ruleVersion: raw.ruleVersion,
      validationSummary: toJsonObject(raw.validationSummaryJson),
      idempotencyKey: raw.idempotencyKey,
      actorUserId: raw.actorUserId,
      actorName: raw.actorName,
      createdAt: raw.createdAt,
    };
  }

  async listPicksBySession(params: {
    federationId: string;
    sessionId: string;
  }): Promise<DraftPickPersistedRecord[]> {
    const rows = await this.prismaService.draftPick.findMany({
      where: {
        federationId: params.federationId,
        sessionId: params.sessionId,
      },
      orderBy: [{ overallPickNumber: 'asc' }, { createdAt: 'asc' }],
    });

    return rows.map((raw) => ({
      id: raw.id,
      federationId: raw.federationId,
      sessionId: raw.sessionId,
      seasonId: raw.seasonId,
      slotIndex: raw.slotIndex,
      overallPickNumber: raw.overallPickNumber,
      roundNumber: raw.roundNumber,
      clubId: raw.clubId,
      playerId: raw.playerId,
      origin: parseOrigin(raw.origin),
      winningBid: raw.winningBid,
      ruleVersion: raw.ruleVersion,
      validationSummary: toJsonObject(raw.validationSummaryJson),
      idempotencyKey: raw.idempotencyKey,
      actorUserId: raw.actorUserId,
      actorName: raw.actorName,
      createdAt: raw.createdAt,
    }));
  }

  async createPicks(picks: DraftPickPersistedRecord[]): Promise<void> {
    if (picks.length === 0) return;

    try {
      await this.prismaService.draftPick.createMany({
        data: picks.map((p) => ({
          id: p.id,
          federationId: p.federationId,
          sessionId: p.sessionId,
          seasonId: p.seasonId,
          slotIndex: p.slotIndex,
          overallPickNumber: p.overallPickNumber,
          roundNumber: p.roundNumber,
          clubId: p.clubId,
          playerId: p.playerId,
          origin: p.origin,
          winningBid: p.winningBid,
          ruleVersion: p.ruleVersion,
          validationSummaryJson:
            p.validationSummary as unknown as Prisma.InputJsonValue,
          idempotencyKey: p.idempotencyKey,
          actorUserId: p.actorUserId,
          actorName: p.actorName,
          createdAt: p.createdAt,
        })),
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DraftConflictError(
          'Conflito de concorrência: jogador ou turno já foi registrado nesta sala.',
          'DRAFT_PICK_CONFLICT',
        );
      }
      throw error;
    }
  }

  async findOpenAuctionLot(params: {
    federationId: string;
    sessionId: string;
  }): Promise<DraftAuctionLotPersistedRecord | null> {
    const raw = await this.prismaService.draftAuctionLot.findFirst({
      where: {
        federationId: params.federationId,
        sessionId: params.sessionId,
        status: 'open',
      },
    });
    if (!raw) return null;
    return {
      id: raw.id,
      federationId: raw.federationId,
      sessionId: raw.sessionId,
      slotIndex: raw.slotIndex,
      overallPickNumber: raw.overallPickNumber,
      roundNumber: raw.roundNumber,
      nominatedByClubId: raw.nominatedByClubId,
      playerId: raw.playerId,
      status: parseLotStatus(raw.status),
      openingBid: raw.openingBid,
      currentBid: raw.currentBid,
      minIncrement: raw.minIncrement,
      leaderClubId: raw.leaderClubId,
      endsAt: raw.endsAt,
      antiSnipingCount: raw.antiSnipingCount,
      version: raw.version,
      settledAt: raw.settledAt,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    };
  }

  async findAuctionLotById(params: {
    federationId: string;
    lotId: string;
  }): Promise<DraftAuctionLotPersistedRecord | null> {
    const raw = await this.prismaService.draftAuctionLot.findFirst({
      where: {
        federationId: params.federationId,
        id: params.lotId,
      },
    });
    if (!raw) return null;
    return {
      id: raw.id,
      federationId: raw.federationId,
      sessionId: raw.sessionId,
      slotIndex: raw.slotIndex,
      overallPickNumber: raw.overallPickNumber,
      roundNumber: raw.roundNumber,
      nominatedByClubId: raw.nominatedByClubId,
      playerId: raw.playerId,
      status: parseLotStatus(raw.status),
      openingBid: raw.openingBid,
      currentBid: raw.currentBid,
      minIncrement: raw.minIncrement,
      leaderClubId: raw.leaderClubId,
      endsAt: raw.endsAt,
      antiSnipingCount: raw.antiSnipingCount,
      version: raw.version,
      settledAt: raw.settledAt,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    };
  }

  async lockAuctionLotForUpdate(params: {
    federationId: string;
    lotId: string;
  }): Promise<DraftAuctionLotPersistedRecord | null> {
    await this.prismaService.$queryRaw`
      SELECT id
      FROM draft_auction_lots
      WHERE id = ${params.lotId}
        AND "federationId" = ${params.federationId}
      FOR UPDATE
    `;

    const raw = await this.prismaService.draftAuctionLot.findFirst({
      where: {
        id: params.lotId,
        federationId: params.federationId,
      },
    });
    if (!raw) return null;
    return {
      id: raw.id,
      federationId: raw.federationId,
      sessionId: raw.sessionId,
      slotIndex: raw.slotIndex,
      overallPickNumber: raw.overallPickNumber,
      roundNumber: raw.roundNumber,
      nominatedByClubId: raw.nominatedByClubId,
      playerId: raw.playerId,
      status: parseLotStatus(raw.status),
      openingBid: raw.openingBid,
      currentBid: raw.currentBid,
      minIncrement: raw.minIncrement,
      leaderClubId: raw.leaderClubId,
      endsAt: raw.endsAt,
      antiSnipingCount: raw.antiSnipingCount,
      version: raw.version,
      settledAt: raw.settledAt,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    };
  }

  async createAuctionLot(lot: DraftAuctionLotPersistedRecord): Promise<void> {
    try {
      await this.prismaService.draftAuctionLot.create({
        data: {
          id: lot.id,
          federationId: lot.federationId,
          sessionId: lot.sessionId,
          slotIndex: lot.slotIndex,
          overallPickNumber: lot.overallPickNumber,
          roundNumber: lot.roundNumber,
          nominatedByClubId: lot.nominatedByClubId,
          playerId: lot.playerId,
          status: lot.status,
          openingBid: lot.openingBid,
          currentBid: lot.currentBid,
          minIncrement: lot.minIncrement,
          leaderClubId: lot.leaderClubId,
          endsAt: lot.endsAt,
          antiSnipingCount: lot.antiSnipingCount,
          version: lot.version,
          settledAt: lot.settledAt,
          createdAt: lot.createdAt,
          updatedAt: lot.updatedAt,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DraftConflictError(
          'Já existe um lote de leilão aberto nesta sala.',
          'DRAFT_AUCTION_LOT_CONFLICT',
        );
      }
      throw error;
    }
  }

  async saveAuctionLot(lot: DraftAuctionLotPersistedRecord): Promise<void> {
    await this.prismaService.draftAuctionLot.update({
      where: {
        id: lot.id,
        federationId: lot.federationId,
      },
      data: {
        status: lot.status,
        currentBid: lot.currentBid,
        leaderClubId: lot.leaderClubId,
        endsAt: lot.endsAt,
        antiSnipingCount: lot.antiSnipingCount,
        version: lot.version,
        settledAt: lot.settledAt,
        updatedAt: lot.updatedAt,
      },
    });
  }

  async findBidByIdempotencyKey(params: {
    federationId: string;
    idempotencyKey: string;
  }): Promise<DraftAuctionBidPersistedRecord | null> {
    // Regra: AUC-BID-05, PLT-TEN-01 (T05-01) — busca escopada por tenant (sem oráculo/DoS cross-tenant)
    const raw = await this.prismaService.draftAuctionBid.findUnique({
      where: {
        federationId_idempotencyKey: {
          federationId: params.federationId,
          idempotencyKey: params.idempotencyKey,
        },
      },
    });
    if (!raw) return null;
    return {
      id: raw.id,
      federationId: raw.federationId,
      sessionId: raw.sessionId,
      lotId: raw.lotId,
      clubId: raw.clubId,
      actorUserId: raw.actorUserId,
      bidderName: raw.bidderName,
      amount: raw.amount,
      isInitialNomination: raw.isInitialNomination,
      idempotencyKey: raw.idempotencyKey,
      createdAt: raw.createdAt,
    };
  }

  async listBidsByLot(params: {
    federationId: string;
    lotId: string;
  }): Promise<DraftAuctionBidPersistedRecord[]> {
    // Regra: AUC-RT-01 (A14-09) — ordena lances do maior/mais recente para o mais antigo,
    // mantendo o lance líder em índice 0 (compatível 1:1 com `@repo/draft-core` e `DraftLiveAuctionStage`).
    const rows = await this.prismaService.draftAuctionBid.findMany({
      where: {
        federationId: params.federationId,
        lotId: params.lotId,
      },
      orderBy: [{ amount: 'desc' }, { createdAt: 'desc' }],
    });

    return rows.map((raw) => ({
      id: raw.id,
      federationId: raw.federationId,
      sessionId: raw.sessionId,
      lotId: raw.lotId,
      clubId: raw.clubId,
      actorUserId: raw.actorUserId,
      bidderName: raw.bidderName,
      amount: raw.amount,
      isInitialNomination: raw.isInitialNomination,
      idempotencyKey: raw.idempotencyKey,
      createdAt: raw.createdAt,
    }));
  }

  async createAuctionBid(bid: DraftAuctionBidPersistedRecord): Promise<void> {
    try {
      await this.prismaService.draftAuctionBid.create({
        data: {
          id: bid.id,
          federationId: bid.federationId,
          sessionId: bid.sessionId,
          lotId: bid.lotId,
          clubId: bid.clubId,
          actorUserId: bid.actorUserId,
          bidderName: bid.bidderName,
          amount: bid.amount,
          isInitialNomination: bid.isInitialNomination,
          idempotencyKey: bid.idempotencyKey,
          createdAt: bid.createdAt,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DraftConflictError(
          'Conflito de concorrência ao registrar lance (idempotencyKey já utilizado).',
          'DRAFT_IDEMPOTENCY_CONFLICT',
        );
      }
      throw error;
    }
  }

  async listShortlistsBySession(params: {
    federationId: string;
    sessionId: string;
  }): Promise<DraftShortlistPersistedRecord[]> {
    const rows = await this.prismaService.draftShortlist.findMany({
      where: {
        federationId: params.federationId,
        sessionId: params.sessionId,
      },
    });

    return rows.map((raw) => ({
      id: raw.id,
      federationId: raw.federationId,
      sessionId: raw.sessionId,
      clubId: raw.clubId,
      playerIds: parseStringArray(raw.playerIdsJson),
      updatedByUserId: raw.updatedByUserId,
      updatedAt: raw.updatedAt,
    }));
  }

  async upsertShortlist(params: {
    id: string;
    federationId: string;
    sessionId: string;
    clubId: string;
    playerIds: string[];
    updatedByUserId: string | null;
    updatedAt: Date;
  }): Promise<DraftShortlistPersistedRecord> {
    const raw = await this.prismaService.draftShortlist.upsert({
      where: {
        sessionId_clubId: {
          sessionId: params.sessionId,
          clubId: params.clubId,
        },
      },
      create: {
        id: params.id,
        federationId: params.federationId,
        sessionId: params.sessionId,
        clubId: params.clubId,
        playerIdsJson: params.playerIds as unknown as Prisma.InputJsonValue,
        updatedByUserId: params.updatedByUserId,
        updatedAt: params.updatedAt,
      },
      update: {
        playerIdsJson: params.playerIds as unknown as Prisma.InputJsonValue,
        updatedByUserId: params.updatedByUserId,
        updatedAt: params.updatedAt,
      },
    });

    return {
      id: raw.id,
      federationId: raw.federationId,
      sessionId: raw.sessionId,
      clubId: raw.clubId,
      playerIds: parseStringArray(raw.playerIdsJson),
      updatedByUserId: raw.updatedByUserId,
      updatedAt: raw.updatedAt,
    };
  }

  async removePlayerFromSessionShortlists(params: {
    federationId: string;
    sessionId: string;
    playerId: string;
    updatedAt: Date;
  }): Promise<void> {
    const rows = await this.prismaService.draftShortlist.findMany({
      where: {
        federationId: params.federationId,
        sessionId: params.sessionId,
      },
    });

    for (const row of rows) {
      const currentIds = parseStringArray(row.playerIdsJson);
      if (!currentIds.includes(params.playerId)) continue;
      const nextIds = currentIds.filter((id) => id !== params.playerId);
      await this.prismaService.draftShortlist.update({
        where: { id: row.id },
        data: {
          playerIdsJson: nextIds as unknown as Prisma.InputJsonValue,
          updatedAt: params.updatedAt,
        },
      });
    }
  }

  async appendRoomEvent(event: DraftRoomEventPersistedRecord): Promise<void> {
    try {
      await this.prismaService.draftRoomEvent.create({
        data: {
          id: event.id,
          federationId: event.federationId,
          sessionId: event.sessionId,
          sequence: event.sequence,
          action: event.action,
          actorUserId: event.actorUserId,
          actorName: event.actorName,
          actorRole: event.actorRole,
          summary: event.summary,
          configVersion: event.configVersion,
          ruleWarningsCount: event.ruleWarningsCount,
          payloadJson: event.payload as unknown as Prisma.InputJsonValue,
          createdAt: event.createdAt,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DraftConflictError(
          'Conflito de sequência monotônica ao registrar evento da Sala de Draft.',
          'DRAFT_CONFLICT',
        );
      }
      throw error;
    }
  }

  async listRoomEvents(params: {
    federationId: string;
    sessionId: string;
    afterSequence?: number;
    limit?: number;
  }): Promise<DraftRoomEventPersistedRecord[]> {
    // Regra: DRF-AUD-01 / AUC-RT-01 (A14-07) — snapshot inicial (`afterSequence === undefined`)
    // busca os N eventos mais recentes (`sequence DESC`), evitando congelar nos 120 primeiros;
    // catch-up incremental (`afterSequence !== undefined`) busca em ordem crescente (`sequence ASC`).
    const isIncrementalCatchUp = params.afterSequence !== undefined;
    const rows = await this.prismaService.draftRoomEvent.findMany({
      where: {
        federationId: params.federationId,
        sessionId: params.sessionId,
        ...(isIncrementalCatchUp
          ? { sequence: { gt: params.afterSequence } }
          : {}),
      },
      orderBy: { sequence: isIncrementalCatchUp ? 'asc' : 'desc' },
      take: params.limit ?? 120,
    });

    return rows.map((raw) => ({
      id: raw.id,
      federationId: raw.federationId,
      sessionId: raw.sessionId,
      sequence: raw.sequence,
      action: raw.action,
      actorUserId: raw.actorUserId,
      actorName: raw.actorName,
      actorRole: parseActorRole(raw.actorRole),
      summary: raw.summary,
      configVersion: raw.configVersion,
      ruleWarningsCount: raw.ruleWarningsCount,
      payload: toJsonObject(raw.payloadJson),
      createdAt: raw.createdAt,
    }));
  }
}
