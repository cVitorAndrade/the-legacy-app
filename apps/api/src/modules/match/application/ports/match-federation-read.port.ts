import {
  type KnockoutLegsFormat,
  type KnockoutTiebreakMode,
} from '@repo/contracts';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  type SharedClubAssignmentMode,
  type SharedSeasonStatus,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { JsonObject } from 'src/shared/domain/types/json.type';

export interface MatchFederationMetaRecord {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly timezone: string;
  readonly currencySymbol: string;
  readonly economyModel: string | null;
  readonly connectionType: string | null;
  readonly assignmentMode: SharedClubAssignmentMode;
  readonly hidePreDrawnRoster: boolean;
}

export interface MatchSeasonRecord {
  readonly id: string;
  readonly number: number;
  readonly name: string;
  readonly status: SharedSeasonStatus;
  readonly operationsConfig: JsonObject;
  readonly financesConfig: JsonObject;
  readonly draftConfig: JsonObject;
}

export interface MatchClubReadRecord {
  readonly id: string;
  readonly name: string;
  readonly abbreviation: string;
  readonly logoUrl: string;
  readonly primaryColor: string | null;
  readonly divisionCompetitionId: string | null;
  readonly managerId: string | null;
  readonly managerUserId: string | null;
  readonly managerName: string | null;
  readonly managerUsername: string | null;
  readonly isOccupied: boolean;
  readonly isEconomyFrozen: boolean;
  readonly averageOvr: number | null;
}

export interface MatchRosterPlayerRecord {
  readonly playerId: string;
  readonly clubId: string;
  readonly name: string;
  readonly shirtName: string | null;
  readonly shirtNumber: number;
  readonly registeredPosition: string;
  readonly overall: number;
}

export interface MatchCompetitionMetaRecord {
  readonly id: string;
  readonly seasonId: string;
  readonly name: string;
  readonly acronym: string;
  readonly kind: 'league' | 'cup';
  readonly format: string;
  readonly color: string;
  readonly status: string;
  readonly divisionLevel: number | null;
  readonly scheduleConfig: JsonObject;
  readonly stages: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly order: number;
    readonly type: 'LEAGUE' | 'GROUP_STAGE' | 'KNOCKOUT';
    readonly status: string;
    readonly config: JsonObject;
  }>;
}

export interface MatchKnockoutTieMetaRecord {
  readonly id: string;
  readonly roundId: string;
  readonly roundName: string;
  readonly roundShortName: string;
  readonly tieCode: string;
  readonly legsFormat: KnockoutLegsFormat;
  readonly knockoutTiebreak: KnockoutTiebreakMode;
  readonly awayGoalsRule: boolean;
  readonly homeClubId: string | null;
  readonly awayClubId: string | null;
  readonly aggregateHome: number | null;
  readonly aggregateAway: number | null;
  readonly winnerClubId: string | null;
  readonly decidedBy: string | null;
  readonly status: string;
}

export interface MatchStageGroupMetaRecord {
  readonly id: string;
  readonly stageId: string;
  readonly name: string;
  readonly shortName: string;
  readonly order: number;
}

export interface MatchStaffMemberRecord {
  readonly memberId: string;
  readonly userId: string;
  readonly role: FederationMemberRole;
  readonly clubId: string | null;
  readonly userName: string;
}

/**
 * Regra: PLT-TEN-01, FED-MEM-02, MAT-AUT-01 — Porta de leitura desacoplada para contexto
 * de federação, temporadas, clubes, elencos, staff de arbitragem e competições.
 */
export abstract class MatchFederationReadPort {
  abstract findFederationMeta(
    federationId: string,
  ): Promise<MatchFederationMetaRecord | null>;

  abstract listSeasonsByFederation(
    federationId: string,
  ): Promise<MatchSeasonRecord[]>;

  abstract listSeasonClubs(
    federationId: string,
    seasonId: string,
  ): Promise<MatchClubReadRecord[]>;

  abstract listSeasonClubPlayers(
    federationId: string,
    seasonId: string,
    clubIds: readonly string[],
  ): Promise<MatchRosterPlayerRecord[]>;

  abstract listSeasonCompetitions(
    federationId: string,
    seasonId: string,
  ): Promise<MatchCompetitionMetaRecord[]>;

  abstract listKnockoutTiesBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<Map<string, MatchKnockoutTieMetaRecord>>;

  abstract listStageGroupsBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<Map<string, MatchStageGroupMetaRecord>>;

  abstract listFederationStaffMembers(
    federationId: string,
  ): Promise<MatchStaffMemberRecord[]>;

  abstract findUserNamesByIds(
    userIds: readonly string[],
  ): Promise<Map<string, string>>;
}
