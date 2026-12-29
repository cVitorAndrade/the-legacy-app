import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { SharedClubAssignmentMode } from 'src/shared/domain/federation/federation-visibility.policy';

export interface FinanceFederationMetaRecord {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  currencySymbol: string;
  currencyPreset: string;
  economyModel: string | null;
  patchUsed: string;
  organizerName: string;
  timezone: string;
  clubAssignmentMode: SharedClubAssignmentMode;
  hidePreDrawnRoster: boolean;
}

export interface FinanceClubManagerBinding {
  memberId: string;
  clubId: string;
  userId: string;
  userName: string;
  username: string | null;
  role: FederationMemberRole;
}

/**
 * Porta read-only local para evitar dependência circular FinanceModule -> FederationModule.
 */
export abstract class FinanceFederationReadPort {
  abstract findFederationMeta(
    federationId: string,
  ): Promise<FinanceFederationMetaRecord | null>;

  abstract listClubManagers(
    federationId: string,
  ): Promise<FinanceClubManagerBinding[]>;

  abstract findUserNamesByIds(userIds: string[]): Promise<Map<string, string>>;
}
