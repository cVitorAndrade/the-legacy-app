import { randomUUID } from 'crypto';
import { Replace } from 'src/utils/replace';
import {
  PES6_AGE_MAX,
  PES6_AGE_MIN,
  PES6_ATTRIBUTE_8_KEYS,
  PES6_ATTRIBUTE_8_MAX,
  PES6_ATTRIBUTE_8_MIN,
  PES6_ATTRIBUTE_99_KEYS,
  PES6_ATTRIBUTE_99_MAX,
  PES6_ATTRIBUTE_99_MIN,
  PES6_FAVOURED_SIDES,
  PES6_HEIGHT_CM_MAX,
  PES6_HEIGHT_CM_MIN,
  PES6_INJURY_TOLERANCES,
  PES6_NATIONALITY_CODE_MAX,
  PES6_NATIONALITY_CODE_MIN,
  PES6_POSITIONS,
  PES6_PREFERRED_FEET,
  PES6_SPECIAL_SKILLS,
  PES6_WEIGHT_KG_MAX,
  PES6_WEIGHT_KG_MIN,
  Pes6Attributes8,
  Pes6Attributes99,
  Pes6FavouredSide,
  Pes6InjuryTolerance,
  Pes6Position,
  Pes6PreferredFoot,
  Pes6SpecialSkill,
  isValidOptPlayerId,
} from '../constants/pes6-player.constants';
import { InvalidPlayerAttributeError } from '../errors/invalid-player-attribute.error';
import { calculatePes6Overall } from '../services/pes6-overall-calculator';

const VALID_POSITIONS_SET = new Set<string>(PES6_POSITIONS);
const VALID_SKILLS_SET = new Set<string>(PES6_SPECIAL_SKILLS);
const VALID_INJURY_SET = new Set<string>(PES6_INJURY_TOLERANCES);
const VALID_FOOT_SET = new Set<string>(PES6_PREFERRED_FEET);
const VALID_SIDE_SET = new Set<string>(PES6_FAVOURED_SIDES);

export interface PlayerProps {
  federationId: string;
  optPlayerId: number | null;
  name: string;
  shirtName: string | null;
  originalClubName: string | null;
  nationality: string;
  nationalityCode: number | null;
  age: number;
  heightCm: number | null;
  weightKg: number | null;
  preferredFoot: Pes6PreferredFoot;
  favouredSide: Pes6FavouredSide;
  injuryTolerance: Pes6InjuryTolerance;
  registeredPosition: Pes6Position;
  playablePositions: Pes6Position[];
  overall: number;
  baseOverall: number;
  attributes99: Pes6Attributes99;
  baseAttributes99: Pes6Attributes99;
  attributes8: Pes6Attributes8;
  baseAttributes8: Pes6Attributes8;
  specialSkills: Pes6SpecialSkill[];
  baseSpecialSkills: Pes6SpecialSkill[];
  growthType: number | null;
  isRetired: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function validateAndCloneAttributes99(raw: Pes6Attributes99): Pes6Attributes99 {
  const clone = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) {
    const value = raw[key];
    if (
      typeof value !== 'number' ||
      !Number.isInteger(value) ||
      value < PES6_ATTRIBUTE_99_MIN ||
      value > PES6_ATTRIBUTE_99_MAX
    ) {
      throw new InvalidPlayerAttributeError(
        `Atributo "${key}" deve ser um inteiro entre ${PES6_ATTRIBUTE_99_MIN} e ${PES6_ATTRIBUTE_99_MAX}.`,
        'INVALID_PLAYER_ATTRIBUTE_99',
        { attribute: key, value },
      );
    }
    clone[key] = value;
  }
  return clone;
}

function validateAndCloneAttributes8(raw: Pes6Attributes8): Pes6Attributes8 {
  const clone = {} as Pes6Attributes8;
  for (const key of PES6_ATTRIBUTE_8_KEYS) {
    const value = raw[key];
    if (
      typeof value !== 'number' ||
      !Number.isInteger(value) ||
      value < PES6_ATTRIBUTE_8_MIN ||
      value > PES6_ATTRIBUTE_8_MAX
    ) {
      throw new InvalidPlayerAttributeError(
        `Atributo "${key}" deve ser um inteiro entre ${PES6_ATTRIBUTE_8_MIN} e ${PES6_ATTRIBUTE_8_MAX}.`,
        'INVALID_PLAYER_ATTRIBUTE_8',
        { attribute: key, value },
      );
    }
    clone[key] = value;
  }
  return clone;
}

