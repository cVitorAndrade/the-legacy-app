import { Player as PrismaPlayer, Prisma } from '@repo/database';
import {
  PES6_ATTRIBUTE_8_KEYS,
  PES6_ATTRIBUTE_99_KEYS,
  PES6_FAVOURED_SIDES,
  PES6_INJURY_TOLERANCES,
  PES6_POSITIONS,
  PES6_PREFERRED_FEET,
  PES6_SPECIAL_SKILLS,
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6FavouredSide,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
} from '@repo/contracts';
import { Player } from 'src/modules/player/domain/entities/player.entity';
import { InvalidPlayerAttributeError } from 'src/modules/player/domain/errors/invalid-player-attribute.error';

const VALID_POSITIONS = new Set<string>(PES6_POSITIONS);
const VALID_SKILLS = new Set<string>(PES6_SPECIAL_SKILLS);
const VALID_INJURY = new Set<string>(PES6_INJURY_TOLERANCES);
const VALID_FEET = new Set<string>(PES6_PREFERRED_FEET);
const VALID_SIDES = new Set<string>(PES6_FAVOURED_SIDES);

function parseAttributes99(raw: Prisma.JsonValue): Pes6Attributes99 {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new InvalidPlayerAttributeError(
      'Dados de attributes99 corrompidos no banco de dados.',
      'INVALID_PLAYER_ATTRIBUTE_99',
    );
  }

  const record = raw as Record<string, unknown>;
  const result = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) {
    const value = record[key];
    if (typeof value !== 'number') {
      throw new InvalidPlayerAttributeError(
        `Atributo 1–99 "${key}" ausente ou inválido no banco de dados.`,
        'INVALID_PLAYER_ATTRIBUTE_99',
        { attribute: key, value },
      );
    }
    result[key] = value;
  }
  return result;
}

function parseAttributes8(raw: Prisma.JsonValue): Pes6Attributes8 {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new InvalidPlayerAttributeError(
      'Dados de attributes8 corrompidos no banco de dados.',
      'INVALID_PLAYER_ATTRIBUTE_8',
    );
  }

  const record = raw as Record<string, unknown>;
  const result = {} as Pes6Attributes8;
  for (const key of PES6_ATTRIBUTE_8_KEYS) {
    const value = record[key];
    if (typeof value !== 'number') {
      throw new InvalidPlayerAttributeError(
        `Atributo 1–8 "${key}" ausente ou inválido no banco de dados.`,
        'INVALID_PLAYER_ATTRIBUTE_8',
        { attribute: key, value },
      );
    }
    result[key] = value;
  }
  return result;
}

function assertPosition(value: string): Pes6Position {
  if (!VALID_POSITIONS.has(value)) {
    throw new InvalidPlayerAttributeError(
      `Posição corrompida no banco de dados: "${value}".`,
      'INVALID_PLAYER_POSITION',
      { value },
    );
  }
  return value as Pes6Position;
}

function assertSpecialSkills(values: string[]): Pes6SpecialSkill[] {
  return values.map((skill) => {
    if (!VALID_SKILLS.has(skill)) {
      throw new InvalidPlayerAttributeError(
        `Estrela especial corrompida no banco de dados: "${skill}".`,
        'INVALID_PLAYER_SPECIAL_SKILL',
        { skill },
      );
    }
    return skill as Pes6SpecialSkill;
  });
}

function assertPreferredFoot(value: string): Pes6PreferredFoot {
  if (!VALID_FEET.has(value)) {
    throw new InvalidPlayerAttributeError(
      `Pé preferido corrompido no banco de dados: "${value}".`,
      'INVALID_PLAYER_METADATA',
      { field: 'preferredFoot', value },
    );
  }
  return value as Pes6PreferredFoot;
}

function assertFavouredSide(value: string): Pes6FavouredSide {
  if (!VALID_SIDES.has(value)) {
    throw new InvalidPlayerAttributeError(
      `Lado preferido corrompido no banco de dados: "${value}".`,
      'INVALID_PLAYER_METADATA',
      { field: 'favouredSide', value },
    );
  }
  return value as Pes6FavouredSide;
}

