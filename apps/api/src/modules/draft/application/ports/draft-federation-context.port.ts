import type { FederationStatus, FederationVisibility } from '@repo/contracts';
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
  /** Byte 86 (`growthType`) para exibição na Sala de Draft (A03-05, A14-17). */
  growthType?: number | null;
  /** Carregado exclusivamente quando `includeFinalizationData: true` (A14-13). */
  attributes99?: Pes6Attributes99;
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
    /** Fuso IANA de referência da federação (PLT-TIM-01, A14-17). */
    timezone?: string;
    optSnapshotId: string | null;
    ownerName: string;
    visibility?: FederationVisibility;
    status?: FederationStatus;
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
  /** Indica se ao menos 1 rodada de `club_draw_sessions` já foi travada nesta temporada (A13-12, A14-11). */
  hasLockedClubDrawSession?: boolean;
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

export interface DraftLockedClubFinancialBalance {
  clubId: string;
  availableBalance: bigint;
  escrowReserved: bigint;
}

export interface UpdateLobbyAuctionSettingsInput {
  federationId: string;
  seasonId: string;
  nextDraftConfig: JsonObject;
  nextFinancesConfig: JsonObject;
  clubInitialBudgets: Array<{ clubId: string; initialBudget: bigint }>;
  updatedAt: Date;
}

export abstract class DraftFederationContextPort {
  abstract resolveActiveSeasonId(params: {
    federationId: string;
    seasonId?: string;
  }): Promise<string | null>;

  abstract loadFederationDraftContext(params: {
    federationId: string;
    seasonId?: string;
    /** Carrega `attributes99` e `formationsJson` apenas na finalização (A14-13). */
    includeFinalizationData?: boolean;
  }): Promise<DraftFederationContext | null>;

  /**
   * Regra: consistencia-e-concorrencia / FIN-LED-05 (A14-02) — adquire lock pessimista
   * (`SELECT ... FOR UPDATE`) em `club_financial_accounts` em ordem lexicográfica estrita
   * de `clubId` antes de calcular diffs de orçamento no Lobby (anti-TOCTOU / anti-deadlock).
   */
  abstract lockClubFinancialBalancesForUpdate(params: {
    federationId: string;
    clubIds: string[];
  }): Promise<Map<string, DraftLockedClubFinancialBalance>>;

  abstract assignDraftedPlayerToClub(
    input: AssignDraftedClubPlayerInput,
  ): Promise<{ shirtNumber: number; optSlotIndex: number }>;

  abstract assignDraftedPlayersBatch(
    entries: AssignDraftedClubPlayerInput[],
  ): Promise<void>;

  abstract updateLobbyAuctionSettings(
    input: UpdateLobbyAuctionSettingsInput,
  ): Promise<void>;

  abstract activateSeasonIfDraft(params: {
    federationId: string;
    seasonId: string;
    updatedAt: Date;
  }): Promise<void>;
}
