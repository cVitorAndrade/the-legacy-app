import { Global, Module } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Response } from 'express';
import { AuditModule } from 'src/modules/audit/audit.module';
import { OutboxModule } from 'src/modules/outbox/outbox.module';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { FEDERATION_ROLES_KEY } from 'src/shared/infrastructure/http/decorators/federation-roles.decorator';
import { FederationRoleGuard } from 'src/shared/infrastructure/http/guards/federation-role.guard';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import {
  AccountVersionConflictError,
  IdempotencyKeyConflictError,
  InvalidFinanceOperationError,
  LedgerEntryAlreadyReversedError,
  LedgerEntryNotFoundError,
  LedgerSequenceConflictError,
} from '../application/errors/finance.errors';
import { BillPayrollRoundUseCase } from '../application/use-cases/bill-payroll-round/bill-payroll-round.use-case';
import { ExportClubFinanceLedgerCsvUseCase } from '../application/use-cases/export-club-finance-ledger-csv/export-club-finance-ledger-csv.use-case';
import { GetClubFinanceLedgerUseCase } from '../application/use-cases/get-club-finance-ledger/get-club-finance-ledger.use-case';
import { GetFederationFinancesOverviewUseCase } from '../application/use-cases/get-federation-finances-overview/get-federation-finances-overview.use-case';
import { InitializeClubFinancialAccountsUseCase } from '../application/use-cases/initialize-club-financial-accounts/initialize-club-financial-accounts.use-case';
import { PostAdminAdjustmentUseCase } from '../application/use-cases/post-admin-adjustment/post-admin-adjustment.use-case';
import { ReconcileClubAccountUseCase } from '../application/use-cases/reconcile-club-account/reconcile-club-account.use-case';
import { ReverseLedgerEntryUseCase } from '../application/use-cases/reverse-ledger-entry/reverse-ledger-entry.use-case';
import { ClubFinancialAccount } from '../domain/entities/club-financial-account.entity';
import { FinancialLedgerEntry } from '../domain/entities/financial-ledger-entry.entity';
import { FinanceModule } from '../finance.module';
import { PrismaFinanceFederationReadAdapter } from './database/prisma/adapters/prisma-finance-federation-read.adapter';
import { PrismaFinanceMapper } from './database/prisma/mappers/prisma-finance.mapper';
import { PrismaClubFinancialAccountRepository } from './database/prisma/repositories/prisma-club-financial-account.repository';
import { PrismaFinancialLedgerRepository } from './database/prisma/repositories/prisma-financial-ledger.repository';
import { FederationFinancesController } from './http/controllers/federation-finances.controller';
import {
  BillPayrollRoundRequestDto,
  ExportClubFinanceLedgerCsvQueryDto,
  GetClubFinanceLedgerQueryDto,
  PostAdminAdjustmentRequestDto,
  ReverseLedgerEntryRequestDto,
} from './http/dtos/finance.dto';

