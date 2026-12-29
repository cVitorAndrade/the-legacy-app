import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import {
  IdempotencyKeyConflictError,
  InvalidFinanceOperationError,
  LedgerEntryAlreadyReversedError,
  LedgerEntryNotFoundError,
  LedgerSequenceConflictError,
} from 'src/modules/finance/application/errors/finance.errors';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import {
  FinanceCommandIdempotencyRecord,
  FinancialLedgerRepository,
  ListClubLedgerEntriesParams,
  SeasonDivisionPayrollBillingRecord,
} from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import { LedgerAggregateTotals } from 'src/modules/finance/domain/services/finance-policy.service';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFinanceMapper } from '../mappers/prisma-finance.mapper';

function extractPrismaConstraintError(error: unknown): {
  code: 'P2002' | 'P2003' | null;
  tokens: string[];
} {
  if (typeof error !== 'object' || error === null) {
    return { code: null, tokens: [] };
  }
  const candidate = error as {
    code?: unknown;
    message?: unknown;
    meta?: {
      target?: unknown;
      field_name?: unknown;
      constraint?: unknown;
      driverAdapterError?: {
        cause?: {
          originalMessage?: unknown;
          constraint?: {
            fields?: unknown;
            index?: unknown;
          };
        };
      };
    };
  };

  if (candidate.code !== 'P2002' && candidate.code !== 'P2003') {
    return { code: null, tokens: [] };
  }

  const tokens: string[] = [];
  const target = candidate.meta?.target;
  if (Array.isArray(target)) {
    for (const item of target) {
      if (typeof item === 'string') tokens.push(item);
    }
  } else if (typeof target === 'string') {
    tokens.push(target);
  }
  if (typeof candidate.meta?.field_name === 'string') {
    tokens.push(candidate.meta.field_name);
  }
  if (typeof candidate.meta?.constraint === 'string') {
    tokens.push(candidate.meta.constraint);
  }

  const adapterCause = candidate.meta?.driverAdapterError?.cause;
  const adapterConstraint = adapterCause?.constraint;
  if (Array.isArray(adapterConstraint?.fields)) {
    for (const field of adapterConstraint.fields) {
      if (typeof field === 'string') tokens.push(field);
    }
  }
  if (typeof adapterConstraint?.index === 'string') {
    tokens.push(adapterConstraint.index);
  }
  if (typeof adapterCause?.originalMessage === 'string') {
    tokens.push(adapterCause.originalMessage);
  }
  if (typeof candidate.message === 'string') {
    tokens.push(candidate.message);
  }

  return { code: candidate.code, tokens };
}

/**
 * Implementação Prisma estritamente append-only do livro-razão financeiro.
 * Regra: FIN-LED-01, FIN-LED-02, FIN-LED-04, FIN-LED-05.
 */