function assertInjuryTolerance(value: string): Pes6InjuryTolerance {
  if (!VALID_INJURY.has(value)) {
    throw new InvalidPlayerAttributeError(
      `Tolerância a lesão corrompida no banco de dados: "${value}".`,
      'INVALID_PLAYER_METADATA',
      { field: 'injuryTolerance', value },
    );
  }
  return value as Pes6InjuryTolerance;
}

export class PrismaPlayerMapper {
  static toPersistence(player: Player): Prisma.PlayerCreateManyInput {
    return {
      id: player.id,
      federationId: player.federationId,
      optPlayerId: player.optPlayerId,
      name: player.name,
      shirtName: player.shirtName,
      originalClubName: player.originalClubName,
      nationality: player.nationality,
      nationalityCode: player.nationalityCode,
      age: player.age,
      heightCm: player.heightCm,
      weightKg: player.weightKg,
      preferredFoot: player.preferredFoot,
      favouredSide: player.favouredSide,
      injuryTolerance: player.injuryTolerance,
      registeredPosition: player.registeredPosition,
      playablePositions: player.playablePositions,
      basePlayablePositions: player.basePlayablePositions,
      overall: player.overall,
      baseOverall: player.baseOverall,
      attributes99: player.attributes99 as unknown as Prisma.InputJsonValue,
      baseAttributes99:
        player.baseAttributes99 as unknown as Prisma.InputJsonValue,
      attributes8: player.attributes8 as unknown as Prisma.InputJsonValue,
      baseAttributes8:
        player.baseAttributes8 as unknown as Prisma.InputJsonValue,
      specialSkills: player.specialSkills,
      baseSpecialSkills: player.baseSpecialSkills,
      growthType: player.growthType,
      retiringAtSeasonEnd: player.retiringAtSeasonEnd,
      isRetired: player.isRetired,
      createdAt: player.createdAt,
      updatedAt: player.updatedAt,
    };
  }

  static toUpdateData(player: Player): Prisma.PlayerUncheckedUpdateManyInput {
    return {
      age: player.age,
      injuryTolerance: player.injuryTolerance,
      playablePositions: player.playablePositions,
      overall: player.overall,
      attributes99: player.attributes99 as unknown as Prisma.InputJsonValue,
      attributes8: player.attributes8 as unknown as Prisma.InputJsonValue,
      specialSkills: player.specialSkills,
      retiringAtSeasonEnd: player.retiringAtSeasonEnd,
      isRetired: player.isRetired,
      updatedAt: player.updatedAt,
    };
  }

  static toDomain(raw: PrismaPlayer): Player {
    const playablePositions = raw.playablePositions.map(assertPosition);
    const rawBasePlayable = Array.isArray(raw.basePlayablePositions)
      ? raw.basePlayablePositions
      : [];
    const basePlayablePositions =
      rawBasePlayable.length > 0
        ? rawBasePlayable.map(assertPosition)
        : [...playablePositions];

    return Player.rehydrate(
      {
        federationId: raw.federationId,
        optPlayerId: raw.optPlayerId,
        name: raw.name,
        shirtName: raw.shirtName,
        originalClubName: raw.originalClubName,
        nationality: raw.nationality,
        nationalityCode: raw.nationalityCode,
        age: raw.age,
        heightCm: raw.heightCm,
        weightKg: raw.weightKg,
        preferredFoot: assertPreferredFoot(raw.preferredFoot),
        favouredSide: assertFavouredSide(raw.favouredSide),
        injuryTolerance: assertInjuryTolerance(raw.injuryTolerance),
        registeredPosition: assertPosition(raw.registeredPosition),
        playablePositions,
        basePlayablePositions,
        overall: raw.overall,
        baseOverall: raw.baseOverall,
        attributes99: parseAttributes99(raw.attributes99),
        baseAttributes99: parseAttributes99(raw.baseAttributes99),
        attributes8: parseAttributes8(raw.attributes8),
        baseAttributes8: parseAttributes8(raw.baseAttributes8),
        specialSkills: assertSpecialSkills(raw.specialSkills),
        baseSpecialSkills: assertSpecialSkills(raw.baseSpecialSkills),
        growthType: raw.growthType,
        retiringAtSeasonEnd: raw.retiringAtSeasonEnd ?? false,
        isRetired: raw.isRetired,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }
}
