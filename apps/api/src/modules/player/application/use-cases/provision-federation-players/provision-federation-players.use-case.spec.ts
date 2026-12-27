import { Player } from 'src/modules/player/domain/entities/player.entity';
import { InvalidPlayerAttributeError } from 'src/modules/player/domain/errors/invalid-player-attribute.error';
import { PlayerRepository } from 'src/modules/player/domain/repositories/player.repository';
import {
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes99,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { PlayerOverallCalculator } from 'src/shared/domain/protocols/player-overall-calculator.protocol';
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
  const calculateOverall = jest.fn();
  let seq = 0;

  const randomStub: Random = {
    uuid: () => `player-uuid-${++seq}`,
    next: () => 0,
    nextInt: (min) => min,
    createSeeded: jest.fn(),
  };

  const overallCalculatorStub: PlayerOverallCalculator = {
    calculate: calculateOverall,
  };

  const useCase = new ProvisionFederationPlayersUseCase(
    {
      createMany,
      findById: jest.fn(),
      findByOptPlayerIds: jest.fn(),
      findManyByFederation: jest.fn(),
      findPageByFederation: jest.fn(),
      countByFederation: jest.fn(),
      save: jest.fn(),
      updateMany: jest.fn(),
    } as PlayerRepository,
    overallCalculatorStub,
    randomStub,
  );

  const createdAt = new Date('2026-12-13T18:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
    seq = 0;
    calculateOverall.mockReturnValue(86);
  });

  it('TRN-EVO-03 / A03-06 / A03-10: provisiona pool usando PlayerOverallCalculator injetado e congela baseOverall, baseAttributes*, baseSpecialSkills, basePlayablePositions e growthType', async () => {
    const attributes99 = makeAttributes99(84);
    const attributes8 = {
      condition: 7,
      consistency: 6,
      weakFootFrequency: 5,
      weakFootAccuracy: 6,
    };
    calculateOverall.mockReturnValueOnce(87).mockReturnValueOnce(83);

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

    expect(calculateOverall).toHaveBeenCalledTimes(2);
    expect(createMany).toHaveBeenCalledTimes(1);
    const persisted = (createMany.mock.calls[0] as [Player[]])[0];
    expect(persisted).toHaveLength(2);

    const adriano = persisted[0];
    expect(adriano.id).toBe('player-uuid-1');
    expect(adriano.federationId).toBe('fed-1');
    expect(adriano.overall).toBe(87);
    expect(adriano.baseOverall).toBe(87);
    expect(adriano.basePlayablePositions).toEqual(['CF', 'SS']);
    expect(adriano.baseAttributes99).toEqual(attributes99);
    expect(adriano.baseAttributes8).toEqual(attributes8);
    expect(adriano.baseSpecialSkills).toEqual([
      'artilheiro',
      'chute_media_distancia',
    ]);
    expect(adriano.growthType).toBe(33);
    expect(adriano.retiringAtSeasonEnd).toBe(false);

    const dida = persisted[1];
    expect(dida.overall).toBe(83);
    expect(dida.basePlayablePositions).toEqual(['GK']);
    expect(dida.growthType).toBeNull();

    expect(summaryMap.get(100)).toEqual({
      id: 'player-uuid-1',
      optPlayerId: 100,
      overall: 87,
      registeredPosition: 'CF',
    });
  });

  it('A03-10: rejeita optPlayerId duplicado no lote com DUPLICATE_OPT_PLAYER_ID antes de chamar playerRepository.createMany', async () => {
    const baseItem = {
      optPlayerId: 100,
      name: 'Adriano',
      shirtName: 'ADRIANO',
      originalClubName: 'Inter',
      nationality: 'Brazil',
      nationalityCode: 45,
      age: 24,
      heightCm: 189,
      weightKg: 87,
      preferredFoot: 'L' as const,
      favouredSide: 'S' as const,
      injuryTolerance: 'B' as const,
      registeredPosition: 'CF' as const,
      playablePositions: ['CF' as const],
      attributes99: makeAttributes99(84),
      attributes8: {
        condition: 6,
        consistency: 6,
        weakFootFrequency: 5,
        weakFootAccuracy: 5,
      },
      specialSkills: [],
    };

    await expect(
      useCase.execute({
        federationId: 'fed-1',
        createdAt,
        players: [baseItem, { ...baseItem, name: 'Adriano Clone' }],
      }),
    ).rejects.toMatchObject({
      name: 'InvalidPlayerAttributeError',
      code: 'DUPLICATE_OPT_PLAYER_ID',
    });
    expect(createMany).not.toHaveBeenCalled();
  });

  it('TRN-POS-01: falha antes de persistir quando algum jogador do lote viola a fronteira GK <-> linha', async () => {
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        createdAt,
        players: [
          {
            optPlayerId: 102,
            name: 'Invalid Hybrid',
            shirtName: 'HYBRID',
            originalClubName: null,
            nationality: 'Brazil',
            nationalityCode: 45,
            age: 22,
            heightCm: 185,
            weightKg: 80,
            preferredFoot: 'R',
            favouredSide: 'S',
            injuryTolerance: 'B',
            registeredPosition: 'GK',
            playablePositions: ['GK', 'CF'],
            attributes99: makeAttributes99(75),
            attributes8: {
              condition: 5,
              consistency: 5,
              weakFootFrequency: 5,
              weakFootAccuracy: 5,
            },
            specialSkills: [],
          },
        ],
      }),
    ).rejects.toBeInstanceOf(InvalidPlayerAttributeError);
    expect(createMany).not.toHaveBeenCalled();
  });
});
