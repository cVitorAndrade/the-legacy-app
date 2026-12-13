import { Player as PrismaPlayer, Prisma } from '@repo/database';
import {
  PES6_ATTRIBUTE_8_KEYS,
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes8,
  Pes6Attributes99,
} from 'src/modules/player/domain/constants/pes6-player.constants';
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

  it('realiza round-trip completo entre domínio e persistência', () => {
    const player = new Player(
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
        playablePositions: ['SS', 'AM', 'WF'],
        attributes99: makeAttributes99(92),
        baseAttributes99: makeAttributes99(89),
        attributes8: makeAttributes8(7),
        baseAttributes8: makeAttributes8(6),
        specialSkills: ['drible', 'passe_de_primeira'],
        baseSpecialSkills: ['drible'],
        growthType: 14,
        baseOverall: 90,
        createdAt,
        updatedAt: createdAt,
      },
      'player-1',
    );

    const persistence = PrismaPlayerMapper.toPersistence(player);
    const reconstituted = PrismaPlayerMapper.toDomain(
      persistence as unknown as PrismaPlayer,
    );

    expect(reconstituted.id).toBe('player-1');
    expect(reconstituted.federationId).toBe('fed-1');
    expect(reconstituted.optPlayerId).toBe(1500);
    expect(reconstituted.name).toBe('Ronaldinho');
    expect(reconstituted.attributes99).toEqual(player.attributes99);
    expect(reconstituted.baseAttributes99).toEqual(player.baseAttributes99);
    expect(reconstituted.attributes8).toEqual(player.attributes8);
    expect(reconstituted.baseAttributes8).toEqual(player.baseAttributes8);
    expect(reconstituted.specialSkills).toEqual([
      'drible',
      'passe_de_primeira',
    ]);
    expect(reconstituted.baseSpecialSkills).toEqual(['drible']);
    expect(reconstituted.growthType).toBe(14);
    expect(reconstituted.overall).toBe(player.overall);
    expect(reconstituted.baseOverall).toBe(90);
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
      overall: 80,
      baseOverall: 80,
      attributes99: makeAttributes99(80) as unknown as Prisma.JsonValue,
      baseAttributes99: makeAttributes99(80) as unknown as Prisma.JsonValue,
      attributes8: makeAttributes8(5) as unknown as Prisma.JsonValue,
      baseAttributes8: makeAttributes8(5) as unknown as Prisma.JsonValue,
      specialSkills: [],
      baseSpecialSkills: [],
      growthType: null,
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
