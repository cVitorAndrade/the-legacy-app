import { Injectable } from '@nestjs/common';
import { Club } from 'src/modules/club/domain/entities/club.entity';
import { ClubRepository } from 'src/modules/club/domain/repositories/club.repository';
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

  async findManyBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<Club[]> {
    const rows = await this.prismaService.club.findMany({
      where: {
        federationId,
        seasonId,
      },
      orderBy: [{ name: 'asc' }],
    });

    return rows.map((row) => PrismaClubMapper.toDomain(row));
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

  async countBySeasonIds(
    federationIds: string[],
    seasonIds: string[],
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (federationIds.length === 0 || seasonIds.length === 0) return map;

    const groups = await this.prismaService.club.groupBy({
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
