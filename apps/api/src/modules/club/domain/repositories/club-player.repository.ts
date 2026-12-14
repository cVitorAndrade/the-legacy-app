import { ClubPlayer } from '../entities/club-player.entity';

export interface ClubRosterHighlight {
  playerId: string;
  name: string;
  position: string;
  overall: number;
  isPreAllocated: boolean;
}

export interface ClubRosterStats {
  clubId: string;
  squadCount: number;
  averageOvr: number | null;
  highlightPlayers: ClubRosterHighlight[];
}

export interface ClubSquadPayrollPlayerRecord {
  clubId: string;
  playerId: string;
  shirtNumber: number;
  name: string;
  registeredPosition: string;
  overall: number;
  age: number;
  salary: bigint;
  acquiredPrice: bigint;
  isOnLoan: boolean;
  loanFromClubId: string | null;
  isPreAllocated: boolean;
}

export abstract class ClubPlayerRepository {
  abstract createMany(clubPlayers: ClubPlayer[]): Promise<void>;
  /** Regra: SQD-ELE-03 — `seasonIds` obrigatório para não agregar elencos de múltiplas temporadas. */
  abstract getRosterStatsByClubIds(
    federationIds: string[],
    clubIds: string[],
    seasonIds: string[],
  ): Promise<Map<string, ClubRosterStats>>;
  abstract listSeasonPayrollPlayers(
    federationId: string,
    seasonId: string,
    clubIds?: string[],
  ): Promise<ClubSquadPayrollPlayerRecord[]>;
}
