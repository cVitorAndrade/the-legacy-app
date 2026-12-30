import { ClubChangeRequest } from '../entities/club-change-request.entity';

export interface ClubChangeRequestWithUser {
  request: ClubChangeRequest;
  memberName: string;
  memberUsername: string;
  reviewedByName: string | null;
}

export abstract class ClubChangeRequestRepository {
  abstract create(request: ClubChangeRequest): Promise<void>;
  abstract update(request: ClubChangeRequest): Promise<boolean>;
  abstract findById(
    federationId: string,
    requestId: string,
  ): Promise<ClubChangeRequest | null>;
  abstract findByIdWithUser(
    federationId: string,
    requestId: string,
  ): Promise<ClubChangeRequestWithUser | null>;
  abstract findPendingByMember(
    federationId: string,
    seasonId: string,
    memberId: string,
  ): Promise<ClubChangeRequest | null>;
  abstract countPendingByFederationSeasons(
    pairs: ReadonlyArray<{ federationId: string; seasonId: string }>,
  ): Promise<Map<string, number>>;
  abstract listBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<ClubChangeRequestWithUser[]>;
  abstract cancelPendingByMember(
    federationId: string,
    seasonId: string,
    memberId: string,
    now: Date,
  ): Promise<number>;
}
