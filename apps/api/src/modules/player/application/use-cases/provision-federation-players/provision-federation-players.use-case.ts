import { Injectable } from '@nestjs/common';
import { Player } from 'src/modules/player/domain/entities/player.entity';
import { InvalidPlayerAttributeError } from 'src/modules/player/domain/errors/invalid-player-attribute.error';
import { PlayerRepository } from 'src/modules/player/domain/repositories/player.repository';
import {
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6FavouredSide,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { PlayerOverallCalculator } from 'src/shared/domain/protocols/player-overall-calculator.protocol';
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
    private readonly playerOverallCalculator: PlayerOverallCalculator,
    private readonly random: Random,
  ) {}

  async execute(params: {
    federationId: string;
    players: ProvisionPlayerInputItem[];
    createdAt: Date;
  }): Promise<Map<number, ProvisionedPlayerSummary>> {
    const result = new Map<number, ProvisionedPlayerSummary>();
    const entities: Player[] = [];
    const seenOptPlayerIds = new Set<number>();

    for (const raw of params.players) {
      // Regra: A03-10 — rejeita optPlayerId duplicado no lote antes de bater na constraint P2002 do banco
      if (seenOptPlayerIds.has(raw.optPlayerId)) {
        throw new InvalidPlayerAttributeError(
          `optPlayerId duplicado (${raw.optPlayerId}) no lote de provisionamento de jogadores.`,
          'DUPLICATE_OPT_PLAYER_ID',
          { optPlayerId: raw.optPlayerId },
        );
      }
      seenOptPlayerIds.add(raw.optPlayerId);

      // Regra: SQD-OVR-01, TRN-EVO-03, TRN-POS-01 (A03-06, A03-10)
      const player = Player.create(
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
          attributes8: raw.attributes8,
          specialSkills: raw.specialSkills,
          growthType: raw.growthType ?? null,
          createdAt: params.createdAt,
          updatedAt: params.createdAt,
        },
        {
          id: this.random.uuid(),
          calculateOverall: (input) =>
            this.playerOverallCalculator.calculate(input),
        },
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
