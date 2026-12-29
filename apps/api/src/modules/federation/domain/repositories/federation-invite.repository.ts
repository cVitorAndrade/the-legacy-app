import { FederationInviteRedemption } from '../entities/federation-invite-redemption.entity';
import { FederationInvite } from '../entities/federation-invite.entity';

export interface FederationInviteRedemptionWithUser {
  redemption: FederationInviteRedemption;
  userName: string;
  username: string;
}

export interface FederationInviteWithDetails {
  invite: FederationInvite;
  createdByName: string;
  revokedByName: string | null;
  redemptions: FederationInviteRedemptionWithUser[];
}

export interface RevokeInviteWithVersionInput {
  federationId: string;
  inviteId: string;
  expectedVersion: number;
  revokedByUserId: string;
  revokedAt: Date;
}

export interface IncrementInviteUsageInput {
  federationId: string;
  inviteId: string;
  maxUses: number | null;
  now: Date;
}

export interface RevokeActiveClubLockedByClubInput {
  federationId: string;
  clubId: string;
  revokedByUserId: string;
  revokedAt: Date;
}

export abstract class FederationInviteRepository {
  abstract create(invite: FederationInvite): Promise<void>;
  abstract findById(
    federationId: string,
    inviteId: string,
  ): Promise<FederationInvite | null>;
  abstract findByCode(code: string): Promise<FederationInvite | null>;
  abstract findByCodeWithDetails(
    code: string,
  ): Promise<FederationInviteWithDetails | null>;
  abstract listByFederationWithDetails(
    federationId: string,
  ): Promise<FederationInviteWithDetails[]>;
  abstract findActiveClubLockedByClubId(
    federationId: string,
    clubId: string,
    now: Date,
  ): Promise<FederationInvite | null>;
  abstract listActiveClubLockedByFederation(
    federationId: string,
    now: Date,
  ): Promise<FederationInvite[]>;
  abstract revokeActiveClubLockedByClubId(
    input: RevokeActiveClubLockedByClubInput,
  ): Promise<number>;
  abstract revokeExpiredClubLockedByClubId(
    federationId: string,
    clubId: string,
    now: Date,
  ): Promise<number>;
  abstract revokeWithVersion(
    input: RevokeInviteWithVersionInput,
  ): Promise<boolean>;
  abstract incrementUsedCountAtomically(
    input: IncrementInviteUsageInput,
  ): Promise<boolean>;
  abstract createRedemption(
    redemption: FederationInviteRedemption,
  ): Promise<void>;
  abstract hasUserRedeemedInvite(
    inviteId: string,
    userId: string,
  ): Promise<boolean>;
}
