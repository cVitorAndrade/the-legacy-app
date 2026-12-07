import { Player } from '../entities/player.entity';

export abstract class PlayerRepository {
  abstract createMany(players: Player[]): Promise<void>;
  abstract findById(federationId: string, id: string): Promise<Player | null>;
  abstract findManyByFederation(federationId: string): Promise<Player[]>;
  abstract countByFederation(federationId: string): Promise<number>;
}
