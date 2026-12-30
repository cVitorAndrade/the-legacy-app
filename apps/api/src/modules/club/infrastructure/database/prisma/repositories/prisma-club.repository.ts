import { Injectable } from '@nestjs/common';
import { Club } from 'src/modules/club/domain/entities/club.entity';
import { SeasonClub } from 'src/modules/club/domain/entities/season-club.entity';
import {
  ClubRepository,
  SeasonClubWithClub,
  UpdateClubEconomyStateInput,
} from 'src/modules/club/domain/repositories/club.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaClubMapper } from '../mappers/prisma-club.mapper';

@Injectable()
export class PrismaClubRepository implements ClubRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async createMany(clubs: Club[]): Promise<void> {
    if (clubs.length === 0) return;

    await this.prismaService.club.createMany({
      data: clubs.map((club) => PrismaClubMapper.toPersistence(club)),
    });
  }

  async createManySeasonClubs(seasonClubs: SeasonClub[]): Promise<void> {
    if (seasonClubs.length === 0) return;

    await this.prismaService.seasonClub.createMany({
      data: seasonClubs.map((seasonClub) =>
        PrismaClubMapper.toSeasonClubPersistence(seasonClub),
      ),
    });
  }

  async findById(federationId: string, clubId: string): Promise<Club | null> {
    const raw = await this.prismaService.club.findFirst({
      where: {
        id: clubId,
        federationId,
      },
    });
    if (!raw) return null;
    return PrismaClubMapper.toDomain(raw);
  }

  async updateEconomyState(
    input: UpdateClubEconomyStateInput,
  ): Promise<Club | null> {
    // Regra: FED-MEM-03, FED-MEM-07 — atualização otimista por version + tenant isolation
    const result = await this.prismaService.club.updateMany({
      where: {
        id: input.clubId,
        federationId: input.federationId,
        ...(input.expectedVersion !== undefined
          ? { version: input.expectedVersion }
          : {}),
      },
      data: {
        isEconomyFrozen: input.isEconomyFrozen,
        version: { increment: 1 },
        updatedAt: input.updatedAt,
      },
    });

    if (result.count === 0) {
      return null;
    }

    return this.findById(input.federationId, input.clubId);
  }

  async findManyBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<SeasonClubWithClub[]> {
    const rows = await this.prismaService.seasonClub.findMany({
      where: {
        federationId,
        seasonId,
      },
      include: {
        club: true,
      },
      orderBy: [{ club: { name: 'asc' } }],
    });

    return rows.map((row) => ({
      club: PrismaClubMapper.toDomain(row.club),
      seasonClub: PrismaClubMapper.toSeasonClubDomain(row),
    }));
  }

  async findByIds(federationIds: string[], ids: string[]): Promise<Club[]> {
    if (federationIds.length === 0 || ids.length === 0) return [];

    const rows = await this.prismaService.club.findMany({
      where: {
        federationId: { in: federationIds },
        id: { in: ids },
      },
    });

    return rows.map((row) => PrismaClubMapper.toDomain(row));
  }

  async findSeasonClubsByClubIds(
    federationIds: string[],
    seasonIds: string[],
    clubIds: string[],
  ): Promise<SeasonClub[]> {
    if (
      federationIds.length === 0 ||
      seasonIds.length === 0 ||
      clubIds.length === 0
    ) {
      return [];
    }

    const rows = await this.prismaService.seasonClub.findMany({
      where: {
        federationId: { in: federationIds },
        seasonId: { in: seasonIds },
        clubId: { in: clubIds },
      },
      include: {
        season: {
          select: {
            number: true,
            status: true,
          },
        },
      },
      orderBy: [{ season: { number: 'desc' } }, { id: 'asc' }],
    });

    // Regra: CMP-TEM-01 (A16-06) — ordenação determinística priorizando temporada active -> draft -> maior number
    const statusPriority = (status: string | undefined): number => {
      if (status === 'active') return 0;
      if (status === 'draft') return 1;
      return 2;
    };

    const sorted = [...rows].sort((a, b) => {
      const statusDiff =
        statusPriority(a.season?.status) - statusPriority(b.season?.status);
      if (statusDiff !== 0) return statusDiff;
      const numDiff = (b.season?.number ?? 0) - (a.season?.number ?? 0);
      if (numDiff !== 0) return numDiff;
      return a.id.localeCompare(b.id);
    });

    return sorted.map((row) => PrismaClubMapper.toSeasonClubDomain(row));
  }

  async countBySeasonIds(
    federationIds: string[],
    seasonIds: string[],
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (federationIds.length === 0 || seasonIds.length === 0) return map;

    const groups = await this.prismaService.seasonClub.groupBy({
      by: ['seasonId'],
      where: {
        federationId: { in: federationIds },
        seasonId: { in: seasonIds },
      },
      _count: { _all: true },
    });

    for (const group of groups) {
      map.set(group.seasonId, group._count._all);
    }

    return map;
  }
}