function validateAndDedupePositions(
  registeredPosition: Pes6Position,
  playablePositions: readonly Pes6Position[],
): Pes6Position[] {
  if (!VALID_POSITIONS_SET.has(registeredPosition)) {
    throw new InvalidPlayerAttributeError(
      `Posição registrada inválida: "${String(registeredPosition)}".`,
      'INVALID_PLAYER_POSITION',
      { registeredPosition },
    );
  }

  const deduped = new Set<Pes6Position>([registeredPosition]);
  for (const position of playablePositions) {
    if (!VALID_POSITIONS_SET.has(position)) {
      throw new InvalidPlayerAttributeError(
        `Posição jogável inválida: "${String(position)}".`,
        'INVALID_PLAYER_POSITION',
        { position },
      );
    }
    deduped.add(position);
  }

  return Array.from(deduped);
}

function validateAndDedupeSkills(
  skills: readonly Pes6SpecialSkill[],
): Pes6SpecialSkill[] {
  const deduped = new Set<Pes6SpecialSkill>();
  for (const skill of skills) {
    if (!VALID_SKILLS_SET.has(skill)) {
      throw new InvalidPlayerAttributeError(
        `Estrela especial inválida: "${String(skill)}".`,
        'INVALID_PLAYER_SPECIAL_SKILL',
        { skill },
      );
    }
    deduped.add(skill);
  }
  return Array.from(deduped);
}

export class Player {
  private _id: string;
  private props: PlayerProps;

