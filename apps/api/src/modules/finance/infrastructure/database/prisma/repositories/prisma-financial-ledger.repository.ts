import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import {
  IdempotencyKeyConflictError,
  LedgerEntryAlreadyReversedError,
  LedgerSequenceConflictError,
} from 'src/modules/finance/application/errors/finance.errors';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import {
  FinanceCommandIdempotencyRecord,
  FinancialLedgerRepository,
  ListClubLedgerEntriesParams,
} from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import { LedgerAggregateTotals } from 'src/modules/finance/domain/services/finance-policy.service';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFinanceMapper } from '../mappers/prisma-finance.mapper';

function extractUniqueConstraintFields(error: unknown): {
  isUnique: boolean;
  tokens: string[];
} {
  if (typeof error !== 'object' || error === null) {
    return { isUnique: false, tokens: [] };
  }
  const candidate = error as {
    code?: unknown;
    message?: unknown;
    meta?: {
      target?: unknown;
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

  if (candidate.code !== 'P2002') {
    return { isUnique: false, tokens: [] };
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

  return { isUnique: true, tokens };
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
      const { isUnique, tokens } = extractUniqueConstraintFields(error);
      if (isUnique) {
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
    idempotencyKey: string,
  ): Promise<FinancialLedgerEntry | null> {
    const raw = await this.prismaService.financialLedgerEntry.findUnique({
      where: { idempotencyKey },
    });
    return raw ? PrismaFinanceMapper.entryToDomain(raw) : null;
  }

  async findByIdempotencyKeys(
    idempotencyKeys: string[],
  ): Promise<FinancialLedgerEntry[]> {
    if (idempotencyKeys.length === 0) return [];
    const rows = await this.prismaService.financialLedgerEntry.findMany({
      where: {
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
    idempotencyKey: string,
  ): Promise<FinanceCommandIdempotencyRecord | null> {
    const raw = await this.prismaService.financeIdempotencyRecord.findUnique({
      where: { idempotencyKey },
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
      const { isUnique } = extractUniqueConstraintFields(error);
      if (isUnique) {
        throw new IdempotencyKeyConflictError(record.idempotencyKey);
      }
      throw error;
    }
  }
}
