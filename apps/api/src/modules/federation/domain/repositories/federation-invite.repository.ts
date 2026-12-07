import { FederationInvite } from '../entities/federation-invite.entity';

export abstract class FederationInviteRepository {
  abstract create(invite: FederationInvite): Promise<void>;
  abstract findByCode(code: string): Promise<FederationInvite | null>;
}
