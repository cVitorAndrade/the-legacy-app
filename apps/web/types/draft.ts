import type {
  ClubAssignmentMode,
  OvrReferenceValueTier,
} from "@repo/contracts";
import type {
  DraftMode,
  DraftOpeningAuctionLot,
  DraftPickRecord,
  DraftPickValidationResult,
  DraftRoomAuditEntry,
  DraftRoomState,
  DraftRuleViolation,
  DraftTurnSlot,
  OpeningAuctionFinancialFeasibilityResult,
  OpeningBidMode,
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

export interface DraftClubBudgetDeltaApi {
  clubId: string;
  remainingBudget: number;
  availableBalance: number;
  escrowReserved: number;
}

/**
 * Regra: AUC-RT-01 (A14-13) — espelha `DraftRoomRealtimeDeltaWireDto` emitido pelo backend
 * em `draft:state_changed` e `draft:sync` para atualizar a sala sem refetch dos 5k atletas.
 */
export interface DraftRoomRealtimeDeltaApi {
  status: DraftRoomState["status"];
  sequence: number;
  version: number;
  configVersion: number;
  currentSlotIndex: number;
  turnStartedAtMs: number | null;
  turnEndsAtMs: number | null;
  pausedRemainingMs: number | null;
  auditEntry: DraftRoomAuditEntry;
  pick?: DraftPickRecord;
  slotUpdate?: {
    slotIndex: number;
    status: DraftTurnSlot["status"];
    pickId: string | null;
  };
  nextActiveSlot?: DraftTurnSlot | null;
  appendedSlots?: DraftTurnSlot[];
  activeAuction?: DraftOpeningAuctionLot | null;
  clubBudgetUpdates?: DraftClubBudgetDeltaApi[];
}

export interface DraftRoomEventApi extends DraftRoomAuditEntry {
  delta?: DraftRoomRealtimeDeltaApi;
}

export interface DraftRoomApiResponse {
  sessionId: string | null;
  federationId: string;
  seasonId: string;
  seasonStatus: "draft" | "active" | "finished";
  timezone?: string;
  allowVacantClubs: boolean;
  vacantClubs: DraftVacantClubApi[];
  clubAssignmentMode?: ClubAssignmentMode;
  clubDrawPending?: boolean;
  serverNonce?: string | null;
  openingAuctionFeasibility?: OpeningAuctionFinancialFeasibilityResult | null;
  serverNowMs: number;
  viewer: DraftRoomViewerApi;
  roomState: DraftRoomState;
}

export interface DraftRoomEventsApiResponse {
  sessionId: string | null;
  currentSequence: number;
  serverNowMs: number;
  events: DraftRoomEventApi[];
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
  delta?: DraftRoomRealtimeDeltaApi;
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
  events?: DraftRoomEventApi[];
}

export type ChangeLobbyDraftModePayload = {
  mode: DraftMode;
};

export type LobbyClubBudgetAdjustmentPayload = {
  clubId: string;
  targetBudget: number;
};

export type UpdateLobbyAuctionConfigPayload = {
  openingBidMode?: OpeningBidMode;
  fixedOpeningBid?: number;
  openingBidOvrPercent?: number;
  minBidIncrement?: number;
  auctionLotTimerSeconds?: number;
  auctionAntiSnipingWindowSec?: number;
  auctionAntiSnipingExtensionSec?: number;
  ovrReferenceValueEnabled?: boolean;
  ovrReferenceValueTiers?: OvrReferenceValueTier[];
  clubBudgetAdjustments?: LobbyClubBudgetAdjustmentPayload[];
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
