import { SharedClubAssignmentMode } from 'src/shared/domain/federation/federation-visibility.policy';
import {
  Pes6Attributes99,
  Pes6Position,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { ParsedOptFormation } from 'src/shared/domain/pes6/pes6-tactics.constants';
import { JsonObject } from 'src/shared/domain/types/json.type';

export interface DraftFederationClubContext {
  clubId: string;
  optClubIndex: number | null;
  name: string;
  abbreviation: string;
  logoUrl: string | null;
  divisionId: string | null;
  divisionName: string;
  divisionLevel: number;
  initialBudget: bigint;
  availableBalance: bigint;
  escrowReserved: bigint;
  managerMemberId: string | null;
  managerUserId: string | null;
  managerName: string | null;
  managerUsername: string | null;
}

export interface DraftFederationPlayerContext {
  id: string;
  optPlayerId: number | null;
  name: string;
  registeredPosition: Pes6Position;
  playablePositions: Pes6Position[];
  overall: number;
  nationality: string;
  originalClubName: string | null;
  attributes99: Pes6Attributes99;
}

export interface DraftExistingClubPlayerContext {
  id: string;
  clubId: string;
  playerId: string;
  optSlotIndex: number | null;
  shirtNumber: number;
  acquiredPrice: bigint;
  salary: bigint;
  isPreAllocated: boolean;
  createdAt: Date;
}

export interface DraftFederationContext {
  federation: {
    id: string;
    name: string;
    slug: string;
    patchUsed: string;
    currencySymbol: string;
    optSnapshotId: string | null;
    ownerName: string;
    clubAssignmentMode: SharedClubAssignmentMode;
    hidePreDrawnRoster: boolean;
  };
  season: {
    id: string;
    number: number;
    name: string;
    status: 'draft' | 'active' | 'finished';
    setupConfig: JsonObject;
    draftConfig: JsonObject;
    financesConfig: JsonObject;
    operationsConfig: JsonObject;
    createdAt: Date;
    updatedAt: Date;
  };
  clubs: DraftFederationClubContext[];
  players: DraftFederationPlayerContext[];
  existingClubPlayers: DraftExistingClubPlayerContext[];
  optFormationsByClubIndex: Map<number, ParsedOptFormation>;
}

export interface AssignDraftedClubPlayerInput {
  id: string;
  federationId: string;
  seasonId: string;
  clubId: string;
  playerId: string;
  acquiredPrice: bigint;
  salary: bigint;
  isPreAllocated: boolean;
  createdAt: Date;
}

export abstract class DraftFederationContextPort {
  abstract resolveActiveSeasonId(params: {
    federationId: string;
    seasonId?: string;
  }): Promise<string | null>;

  abstract loadFederationDraftContext(params: {
    federationId: string;
    seasonId?: string;
  }): Promise<DraftFederationContext | null>;

  abstract assignDraftedPlayerToClub(
    input: AssignDraftedClubPlayerInput,
  ): Promise<{ shirtNumber: number; optSlotIndex: number }>;

  abstract assignDraftedPlayersBatch(
    entries: AssignDraftedClubPlayerInput[],
  ): Promise<void>;

  abstract activateSeasonIfDraft(params: {
    federationId: string;
    seasonId: string;
    updatedAt: Date;
  }): Promise<void>;
}
