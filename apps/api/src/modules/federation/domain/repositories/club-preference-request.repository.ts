import { ClubPreferenceRequest } from '../entities/club-preference-request.entity';

export interface ClubPreferenceRequestWithUser {
  request: ClubPreferenceRequest;
  memberName: string;
  memberUsername: string;
  resolvedByName: string | null;
}

export abstract class ClubPreferenceRequestRepository {
  abstract create(request: ClubPreferenceRequest): Promise<void>;
  abstract update(request: ClubPreferenceRequest): Promise<boolean>;
  abstract findById(
    federationId: string,
    requestId: string,
  ): Promise<ClubPreferenceRequest | null>;
  abstract findByIdWithUser(
    federationId: string,
    requestId: string,
  ): Promise<ClubPreferenceRequestWithUser | null>;
  abstract findPendingByMember(
    federationId: string,
    seasonId: string,
    memberId: string,
  ): Promise<ClubPreferenceRequest | null>;
  abstract listBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<ClubPreferenceRequestWithUser[]>;
  abstract cancelPendingByMember(
    federationId: string,
    seasonId: string,
    memberId: string,
    now: Date,
  ): Promise<number>;
}
