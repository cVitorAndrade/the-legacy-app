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

export abstract class ClubPlayerRepository {
  abstract createMany(clubPlayers: ClubPlayer[]): Promise<void>;
  abstract getRosterStatsByClubIds(
    federationIds: string[],
    clubIds: string[],
  ): Promise<Map<string, ClubRosterStats>>;
}
