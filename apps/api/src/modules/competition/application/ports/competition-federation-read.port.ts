import { type RankingPlayerInfo } from 'src/modules/competition/domain/services/rankings-calculator.service';
import {
  type SharedClubAssignmentMode,
  type SharedSeasonStatus,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { JsonObject } from 'src/shared/domain/types/json.type';

export interface CompetitionFederationMetaRecord {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly timezone: string;
  readonly currencySymbol: string;
  readonly assignmentMode: SharedClubAssignmentMode;
  readonly hidePreDrawnRoster: boolean;
}

export interface CompetitionSeasonRecord {
  readonly id: string;
  readonly number: number;
  readonly name: string;
  readonly status: SharedSeasonStatus;
  readonly operationsConfig: JsonObject;
  readonly financesConfig: JsonObject;
  readonly draftConfig: JsonObject;
}

export interface CompetitionClubReadRecord {
  readonly id: string;
  readonly name: string;
  readonly abbreviation: string;
  readonly logoUrl: string;
  readonly primaryColor: string | null;
  readonly divisionCompetitionId: string | null;
  readonly managerId: string | null;
  readonly managerName: string | null;
  readonly managerUsername: string | null;
  readonly isOccupied: boolean;
  readonly averageOvr: number | null;
}

/**
 * Regra: PLT-TEN-01, FED-MEM-02, CMP-TEM-01 — Porta de leitura desacoplada para o contexto
 * de federação, temporadas, clubes, técnicos, elencos e goleiro titular (Plano A Slot 0).
 */
export abstract class CompetitionFederationReadPort {
  abstract findFederationMeta(
    federationId: string,
  ): Promise<CompetitionFederationMetaRecord | null>;

  abstract listSeasonsByFederation(
    federationId: string,
  ): Promise<CompetitionSeasonRecord[]>;

  abstract listSeasonClubs(
    federationId: string,
    seasonId: string,
    options?: { isFinishedSeason?: boolean },
  ): Promise<CompetitionClubReadRecord[]>;

  abstract listSeasonClubPlayers(
    federationId: string,
    seasonId: string,
    clubIds?: readonly string[],
  ): Promise<RankingPlayerInfo[]>;

  abstract findPlayersByIds(
    federationId: string,
    playerIds: readonly string[],
  ): Promise<
    Map<
      string,
      {
        readonly playerId: string;
        readonly playerName: string;
        readonly position: string;
        readonly overall: number;
      }
    >
  >;

  abstract findPrimaryGoalkeeperIdsByClub(
    federationId: string,
    seasonId: string,
    clubIds: readonly string[],
  ): Promise<Map<string, string>>;
}