@Injectable()
export class PrismaFinancialLedgerRepository
  implements FinancialLedgerRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async appendEntries(entries: FinancialLedgerEntry[]): Promise<void> {
    if (entries.length === 0) return;

    try {
      await this.prismaService.financialLedgerEntry.createMany({
        data: entries.map((entry) =>
          PrismaFinanceMapper.entryToPersistence(entry),
        ),
      });
    } catch (error: unknown) {
      const { code, tokens } = extractPrismaConstraintError(error);
      if (code === 'P2002') {
        const joined = tokens.join(' ').toLowerCase();
        if (joined.includes('reversedentryid') || joined.includes('reversal')) {
          throw new LedgerEntryAlreadyReversedError();
        }
        if (joined.includes('idempotencykey')) {
          throw new IdempotencyKeyConflictError();
        }
        if (joined.includes('sequence') || joined.includes('clubid_sequence')) {
          throw new LedgerSequenceConflictError();
        }
      }
      if (code === 'P2003') {
        const joined = tokens.join(' ').toLowerCase();
        if (joined.includes('reversedentry')) {
          throw new LedgerEntryNotFoundError();
        }
      }
      throw error;
    }
  }

  async findById(
    federationId: string,
    entryId: string,
  ): Promise<FinancialLedgerEntry | null> {
    const raw = await this.prismaService.financialLedgerEntry.findFirst({
      where: {
        id: entryId,
        federationId,
      },
    });
    return raw ? PrismaFinanceMapper.entryToDomain(raw) : null;
  }

  async findByIdempotencyKey(
    federationId: string,
    idempotencyKey: string,
  ): Promise<FinancialLedgerEntry | null> {
    // Regra: FIN-LED-04, PLT-TEN-01 (A15-03) — lookup escopado estritamente por (federationId, idempotencyKey)
    const raw = await this.prismaService.financialLedgerEntry.findUnique({
      where: {
        federationId_idempotencyKey: {
          federationId,
          idempotencyKey,
        },
      },
    });
    return raw ? PrismaFinanceMapper.entryToDomain(raw) : null;
  }

  async findByIdempotencyKeys(
    federationId: string,
    idempotencyKeys: string[],
  ): Promise<FinancialLedgerEntry[]> {
    if (idempotencyKeys.length === 0) return [];
    // Regra: FIN-LED-04, PLT-TEN-01 (A15-03) — consulta em lote isolada por federationId
    const rows = await this.prismaService.financialLedgerEntry.findMany({
      where: {
        federationId,
        idempotencyKey: { in: idempotencyKeys },
      },
      orderBy: { sequence: 'asc' },
    });
    return rows.map((row) => PrismaFinanceMapper.entryToDomain(row));
  }

  async findReversalOf(
    federationId: string,
    originalEntryId: string,
  ): Promise<FinancialLedgerEntry | null> {
    const raw = await this.prismaService.financialLedgerEntry.findFirst({
      where: {
        federationId,
        reversedEntryId: originalEntryId,
      },
    });
    return raw ? PrismaFinanceMapper.entryToDomain(raw) : null;
  }

  async listByClub(
    params: ListClubLedgerEntriesParams,
  ): Promise<FinancialLedgerEntry[]> {
    const rows = await this.prismaService.financialLedgerEntry.findMany({
      where: {
        federationId: params.federationId,
        clubId: params.clubId,
        ...(params.seasonId ? { seasonId: params.seasonId } : {}),
      },
      orderBy: { sequence: 'asc' },
    });
    return rows.map((row) => PrismaFinanceMapper.entryToDomain(row));
  }

  async aggregateClubTotals(
    federationId: string,
    clubId: string,
  ): Promise<LedgerAggregateTotals> {
    const agg = await this.prismaService.financialLedgerEntry.aggregate({
      where: {
        federationId,
        clubId,
      },
      _sum: {
        signedAmount: true,
        escrowDelta: true,
      },
      _max: {
        sequence: true,
      },
      _count: {
        _all: true,
      },
    });

    return {
      availableBalance: agg._sum.signedAmount ?? 0n,
      escrowReserved: agg._sum.escrowDelta ?? 0n,
      lastSequence: agg._max.sequence ?? 0,
      entriesCount: agg._count._all,
    };
  }

  async findCommandIdempotency(
    federationId: string,
    idempotencyKey: string,
  ): Promise<FinanceCommandIdempotencyRecord | null> {
    // Regra: FIN-LED-04, PLT-TEN-01 (A15-03) — PK composta (federationId, idempotencyKey)
    const raw = await this.prismaService.financeIdempotencyRecord.findUnique({
      where: {
        federationId_idempotencyKey: {
          federationId,
          idempotencyKey,
        },
      },
    });
    if (!raw) return null;

    const responseJson =
      typeof raw.responseJson === 'object' &&
      raw.responseJson !== null &&
      !Array.isArray(raw.responseJson)
        ? (raw.responseJson as JsonObject)
        : {};

    return {
      idempotencyKey: raw.idempotencyKey,
      federationId: raw.federationId,
      operation: raw.operation,
      requestPayloadHash: raw.requestPayloadHash,
      responseJson,
      createdAt: raw.createdAt,
    };
  }

  async recordCommandIdempotency(
    record: FinanceCommandIdempotencyRecord,
  ): Promise<void> {
    try {
      await this.prismaService.financeIdempotencyRecord.create({
        data: {
          idempotencyKey: record.idempotencyKey,
          federationId: record.federationId,
          operation: record.operation,
          requestPayloadHash: record.requestPayloadHash,
          responseJson: record.responseJson as Prisma.InputJsonValue,
          createdAt: record.createdAt,
        },
      });
    } catch (error: unknown) {
      const { code } = extractPrismaConstraintError(error);
      if (code === 'P2002') {
        throw new IdempotencyKeyConflictError(record.idempotencyKey);
      }
      throw error;
    }
  }

  async recordDivisionPayrollBilling(
    record: SeasonDivisionPayrollBillingRecord,
  ): Promise<void> {
    // Regra: FIN-SAL-01, PLT-TEN-01 (A15-04) — gravação estritamente idempotente por (federationId, seasonId, divisionCompetitionId, roundNumber)
    try {
      await this.prismaService.seasonDivisionPayrollBilling.createMany({
        data: [
          {
            id: record.id,
            federationId: record.federationId,
            seasonId: record.seasonId,
            divisionCompetitionId: record.divisionCompetitionId,
            roundNumber: record.roundNumber,
            billedClubsCount: record.billedClubsCount,
            skippedFrozenCount: record.skippedFrozenCount,
            totalEntriesPosted: record.totalEntriesPosted,
            source: record.source,
            billedByUserId: record.billedByUserId,
            billedAt: record.billedAt,
          },
        ],
        skipDuplicates: true,
      });
    } catch (error: unknown) {
      const { code } = extractPrismaConstraintError(error);
      if (code === 'P2003') {
        throw new InvalidFinanceOperationError(
          'INVALID_DIVISION_SCOPE',
          'A divisão informada não pertence à temporada ou federação ativa.',
        );
      }
      throw error;
    }
  }

  async findLastBilledRoundByDivision(
    federationId: string,
    seasonId: string,
  ): Promise<Map<string, number>> {
    const groups =
      await this.prismaService.seasonDivisionPayrollBilling.groupBy({
        by: ['divisionCompetitionId'],
        where: {
          federationId,
          seasonId,
        },
        _max: {
          roundNumber: true,
        },
      });

    const result = new Map<string, number>();
    for (const group of groups) {
      if (typeof group._max.roundNumber === 'number') {
        result.set(group.divisionCompetitionId, group._max.roundNumber);
      }
    }
    return result;
  }

  async findClubLastBilledRoundBySeason(
    federationId: string,
    seasonId: string,
    clubIds?: string[],
  ): Promise<Map<string, number>> {
    if (clubIds && clubIds.length === 0) {
      return new Map();
    }

    // Regra: FIN-SAL-01, FIN-LED-08 (A15-04) — restringe estritamente a lançamentos de folha salarial (roundNumber >= 1)
    // alinhado ao índice parcial `financial_ledger_entries_tenant_season_club_payroll_round_idx`
    const rows =
      clubIds && clubIds.length > 0
        ? await this.prismaService.$queryRaw<
            Array<{ clubId: string; maxRound: number | null }>
          >`
            SELECT "clubId", MAX("roundNumber")::int AS "maxRound"
            FROM "financial_ledger_entries"
            WHERE "federationId" = ${federationId}
              AND "seasonId" = ${seasonId}
              AND "clubId" = ANY(${clubIds}::text[])
              AND "roundNumber" >= 1
              AND ("category" = 'salary_payroll' OR "metadata"->>'source' = 'payroll_round_billing')
            GROUP BY "clubId"
          `
        : await this.prismaService.$queryRaw<
            Array<{ clubId: string; maxRound: number | null }>
          >`
            SELECT "clubId", MAX("roundNumber")::int AS "maxRound"
            FROM "financial_ledger_entries"
            WHERE "federationId" = ${federationId}
              AND "seasonId" = ${seasonId}
              AND "roundNumber" >= 1
              AND ("category" = 'salary_payroll' OR "metadata"->>'source' = 'payroll_round_billing')
            GROUP BY "clubId"
          `;

    const result = new Map<string, number>();
    for (const row of rows) {
      if (typeof row.maxRound === 'number') {
        result.set(row.clubId, row.maxRound);
      }
    }
    return result;
  }
}
