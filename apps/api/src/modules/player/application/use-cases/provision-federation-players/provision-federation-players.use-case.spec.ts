import { Player } from 'src/modules/player/domain/entities/player.entity';
import { PlayerRepository } from 'src/modules/player/domain/repositories/player.repository';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes99,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { ProvisionFederationPlayersUseCase } from './provision-federation-players.use-case';

function makeAttributes99(value = 80): Pes6Attributes99 {
  const attrs = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) {
    attrs[key] = value;
  }
  return attrs;
}

describe('ProvisionFederationPlayersUseCase', () => {
  const createMany = jest.fn();
  let seq = 0;

  const randomStub: Random = {
    uuid: () => `player-uuid-${++seq}`,
    next: () => 0,
    nextInt: (min) => min,
    createSeeded: jest.fn(),
  };

  const useCase = new ProvisionFederationPlayersUseCase(
    {
      createMany,
      findById: jest.fn(),
      findManyByFederation: jest.fn(),
      countByFederation: jest.fn(),
    } as PlayerRepository,
    randomStub,
  );

  const createdAt = new Date('2026-12-13T18:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
    seq = 0;
  });

  it('TRN-EVO-03: provisiona pool da federação recalculando OVR e congelando linha de base (baseOverall, baseAttributes*, baseSpecialSkills e growthType)', async () => {
    const attributes99 = makeAttributes99(84);
    const attributes8 = {
      condition: 7,
      consistency: 6,
      weakFootFrequency: 5,
      weakFootAccuracy: 6,
    };

    const summaryMap = await useCase.execute({
      federationId: 'fed-1',
      createdAt,
      players: [
        {
          optPlayerId: 100,
          name: 'Adriano',
          shirtName: 'ADRIANO',
          originalClubName: 'Inter',
          nationality: 'Brazil',
          nationalityCode: 45,
          age: 24,
          heightCm: 189,
          weightKg: 87,
          preferredFoot: 'L',
          favouredSide: 'S',
          injuryTolerance: 'B',
          registeredPosition: 'CF',
          playablePositions: ['CF', 'SS'],
          attributes99,
          attributes8,
          specialSkills: ['artilheiro', 'chute_media_distancia'],
          growthType: 33,
        },
        {
          optPlayerId: 101,
          name: 'Dida',
          shirtName: 'DIDA',
          originalClubName: 'AC Milan',
          nationality: 'Brazil',
          nationalityCode: 45,
          age: 32,
          heightCm: 195,
          weightKg: 85,
          preferredFoot: 'L',
          favouredSide: 'S',
          injuryTolerance: 'A',
          registeredPosition: 'GK',
          playablePositions: ['GK'],
          attributes99: makeAttributes99(82),
          attributes8,
          specialSkills: [],
        },
      ],
    });

    expect(createMany).toHaveBeenCalledTimes(1);
    const persisted = (createMany.mock.calls[0] as [Player[]])[0];
    expect(persisted).toHaveLength(2);

    const adriano = persisted[0];
    expect(adriano.id).toBe('player-uuid-1');
    expect(adriano.federationId).toBe('fed-1');
    expect(adriano.baseOverall).toBe(adriano.overall);
    expect(adriano.baseAttributes99).toEqual(attributes99);
    expect(adriano.baseAttributes8).toEqual(attributes8);
    expect(adriano.baseSpecialSkills).toEqual([
      'artilheiro',
      'chute_media_distancia',
    ]);
    expect(adriano.growthType).toBe(33);

    const dida = persisted[1];
    expect(dida.growthType).toBeNull();

    expect(summaryMap.get(100)).toEqual({
      id: 'player-uuid-1',
      optPlayerId: 100,
      overall: adriano.overall,
      registeredPosition: 'CF',
    });
    expect(summaryMap.get(101)?.registeredPosition).toBe('GK');
  });

  it('lida com pool vazio e propaga DomainError para atleta com atributos inválidos sem persistir', async () => {
    const empty = await useCase.execute({
      federationId: 'fed-1',
      createdAt,
      players: [],
    });
    expect(empty.size).toBe(0);
    expect(createMany).toHaveBeenCalledWith([]);

    createMany.mockClear();
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        createdAt,
        players: [
          {
            optPlayerId: 100,
            name: 'Invalid Age',
            shirtName: null,
            originalClubName: null,
            nationality: 'Brazil',
            nationalityCode: 45,
            age: 10, // fora de 15..46
            heightCm: 180,
            weightKg: 75,
            preferredFoot: 'R',
            favouredSide: 'S',
            injuryTolerance: 'B',
            registeredPosition: 'CF',
            playablePositions: ['CF'],
            attributes99: makeAttributes99(80),
            attributes8: {
              condition: 6,
              consistency: 6,
              weakFootFrequency: 5,
              weakFootAccuracy: 5,
            },
            specialSkills: [],
          },
        ],
      }),
    ).rejects.toBeInstanceOf(DomainError);
    expect(createMany).not.toHaveBeenCalled();
  });
});
