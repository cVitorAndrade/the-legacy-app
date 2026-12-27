import { Pes6Position } from '@repo/contracts';
import { Player } from '../entities/player.entity';

export interface FindPlayersPageParams {
  federationId: string;
  position?: Pes6Position;
  minOverall?: number;
  maxOverall?: number;
  search?: string;
  includeRetired?: boolean;
  limit: number;
  offset?: number;
}

export interface PlayersPageResult {
  items: Player[];
  total: number;
}

export abstract class PlayerRepository {
  abstract createMany(players: Player[]): Promise<void>;
  abstract findById(federationId: string, id: string): Promise<Player | null>;
  abstract findByOptPlayerIds(
    federationId: string,
    optPlayerIds: readonly number[],
  ): Promise<Player[]>;
  abstract findManyByFederation(federationId: string): Promise<Player[]>;
  abstract findPageByFederation(
    params: FindPlayersPageParams,
  ): Promise<PlayersPageResult>;
  abstract countByFederation(federationId: string): Promise<number>;
  abstract save(player: Player): Promise<void>;
  abstract updateMany(players: Player[]): Promise<void>;
}
