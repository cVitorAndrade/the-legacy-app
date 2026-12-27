import type { FederationMemberStatus } from '@repo/contracts';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';

export interface FederationAccessContext {
  federationId: string;
  memberId: string;
  userId: string;
  role: FederationMemberRole;
  memberStatus: FederationMemberStatus;
  clubId: string | null;
}

export abstract class FederationAccessChecker {
  abstract findMembership(
    userId: string,
    federationId: string,
  ): Promise<FederationAccessContext | null>;
}
