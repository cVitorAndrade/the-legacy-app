import { Player as PrismaPlayer, Prisma } from '@repo/database';
import {
  PES6_ATTRIBUTE_8_KEYS,
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes8,
  Pes6Attributes99,
} from '@repo/contracts';
import { Player } from 'src/modules/player/domain/entities/player.entity';
import { InvalidPlayerAttributeError } from 'src/modules/player/domain/errors/invalid-player-attribute.error';
import { PrismaPlayerMapper } from './prisma-player.mapper';

function makeAttributes99(value = 82): Pes6Attributes99 {
  const attrs = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) {
    attrs[key] = value;
  }
  return attrs;
}

function makeAttributes8(value = 6): Pes6Attributes8 {
  const attrs = {} as Pes6Attributes8;
  for (const key of PES6_ATTRIBUTE_8_KEYS) {
    attrs[key] = value;
  }
  return attrs;
}

describe('PrismaPlayerMapper', () => {
  const createdAt = new Date('2026-12-07T10:00:00.000Z');

  it('A03-06: realiza round-trip completo incluindo basePlayablePositions, retiringAtSeasonEnd e toUpdateData', () => {
    const player = Player.rehydrate(
      {
        federationId: 'fed-1',
        optPlayerId: 1500,
        name: 'Ronaldinho',
        shirtName: 'RONALDINHO',
        originalClubName: 'FC Barcelona',
        nationality: 'Brazil',
        nationalityCode: 45,
        age: 26,
        heightCm: 181,
        weightKg: 80,
        preferredFoot: 'R',
        favouredSide: 'B',
        injuryTolerance: 'A',
        registeredPosition: 'SS',
        playablePositions: ['SS', 'AM', 'WF', 'CF'],
        basePlayablePositions: ['SS', 'AM', 'WF'],
        attributes99: makeAttributes99(92),
        baseAttributes99: makeAttributes99(89),
        attributes8: makeAttributes8(7),
        baseAttributes8: makeAttributes8(6),
        specialSkills: ['drible', 'passe_de_primeira'],
        baseSpecialSkills: ['drible'],
        growthType: 14,
        overall: 93,
        baseOverall: 90,
        retiringAtSeasonEnd: true,
        isRetired: false,
        createdAt,
        updatedAt: createdAt,
      },
      'player-1',
    );

    const persistence = PrismaPlayerMapper.toPersistence(player);
    expect(persistence.basePlayablePositions).toEqual(['SS', 'AM', 'WF']);
    expect(persistence.retiringAtSeasonEnd).toBe(true);

    const reconstituted = PrismaPlayerMapper.toDomain(
      persistence as unknown as PrismaPlayer,
    );

    expect(reconstituted.id).toBe('player-1');
    expect(reconstituted.playablePositions).toEqual(['SS', 'AM', 'WF', 'CF']);
    expect(reconstituted.basePlayablePositions).toEqual(['SS', 'AM', 'WF']);
    expect(reconstituted.retiringAtSeasonEnd).toBe(true);
    expect(reconstituted.growthType).toBe(14);
    expect(reconstituted.overall).toBe(93);
    expect(reconstituted.baseOverall).toBe(90);

    const updateData = PrismaPlayerMapper.toUpdateData(reconstituted);
    expect(updateData.playablePositions).toEqual(['SS', 'AM', 'WF', 'CF']);
    expect(updateData.retiringAtSeasonEnd).toBe(true);
    expect(updateData.overall).toBe(93);
  });

  it('A03-06: aplica fallback de basePlayablePositions a partir de playablePositions quando coluna legada está vazia', () => {
    const raw: PrismaPlayer = {
      id: 'player-legacy',
      federationId: 'fed-1',
      optPlayerId: 100,
      name: 'Legacy',
      shirtName: null,
      originalClubName: null,
      nationality: 'Brazil',
      nationalityCode: 45,
      age: 24,
      heightCm: 180,
      weightKg: 75,
      preferredFoot: 'R',
      favouredSide: 'S',
      injuryTolerance: 'B',
      registeredPosition: 'CM',
      playablePositions: ['CM', 'AM'],
      basePlayablePositions: [],
      overall: 80,
      baseOverall: 80,
      attributes99: makeAttributes99(80) as unknown as Prisma.JsonValue,
      baseAttributes99: makeAttributes99(80) as unknown as Prisma.JsonValue,
      attributes8: makeAttributes8(5) as unknown as Prisma.JsonValue,
      baseAttributes8: makeAttributes8(5) as unknown as Prisma.JsonValue,
      specialSkills: [],
      baseSpecialSkills: [],
      growthType: null,
      retiringAtSeasonEnd: false,
      isRetired: false,
      createdAt,
      updatedAt: createdAt,
    };

    const domain = PrismaPlayerMapper.toDomain(raw);
    expect(domain.basePlayablePositions).toEqual(['CM', 'AM']);
  });

  it('rejeita dados corrompidos de attributes99, attributes8, posição ou estrela', () => {
    const validRaw: PrismaPlayer = {
      id: 'player-1',
      federationId: 'fed-1',
      optPlayerId: null,
      name: 'Test',
      shirtName: null,
      originalClubName: null,
      nationality: 'Brazil',
      nationalityCode: null,
      age: 22,
      heightCm: null,
      weightKg: null,
      preferredFoot: 'R',
      favouredSide: 'S',
      injuryTolerance: 'B',
      registeredPosition: 'CF',
      playablePositions: ['CF'],
      basePlayablePositions: ['CF'],
      overall: 80,
      baseOverall: 80,
      attributes99: makeAttributes99(80) as unknown as Prisma.JsonValue,
      baseAttributes99: makeAttributes99(80) as unknown as Prisma.JsonValue,
      attributes8: makeAttributes8(5) as unknown as Prisma.JsonValue,
      baseAttributes8: makeAttributes8(5) as unknown as Prisma.JsonValue,
      specialSkills: [],
      baseSpecialSkills: [],
      growthType: null,
      retiringAtSeasonEnd: false,
      isRetired: false,
      createdAt,
      updatedAt: createdAt,
    };

    expect(() =>
      PrismaPlayerMapper.toDomain({
        ...validRaw,
        attributes99: null as unknown as Prisma.JsonValue,
      }),
    ).toThrow(InvalidPlayerAttributeError);

    expect(() =>
      PrismaPlayerMapper.toDomain({
        ...validRaw,
        attributes8: { condition: 5 } as unknown as Prisma.JsonValue,
      }),
    ).toThrow(InvalidPlayerAttributeError);

    expect(() =>
      PrismaPlayerMapper.toDomain({
        ...validRaw,
        registeredPosition: 'INVALID_POS',
      }),
    ).toThrow(InvalidPlayerAttributeError);

    expect(() =>
      PrismaPlayerMapper.toDomain({
        ...validRaw,
        specialSkills: ['invalid_star'],
      }),
    ).toThrow(InvalidPlayerAttributeError);
  });
});
