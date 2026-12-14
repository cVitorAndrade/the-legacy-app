import { Injectable } from '@nestjs/common';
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

  async lockAccountsForUpdate(
    federationId: string,
    clubIds: string[],
  ): Promise<ClubFinancialAccount[]> {
    if (clubIds.length === 0) return [];

    // Regra: consistencia-e-concorrencia.md — ordenação determinística anti-deadlock + lock pessimista
    const sortedClubIds = Array.from(new Set(clubIds)).sort((a, b) =>
      a.localeCompare(b),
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
    const updated = await this.prismaService.clubFinancialAccount.update({
      where: {
        id: account.id,
        federationId: account.federationId,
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
    return PrismaFinanceMapper.accountToDomain(updated);
  }
}
