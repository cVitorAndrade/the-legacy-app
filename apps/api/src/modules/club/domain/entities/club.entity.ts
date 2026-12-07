import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

export const OPT_CLUB_INDEX_MIN = 0;
export const OPT_CLUB_INDEX_MAX = 139;

export interface ClubProps {
  federationId: string;
  seasonId: string;
  divisionCompetitionId: string | null;
  optClubIndex: number | null;
  name: string;
  abbreviation: string;
  logoUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  initialBudget: bigint;
  isEconomyFrozen: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export class Club {
  private _id: string;
  private props: ClubProps;

  constructor(
    props: Replace<
      ClubProps,
      {
        divisionCompetitionId?: string | null;
        optClubIndex?: number | null;
        logoUrl?: string | null;
        primaryColor?: string | null;
        secondaryColor?: string | null;
        initialBudget?: bigint;
        isEconomyFrozen?: boolean;
        version?: number;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (!props.federationId.trim() || !props.seasonId.trim()) {
      throw new DomainError(
        'federationId e seasonId são obrigatórios para criar um clube.',
        { code: 'INVALID_CLUB' },
      );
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

    const initialBudget = props.initialBudget ?? 0n;
    if (initialBudget < 0n) {
      throw new DomainError(
        'Orçamento inicial do clube não pode ser negativo.',
        {
          code: 'INVALID_CLUB',
        },
      );
    }

    const version = props.version ?? 1;
    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError('Versão do clube deve ser >= 1.', {
        code: 'INVALID_CLUB',
      });
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      divisionCompetitionId: props.divisionCompetitionId?.trim() || null,
      optClubIndex,
      name,
      abbreviation,
      logoUrl: props.logoUrl?.trim() || null,
      primaryColor: props.primaryColor?.trim() || null,
      secondaryColor: props.secondaryColor?.trim() || null,
      initialBudget,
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
  get seasonId(): string {
    return this.props.seasonId;
  }
  get divisionCompetitionId(): string | null {
    return this.props.divisionCompetitionId;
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
  get initialBudget(): bigint {
    return this.props.initialBudget;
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