describe('Finance Infrastructure (Mapper, Repositories, DTOs, Controller, Module DI)', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');

  it('PrismaFinanceMapper: round-trip de account e entry + rejeição de enum corrompido', () => {
    const account = ClubFinancialAccount.open({
      id: 'acc-1',
      federationId: 'fed-1',
      clubId: 'club-1',
      createdAt: now,
    }).applyDelta({
      signedAmount: 50_000_000n,
      escrowDelta: 0n,
      nextSequence: 1,
      updatedAt: now,
    });

    const rawAcc = PrismaFinanceMapper.accountToPersistence(account);
    const domainAcc = PrismaFinanceMapper.accountToDomain({
      id: rawAcc.id,
      federationId: rawAcc.federationId,
      clubId: rawAcc.clubId,
      accountingBalance: BigInt(rawAcc.accountingBalance ?? 0n),
      availableBalance: BigInt(rawAcc.availableBalance ?? 0n),
      escrowReserved: BigInt(rawAcc.escrowReserved ?? 0n),
      lastSequence: rawAcc.lastSequence ?? 0,
      currentRoundNumber: rawAcc.currentRoundNumber ?? 0,
      version: rawAcc.version ?? 1,
      createdAt: now,
      updatedAt: now,
    });
    expect(domainAcc.accountingBalance).toBe(50_000_000n);

    const entry = FinancialLedgerEntry.create({
      id: 'ent-1',
      federationId: 'fed-1',
      clubId: 'club-1',
      seasonId: 'season-1',
      sequence: 1,
      direction: 'credit',
      amount: 50_000_000n,
      category: 'opening_balance',
      description: 'Abertura',
      causeRef: 'opening:1',
      counterpartyLabel: 'Tesouraria',
      actorUserId: null,
      actorRole: 'system',
      idempotencyKey: 'key-open-1',
      requestPayloadHash: 'hash-1',
      createdAt: now,
    });
    const rawEnt = PrismaFinanceMapper.entryToPersistence(entry);
    const rawEntryRow = {
      id: rawEnt.id,
      federationId: rawEnt.federationId,
      clubId: rawEnt.clubId,
      seasonId: rawEnt.seasonId,
      sequence: rawEnt.sequence,
      direction: rawEnt.direction,
      amount: BigInt(rawEnt.amount),
      signedAmount: BigInt(rawEnt.signedAmount),
      escrowDelta: BigInt(rawEnt.escrowDelta ?? 0n),
      category: rawEnt.category,
      description: rawEnt.description,
      causeRef: rawEnt.causeRef,
      counterpartyLabel: rawEnt.counterpartyLabel,
      actorUserId: rawEnt.actorUserId ?? null,
      actorRole: rawEnt.actorRole,
      idempotencyKey: rawEnt.idempotencyKey,
      requestPayloadHash: rawEnt.requestPayloadHash,
      reversedEntryId: rawEnt.reversedEntryId ?? null,
      roundNumber: rawEnt.roundNumber ?? null,
      metadata: {},
      createdAt: now,
    };
    const domainEnt = PrismaFinanceMapper.entryToDomain(rawEntryRow);
    expect(domainEnt.amount).toBe(50_000_000n);

    expect(() =>
      PrismaFinanceMapper.entryToDomain({
        ...rawEntryRow,
        direction: 'invalid_dir',
      }),
    ).toThrow(DomainError);
  });

  it('PrismaClubFinancialAccountRepository (A15-12): ordena clubIds antes do FOR UPDATE e aplica guarda otimista version - 1 em save()', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    const findMany = jest.fn().mockResolvedValue([]);
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const repo = new PrismaClubFinancialAccountRepository({
      $queryRaw: queryRaw,
      clubFinancialAccount: {
        findMany,
        updateMany,
      },
    } as unknown as PrismaService);

    await repo.lockAccountsForUpdate('fed-1', ['club-z', 'club-a', 'club-z']);
    expect(queryRaw).toHaveBeenCalledTimes(1);
    const rawArgs = queryRaw.mock.calls[0] as unknown[];
    expect(rawArgs[1]).toBe('fed-1');
    expect(rawArgs[2]).toEqual(['club-a', 'club-z']);
    expect(findMany).toHaveBeenCalledWith({
      where: {
        federationId: 'fed-1',
        clubId: { in: ['club-a', 'club-z'] },
      },
      orderBy: { clubId: 'asc' },
    });

    const findManyPairsEmpty = await repo.findManyByFederationClubPairs([]);
    expect(findManyPairsEmpty).toEqual([]);

    findMany.mockResolvedValueOnce([
      {
        id: 'acc-pair-1',
        federationId: 'fed-1',
        clubId: 'club-a',
        accountingBalance: 10_000n,
        availableBalance: 8_000n,
        escrowReserved: 2_000n,
        lastSequence: 1,
        currentRoundNumber: 0,
        version: 1,
        createdAt: now,
        updatedAt: now,
      },
    ]);
    const pairResult = await repo.findManyByFederationClubPairs([
      { federationId: 'fed-1', clubId: 'club-a' },
      { federationId: 'fed-1', clubId: 'club-a' },
    ]);
    expect(pairResult).toHaveLength(1);
    expect(findMany).toHaveBeenLastCalledWith({
      where: {
        OR: [{ federationId: 'fed-1', clubId: 'club-a' }],
      },
      orderBy: [{ federationId: 'asc' }, { clubId: 'asc' }],
    });

    const acc = ClubFinancialAccount.open({
      id: 'acc-1',
      federationId: 'fed-1',
      clubId: 'club-a',
      createdAt: now,
    }).applyDelta({
      signedAmount: 1000n,
      escrowDelta: 0n,
      nextSequence: 1,
      updatedAt: now,
    });
    const saved = await repo.save(acc);
    expect(saved.version).toBe(2);
    expect(saved.persistedVersion).toBe(2);
    expect(updateMany).toHaveBeenCalledTimes(1);
    const updateCalls = updateMany.mock.calls as unknown[][];
    expect(updateCalls[0]?.[0]).toMatchObject({
      where: {
        id: 'acc-1',
        federationId: 'fed-1',
        version: 1,
      },
      data: {
        version: 2,
        availableBalance: 1000n,
      },
    });

    // Múltiplos deltas em memória (ex.: folha ou transferência com taxa) preservam persistedVersion=2 na guarda otimista
    const multiDelta = saved
      .applyDelta({
        signedAmount: 200n,
        escrowDelta: 0n,
        nextSequence: 2,
        updatedAt: now,
      })
      .applyDelta({
        signedAmount: -50n,
        escrowDelta: 0n,
        nextSequence: 3,
        updatedAt: now,
      });
    const savedMulti = await repo.save(multiDelta);
    expect(savedMulti.version).toBe(4);
    expect(savedMulti.persistedVersion).toBe(4);
    expect(updateCalls[1]?.[0]).toMatchObject({
      where: {
        id: 'acc-1',
        federationId: 'fed-1',
        version: 2,
      },
      data: {
        version: 4,
        availableBalance: 1150n,
      },
    });

    // Conflito de versão (count === 0) lança 409 AccountVersionConflictError
    updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(repo.save(acc)).rejects.toBeInstanceOf(
      AccountVersionConflictError,
    );
  });

  it('PrismaFinancialLedgerRepository: traduz P2002/P2003 (idempotencyKey, reversedEntry, sequence, division FK), escopa idempotência por federationId e consulta cobranças de folha por divisão/temporada', async () => {
    const createMany = jest.fn();
    const findFirst = jest.fn().mockResolvedValue(null);
    const findUnique = jest.fn().mockResolvedValue(null);
    const findMany = jest.fn().mockResolvedValue([]);
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ clubId: 'club-1', maxRound: 4 }]);
    const aggregate = jest.fn().mockResolvedValue({
      _sum: { signedAmount: 100n, escrowDelta: 20n },
      _max: { sequence: 3 },
      _count: { _all: 3 },
    });
    const cmdFindUnique = jest.fn().mockResolvedValue({
      idempotencyKey: 'cmd-1',
      federationId: 'fed-1',
      operation: 'bill_payroll_round',
      requestPayloadHash: 'a'.repeat(64),
      responseJson: { billedClubsCount: 1 },
      createdAt: now,
    });
    const cmdCreate = jest.fn().mockResolvedValue(undefined);
    const divBillingCreateMany = jest.fn().mockResolvedValue({ count: 1 });
    const divBillingGroupBy = jest
      .fn()
      .mockResolvedValue([
        { divisionCompetitionId: 'div-a', _max: { roundNumber: 5 } },
      ]);
    const repo = new PrismaFinancialLedgerRepository({
      $queryRaw: queryRaw,
      financialLedgerEntry: {
        createMany,
        aggregate,
        findFirst,
        findUnique,
        findMany,
      },
      financeIdempotencyRecord: {
        findUnique: cmdFindUnique,
        create: cmdCreate,
      },
      seasonDivisionPayrollBilling: {
        createMany: divBillingCreateMany,
        groupBy: divBillingGroupBy,
      },
    } as unknown as PrismaService);

    const entry = FinancialLedgerEntry.create({
      id: 'e-1',
      federationId: 'fed-1',
      clubId: 'club-1',
      seasonId: 'season-1',
      sequence: 1,
      direction: 'credit',
      amount: 100n,
      category: 'admin_adjustment',
      description: 'Ajuste',
      causeRef: 'ref:1',
      counterpartyLabel: 'Admin',
      actorUserId: 'u-1',
      actorRole: 'owner',
      idempotencyKey: 'dup-key',
      requestPayloadHash: 'hash',
      createdAt: now,
    });

    createMany.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['idempotencyKey'] },
    });
    await expect(repo.appendEntries([entry])).rejects.toBeInstanceOf(
      IdempotencyKeyConflictError,
    );

    createMany.mockRejectedValueOnce({
      code: 'P2002',
      meta: {
        driverAdapterError: {
          cause: {
            constraint: {
              index: 'financial_ledger_entries_unique_reversal_idx',
            },
          },
        },
      },
    });
    await expect(repo.appendEntries([entry])).rejects.toBeInstanceOf(
      LedgerEntryAlreadyReversedError,
    );

    createMany.mockRejectedValueOnce({
      code: 'P2002',
      meta: {
        driverAdapterError: {
          cause: {
            originalMessage:
              'duplicate key value violates unique constraint "financial_ledger_entries_clubId_sequence_key"',
          },
        },
      },
    });
    await expect(repo.appendEntries([entry])).rejects.toBeInstanceOf(
      LedgerSequenceConflictError,
    );

    createMany.mockRejectedValueOnce({
      code: 'P2003',
      meta: {
        field_name:
          'financial_ledger_entries_federationId_clubId_reversedEntry_fkey',
      },
    });
    await expect(repo.appendEntries([entry])).rejects.toBeInstanceOf(
      LedgerEntryNotFoundError,
    );

    // Filtros multi-tenant explícitos (PLT-TEN-01, FIN-LED-04)
    await repo.findById('fed-1', 'e-1');
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'e-1', federationId: 'fed-1' },
    });
    await repo.findByIdempotencyKey('fed-1', 'dup-key');
    expect(findUnique).toHaveBeenCalledWith({
      where: {
        federationId_idempotencyKey: {
          federationId: 'fed-1',
          idempotencyKey: 'dup-key',
        },
      },
    });
    await repo.findByIdempotencyKeys('fed-1', ['k1', 'k2']);
    expect(findMany).toHaveBeenCalledWith({
      where: { federationId: 'fed-1', idempotencyKey: { in: ['k1', 'k2'] } },
      orderBy: { sequence: 'asc' },
    });
    await repo.listByClub({
      federationId: 'fed-1',
      clubId: 'club-1',
      seasonId: 'season-1',
    });
    expect(findMany).toHaveBeenCalledWith({
      where: { federationId: 'fed-1', clubId: 'club-1', seasonId: 'season-1' },
      orderBy: { sequence: 'asc' },
    });

    const totals = await repo.aggregateClubTotals('fed-1', 'club-1');
    expect(totals).toEqual({
      availableBalance: 100n,
      escrowReserved: 20n,
      lastSequence: 3,
      entriesCount: 3,
    });

    // Command idempotency escopado por tenant (FIN-LED-04, A15-03)
    const foundCmd = await repo.findCommandIdempotency('fed-1', 'cmd-1');
    expect(foundCmd?.operation).toBe('bill_payroll_round');
    expect(cmdFindUnique).toHaveBeenCalledWith({
      where: {
        federationId_idempotencyKey: {
          federationId: 'fed-1',
          idempotencyKey: 'cmd-1',
        },
      },
    });

    cmdCreate.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['federationId', 'idempotencyKey'] },
    });
    await expect(
      repo.recordCommandIdempotency({
        idempotencyKey: 'cmd-1',
        federationId: 'fed-1',
        operation: 'bill_payroll_round',
        requestPayloadHash: 'a'.repeat(64),
        responseJson: {},
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(IdempotencyKeyConflictError);

    // Rastreamento estritamente idempotente por (federationId, seasonId, divisionCompetitionId, roundNumber) (FIN-SAL-01, A15-04)
    await repo.recordDivisionPayrollBilling({
      id: 'bill-1',
      federationId: 'fed-1',
      seasonId: 'season-1',
      divisionCompetitionId: 'div-a',
      roundNumber: 5,
      billedClubsCount: 8,
      skippedFrozenCount: 2,
      totalEntriesPosted: 16,
      source: 'manual_admin',
      billedByUserId: 'u-1',
      billedAt: now,
    });
    expect(divBillingCreateMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          id: 'bill-1',
          federationId: 'fed-1',
          seasonId: 'season-1',
          divisionCompetitionId: 'div-a',
          roundNumber: 5,
        }),
      ],
      skipDuplicates: true,
    });

    divBillingCreateMany.mockRejectedValueOnce({
      code: 'P2003',
      meta: { field_name: 'sdpr_tenant_season_div_fkey' },
    });
    await expect(
      repo.recordDivisionPayrollBilling({
        id: 'bill-bad',
        federationId: 'fed-1',
        seasonId: 'season-2',
        divisionCompetitionId: 'div-a',
        roundNumber: 1,
        billedClubsCount: 1,
        skippedFrozenCount: 0,
        totalEntriesPosted: 1,
        source: 'manual_admin',
        billedByUserId: 'u-1',
        billedAt: now,
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_DIVISION_SCOPE',
    });

    const lastByDiv = await repo.findLastBilledRoundByDivision(
      'fed-1',
      'season-1',
    );
    expect(lastByDiv.get('div-a')).toBe(5);

    const lastByClub = await repo.findClubLastBilledRoundBySeason(
      'fed-1',
      'season-1',
      ['club-1'],
    );
    expect(lastByClub.get('club-1')).toBe(4);
    expect(queryRaw).toHaveBeenCalledTimes(1);

    await repo.findClubLastBilledRoundBySeason('fed-1', 'season-1');
    expect(queryRaw).toHaveBeenCalledTimes(2);

    expect(
      (await repo.findClubLastBilledRoundBySeason('fed-1', 'season-1', []))
        .size,
    ).toBe(0);
    expect(queryRaw).toHaveBeenCalledTimes(2);

    // Novos métodos SQL indexados do Bloco 5B: findClubLedgerPage, exportClubLedgerRows,
    // computeClubPeriodAnalytics, getRunningBalanceAtSequence, acquireCommandIdempotencyLock, tryRecordCommandIdempotency
    const cmdCreateMany = jest.fn().mockResolvedValue({ count: 1 });
    const executeRaw = jest.fn().mockResolvedValue(0);
    const sqlRepo = new PrismaFinancialLedgerRepository({
      $executeRaw: executeRaw,
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ total: 2n }])
        .mockResolvedValueOnce([
          {
            id: 'e-2',
            federationId: 'fed-1',
            clubId: 'club-1',
            seasonId: 'season-1',
            sequence: 2,
            direction: 'credit',
            amount: 500n,
            signedAmount: 500n,
            escrowDelta: 0n,
            category: 'season_prize',
            description: 'Prêmio',
            causeRef: 'prize:1',
            counterpartyLabel: 'Liga',
            actorUserId: 'u-1',
            actorRole: 'owner',
            idempotencyKey: 'key-2',
            requestPayloadHash: 'h-2',
            reversedEntryId: null,
            roundNumber: 1,
            metadata: {},
            createdAt: now,
            runningBalance: 1500n,
            runningEscrow: 0n,
            isReversed: false,
            resolvedActorName: 'Owner',
          },
          {
            id: 'e-1',
            federationId: 'fed-1',
            clubId: 'club-1',
            seasonId: 'season-1',
            sequence: 1,
            direction: 'credit',
            amount: 1000n,
            signedAmount: 1000n,
            escrowDelta: 0n,
            category: 'opening_balance',
            description: 'Abertura',
            causeRef: 'open:1',
            counterpartyLabel: 'Tesouraria',
            actorUserId: null,
            actorRole: 'system',
            idempotencyKey: 'key-1',
            requestPayloadHash: 'h-1',
            reversedEntryId: null,
            roundNumber: 0,
            metadata: {},
            createdAt: now,
            runningBalance: 1000n,
            runningEscrow: 0n,
            isReversed: false,
            resolvedActorName: 'Sistema The Legacy',
          },
        ]),
      financialLedgerEntry: {
        aggregate: jest
          .fn()
          .mockResolvedValueOnce({ _sum: { signedAmount: 1500n } })
          .mockResolvedValueOnce({
            _sum: { signedAmount: 1500n, escrowDelta: 0n },
            _max: { sequence: 2 },
            _count: { _all: 2 },
          })
          .mockResolvedValueOnce({
            _sum: { signedAmount: 1000n, escrowDelta: 0n },
          }),
        findMany: jest.fn().mockResolvedValueOnce([
          {
            id: 'e-2',
            sequence: 2,
            seasonId: 'season-2',
            direction: 'credit',
            amount: 500n,
            signedAmount: 500n,
            escrowDelta: 0n,
            category: 'season_prize',
            description: 'Prêmio',
            causeRef: 'prize:1',
            reversedEntryId: null,
            roundNumber: 1,
          },
        ]),
      },
      financeIdempotencyRecord: {
        createMany: cmdCreateMany,
      },
    } as unknown as PrismaService);

    const page = await sqlRepo.findClubLedgerPage({
      federationId: 'fed-1',
      clubId: 'club-1',
      limit: 1,
      search: 'Prêmio',
    });
    expect(page.totalFilteredCount).toBe(2);
    expect(page.items).toHaveLength(1);
    expect(page.items[0].runningBalance).toBe(1500n);
    expect(page.nextCursorSequence).toBe(2);

    await sqlRepo.acquireCommandIdempotencyLock('fed-1', 'cmd-lock-1');
    const runningAtSeq = await sqlRepo.getRunningBalanceAtSequence(
      'fed-1',
      'club-1',
      2,
    );
    expect(runningAtSeq).toBe(1500n);

    const analytics = await sqlRepo.computeClubPeriodAnalytics({
      federationId: 'fed-1',
      clubId: 'club-1',
      seasonId: 'season-2',
      priorSeasonIds: ['season-1'],
    });
    expect(analytics.period.carryOverAccountingBalance).toBe(1000n);
    expect(analytics.period.netSeasonFlow).toBe(500n);

    expect(
      await sqlRepo.tryRecordCommandIdempotency({
        idempotencyKey: 'k-1',
        federationId: 'fed-1',
        operation: 'bill_payroll_round',
        requestPayloadHash: 'a'.repeat(64),
        responseJson: {},
        createdAt: now,
      }),
    ).toBe(true);
    cmdCreateMany.mockResolvedValueOnce({ count: 0 });
    expect(
      await sqlRepo.tryRecordCommandIdempotency({
        idempotencyKey: 'k-1',
        federationId: 'fed-1',
        operation: 'bill_payroll_round',
        requestPayloadHash: 'a'.repeat(64),
        responseJson: {},
        createdAt: now,
      }),
    ).toBe(false);
  });

  it('PrismaFinanceFederationReadAdapter: consulta metadados (incl. timezone/clubAssignmentMode/hidePreDrawnRoster), técnicos, valida papel persistido e resolve nomes de usuários', async () => {
    const memberFindMany = jest.fn().mockResolvedValue([
      {
        id: 'm-1',
        clubId: 'club-1',
        userId: 'u-1',
        role: 'owner',
        user: { name: 'Alex', username: 'alex' },
      },
    ]);
    const adapter = new PrismaFinanceFederationReadAdapter({
      federation: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'fed-1',
          name: 'Liga',
          slug: 'liga',
          logoUrl: null,
          currencySymbol: '€',
          currencyPreset: 'EUR',
          economyModel: 'Ledger + Salários',
          patchUsed: 'PES 6',
          timezone: 'Europe/Lisbon',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: { hidePreDrawnRoster: true },
          owner: { name: 'Alex' },
        }),
      },
      federationMember: {
        findMany: memberFindMany,
      },
      user: {
        findMany: jest.fn().mockResolvedValue([{ id: 'u-1', name: 'Alex' }]),
      },
    } as unknown as PrismaService);

    const meta = await adapter.findFederationMeta('fed-1');
    expect(meta?.organizerName).toBe('Alex');
    expect(meta?.timezone).toBe('Europe/Lisbon');
    expect(meta?.clubAssignmentMode).toBe('self_pick');
    expect(meta?.hidePreDrawnRoster).toBe(true);
    const managers = await adapter.listClubManagers('fed-1');
    expect(managers[0].clubId).toBe('club-1');
    const names = await adapter.findUserNamesByIds(['u-1']);
    expect(names.get('u-1')).toBe('Alex');

    // Papel corrompido no banco lança DomainError em vez de cast silencioso
    memberFindMany.mockResolvedValueOnce([
      {
        id: 'm-bad',
        clubId: 'club-1',
        userId: 'u-1',
        role: 'super_hacker',
        user: { name: 'Bad', username: 'bad' },
      },
    ]);
    await expect(adapter.listClubManagers('fed-1')).rejects.toBeInstanceOf(
      DomainError,
    );
  });

  it('DTOs HTTP (A15-06, A15-08): aplica trim, normaliza string vazia em query numérica, valida teto 1T, direções por categoria e divisionCompetitionId', async () => {
    const badAdj = plainToInstance(PostAdminAdjustmentRequestDto, {
      direction: 'credit',
      category: 'opening_balance',
      amount: 0,
      description: '   ', // espaços em branco devem falhar após trim!
    });
    const adjErrors = await validate(badAdj);
    expect(adjErrors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['category', 'amount', 'description']),
    );

    // A15-06: teto 1 trilhão e direções estritas por categoria
    const aboveCapAdj = plainToInstance(PostAdminAdjustmentRequestDto, {
      direction: 'credit',
      category: 'admin_adjustment',
      amount: 1_000_000_000_001,
      description: 'Acima de 1T',
    });
    expect((await validate(aboveCapAdj)).map((e) => e.property)).toContain(
      'amount',
    );

    const fineCreditAdj = plainToInstance(PostAdminAdjustmentRequestDto, {
      direction: 'credit',
      category: 'fine',
      amount: 1_000,
      description: 'Multa inválida com crédito',
    });
    expect((await validate(fineCreditAdj)).map((e) => e.property)).toContain(
      'direction',
    );

    const prizeDebitAdj = plainToInstance(PostAdminAdjustmentRequestDto, {
      direction: 'debit',
      category: 'season_prize',
      amount: 1_000,
      description: 'Prêmio inválido com débito',
    });
    expect((await validate(prizeDebitAdj)).map((e) => e.property)).toContain(
      'direction',
    );

    const okAdj = plainToInstance(PostAdminAdjustmentRequestDto, {
      direction: 'debit',
      category: 'fine',
      amount: 1_000_000_000_000,
      description: '  Multa justa  ',
    });
    expect(await validate(okAdj)).toHaveLength(0);
    expect(okAdj.description).toBe('Multa justa');

    const whitespaceRev = plainToInstance(ReverseLedgerEntryRequestDto, {
      reason: '      ',
    });
    expect(await validate(whitespaceRev)).toHaveLength(1);

    const badPayroll = plainToInstance(BillPayrollRoundRequestDto, {
      roundNumber: 0,
    });
    expect(await validate(badPayroll)).toHaveLength(1);

    const payrollWithDivision = plainToInstance(BillPayrollRoundRequestDto, {
      roundNumber: 62,
      divisionCompetitionId: '  div-serie-a  ',
    });
    expect(await validate(payrollWithDivision)).toHaveLength(0);
    expect(payrollWithDivision.divisionCompetitionId).toBe('div-serie-a');

    // A15-08: ?roundNumber= vazio normaliza para undefined (nunca 0!)
    const emptyQuery = plainToInstance(GetClubFinanceLedgerQueryDto, {
      roundNumber: '',
      limit: '   ',
      cursorSequence: '',
      seasonId: '   ',
    });
    expect(await validate(emptyQuery)).toHaveLength(0);
    expect(emptyQuery.roundNumber).toBeUndefined();
    expect(emptyQuery.limit).toBeUndefined();
    expect(emptyQuery.cursorSequence).toBeUndefined();
    expect(emptyQuery.seasonId).toBeUndefined();

    const csvQuery = plainToInstance(ExportClubFinanceLedgerCsvQueryDto, {
      roundNumber: '0',
      direction: 'credit',
    });
    expect(await validate(csvQuery)).toHaveLength(0);
    expect(csvQuery.roundNumber).toBe(0);

    const badQuery = plainToInstance(GetClubFinanceLedgerQueryDto, {
      limit: 201,
      direction: 'invalid',
    });
    expect((await validate(badQuery)).length).toBeGreaterThanOrEqual(2);
  });

  it('FIN-AUT-01, PLT-TEN-02 & A15-08: FederationFinancesController aplica @Throttle em todas as 7 rotas, protege leitura/escrita e delega inclusive divisionCompetitionId e export.csv', async () => {
    const allMethods = [
      'getOverview',
      'getClubLedger',
      'exportClubLedgerCsv',
      'postAdminAdjustment',
      'reverseEntry',
      'billPayrollRound',
      'reconcileClubAccount',
    ] as const;

    for (const methodName of allMethods) {
      const descriptor = Object.getOwnPropertyDescriptor(
        FederationFinancesController.prototype,
        methodName,
      );
      const metadataKeys = Reflect.getMetadataKeys(descriptor!.value as object);
      expect(
        metadataKeys.some(
          (key) => typeof key === 'string' && key.includes('THROTTLER:LIMIT'),
        ),
      ).toBe(true);
    }

    const readMethods = [
      'getOverview',
      'getClubLedger',
      'exportClubLedgerCsv',
    ] as const;
    for (const methodName of readMethods) {
      const descriptor = Object.getOwnPropertyDescriptor(
        FederationFinancesController.prototype,
        methodName,
      );
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        descriptor!.value as object,
      ) as unknown[];
      expect(guards).toContain(FederationRoleGuard);
    }

    const writeMethods = [
      'postAdminAdjustment',
      'reverseEntry',
      'billPayrollRound',
      'reconcileClubAccount',
    ] as const;

    for (const methodName of writeMethods) {
      const descriptor = Object.getOwnPropertyDescriptor(
        FederationFinancesController.prototype,
        methodName,
      );
      const roles = Reflect.getMetadata(
        FEDERATION_ROLES_KEY,
        descriptor!.value as object,
      ) as FederationMemberRole[];
      expect(roles).toEqual([
        FederationMemberRole.OWNER,
        FederationMemberRole.ADMIN,
      ]);
    }

    const overviewExecute = jest.fn().mockResolvedValue({ ok: 'overview' });
    const clubLedgerExecute = jest.fn().mockResolvedValue({ ok: 'ledger' });
    const exportCsvExecute = jest.fn().mockResolvedValue({
      filename: 'extrato-juv-t1.csv',
      csvContent: '\uFEFFSequencia;\r\n',
      rowsCount: 0,
      truncated: false,
    });
    const postAdjExecute = jest.fn().mockResolvedValue({ ok: 'adj' });
    const reverseExecute = jest.fn().mockResolvedValue({ ok: 'rev' });
    const payrollExecute = jest.fn().mockResolvedValue({ ok: 'payroll' });
    const reconcileExecute = jest.fn().mockResolvedValue({ ok: 'reconcile' });
    const controller = new FederationFinancesController(
      {
        execute: overviewExecute,
      } as unknown as GetFederationFinancesOverviewUseCase,
      { execute: clubLedgerExecute } as unknown as GetClubFinanceLedgerUseCase,
      {
        execute: exportCsvExecute,
      } as unknown as ExportClubFinanceLedgerCsvUseCase,
      { execute: postAdjExecute } as unknown as PostAdminAdjustmentUseCase,
      { execute: reverseExecute } as unknown as ReverseLedgerEntryUseCase,
      { execute: payrollExecute } as unknown as BillPayrollRoundUseCase,
      { execute: reconcileExecute } as unknown as ReconcileClubAccountUseCase,
    );

    const access = {
      federationId: 'fed-1',
      memberId: 'm-1',
      userId: 'u-1',
      role: FederationMemberRole.OWNER,
      memberStatus: 'bound' as const,
      clubId: 'club-1',
    };
    const user = {
      id: 'u-1',
      email: 'a@b.com',
      name: 'Owner',
      username: 'owner',
      role: 'USER' as const,
      sessionId: 'sess-1',
    };

    await controller.getOverview(access, user, { seasonId: 'season-1' });
    expect(overviewExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        viewerUserId: 'u-1',
        seasonId: 'season-1',
      }),
    );

    await controller.getClubLedger(access, user, 'club-1', { limit: 25 });
    expect(clubLedgerExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        clubId: 'club-1',
        limit: 25,
      }),
    );

    const setHeader = jest.fn();
    const csvOut = await controller.exportClubLedgerCsv(
      access,
      user,
      'club-1',
      { seasonId: 'season-1', direction: 'credit' },
      { setHeader } as unknown as Response,
    );
    expect(csvOut).toBe('\uFEFFSequencia;\r\n');
    expect(setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'text/csv; charset=utf-8',
    );
    expect(setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="extrato-juv-t1.csv"',
    );
    expect(setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(setHeader).not.toHaveBeenCalledWith('X-Export-Truncated', 'true');

    // Quando o CSV excede o teto de linhas, sinaliza X-Export-Truncated: true
    exportCsvExecute.mockResolvedValueOnce({
      filename: 'extrato-juv-t1.csv',
      csvContent: '\uFEFFSequencia;\r\n',
      rowsCount: 10_000,
      truncated: true,
    });
    const setHeaderTrunc = jest.fn();
    await controller.exportClubLedgerCsv(access, user, 'club-1', {}, {
      setHeader: setHeaderTrunc,
    } as unknown as Response);
    expect(setHeaderTrunc).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(setHeaderTrunc).toHaveBeenCalledWith('X-Export-Truncated', 'true');
    expect(exportCsvExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        clubId: 'club-1',
        seasonId: 'season-1',
        direction: 'credit',
      }),
    );

    // Sem Idempotency-Key -> erro tipado
    await expect(
      controller.postAdminAdjustment(
        access,
        user,
        'club-1',
        {
          direction: 'credit',
          category: 'admin_adjustment',
          amount: 100,
          description: 'Teste sem chave',
        },
        undefined,
        '127.0.0.1',
      ),
    ).rejects.toBeInstanceOf(InvalidFinanceOperationError);

    // Header em branco faz fallback para body.idempotencyKey
    await controller.postAdminAdjustment(
      access,
      user,
      'club-1',
      {
        direction: 'credit',
        category: 'admin_adjustment',
        amount: 100,
        description: 'Teste com chave no body',
        idempotencyKey: 'idem-body-001',
      },
      '   ',
      '127.0.0.1',
    );
    expect(postAdjExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        clubId: 'club-1',
        idempotencyKey: 'idem-body-001',
      }),
    );

    await controller.reverseEntry(
      access,
      user,
      'club-1',
      'entry-1',
      { reason: 'Erro operacional' },
      'rev-hdr-001',
      '127.0.0.1',
    );
    expect(reverseExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        clubId: 'club-1',
        entryId: 'entry-1',
        idempotencyKey: 'rev-hdr-001',
      }),
    );

    await controller.billPayrollRound(
      access,
      user,
      {
        roundNumber: 2,
        clubId: 'club-1',
        divisionCompetitionId: 'div-serie-a',
      },
      'pay-hdr-001',
      '127.0.0.1',
    );
    expect(payrollExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        roundNumber: 2,
        clubId: 'club-1',
        divisionCompetitionId: 'div-serie-a',
        clientIdempotencyKey: 'pay-hdr-001',
      }),
    );

    await controller.reconcileClubAccount(
      access,
      user,
      'club-1',
      { repair: true },
      '127.0.0.1',
    );
    expect(reconcileExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        clubId: 'club-1',
        repair: true,
      }),
    );
  });

  it('FinanceModule: resolve grafo completo de DI sem banco real', async () => {
    const envConfigStub: EnvConfig = {
      getAppPort: jest.fn(),
      getNodeEnv: jest.fn().mockReturnValue('test'),
      getDatabaseUrl: jest.fn().mockReturnValue('postgresql://test'),
      getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
      getAccessTokenExpiresInMs: jest.fn().mockReturnValue(900_000),
      getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
      getWebUrl: jest.fn().mockReturnValue('http://localhost:3000'),
      getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
      getRedisUrl: jest.fn().mockReturnValue(null),
      getCookieSameSite: jest.fn().mockReturnValue('lax'),
      getCookieDomain: jest.fn().mockReturnValue(undefined),
      getCorsOrigins: jest.fn().mockReturnValue(['http://localhost:3000']),
      getTrustProxy: jest.fn().mockReturnValue(0),
    };

    @Global()
    @Module({
      providers: [{ provide: EnvConfig, useValue: envConfigStub }],
      exports: [EnvConfig],
    })
    class TestFinanceEnvModule {}

    const prismaStub = { $connect: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      imports: [
        TestFinanceEnvModule,
        SharedKernelModule,
        AuditModule,
        OutboxModule,
        FinanceModule,
      ],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .overrideGuard(FederationRoleGuard)
      .useValue({ canActivate: () => true })
      .compile();

    expect(moduleRef.get(FederationFinancesController)).toBeDefined();
    expect(moduleRef.get(InitializeClubFinancialAccountsUseCase)).toBeDefined();
    expect(moduleRef.get(ExportClubFinanceLedgerCsvUseCase)).toBeDefined();
    expect(moduleRef.get(BillPayrollRoundUseCase)).toBeDefined();
    expect(moduleRef.get(ReconcileClubAccountUseCase)).toBeDefined();
    await moduleRef.close();
  });
});
