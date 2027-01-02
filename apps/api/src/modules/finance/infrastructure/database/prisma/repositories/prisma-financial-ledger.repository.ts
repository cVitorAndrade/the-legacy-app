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
  LEDGER_DIRECTIONS,
  LEDGER_ENTRY_CATEGORIES,
  LedgerDirection,
  LedgerEntryCategory,
} from 'src/modules/finance/domain/enums/finance.enum';
import {
  ClubLedgerPageItem,
  ClubLedgerPageResult,
  ClubPeriodAnalyticsQueryResult,
  ComputeClubPeriodAnalyticsParams,
  ExportClubLedgerParams,
  FinanceCommandIdempotencyRecord,
  FindClubLedgerPageParams,
  FinancialLedgerRepository,
  ListClubLedgerEntriesParams,
  SeasonDivisionPayrollBillingRecord,
} from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import {
  LedgerAggregateTotals,
  PeriodLedgerEntryProjection,
  computeClubPeriodAnalyticsFromEntries,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFinanceMapper } from '../mappers/prisma-finance.mapper';

interface RawLedgerPageRow {
  id: string;
  federationId: string;
  clubId: string;
  seasonId: string;
  sequence: number;
  direction: string;
  amount: bigint | string | number;
  signedAmount: bigint | string | number;
  escrowDelta: bigint | string | number;
  category: string;
  description: string;
  causeRef: string;
  counterpartyLabel: string;
  actorUserId: string | null;
  actorRole: string;
  idempotencyKey: string;
  requestPayloadHash: string;
  reversedEntryId: string | null;
  roundNumber: number | null;
  metadata: Prisma.JsonValue;
  createdAt: Date | string;
  runningBalance: bigint | string | number;
  runningEscrow: bigint | string | number;
  isReversed: boolean;
  resolvedActorName: string | null;
}

function toBigIntValue(
  raw: bigint | string | number | null | undefined,
): bigint {
  if (typeof raw === 'bigint') return raw;
  if (typeof raw === 'number') return BigInt(Math.trunc(raw));
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return BigInt(raw.trim());
  }
  return 0n;
}

function escapeIlikePattern(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('%', '\\%')
    .replaceAll('_', '\\_');
}

function buildLedgerFilterSql(params: {
  federationId: string;
  clubId: string;
  seasonId?: string;
  direction?: LedgerDirection;
  categories?: readonly LedgerEntryCategory[];
  roundNumber?: number;
  search?: string;
}): Prisma.Sql {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`e."federationId" = ${params.federationId}`,
    Prisma.sql`e."clubId" = ${params.clubId}`,
  ];

  if (params.seasonId) {
    conditions.push(Prisma.sql`e."seasonId" = ${params.seasonId}`);
  }
  if (params.direction) {
    conditions.push(Prisma.sql`e."direction" = ${params.direction}`);
  }
  if (params.categories && params.categories.length > 0) {
    conditions.push(
      Prisma.sql`e."category" = ANY(${[...params.categories]}::text[])`,
    );
  }
  if (params.roundNumber !== undefined) {
    conditions.push(Prisma.sql`e."roundNumber" = ${params.roundNumber}`);
  }

  const trimmedSearch = params.search?.trim() ?? '';
  if (trimmedSearch.length > 0) {
    const pattern = `%${escapeIlikePattern(trimmedSearch)}%`;
    conditions.push(Prisma.sql`(
      e."description" ILIKE ${pattern} ESCAPE '\\'
      OR e."counterpartyLabel" ILIKE ${pattern} ESCAPE '\\'
      OR e."causeRef" ILIKE ${pattern} ESCAPE '\\'
      OR e."idempotencyKey" ILIKE ${pattern} ESCAPE '\\'
      OR COALESCE(NULLIF(BTRIM(u."name"), ''), NULLIF(BTRIM(e."metadata"->>'actorName'), ''), 'Sistema The Legacy') ILIKE ${pattern} ESCAPE '\\'
      OR ('#' || e."sequence"::text) ILIKE ${pattern} ESCAPE '\\'
    )`);
  }

  return Prisma.join(conditions, ' AND ');
}

