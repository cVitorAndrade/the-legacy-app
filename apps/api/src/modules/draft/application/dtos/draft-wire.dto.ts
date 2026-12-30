import type {
  DraftOpeningAuctionLot,
  DraftPickRecord,
  DraftPickValidationResult,
  DraftRoomAuditEntry,
  DraftRoomState,
  DraftTurnSlot,
  OpeningAuctionFinancialFeasibilityResult,
} from '@repo/draft-core';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import type { SharedClubAssignmentMode } from 'src/shared/domain/federation/federation-visibility.policy';

export interface DraftVacantClubWireDto {
  id: string;
  name: string;
  abbreviation: string;
}

export interface DraftRoomViewerWireDto {
  userId: string;
  role: FederationMemberRole;
  clubId: string | null;
  canControlRoom: boolean;
}

export interface DraftClubBudgetDeltaWireDto {
  clubId: string;
  remainingBudget: number;
  availableBalance: number;
  escrowReserved: number;
}

/**
 * Regra: AUC-RT-01 (A14-13) — delta leve aditivo emitido em `draft:state_changed` e `draft:sync`,
 * permitindo ao cliente atualizar estado da sala sem refetch completo dos 5.000 atletas da pool.
 */
export interface DraftRoomRealtimeDeltaWireDto {
  status: DraftRoomState['status'];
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
    status: DraftTurnSlot['status'];
    pickId: string | null;
  };
  nextActiveSlot?: DraftTurnSlot | null;
  appendedSlots?: DraftTurnSlot[];
  activeAuction?: DraftOpeningAuctionLot | null;
  clubBudgetUpdates?: DraftClubBudgetDeltaWireDto[];
}

export interface DraftRoomEventWireDto extends DraftRoomAuditEntry {
  delta?: DraftRoomRealtimeDeltaWireDto;
}

export interface DraftRoomResponseDto {
  sessionId: string | null;
  federationId: string;
  seasonId: string;
  seasonStatus: 'draft' | 'active' | 'finished';
  /** Fuso IANA de referência da federação para exibição de datas/auditoria (PLT-TIM-01, A14-17). */
  timezone: string;
  allowVacantClubs: boolean;
  vacantClubs: DraftVacantClubWireDto[];
  clubAssignmentMode: SharedClubAssignmentMode;
  clubDrawPending: boolean;
  serverNonce: string | null;
  openingAuctionFeasibility: OpeningAuctionFinancialFeasibilityResult | null;
  serverNowMs: number;
  viewer: DraftRoomViewerWireDto;
  roomState: DraftRoomState;
}

export interface DraftRoomEventsResponseDto {
  sessionId: string | null;
  currentSequence: number;
  serverNowMs: number;
  events: DraftRoomEventWireDto[];
}

export interface DraftDryRunResponseDto {
  serverNowMs: number;
  validation: DraftPickValidationResult;
}
