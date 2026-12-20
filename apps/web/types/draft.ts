import type {
  DraftMode,
  DraftPickValidationResult,
  DraftRoomAuditEntry,
  DraftRoomState,
  DraftRuleViolation,
} from "@repo/draft-core";

export type DraftViewerRole = "owner" | "admin" | "commissioner" | "member";

export interface DraftVacantClubApi {
  id: string;
  name: string;
  abbreviation: string;
}

export interface DraftRoomViewerApi {
  userId: string;
  role: DraftViewerRole;
  clubId: string | null;
  canControlRoom: boolean;
}

export interface DraftRoomApiResponse {
  sessionId: string | null;
  federationId: string;
  seasonId: string;
  seasonStatus: "draft" | "active" | "finished";
  allowVacantClubs: boolean;
  vacantClubs: DraftVacantClubApi[];
  serverNowMs: number;
  viewer: DraftRoomViewerApi;
  roomState: DraftRoomState;
}

export interface DraftRoomEventsApiResponse {
  sessionId: string | null;
  currentSequence: number;
  serverNowMs: number;
  events: DraftRoomAuditEntry[];
}

export interface DraftDryRunApiResponse {
  serverNowMs: number;
  validation: DraftPickValidationResult;
}

export interface UpdateDraftShortlistApiResponse {
  clubId: string;
  playerIds: string[];
}

export interface DraftSocketStateChangedEvent {
  federationId: string;
  seasonId: string;
  sessionId: string;
  sequence: number;
  action: string;
  status: DraftRoomState["status"];
  serverNowMs: number;
}

export interface DraftSocketConnectedEvent {
  federationId: string;
  seasonId: string;
  sessionId?: string | null;
  currentSequence?: number;
  room: string;
  serverNowMs: number;
}

export interface DraftSocketSyncResponse {
  ok: boolean;
  code?: string;
  sessionId?: string | null;
  currentSequence?: number;
  serverNowMs: number;
  events?: DraftRoomAuditEntry[];
}

export type ChangeLobbyDraftModePayload = {
  mode: DraftMode;
};

export type StartDraftRoomPayload = {
  allowVacantClubs: boolean;
};

export type SubmitDraftPickPayload = {
  playerId: string;
  clubId?: string;
  idempotencyKey: string;
};

export type NominateAuctionPlayerPayload = {
  playerId: string;
  clubId?: string;
  openingBidOverride?: number;
  idempotencyKey: string;
};

export type PlaceAuctionBidPayload = {
  amount: number;
  clubId?: string;
  idempotencyKey: string;
};

export type SettleAuctionLotPayload = {
  expectedLotId?: string;
};

export type ResolveDraftTimeoutPayload = {
  forceAutoPick?: boolean;
  expectedSlotIndex?: number;
  expectedLotId?: string;
};

export type ExtractedDraftApiError = {
  code: string;
  status: number | null;
  message: string;
  violations: DraftRuleViolation[];
};
