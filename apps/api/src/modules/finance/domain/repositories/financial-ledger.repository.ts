import { JsonObject } from 'src/shared/domain/types/json.type';
import { FinancialLedgerEntry } from '../entities/financial-ledger-entry.entity';
import {
  LedgerDirection,
  LedgerEntryCategory,
  PayrollBillingSource,
} from '../enums/finance.enum';
import {
  ComputedPeriodLedgerAnalytics,
  LedgerAggregateTotals,
} from '../services/finance-policy.service';

export interface ListClubLedgerEntriesParams {
  federationId: string;
  clubId: string;
  seasonId?: string;
}

export interface FindClubLedgerPageParams {
  federationId: string;
  clubId: string;
  seasonId?: string;
  direction?: LedgerDirection;
  categories?: readonly LedgerEntryCategory[];
  roundNumber?: number;
  search?: string;
  limit: number;
  cursorSequence?: number;
}

export interface ClubLedgerPageItem {
  entry: FinancialLedgerEntry;
  runningBalance: bigint;
  runningEscrow: bigint;
  isReversed: boolean;
  actorName: string;
}

export interface ClubLedgerPageResult {
  items: ClubLedgerPageItem[];
  totalFilteredCount: number;
  nextCursorSequence: number | null;
}

export interface ExportClubLedgerParams {
  federationId: string;
  clubId: string;
  seasonId?: string;
  direction?: LedgerDirection;
  categories?: readonly LedgerEntryCategory[];
  roundNumber?: number;
  search?: string;
  maxRows: number;
}

export interface ComputeClubPeriodAnalyticsParams {
  federationId: string;
  clubId: string;
  seasonId?: string;
  priorSeasonIds?: readonly string[];
}

export interface ClubPeriodAnalyticsQueryResult {
  globalTotals: LedgerAggregateTotals;
  period: ComputedPeriodLedgerAnalytics;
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

  /**
   * Regra: MAT-RET-01, FIN-LED-02, PLT-TEN-01 — retorna lançamentos não-estorno ainda ativos
   * (sem lançamento compensatório vinculado) de um mesmo `causeRef` (ex.: `match:<matchId>`).
   */
  abstract findActiveEntriesByCauseRef(
    federationId: string,
    causeRef: string,
  ): Promise<FinancialLedgerEntry[]>;

  abstract listByClub(
    params: ListClubLedgerEntriesParams,
  ): Promise<FinancialLedgerEntry[]>;

  abstract findClubLedgerPage(
    params: FindClubLedgerPageParams,
  ): Promise<ClubLedgerPageResult>;

  abstract exportClubLedgerRows(
    params: ExportClubLedgerParams,
  ): Promise<ClubLedgerPageItem[]>;

  abstract computeClubPeriodAnalytics(
    params: ComputeClubPeriodAnalyticsParams,
  ): Promise<ClubPeriodAnalyticsQueryResult>;

  abstract getRunningBalanceAtSequence(
    federationId: string,
    clubId: string,
    sequence: number,
  ): Promise<bigint>;

  abstract aggregateClubTotals(
    federationId: string,
    clubId: string,
  ): Promise<LedgerAggregateTotals>;

  abstract acquireCommandIdempotencyLock(
    federationId: string,
    idempotencyKey: string,
  ): Promise<void>;

  abstract findCommandIdempotency(
    federationId: string,
    idempotencyKey: string,
  ): Promise<FinanceCommandIdempotencyRecord | null>;

  abstract recordCommandIdempotency(
    record: FinanceCommandIdempotencyRecord,
  ): Promise<void>;

  /**
   * Regra: FIN-LED-04 (A15-03) — inserção idempotente (`ON CONFLICT DO NOTHING`) segura em transação PostgreSQL,
   * retornando `true` se inseriu ou `false` se já existia registro para `(federationId, idempotencyKey)`.
   */
  abstract tryRecordCommandIdempotency(
    record: FinanceCommandIdempotencyRecord,
  ): Promise<boolean>;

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
