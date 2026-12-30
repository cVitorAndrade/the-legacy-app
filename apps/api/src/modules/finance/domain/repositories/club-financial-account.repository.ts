import { ClubFinancialAccount } from '../entities/club-financial-account.entity';

export abstract class ClubFinancialAccountRepository {
  abstract createMany(accounts: ClubFinancialAccount[]): Promise<void>;

  abstract findByClubId(
    federationId: string,
    clubId: string,
  ): Promise<ClubFinancialAccount | null>;

  abstract findManyByFederation(
    federationId: string,
  ): Promise<ClubFinancialAccount[]>;

  abstract findManyByClubIds(
    federationId: string,
    clubIds: string[],
  ): Promise<ClubFinancialAccount[]>;

  abstract findManyByFederationClubPairs(
    pairs: ReadonlyArray<{ federationId: string; clubId: string }>,
  ): Promise<ClubFinancialAccount[]>;

  /**
   * Adquire lock pessimista (`SELECT ... FOR UPDATE`) nas contas financeiras em ordem
   * lexicográfica estrita de `clubId` para prevenir deadlocks em operações multi-clube.
   */
  abstract lockAccountsForUpdate(
    federationId: string,
    clubIds: string[],
  ): Promise<ClubFinancialAccount[]>;

  abstract save(account: ClubFinancialAccount): Promise<ClubFinancialAccount>;
}
