import { Injectable } from '@nestjs/common';
import { Player } from 'src/modules/player/domain/entities/player.entity';
import { PlayerRepository } from 'src/modules/player/domain/repositories/player.repository';
import { calculatePes6Overall } from 'src/modules/player/domain/services/pes6-overall-calculator';
import {
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6FavouredSide,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { Random } from 'src/shared/domain/protocols/random.protocol';

export interface ProvisionPlayerInputItem {
  optPlayerId: number;
  name: string;
  shirtName: string | null;
  originalClubName: string | null;
  nationality: string;
  nationalityCode: number;
  age: number;
  heightCm: number;
  weightKg: number;
  preferredFoot: Pes6PreferredFoot;
  favouredSide: Pes6FavouredSide;
  injuryTolerance: Pes6InjuryTolerance;
  registeredPosition: Pes6Position;
  playablePositions: Pes6Position[];
  attributes99: Pes6Attributes99;
  attributes8: Pes6Attributes8;
  specialSkills: Pes6SpecialSkill[];
  growthType?: number | null;
}

export interface ProvisionedPlayerSummary {
  id: string;
  optPlayerId: number;
  overall: number;
  registeredPosition: Pes6Position;
}

@Injectable()
export class ProvisionFederationPlayersUseCase {
  constructor(
    private readonly playerRepository: PlayerRepository,
    private readonly random: Random,
  ) {}

  async execute(params: {
    federationId: string;
    players: ProvisionPlayerInputItem[];
    createdAt: Date;
  }): Promise<Map<number, ProvisionedPlayerSummary>> {
    const result = new Map<number, ProvisionedPlayerSummary>();
    const entities: Player[] = [];

    for (const raw of params.players) {
      const overall = calculatePes6Overall({
        registeredPosition: raw.registeredPosition,
        attributes99: raw.attributes99,
        attributes8: raw.attributes8,
        specialSkills: raw.specialSkills,
      });

      const player = new Player(
        {
          federationId: params.federationId,
          optPlayerId: raw.optPlayerId,
          name: raw.name,
          shirtName: raw.shirtName,
          originalClubName: raw.originalClubName,
          nationality: raw.nationality,
          nationalityCode: raw.nationalityCode,
          age: raw.age,
          heightCm: raw.heightCm,
          weightKg: raw.weightKg,
          preferredFoot: raw.preferredFoot,
          favouredSide: raw.favouredSide,
          injuryTolerance: raw.injuryTolerance,
          registeredPosition: raw.registeredPosition,
          playablePositions: raw.playablePositions,
          attributes99: raw.attributes99,
          baseAttributes99: raw.attributes99,
          attributes8: raw.attributes8,
          baseAttributes8: raw.attributes8,
          specialSkills: raw.specialSkills,
          baseSpecialSkills: raw.specialSkills,
          growthType: raw.growthType ?? null,
          overall,
          baseOverall: overall,
          createdAt: params.createdAt,
          updatedAt: params.createdAt,
        },
        this.random.uuid(),
      );

      entities.push(player);
      result.set(raw.optPlayerId, {
        id: player.id,
        optPlayerId: raw.optPlayerId,
        overall: player.overall,
        registeredPosition: player.registeredPosition,
      });
    }

    await this.playerRepository.createMany(entities);
    return result;
  }
}