function mapRawLedgerPageRow(row: RawLedgerPageRow): ClubLedgerPageItem {
  const entry = PrismaFinanceMapper.entryToDomain({
    id: row.id,
    federationId: row.federationId,
    clubId: row.clubId,
    seasonId: row.seasonId,
    sequence: Number(row.sequence),
    direction: row.direction,
    amount: toBigIntValue(row.amount),
    signedAmount: toBigIntValue(row.signedAmount),
    escrowDelta: toBigIntValue(row.escrowDelta),
    category: row.category,
    description: row.description,
    causeRef: row.causeRef,
    counterpartyLabel: row.counterpartyLabel,
    actorUserId: row.actorUserId,
    actorRole: row.actorRole,
    idempotencyKey: row.idempotencyKey,
    requestPayloadHash: row.requestPayloadHash,
    reversedEntryId: row.reversedEntryId,
    roundNumber: row.roundNumber === null ? null : Number(row.roundNumber),
    metadata: row.metadata,
    createdAt:
      row.createdAt instanceof Date ? row.createdAt : new Date(row.createdAt),
  });

  const actorName =
    typeof row.resolvedActorName === 'string' &&
    row.resolvedActorName.trim().length > 0
      ? row.resolvedActorName.trim()
      : 'Sistema The Legacy';

  return {
    entry,
    runningBalance: toBigIntValue(row.runningBalance),
    runningEscrow: toBigIntValue(row.runningEscrow),
    isReversed: Boolean(row.isReversed),
    actorName,
  };
}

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

  async findActiveEntriesByCauseRef(
    federationId: string,
    causeRef: string,
  ): Promise<FinancialLedgerEntry[]> {
    const rows = await this.prismaService.financialLedgerEntry.findMany({
      where: {
        federationId,
        causeRef,
        category: { not: 'reversal' },
        reversals: { none: {} },
      },
      orderBy: [{ clubId: 'asc' }, { sequence: 'asc' }],
    });
    return rows.map((row) => PrismaFinanceMapper.entryToDomain(row));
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

  async findClubLedgerPage(
    params: FindClubLedgerPageParams,
  ): Promise<ClubLedgerPageResult> {
    if (params.categories && params.categories.length === 0) {
      return {
        items: [],
        totalFilteredCount: 0,
        nextCursorSequence: null,
      };
    }

    const filterSql = buildLedgerFilterSql(params);
    const cursorSql =
      params.cursorSequence !== undefined
        ? Prisma.sql`AND e."sequence" < ${params.cursorSequence}`
        : Prisma.empty;
    const fetchLimit = params.limit + 1;

    // Regra: FIN-LED-07, FIN-LED-08 (A15-07) — filtragem, runningBalance contínuo, contagem e cursor 100% em SQL indexado
    const [countRows, pageRows] = await Promise.all([
      this.prismaService.$queryRaw<Array<{ total: bigint | number | string }>>`
        SELECT COUNT(*)::bigint AS "total"
        FROM "financial_ledger_entries" e
        LEFT JOIN "users" u ON u."id" = e."actorUserId"
        WHERE ${filterSql}
      `,
      this.prismaService.$queryRaw<RawLedgerPageRow[]>`
        WITH running AS (
          SELECT
            "id",
            SUM("signedAmount") OVER (ORDER BY "sequence" ASC)::bigint AS "runningBalance",
            SUM("escrowDelta") OVER (ORDER BY "sequence" ASC)::bigint AS "runningEscrow"
          FROM "financial_ledger_entries"
          WHERE "federationId" = ${params.federationId}
            AND "clubId" = ${params.clubId}
        )
        SELECT
          e."id",
          e."federationId",
          e."clubId",
          e."seasonId",
          e."sequence",
          e."direction",
          e."amount",
          e."signedAmount",
          e."escrowDelta",
          e."category",
          e."description",
          e."causeRef",
          e."counterpartyLabel",
          e."actorUserId",
          e."actorRole",
          e."idempotencyKey",
          e."requestPayloadHash",
          e."reversedEntryId",
          e."roundNumber",
          e."metadata",
          e."createdAt",
          r."runningBalance",
          r."runningEscrow",
          EXISTS (
            SELECT 1
            FROM "financial_ledger_entries" rev
            WHERE rev."federationId" = e."federationId"
              AND rev."clubId" = e."clubId"
              AND rev."reversedEntryId" = e."id"
          ) AS "isReversed",
          COALESCE(
            NULLIF(BTRIM(u."name"), ''),
            NULLIF(BTRIM(e."metadata"->>'actorName'), ''),
            'Sistema The Legacy'
          ) AS "resolvedActorName"
        FROM "financial_ledger_entries" e
        INNER JOIN running r ON r."id" = e."id"
        LEFT JOIN "users" u ON u."id" = e."actorUserId"
        WHERE ${filterSql}
          ${cursorSql}
        ORDER BY e."sequence" DESC
        LIMIT ${fetchLimit}
      `,
    ]);

    const totalFilteredCount = Number(toBigIntValue(countRows[0]?.total));
    const hasMore = pageRows.length > params.limit;
    const sliced = hasMore ? pageRows.slice(0, params.limit) : pageRows;
    const items = sliced.map(mapRawLedgerPageRow);
    const nextCursorSequence =
      hasMore && items.length > 0
        ? items[items.length - 1].entry.sequence
        : null;

    return {
      items,
      totalFilteredCount,
      nextCursorSequence,
    };
  }

  async exportClubLedgerRows(
    params: ExportClubLedgerParams,
  ): Promise<ClubLedgerPageItem[]> {
    if (params.categories && params.categories.length === 0) {
      return [];
    }

    const filterSql = buildLedgerFilterSql(params);

    const rows = await this.prismaService.$queryRaw<RawLedgerPageRow[]>`
      WITH running AS (
        SELECT
          "id",
          SUM("signedAmount") OVER (ORDER BY "sequence" ASC)::bigint AS "runningBalance",
          SUM("escrowDelta") OVER (ORDER BY "sequence" ASC)::bigint AS "runningEscrow"
        FROM "financial_ledger_entries"
        WHERE "federationId" = ${params.federationId}
          AND "clubId" = ${params.clubId}
      )
      SELECT
        e."id",
        e."federationId",
        e."clubId",
        e."seasonId",
        e."sequence",
        e."direction",
        e."amount",
        e."signedAmount",
        e."escrowDelta",
        e."category",
        e."description",
        e."causeRef",
        e."counterpartyLabel",
        e."actorUserId",
        e."actorRole",
        e."idempotencyKey",
        e."requestPayloadHash",
        e."reversedEntryId",
        e."roundNumber",
        e."metadata",
        e."createdAt",
        r."runningBalance",
        r."runningEscrow",
        EXISTS (
          SELECT 1
          FROM "financial_ledger_entries" rev
          WHERE rev."federationId" = e."federationId"
            AND rev."clubId" = e."clubId"
            AND rev."reversedEntryId" = e."id"
        ) AS "isReversed",
        COALESCE(
          NULLIF(BTRIM(u."name"), ''),
          NULLIF(BTRIM(e."metadata"->>'actorName'), ''),
          'Sistema The Legacy'
        ) AS "resolvedActorName"
      FROM "financial_ledger_entries" e
      INNER JOIN running r ON r."id" = e."id"
      LEFT JOIN "users" u ON u."id" = e."actorUserId"
      WHERE ${filterSql}
      ORDER BY e."sequence" DESC
      LIMIT ${params.maxRows}
    `;

    return rows.map(mapRawLedgerPageRow);
  }

  async computeClubPeriodAnalytics(
    params: ComputeClubPeriodAnalyticsParams,
  ): Promise<ClubPeriodAnalyticsQueryResult> {
    const priorSeasonIds = params.priorSeasonIds ?? [];

    const [globalTotals, carryOverAgg, periodRows] = await Promise.all([
      this.aggregateClubTotals(params.federationId, params.clubId),
      params.seasonId && priorSeasonIds.length > 0
        ? this.prismaService.financialLedgerEntry.aggregate({
            where: {
              federationId: params.federationId,
              clubId: params.clubId,
              seasonId: { in: [...priorSeasonIds] },
            },
            _sum: {
              signedAmount: true,
              escrowDelta: true,
            },
          })
        : Promise.resolve(null),
      this.prismaService.financialLedgerEntry.findMany({
        where: {
          federationId: params.federationId,
          clubId: params.clubId,
          ...(params.seasonId ? { seasonId: params.seasonId } : {}),
        },
        select: {
          id: true,
          sequence: true,
          seasonId: true,
          direction: true,
          amount: true,
          signedAmount: true,
          escrowDelta: true,
          category: true,
          description: true,
          causeRef: true,
          reversedEntryId: true,
          roundNumber: true,
        },
        orderBy: { sequence: 'asc' },
      }),
    ]);

    const projections: PeriodLedgerEntryProjection[] = periodRows.map((row) => {
      if (
        !(LEDGER_DIRECTIONS as readonly string[]).includes(row.direction) ||
        !(LEDGER_ENTRY_CATEGORIES as readonly string[]).includes(row.category)
      ) {
        throw new DomainError(
          `Dado persistido inválido no ledger: direction="${row.direction}", category="${row.category}".`,
          { code: 'CORRUPTED_LEDGER_RECORD', kind: 'DOMAIN_RULE' },
        );
      }

      return {
        id: row.id,
        sequence: row.sequence,
        seasonId: row.seasonId,
        direction: row.direction as LedgerDirection,
        amount: row.amount,
        signedAmount: row.signedAmount,
        escrowDelta: row.escrowDelta,
        category: row.category as LedgerEntryCategory,
        description: row.description,
        causeRef: row.causeRef,
        reversedEntryId: row.reversedEntryId,
        roundNumber: row.roundNumber,
      };
    });

    const period = computeClubPeriodAnalyticsFromEntries({
      entries: projections,
      carryOverAvailableBalance: carryOverAgg?._sum.signedAmount ?? 0n,
      carryOverEscrowReserved: carryOverAgg?._sum.escrowDelta ?? 0n,
    });

    return {
      globalTotals,
      period,
    };
  }

  async getRunningBalanceAtSequence(
    federationId: string,
    clubId: string,
    sequence: number,
  ): Promise<bigint> {
    const agg = await this.prismaService.financialLedgerEntry.aggregate({
      where: {
        federationId,
        clubId,
        sequence: { lte: sequence },
      },
      _sum: {
        signedAmount: true,
      },
    });
    return agg._sum.signedAmount ?? 0n;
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

  async acquireCommandIdempotencyLock(
    federationId: string,
    idempotencyKey: string,
  ): Promise<void> {
    // Regra: FIN-LED-04 / consistencia-e-concorrencia.md (A15-03) — serializa comandos concorrentes
    // com a mesma chave (federationId, idempotencyKey) sem causar aborto de transação (25P02).
    // Namespace dedicado (`finance_cmd:`) isola o espaço de chaves de outros módulos futuros.
    // Usa $executeRaw pois pg_advisory_xact_lock retorna tipo PostgreSQL `void` (não desserializável via $queryRaw).
    const lockNamespace = `finance_cmd:${federationId}`;
    await this.prismaService.$executeRaw`
      SELECT pg_advisory_xact_lock(
        hashtext(${lockNamespace}),
        hashtext(${idempotencyKey})
      )
    `;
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

  async tryRecordCommandIdempotency(
    record: FinanceCommandIdempotencyRecord,
  ): Promise<boolean> {
    const result = await this.prismaService.financeIdempotencyRecord.createMany(
      {
        data: [
          {
            idempotencyKey: record.idempotencyKey,
            federationId: record.federationId,
            operation: record.operation,
            requestPayloadHash: record.requestPayloadHash,
            responseJson: record.responseJson as Prisma.InputJsonValue,
            createdAt: record.createdAt,
          },
        ],
        skipDuplicates: true,
      },
    );
    return result.count > 0;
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
