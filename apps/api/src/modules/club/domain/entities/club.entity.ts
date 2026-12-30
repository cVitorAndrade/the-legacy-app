import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

export const OPT_CLUB_INDEX_MIN = 0;
export const OPT_CLUB_INDEX_MAX = 139;

export interface ClubProps {
  federationId: string;
  optClubIndex: number | null;
  name: string;
  abbreviation: string;
  logoUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  isEconomyFrozen: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

// Regra: FED-CLB-01
export class Club {
  private _id: string;
  private props: ClubProps;

  constructor(
    props: Replace<
      ClubProps,
      {
        optClubIndex?: number | null;
        logoUrl?: string | null;
        primaryColor?: string | null;
        secondaryColor?: string | null;
        isEconomyFrozen?: boolean;
        version?: number;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (!props.federationId.trim()) {
      throw new DomainError('federationId é obrigatório para criar um clube.', {
        code: 'INVALID_CLUB',
      });
    }

    const name = props.name.trim();
    if (!name) {
      throw new DomainError('O nome do clube não pode ser vazio.', {
        code: 'INVALID_CLUB',
      });
    }

    const abbreviation = props.abbreviation.trim().toUpperCase();
    if (abbreviation.length < 2 || abbreviation.length > 5) {
      throw new DomainError(
        'A sigla do clube deve ter entre 2 e 5 caracteres.',
        { code: 'INVALID_CLUB' },
      );
    }

    const optClubIndex = props.optClubIndex ?? null;
    if (
      optClubIndex !== null &&
      (!Number.isInteger(optClubIndex) ||
        optClubIndex < OPT_CLUB_INDEX_MIN ||
        optClubIndex > OPT_CLUB_INDEX_MAX)
    ) {
      throw new DomainError(
        `optClubIndex deve estar entre ${OPT_CLUB_INDEX_MIN} e ${OPT_CLUB_INDEX_MAX}.`,
        { code: 'INVALID_CLUB' },
      );
    }

    const version = props.version ?? 1;
    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError('Versão do clube deve ser >= 1.', {
        code: 'INVALID_CLUB',
      });
    }

    const primaryColor = props.primaryColor?.trim() || null;
    const secondaryColor = props.secondaryColor?.trim() || null;
    const hexColorPattern = /^#[0-9A-Fa-f]{6}$/;
    // Regra: FED-CLB-01 (A16-10) — cores do clube devem seguir formato hexadecimal #RRGGBB
    if (primaryColor !== null && !hexColorPattern.test(primaryColor)) {
      throw new DomainError(
        'A cor primária do clube deve estar no formato hexadecimal #RRGGBB.',
        { code: 'INVALID_CLUB' },
      );
    }
    if (secondaryColor !== null && !hexColorPattern.test(secondaryColor)) {
      throw new DomainError(
        'A cor secundária do clube deve estar no formato hexadecimal #RRGGBB.',
        { code: 'INVALID_CLUB' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      optClubIndex,
      name,
      abbreviation,
      logoUrl: props.logoUrl?.trim() || null,
      primaryColor,
      secondaryColor,
      isEconomyFrozen: props.isEconomyFrozen ?? true,
      version,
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
  get optClubIndex(): number | null {
    return this.props.optClubIndex;
  }
  get name(): string {
    return this.props.name;
  }
  get abbreviation(): string {
    return this.props.abbreviation;
  }
  get logoUrl(): string | null {
    return this.props.logoUrl;
  }
  get primaryColor(): string | null {
    return this.props.primaryColor;
  }
  get secondaryColor(): string | null {
    return this.props.secondaryColor;
  }
  get isEconomyFrozen(): boolean {
    return this.props.isEconomyFrozen;
  }
  get version(): number {
    return this.props.version;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
