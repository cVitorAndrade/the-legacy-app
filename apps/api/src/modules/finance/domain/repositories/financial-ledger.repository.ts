import { JsonObject } from 'src/shared/domain/types/json.type';
import { FinancialLedgerEntry } from '../entities/financial-ledger-entry.entity';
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

/**
 * Repositório estritamente append-only do livro-razão financeiro.
 * Regra: FIN-LED-01 — nenhum método de update ou delete é exposto.
 */
export abstract class FinancialLedgerRepository {
  abstract appendEntries(entries: FinancialLedgerEntry[]): Promise<void>;

  abstract findById(
    federationId: string,
    entryId: string,
  ): Promise<FinancialLedgerEntry | null>;

  abstract findByIdempotencyKey(
    idempotencyKey: string,
  ): Promise<FinancialLedgerEntry | null>;

  abstract findByIdempotencyKeys(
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
    idempotencyKey: string,
  ): Promise<FinanceCommandIdempotencyRecord | null>;

  abstract recordCommandIdempotency(
    record: FinanceCommandIdempotencyRecord,
  ): Promise<void>;
}
