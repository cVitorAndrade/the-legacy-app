import { JsonObject } from 'src/shared/domain/types/json.type';
import { FinancialLedgerEntry } from '../entities/financial-ledger-entry.entity';
import { PayrollBillingSource } from '../enums/finance.enum';
import { LedgerAggregateTotals } from '../services/finance-policy.service';

export interface ListClubLedgerEntriesParams {
  federationId: string;
  clubId: string;
  seasonId?: string;
}

export interface FinanceCommandIdempotencyRecord {
  idempotencyKey: string;
  federationId: string;
  operation: string;
  requestPayloadHash: string;
  responseJson: JsonObject;
  createdAt: Date;
}

export interface SeasonDivisionPayrollBillingRecord {
  id: string;
  federationId: string;
  seasonId: string;
  divisionCompetitionId: string;
  roundNumber: number;
  billedClubsCount: number;
  skippedFrozenCount: number;
  totalEntriesPosted: number;
  source: PayrollBillingSource;
  billedByUserId: string | null;
  billedAt: Date;
}

/**
 * Repositório estritamente append-only do livro-razão financeiro.
 * Regra: FIN-LED-01, FIN-LED-04, FIN-SAL-01, PLT-TEN-01 — nenhum método de update ou delete é exposto no ledger.
 */
export abstract class FinancialLedgerRepository {
  abstract appendEntries(entries: FinancialLedgerEntry[]): Promise<void>;

  abstract findById(
    federationId: string,
    entryId: string,
  ): Promise<FinancialLedgerEntry | null>;

  abstract findByIdempotencyKey(
    federationId: string,
    idempotencyKey: string,
  ): Promise<FinancialLedgerEntry | null>;

  abstract findByIdempotencyKeys(
    federationId: string,
    idempotencyKeys: string[],
  ): Promise<FinancialLedgerEntry[]>;

  abstract findReversalOf(
    federationId: string,
    originalEntryId: string,
  ): Promise<FinancialLedgerEntry | null>;

  abstract listByClub(
    params: ListClubLedgerEntriesParams,
  ): Promise<FinancialLedgerEntry[]>;

  abstract aggregateClubTotals(
    federationId: string,
    clubId: string,
  ): Promise<LedgerAggregateTotals>;

  abstract findCommandIdempotency(
    federationId: string,
    idempotencyKey: string,
  ): Promise<FinanceCommandIdempotencyRecord | null>;

  abstract recordCommandIdempotency(
    record: FinanceCommandIdempotencyRecord,
  ): Promise<void>;

  abstract recordDivisionPayrollBilling(
    record: SeasonDivisionPayrollBillingRecord,
  ): Promise<void>;

  abstract findLastBilledRoundByDivision(
    federationId: string,
    seasonId: string,
  ): Promise<Map<string, number>>;

  abstract findClubLastBilledRoundBySeason(
    federationId: string,
    seasonId: string,
    clubIds?: string[],
  ): Promise<Map<string, number>>;
}
