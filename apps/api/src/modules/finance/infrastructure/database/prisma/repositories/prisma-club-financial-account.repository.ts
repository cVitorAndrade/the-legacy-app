import { Injectable } from '@nestjs/common';
import { AccountVersionConflictError } from 'src/modules/finance/application/errors/finance.errors';
import { ClubFinancialAccount } from 'src/modules/finance/domain/entities/club-financial-account.entity';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFinanceMapper } from '../mappers/prisma-finance.mapper';

@Injectable()
export class PrismaClubFinancialAccountRepository
  implements ClubFinancialAccountRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async createMany(accounts: ClubFinancialAccount[]): Promise<void> {
    if (accounts.length === 0) return;

    await this.prismaService.clubFinancialAccount.createMany({
      data: accounts.map((account) =>
        PrismaFinanceMapper.accountToPersistence(account),
      ),
      skipDuplicates: true,
    });
  }

  async findByClubId(
    federationId: string,
    clubId: string,
  ): Promise<ClubFinancialAccount | null> {
    const raw = await this.prismaService.clubFinancialAccount.findFirst({
      where: {
        federationId,
        clubId,
      },
    });
    return raw ? PrismaFinanceMapper.accountToDomain(raw) : null;
  }

  async findManyByFederation(
    federationId: string,
  ): Promise<ClubFinancialAccount[]> {
    const rows = await this.prismaService.clubFinancialAccount.findMany({
      where: { federationId },
      orderBy: { clubId: 'asc' },
    });
    return rows.map((row) => PrismaFinanceMapper.accountToDomain(row));
  }

  async findManyByClubIds(
    federationId: string,
    clubIds: string[],
  ): Promise<ClubFinancialAccount[]> {
    if (clubIds.length === 0) return [];
    const rows = await this.prismaService.clubFinancialAccount.findMany({
      where: {
        federationId,
        clubId: { in: clubIds },
      },
      orderBy: { clubId: 'asc' },
    });
    return rows.map((row) => PrismaFinanceMapper.accountToDomain(row));
  }

  // Regra: PLT-TEN-01, A02-01 — consulta em lote de contas vivas sempre escopada por (federationId, clubId)
  async findManyByFederationClubPairs(
    pairs: ReadonlyArray<{ federationId: string; clubId: string }>,
  ): Promise<ClubFinancialAccount[]> {
    if (pairs.length === 0) return [];
    const deduped = Array.from(
      new Map(
        pairs.map((pair) => [`${pair.federationId}:${pair.clubId}`, pair]),
      ).values(),
    );
    const rows = await this.prismaService.clubFinancialAccount.findMany({
      where: {
        OR: deduped.map((pair) => ({
          federationId: pair.federationId,
          clubId: pair.clubId,
        })),
      },
      orderBy: [{ federationId: 'asc' }, { clubId: 'asc' }],
    });
    return rows.map((row) => PrismaFinanceMapper.accountToDomain(row));
  }

  async lockAccountsForUpdate(
    federationId: string,
    clubIds: string[],
  ): Promise<ClubFinancialAccount[]> {
    if (clubIds.length === 0) return [];

    // Regra: consistencia-e-concorrencia.md — ordenação determinística por codepoint anti-deadlock + lock pessimista
    const sortedClubIds = Array.from(new Set(clubIds)).sort((a, b) =>
      a < b ? -1 : a > b ? 1 : 0,
    );

    await this.prismaService.$queryRaw`
      SELECT id
      FROM club_financial_accounts
      WHERE "federationId" = ${federationId}
        AND "clubId" = ANY(${sortedClubIds}::text[])
      ORDER BY "clubId" ASC
      FOR UPDATE
    `;

    return this.findManyByClubIds(federationId, sortedClubIds);
  }

  async save(account: ClubFinancialAccount): Promise<ClubFinancialAccount> {
    // Regra: consistencia-e-concorrencia.md / A15-12 — guarda otimista de versão + isolamento por tenant.
    // Usa `persistedVersion` quando múltiplos `applyDelta` acumularam em memória na mesma unidade de trabalho.
    const expectedVersion =
      account.persistedVersion < account.version
        ? account.persistedVersion
        : account.version - 1;

    const result = await this.prismaService.clubFinancialAccount.updateMany({
      where: {
        id: account.id,
        federationId: account.federationId,
        version: expectedVersion,
      },
      data: {
        accountingBalance: account.accountingBalance,
        availableBalance: account.availableBalance,
        escrowReserved: account.escrowReserved,
        lastSequence: account.lastSequence,
        currentRoundNumber: account.currentRoundNumber,
        version: account.version,
        updatedAt: account.updatedAt,
      },
    });
    if (result.count === 0) {
      throw new AccountVersionConflictError(account.clubId);
    }
    return account.markPersisted();
  }
}
