import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  SharedClubAssignmentMode,
  SharedSeasonStatus,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { ParsedOptFormation } from 'src/shared/domain/pes6/pes6-tactics.constants';
import { JsonObject } from 'src/shared/domain/types/json.type';

export interface SquadFederationMetaRecord {
  id: string;
  name: string;
  slug: string;
  currencySymbol: string;
  timezone: string;
  optSnapshotId: string | null;
  assignmentMode: SharedClubAssignmentMode;
  hidePreDrawnRoster: boolean;
}

export interface SquadSeasonRecord {
  id: string;
  number: number;
  name: string;
  status: SharedSeasonStatus;
  draftConfig: JsonObject;
  financesConfig: JsonObject;
  operationsConfig: JsonObject;
  setupConfig: JsonObject;
  updatedAt: Date;
}

export interface SquadSeasonClubSummary {
  clubId: string;
  optClubIndex: number | null;
  name: string;
  abbreviation: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string | null;
  divisionId: string | null;
  divisionName: string;
  divisionLevel: number;
  initialBudget: bigint;
  isEconomyFrozen: boolean;
  managerUserId: string | null;
  managerName: string | null;
  managerUsername: string | null;
  managerRole: FederationMemberRole | null;
}

export interface SquadClubAuditEntry {
  id: string;
  action: string;
  actorName: string;
  summary: string;
  timestampIso: string;
}

/**
 * Porta de leitura desacoplada para dados de Federação/Temporada/Clubes/Snapshot
 * sem importar entidades de outros contextos (Clean Architecture).
 */
export abstract class SquadFederationReadPort {
  abstract findFederationMeta(
    federationId: string,
  ): Promise<SquadFederationMetaRecord | null>;

  abstract listSeasonsByFederation(
    federationId: string,
  ): Promise<SquadSeasonRecord[]>;

  abstract listSeasonClubs(
    federationId: string,
    seasonId: string,
    options?: { isFinishedSeason?: boolean },
  ): Promise<SquadSeasonClubSummary[]>;

  /**
   * Regra: DRF-CFG-01 (A16-01) — verifica se existe DraftSession ativa (`live` ou `paused`) na temporada.
   */
  abstract hasActiveDraftSession(params: {
    federationId: string;
    seasonId: string;
  }): Promise<boolean>;

  abstract findOptClubFormation(params: {
    optSnapshotId: string;
    optClubIndex: number;
  }): Promise<ParsedOptFormation | null>;

  abstract listRecentSquadAuditLogs(params: {
    federationId: string;
    clubId: string;
    seasonId: string;
    limit: number;
  }): Promise<SquadClubAuditEntry[]>;
}
