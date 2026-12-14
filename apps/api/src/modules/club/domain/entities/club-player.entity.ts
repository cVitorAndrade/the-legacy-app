import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  PES6_AGE_MAX,
  PES6_AGE_MIN,
  PES6_ATTRIBUTE_99_MAX,
  PES6_ATTRIBUTE_99_MIN,
} from 'src/shared/domain/pes6/pes6-player.constants';
import {
  CLUB_PLAYER_TRANSFER_LISTINGS,
  ClubPlayerTransferListing,
  PES6_MAX_CLUB_SQUAD_SIZE,
  PES6_OPT_SLOT_MAX,
  PES6_OPT_SLOT_MIN,
  PES6_SHIRT_NUMBER_MAX,
  PES6_SHIRT_NUMBER_MIN,
} from 'src/shared/domain/pes6/pes6-squad.constants';
import { Replace } from 'src/utils/replace';

export {
  CLUB_PLAYER_TRANSFER_LISTINGS,
  PES6_MAX_CLUB_SQUAD_SIZE,
  PES6_OPT_SLOT_MAX,
  PES6_OPT_SLOT_MIN,
  PES6_SHIRT_NUMBER_MAX,
  PES6_SHIRT_NUMBER_MIN,
};
export type { ClubPlayerTransferListing };

const VALID_TRANSFER_LISTINGS: ReadonlySet<string> = new Set(
  CLUB_PLAYER_TRANSFER_LISTINGS,
);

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
  transferListing: ClubPlayerTransferListing;
  releaseClause: bigint | null;
  closingOverall: number | null;
  closingAge: number | null;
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
        transferListing?: ClubPlayerTransferListing;
        releaseClause?: bigint | null;
        closingOverall?: number | null;
        closingAge?: number | null;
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

    const isOnLoan = props.isOnLoan ?? false;
    const loanFromClubId = props.loanFromClubId?.trim() || null;
    const trimmedClubId = props.clubId.trim();
    // Regra: SQD-ELE-03
    if (isOnLoan && !loanFromClubId) {
      throw new DomainError(
        'Jogador emprestado (isOnLoan) exige loanFromClubId informado.',
        { code: 'INVALID_CLUB_PLAYER' },
      );
    }
    if (loanFromClubId !== null && loanFromClubId === trimmedClubId) {
      throw new DomainError(
        'Um clube não pode emprestar um jogador para si mesmo.',
        { code: 'INVALID_CLUB_PLAYER' },
      );
    }

    const closingOverall = props.closingOverall ?? null;
    if (
      closingOverall !== null &&
      (!Number.isInteger(closingOverall) ||
        closingOverall < PES6_ATTRIBUTE_99_MIN ||
        closingOverall > PES6_ATTRIBUTE_99_MAX)
    ) {
      throw new DomainError(
        `closingOverall deve estar entre ${PES6_ATTRIBUTE_99_MIN} e ${PES6_ATTRIBUTE_99_MAX}.`,
        {
          code: 'INVALID_CLUB_PLAYER',
        },
      );
    }

    const closingAge = props.closingAge ?? null;
    if (
      closingAge !== null &&
      (!Number.isInteger(closingAge) ||
        closingAge < PES6_AGE_MIN ||
        closingAge > PES6_AGE_MAX)
    ) {
      throw new DomainError(
        `closingAge deve estar entre ${PES6_AGE_MIN} e ${PES6_AGE_MAX}.`,
        {
          code: 'INVALID_CLUB_PLAYER',
        },
      );
    }

    const transferListing = props.transferListing ?? 'none';
    if (!VALID_TRANSFER_LISTINGS.has(transferListing)) {
      throw new DomainError(
        `Status de vitrine inválido: "${String(transferListing)}".`,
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
      isOnLoan,
      loanFromClubId,
      transferListing,
      releaseClause,
      closingOverall,
      closingAge,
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
  get transferListing(): ClubPlayerTransferListing {
    return this.props.transferListing;
  }
  get releaseClause(): bigint | null {
    return this.props.releaseClause;
  }
  get closingOverall(): number | null {
    return this.props.closingOverall;
  }
  get closingAge(): number | null {
    return this.props.closingAge;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
