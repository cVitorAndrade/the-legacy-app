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

export abstract class FederationMemberRepository {
  abstract create(member: FederationMember): Promise<void>;
  abstract findByUserAndFederation(
    userId: string,
    federationId: string,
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
}
