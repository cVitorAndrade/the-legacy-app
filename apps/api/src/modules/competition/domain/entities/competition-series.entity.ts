import {
  COMPETITION_ACRONYM_MAX_LENGTH,
  COMPETITION_ACRONYM_MIN_LENGTH,
  COMPETITION_NAME_MAX_LENGTH,
  COMPETITION_NAME_MIN_LENGTH,
  HEX_COLOR_PATTERN,
  MAX_DIVISIONS,
} from '@repo/contracts';
import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';
import {
  COMPETITION_KINDS,
  CUP_CATEGORIES,
  CompetitionKind,
  CupCategory,
} from '../enums/competition.enum';

const VALID_KINDS = new Set<string>(COMPETITION_KINDS);
const VALID_CATEGORIES = new Set<string>(CUP_CATEGORIES);

export interface CompetitionSeriesProps {
  federationId: string;
  kind: CompetitionKind;
  category: CupCategory | null;
  name: string;
  acronym: string;
  color: string;
  divisionLevel: number | null;
  trophyName: string | null;
  trophyAssetUrl: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Regra: CMP-SER-01
export class CompetitionSeries {
  private _id: string;
  private props: CompetitionSeriesProps;

  constructor(
    props: Replace<
      CompetitionSeriesProps,
      {
        category?: CupCategory | null;
        divisionLevel?: number | null;
        trophyName?: string | null;
        trophyAssetUrl?: string | null;
        isActive?: boolean;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (!props.federationId.trim()) {
      throw new DomainError(
        'federationId é obrigatório para criar uma série de competição.',
        { code: 'INVALID_COMPETITION_SERIES' },
      );
    }

    if (!VALID_KINDS.has(props.kind)) {
      throw new DomainError('Tipo de série de competição inválido.', {
        code: 'INVALID_COMPETITION_SERIES',
      });
    }

    const name = props.name.trim();
    const acronym = props.acronym.trim().toUpperCase();
    if (
      name.length < COMPETITION_NAME_MIN_LENGTH ||
      name.length > COMPETITION_NAME_MAX_LENGTH
    ) {
      throw new DomainError(
        `O nome da série de competição deve ter entre ${COMPETITION_NAME_MIN_LENGTH} e ${COMPETITION_NAME_MAX_LENGTH} caracteres.`,
        { code: 'INVALID_COMPETITION_SERIES' },
      );
    }
    if (
      acronym.length < COMPETITION_ACRONYM_MIN_LENGTH ||
      acronym.length > COMPETITION_ACRONYM_MAX_LENGTH
    ) {
      throw new DomainError(
        `A sigla da série de competição deve ter entre ${COMPETITION_ACRONYM_MIN_LENGTH} e ${COMPETITION_ACRONYM_MAX_LENGTH} caracteres.`,
        { code: 'INVALID_COMPETITION_SERIES' },
      );
    }

    const category = props.category ?? null;
    if (category !== null && !VALID_CATEGORIES.has(category)) {
      throw new DomainError('Categoria de copa inválida na série.', {
        code: 'INVALID_COMPETITION_SERIES',
      });
    }

    const divisionLevel = props.divisionLevel ?? null;
    if (props.kind === 'league') {
      if (category !== null) {
        throw new DomainError(
          'Uma série de liga não pode definir categoria de copa.',
          {
            code: 'INVALID_COMPETITION_SERIES',
          },
        );
      }
      if (
        divisionLevel === null ||
        !Number.isInteger(divisionLevel) ||
        divisionLevel < 1 ||
        divisionLevel > MAX_DIVISIONS
      ) {
        throw new DomainError(
          `divisionLevel da liga deve ser um inteiro entre 1 e ${MAX_DIVISIONS}.`,
          { code: 'INVALID_COMPETITION_SERIES' },
        );
      }
    } else {
      if (category === null) {
        throw new DomainError(
          'Categoria de copa é obrigatória na série de copa.',
          {
            code: 'INVALID_COMPETITION_SERIES',
          },
        );
      }
      if (divisionLevel !== null) {
        throw new DomainError(
          'Uma série de copa não pode definir divisionLevel.',
          {
            code: 'INVALID_COMPETITION_SERIES',
          },
        );
      }
    }

    const color = props.color.trim();
    if (!HEX_COLOR_PATTERN.test(color)) {
      throw new DomainError(
        'Cor da série deve ser um hexadecimal válido (#RRGGBB).',
        {
          code: 'INVALID_COMPETITION_SERIES',
        },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      kind: props.kind,
      category,
      name,
      acronym,
      color,
      divisionLevel,
      trophyName: props.trophyName?.trim() || null,
      trophyAssetUrl: props.trophyAssetUrl?.trim() || null,
      isActive: props.isActive ?? true,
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
  get kind(): CompetitionKind {
    return this.props.kind;
  }
  get category(): CupCategory | null {
    return this.props.category;
  }
  get name(): string {
    return this.props.name;
  }
  get acronym(): string {
    return this.props.acronym;
  }
  get color(): string {
    return this.props.color;
  }
  get divisionLevel(): number | null {
    return this.props.divisionLevel;
  }
  get trophyName(): string | null {
    return this.props.trophyName;
  }
  get trophyAssetUrl(): string | null {
    return this.props.trophyAssetUrl;
  }
  get isActive(): boolean {
    return this.props.isActive;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
