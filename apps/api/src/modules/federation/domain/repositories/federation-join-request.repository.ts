import { FederationJoinRequest } from '../entities/federation-join-request.entity';
import { Federation } from '../entities/federation.entity';

export interface FederationJoinRequestWithUser {
  request: FederationJoinRequest;
  userName: string;
  username: string;
  reviewedByName: string | null;
}

export interface UserPendingJoinRequestRecord {
  request: FederationJoinRequest;
  federation: Federation;
  ownerName: string;
}

export abstract class FederationJoinRequestRepository {
  abstract create(request: FederationJoinRequest): Promise<void>;
  abstract update(request: FederationJoinRequest): Promise<boolean>;
  abstract findById(
    federationId: string,
    requestId: string,
  ): Promise<FederationJoinRequest | null>;
  abstract findByIdWithUser(
    federationId: string,
    requestId: string,
  ): Promise<FederationJoinRequestWithUser | null>;
  abstract findPendingByUser(
    federationId: string,
    userId: string,
  ): Promise<FederationJoinRequest | null>;
  abstract findPendingByUserAcrossFederations(
    userId: string,
  ): Promise<UserPendingJoinRequestRecord[]>;
  abstract countPendingByFederationIds(
    federationIds: string[],
  ): Promise<Map<string, number>>;
  abstract listByFederation(
    federationId: string,
  ): Promise<FederationJoinRequestWithUser[]>;
}
