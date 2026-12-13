import {
  ClubManagerTenure,
  ClubManagerTenureEndReason,
} from '../entities/club-manager-tenure.entity';

export interface CloseClubManagerTenureInput {
  federationId: string;
  endedAt: Date;
  endedSeasonId: string | null;
  endReason: ClubManagerTenureEndReason;
}

export abstract class ClubManagerTenureRepository {
  abstract create(tenure: ClubManagerTenure): Promise<void>;

  abstract closeActiveByClub(
    input: CloseClubManagerTenureInput & { clubId: string },
  ): Promise<number>;

  abstract closeActiveByMember(
    input: CloseClubManagerTenureInput & { memberId: string },
  ): Promise<number>;

  abstract findActiveByClub(
    federationId: string,
    clubId: string,
  ): Promise<ClubManagerTenure | null>;

  abstract findActiveByMember(
    federationId: string,
    memberId: string,
  ): Promise<ClubManagerTenure | null>;

  abstract findHistoryByClub(
    federationId: string,
    clubId: string,
  ): Promise<ClubManagerTenure[]>;

  abstract findHistoryByMember(
    federationId: string,
    memberId: string,
  ): Promise<ClubManagerTenure[]>;
}
