import { FederationJoinRequest } from '../entities/federation-join-request.entity';

export interface FederationJoinRequestWithUser {
  request: FederationJoinRequest;
  userName: string;
  username: string;
  reviewedByName: string | null;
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
  abstract listByFederation(
    federationId: string,
  ): Promise<FederationJoinRequestWithUser[]>;
}
