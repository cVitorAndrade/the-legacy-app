import { ClubPreferenceRequest } from '../entities/club-preference-request.entity';

export interface ClubPreferenceRequestWithUser {
  request: ClubPreferenceRequest;
  memberName: string;
  memberUsername: string;
  resolvedByName: string | null;
}

export interface PendingMemberPreferenceSummary {
  preferredClubIds: string[];
  anyAvailableClub: boolean;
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
  abstract findPendingByMemberSeasonPairs(
    pairs: ReadonlyArray<{
      federationId: string;
      seasonId: string;
      memberId: string;
    }>,
  ): Promise<Map<string, PendingMemberPreferenceSummary>>;
  abstract countPendingByFederationSeasons(
    pairs: ReadonlyArray<{ federationId: string; seasonId: string }>,
  ): Promise<Map<string, number>>;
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
