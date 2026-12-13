import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

export interface SeasonClubProps {
  federationId: string;
  seasonId: string;
  clubId: string;
  divisionCompetitionId: string | null;
  initialBudget: bigint;
  createdAt: Date;
  updatedAt: Date;
}

// Regra: FED-CLB-01
export class SeasonClub {
  private _id: string;
  private props: SeasonClubProps;

  constructor(
    props: Replace<
      SeasonClubProps,
      {
        divisionCompetitionId?: string | null;
        initialBudget?: bigint;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (
      !props.federationId.trim() ||
      !props.seasonId.trim() ||
      !props.clubId.trim()
    ) {
      throw new DomainError(
        'federationId, seasonId e clubId são obrigatórios em SeasonClub.',
        { code: 'INVALID_SEASON_CLUB' },
      );
    }

    const initialBudget = props.initialBudget ?? 0n;
    if (initialBudget < 0n) {
      throw new DomainError(
        'Orçamento inicial do clube na temporada não pode ser negativo.',
        { code: 'INVALID_SEASON_CLUB' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      clubId: props.clubId.trim(),
      divisionCompetitionId: props.divisionCompetitionId?.trim() || null,
      initialBudget,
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
  get clubId(): string {
    return this.props.clubId;
  }
  get divisionCompetitionId(): string | null {
    return this.props.divisionCompetitionId;
  }
  get initialBudget(): bigint {
    return this.props.initialBudget;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
