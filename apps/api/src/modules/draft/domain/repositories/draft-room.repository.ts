import { JsonObject } from 'src/shared/domain/types/json.type';
import { DraftSession } from '../entities/draft-session.entity';
import {
  DraftAuctionLotStatus,
  DraftPickOrigin,
  DraftSessionKind,
} from '../enums/draft.enum';

export interface DraftPickPersistedRecord {
  id: string;
  federationId: string;
  sessionId: string;
  seasonId: string;
  slotIndex: number | null;
  overallPickNumber: number;
  roundNumber: number;
  clubId: string;
  playerId: string | null;
  origin: DraftPickOrigin;
  winningBid: bigint | null;
  ruleVersion: number;
  validationSummary: JsonObject;
  idempotencyKey: string;
  actorUserId: string | null;
  actorName: string;
  createdAt: Date;
}

export interface DraftAuctionLotPersistedRecord {
  id: string;
  federationId: string;
  sessionId: string;
  slotIndex: number;
  overallPickNumber: number;
  roundNumber: number;
  nominatedByClubId: string;
  playerId: string;
  status: DraftAuctionLotStatus;
  openingBid: bigint;
  currentBid: bigint;
  minIncrement: bigint;
  leaderClubId: string;
  endsAt: Date;
  antiSnipingCount: number;
  version: number;
  settledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DraftAuctionBidPersistedRecord {
  id: string;
  federationId: string;
  sessionId: string;
  lotId: string;
  clubId: string;
  actorUserId: string | null;
  bidderName: string;
  amount: bigint;
  isInitialNomination: boolean;
  idempotencyKey: string;
  createdAt: Date;
}

export interface DraftShortlistPersistedRecord {
  id: string;
  federationId: string;
  sessionId: string;
  clubId: string;
  playerIds: string[];
  updatedByUserId: string | null;
  updatedAt: Date;
}

export interface DraftRoomEventPersistedRecord {
  id: string;
  federationId: string;
  sessionId: string;
  sequence: number;
  action: string;
  actorUserId: string | null;
  actorName: string;
  actorRole: 'owner' | 'admin' | 'commissioner' | 'member' | 'system';
  summary: string;
  configVersion: number;
  ruleWarningsCount: number;
  payload: JsonObject;
  createdAt: Date;
}

export type ExpiredDraftTimerCandidate =
  | {
      kind: 'turn_timeout';
      federationId: string;
      seasonId: string;
      sessionId: string;
      slotIndex: number;
      dueAt: Date;
    }
  | {
      kind: 'auction_lot_close';
      federationId: string;
      seasonId: string;
      sessionId: string;
      lotId: string;
      dueAt: Date;
    };

export abstract class DraftRoomRepository {
  abstract findSessionBySeasonAndKind(params: {
    federationId: string;
    seasonId: string;
    kind: DraftSessionKind;
  }): Promise<DraftSession | null>;

  abstract findExpiredLiveSessionsAndLots(params: {
    now: Date;
    limit?: number;
  }): Promise<ExpiredDraftTimerCandidate[]>;

  abstract lockSessionForUpdate(params: {
    federationId: string;
    sessionId: string;
  }): Promise<DraftSession | null>;

  abstract createSession(session: DraftSession): Promise<void>;

  abstract saveSession(session: DraftSession): Promise<void>;

  abstract findPickByIdempotencyKey(params: {
    federationId: string;
    idempotencyKey: string;
  }): Promise<DraftPickPersistedRecord | null>;

  abstract listPicksBySession(params: {
    federationId: string;
    sessionId: string;
  }): Promise<DraftPickPersistedRecord[]>;

  abstract createPicks(picks: DraftPickPersistedRecord[]): Promise<void>;

  abstract findOpenAuctionLot(params: {
    federationId: string;
    sessionId: string;
  }): Promise<DraftAuctionLotPersistedRecord | null>;

  abstract findAuctionLotById(params: {
    federationId: string;
    lotId: string;
  }): Promise<DraftAuctionLotPersistedRecord | null>;

  abstract lockAuctionLotForUpdate(params: {
    federationId: string;
    lotId: string;
  }): Promise<DraftAuctionLotPersistedRecord | null>;

  abstract createAuctionLot(lot: DraftAuctionLotPersistedRecord): Promise<void>;

  abstract saveAuctionLot(lot: DraftAuctionLotPersistedRecord): Promise<void>;

  abstract findBidByIdempotencyKey(params: {
    federationId: string;
    idempotencyKey: string;
  }): Promise<DraftAuctionBidPersistedRecord | null>;

  abstract listBidsByLot(params: {
    federationId: string;
    lotId: string;
  }): Promise<DraftAuctionBidPersistedRecord[]>;

  abstract createAuctionBid(bid: DraftAuctionBidPersistedRecord): Promise<void>;

  abstract listShortlistsBySession(params: {
    federationId: string;
    sessionId: string;
  }): Promise<DraftShortlistPersistedRecord[]>;

  abstract upsertShortlist(params: {
    id: string;
    federationId: string;
    sessionId: string;
    clubId: string;
    playerIds: string[];
    updatedByUserId: string | null;
    updatedAt: Date;
  }): Promise<DraftShortlistPersistedRecord>;

  abstract removePlayerFromSessionShortlists(params: {
    federationId: string;
    sessionId: string;
    playerId: string;
    updatedAt: Date;
  }): Promise<void>;

  abstract appendRoomEvent(event: DraftRoomEventPersistedRecord): Promise<void>;

  abstract listRoomEvents(params: {
    federationId: string;
    sessionId: string;
    afterSequence?: number;
    limit?: number;
  }): Promise<DraftRoomEventPersistedRecord[]>;
}
