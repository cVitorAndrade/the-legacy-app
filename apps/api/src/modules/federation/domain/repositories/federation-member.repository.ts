import { FederationMember } from '../entities/federation-member.entity';
import { Federation } from '../entities/federation.entity';

export interface UserFederationMembershipRecord {
  member: FederationMember;
  federation: Federation;
  ownerName: string;
}

export interface FederationMemberWithUser {
  member: FederationMember;
  userName: string;
  username: string;
}

export interface UpdateFederationMemberOptions {
  /** Versão otimista esperada no banco (`version = expectedVersion`). Default: `Math.max(1, member.version - 1)`. */
  expectedVersion?: number;
}

export abstract class FederationMemberRepository {
  abstract create(member: FederationMember): Promise<void>;
  abstract update(
    member: FederationMember,
    options?: UpdateFederationMemberOptions,
  ): Promise<void>;
  abstract findById(
    federationId: string,
    memberId: string,
  ): Promise<FederationMember | null>;
  abstract findByIdWithUser(
    federationId: string,
    memberId: string,
  ): Promise<FederationMemberWithUser | null>;
  abstract findByUserAndFederation(
    userId: string,
    federationId: string,
  ): Promise<FederationMember | null>;
  abstract findByClubId(
    federationId: string,
    clubId: string,
  ): Promise<FederationMember | null>;
  abstract findManyByUser(
    userId: string,
  ): Promise<UserFederationMembershipRecord[]>;
  abstract findManyByFederation(
    federationId: string,
  ): Promise<FederationMemberWithUser[]>;
  abstract countOccupiedClubsByFederationIds(
    federationIds: string[],
  ): Promise<Map<string, number>>;
  abstract lockFederationForWaitlist(federationId: string): Promise<void>;
  abstract findMaxWaitlistPosition(federationId: string): Promise<number>;
  abstract compactWaitlistPositions(
    federationId: string,
    updatedAt: Date,
  ): Promise<void>;
}