  constructor(
    props: Replace<
      PlayerProps,
      {
        optPlayerId?: number | null;
        shirtName?: string | null;
        originalClubName?: string | null;
        nationalityCode?: number | null;
        heightCm?: number | null;
        weightKg?: number | null;
        preferredFoot?: Pes6PreferredFoot;
        favouredSide?: Pes6FavouredSide;
        injuryTolerance?: Pes6InjuryTolerance;
        playablePositions?: Pes6Position[];
        specialSkills?: Pes6SpecialSkill[];
        baseSpecialSkills?: Pes6SpecialSkill[];
        overall?: number;
        baseOverall?: number;
        baseAttributes99?: Pes6Attributes99;
        baseAttributes8?: Pes6Attributes8;
        growthType?: number | null;
        isRetired?: boolean;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    const federationId = props.federationId.trim();
    if (!federationId) {
      throw new InvalidPlayerAttributeError(
        'federationId é obrigatório para criar um jogador.',
        'INVALID_PLAYER_METADATA',
        { field: 'federationId' },
      );
    }

    const name = props.name.trim();
    if (!name) {
      throw new InvalidPlayerAttributeError(
        'O nome do jogador não pode ser vazio.',
        'INVALID_PLAYER_METADATA',
        { field: 'name' },
      );
    }

    const nationality = props.nationality.trim();
    if (!nationality) {
      throw new InvalidPlayerAttributeError(
        'A nacionalidade do jogador não pode ser vazia.',
        'INVALID_PLAYER_METADATA',
        { field: 'nationality' },
      );
    }

    const optPlayerId = props.optPlayerId ?? null;
    if (optPlayerId !== null && !isValidOptPlayerId(optPlayerId)) {
      throw new InvalidPlayerAttributeError(
        'optPlayerId fora das faixas válidas do PES 6 (1..4999 ou 32768..32951).',
        'INVALID_PLAYER_METADATA',
        { field: 'optPlayerId', value: optPlayerId },
      );
    }

    if (
      !Number.isInteger(props.age) ||
      props.age < PES6_AGE_MIN ||
      props.age > PES6_AGE_MAX
    ) {
      throw new InvalidPlayerAttributeError(
        `Idade deve ser um inteiro entre ${PES6_AGE_MIN} e ${PES6_AGE_MAX}.`,
        'INVALID_PLAYER_METADATA',
        { field: 'age', value: props.age },
      );
    }

    const heightCm = props.heightCm ?? null;
    if (
      heightCm !== null &&
      (!Number.isInteger(heightCm) ||
        heightCm < PES6_HEIGHT_CM_MIN ||
        heightCm > PES6_HEIGHT_CM_MAX)
    ) {
      throw new InvalidPlayerAttributeError(
        `Altura deve estar entre ${PES6_HEIGHT_CM_MIN} e ${PES6_HEIGHT_CM_MAX} cm.`,
        'INVALID_PLAYER_METADATA',
        { field: 'heightCm', value: heightCm },
      );
    }

    const weightKg = props.weightKg ?? null;
    if (
      weightKg !== null &&
      (!Number.isInteger(weightKg) ||
        weightKg < PES6_WEIGHT_KG_MIN ||
        weightKg > PES6_WEIGHT_KG_MAX)
    ) {
      throw new InvalidPlayerAttributeError(
        `Peso deve estar entre ${PES6_WEIGHT_KG_MIN} e ${PES6_WEIGHT_KG_MAX} kg.`,
        'INVALID_PLAYER_METADATA',
        { field: 'weightKg', value: weightKg },
      );
    }

    const nationalityCode = props.nationalityCode ?? null;
    if (
      nationalityCode !== null &&
      (!Number.isInteger(nationalityCode) ||
        nationalityCode < PES6_NATIONALITY_CODE_MIN ||
        nationalityCode > PES6_NATIONALITY_CODE_MAX)
    ) {
      throw new InvalidPlayerAttributeError(
        `Código de nacionalidade deve estar entre ${PES6_NATIONALITY_CODE_MIN} e ${PES6_NATIONALITY_CODE_MAX}.`,
        'INVALID_PLAYER_METADATA',
        { field: 'nationalityCode', value: nationalityCode },
      );
    }

    const preferredFoot = props.preferredFoot ?? 'R';
    if (!VALID_FOOT_SET.has(preferredFoot)) {
      throw new InvalidPlayerAttributeError(
        `Pé preferido inválido: "${String(preferredFoot)}".`,
        'INVALID_PLAYER_METADATA',
        { field: 'preferredFoot', value: preferredFoot },
      );
    }

    const favouredSide = props.favouredSide ?? 'S';
    if (!VALID_SIDE_SET.has(favouredSide)) {
      throw new InvalidPlayerAttributeError(
        `Lado preferido inválido: "${String(favouredSide)}".`,
        'INVALID_PLAYER_METADATA',
        { field: 'favouredSide', value: favouredSide },
      );
    }

    const injuryTolerance = props.injuryTolerance ?? 'B';
    if (!VALID_INJURY_SET.has(injuryTolerance)) {
      throw new InvalidPlayerAttributeError(
        `Tolerância a lesão inválida: "${String(injuryTolerance)}".`,
        'INVALID_PLAYER_METADATA',
        { field: 'injuryTolerance', value: injuryTolerance },
      );
    }

    const attributes99 = validateAndCloneAttributes99(props.attributes99);
    const baseAttributes99 = props.baseAttributes99
      ? validateAndCloneAttributes99(props.baseAttributes99)
      : { ...attributes99 };
    const attributes8 = validateAndCloneAttributes8(props.attributes8);
    const baseAttributes8 = props.baseAttributes8
      ? validateAndCloneAttributes8(props.baseAttributes8)
      : { ...attributes8 };
    const playablePositions = validateAndDedupePositions(
      props.registeredPosition,
      props.playablePositions ?? [props.registeredPosition],
    );
    const specialSkills = validateAndDedupeSkills(props.specialSkills ?? []);
    const baseSpecialSkills = props.baseSpecialSkills
      ? validateAndDedupeSkills(props.baseSpecialSkills)
      : [...specialSkills];

    const computedOverall =
      props.overall ??
      calculatePes6Overall({
        registeredPosition: props.registeredPosition,
        attributes99,
        attributes8,
        specialSkills,
      });

    if (
      !Number.isInteger(computedOverall) ||
      computedOverall < PES6_ATTRIBUTE_99_MIN ||
      computedOverall > PES6_ATTRIBUTE_99_MAX
    ) {
      throw new InvalidPlayerAttributeError(
        `Overall deve ser um inteiro entre ${PES6_ATTRIBUTE_99_MIN} e ${PES6_ATTRIBUTE_99_MAX}.`,
        'INVALID_PLAYER_METADATA',
        { field: 'overall', value: computedOverall },
      );
    }

    // Regra: TRN-EVO-03
    const baseOverall = props.baseOverall ?? computedOverall;
    if (
      !Number.isInteger(baseOverall) ||
      baseOverall < PES6_ATTRIBUTE_99_MIN ||
      baseOverall > PES6_ATTRIBUTE_99_MAX
    ) {
      throw new InvalidPlayerAttributeError(
        `Overall base deve ser um inteiro entre ${PES6_ATTRIBUTE_99_MIN} e ${PES6_ATTRIBUTE_99_MAX}.`,
        'INVALID_PLAYER_METADATA',
        { field: 'baseOverall', value: baseOverall },
      );
    }

    const growthType = props.growthType ?? null;
    if (
      growthType !== null &&
      (!Number.isInteger(growthType) || growthType < 0 || growthType > 255)
    ) {
      throw new InvalidPlayerAttributeError(
        'growthType deve ser um inteiro entre 0 e 255.',
        'INVALID_PLAYER_METADATA',
        { field: 'growthType', value: growthType },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId,
      optPlayerId,
      name,
      shirtName: props.shirtName?.trim() || null,
      originalClubName: props.originalClubName?.trim() || null,
      nationality,
      nationalityCode,
      age: props.age,
      heightCm,
      weightKg,
      preferredFoot,
      favouredSide,
      injuryTolerance,
      registeredPosition: props.registeredPosition,
      playablePositions,
      overall: computedOverall,
      baseOverall,
      attributes99,
      baseAttributes99,
      attributes8,
      baseAttributes8,
      specialSkills,
      baseSpecialSkills,
      growthType,
      isRetired: props.isRetired ?? false,
      createdAt: now,
      updatedAt: props.updatedAt ?? now,
    };
  }

  get id(): string {
    return this._id;
  }

  get federationId(): string {
    return this.props.federationId;
  }

  get optPlayerId(): number | null {
    return this.props.optPlayerId;
  }

  get name(): string {
    return this.props.name;
  }

  get shirtName(): string | null {
    return this.props.shirtName;
  }

  get originalClubName(): string | null {
    return this.props.originalClubName;
  }

  get nationality(): string {
    return this.props.nationality;
  }

  get nationalityCode(): number | null {
    return this.props.nationalityCode;
  }

  get age(): number {
    return this.props.age;
  }

  get heightCm(): number | null {
    return this.props.heightCm;
  }

  get weightKg(): number | null {
    return this.props.weightKg;
  }

  get preferredFoot(): Pes6PreferredFoot {
    return this.props.preferredFoot;
  }

  get favouredSide(): Pes6FavouredSide {
    return this.props.favouredSide;
  }

  get injuryTolerance(): Pes6InjuryTolerance {
    return this.props.injuryTolerance;
  }

  get registeredPosition(): Pes6Position {
    return this.props.registeredPosition;
  }

  get playablePositions(): Pes6Position[] {
    return [...this.props.playablePositions];
  }

  get overall(): number {
    return this.props.overall;
  }

  get baseOverall(): number {
    return this.props.baseOverall;
  }

  get attributes99(): Pes6Attributes99 {
    return { ...this.props.attributes99 };
  }

  get baseAttributes99(): Pes6Attributes99 {
    return { ...this.props.baseAttributes99 };
  }

  get attributes8(): Pes6Attributes8 {
    return { ...this.props.attributes8 };
  }

  get baseAttributes8(): Pes6Attributes8 {
    return { ...this.props.baseAttributes8 };
  }

  get specialSkills(): Pes6SpecialSkill[] {
    return [...this.props.specialSkills];
  }

  get baseSpecialSkills(): Pes6SpecialSkill[] {
    return [...this.props.baseSpecialSkills];
  }

  get growthType(): number | null {
    return this.props.growthType;
  }

  get isRetired(): boolean {
    return this.props.isRetired;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  recalculateOverall(updatedAt: Date): number {
    this.props.overall = calculatePes6Overall({
      registeredPosition: this.props.registeredPosition,
      attributes99: this.props.attributes99,
      attributes8: this.props.attributes8,
      specialSkills: this.props.specialSkills,
    });
    this.props.updatedAt = updatedAt;
    return this.props.overall;
  }
}
