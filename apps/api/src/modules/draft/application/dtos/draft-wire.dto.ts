import type {
  DraftPickValidationResult,
  DraftRoomAuditEntry,
  DraftRoomState,
} from '@repo/draft-core';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';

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

export interface DraftRoomResponseDto {
  sessionId: string | null;
  federationId: string;
  seasonId: string;
  seasonStatus: 'draft' | 'active' | 'finished';
  allowVacantClubs: boolean;
  vacantClubs: DraftVacantClubWireDto[];
  serverNowMs: number;
  viewer: DraftRoomViewerWireDto;
  roomState: DraftRoomState;
}

export interface DraftRoomEventsResponseDto {
  sessionId: string | null;
  currentSequence: number;
  serverNowMs: number;
  events: DraftRoomAuditEntry[];
}

export interface DraftDryRunResponseDto {
  serverNowMs: number;
  validation: DraftPickValidationResult;
}
