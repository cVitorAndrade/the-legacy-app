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
    if (name.length < 2 || acronym.length < 2) {
      throw new DomainError(
        'Nome e sigla da série de competição devem ter ao menos 2 caracteres.',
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
    if (
      divisionLevel !== null &&
      (!Number.isInteger(divisionLevel) || divisionLevel < 1)
    ) {
      throw new DomainError('divisionLevel deve ser um inteiro >= 1.', {
        code: 'INVALID_COMPETITION_SERIES',
      });
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      kind: props.kind,
      category,
      name,
      acronym,
      color: props.color.trim() || '#9cff93',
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
