import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

export const PES6_MAX_CLUB_SQUAD_SIZE = 32;
export const PES6_OPT_SLOT_MIN = 0;
export const PES6_OPT_SLOT_MAX = 31;
export const PES6_SHIRT_NUMBER_MIN = 1;
export const PES6_SHIRT_NUMBER_MAX = 99;

export interface ClubPlayerProps {
  federationId: string;
  seasonId: string;
  clubId: string;
  playerId: string;
  optSlotIndex: number | null;
  shirtNumber: number;
  acquiredPrice: bigint;
  salary: bigint;
  isPreAllocated: boolean;
  isOnLoan: boolean;
  loanFromClubId: string | null;
  releaseClause: bigint | null;
  createdAt: Date;
  updatedAt: Date;
}

export class ClubPlayer {
  private _id: string;
  private props: ClubPlayerProps;

  constructor(
    props: Replace<
      ClubPlayerProps,
      {
        optSlotIndex?: number | null;
        acquiredPrice?: bigint;
        salary?: bigint;
        isPreAllocated?: boolean;
        isOnLoan?: boolean;
        loanFromClubId?: string | null;
        releaseClause?: bigint | null;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (
      !props.federationId.trim() ||
      !props.seasonId.trim() ||
      !props.clubId.trim() ||
      !props.playerId.trim()
    ) {
      throw new DomainError(
        'federationId, seasonId, clubId e playerId são obrigatórios no vínculo do elenco.',
        { code: 'INVALID_CLUB_PLAYER' },
      );
    }

    const optSlotIndex = props.optSlotIndex ?? null;
    if (
      optSlotIndex !== null &&
      (!Number.isInteger(optSlotIndex) ||
        optSlotIndex < PES6_OPT_SLOT_MIN ||
        optSlotIndex > PES6_OPT_SLOT_MAX)
    ) {
      throw new DomainError(
        `optSlotIndex deve estar entre ${PES6_OPT_SLOT_MIN} e ${PES6_OPT_SLOT_MAX}.`,
        { code: 'INVALID_CLUB_PLAYER' },
      );
    }

    if (
      !Number.isInteger(props.shirtNumber) ||
      props.shirtNumber < PES6_SHIRT_NUMBER_MIN ||
      props.shirtNumber > PES6_SHIRT_NUMBER_MAX
    ) {
      throw new DomainError(
        `Número de camisa deve estar entre ${PES6_SHIRT_NUMBER_MIN} e ${PES6_SHIRT_NUMBER_MAX}.`,
        { code: 'INVALID_CLUB_PLAYER' },
      );
    }

    const acquiredPrice = props.acquiredPrice ?? 0n;
    const salary = props.salary ?? 0n;
    const releaseClause = props.releaseClause ?? null;
    if (
      acquiredPrice < 0n ||
      salary < 0n ||
      (releaseClause !== null && releaseClause < 0n)
    ) {
      throw new DomainError(
        'Valores financeiros do contrato não podem ser negativos.',
        { code: 'INVALID_CLUB_PLAYER' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      clubId: props.clubId.trim(),
      playerId: props.playerId.trim(),
      optSlotIndex,
      shirtNumber: props.shirtNumber,
      acquiredPrice,
      salary,
      isPreAllocated: props.isPreAllocated ?? false,
      isOnLoan: props.isOnLoan ?? false,
      loanFromClubId: props.loanFromClubId?.trim() || null,
      releaseClause,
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
  get playerId(): string {
    return this.props.playerId;
  }
  get optSlotIndex(): number | null {
    return this.props.optSlotIndex;
  }
  get shirtNumber(): number {
    return this.props.shirtNumber;
  }
  get acquiredPrice(): bigint {
    return this.props.acquiredPrice;
  }
  get salary(): bigint {
    return this.props.salary;
  }
  get isPreAllocated(): boolean {
    return this.props.isPreAllocated;
  }
  get isOnLoan(): boolean {
    return this.props.isOnLoan;
  }
  get loanFromClubId(): string | null {
    return this.props.loanFromClubId;
  }
  get releaseClause(): bigint | null {
    return this.props.releaseClause;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
