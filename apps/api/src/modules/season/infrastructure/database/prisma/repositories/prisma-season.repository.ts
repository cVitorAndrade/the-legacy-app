import { Injectable } from '@nestjs/common';
import { Season } from 'src/modules/season/domain/entities/season.entity';
import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaSeasonMapper } from '../mappers/prisma-season.mapper';

@Injectable()
export class PrismaSeasonRepository implements SeasonRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async create(season: Season): Promise<void> {
    await this.prismaService.season.create({
      data: PrismaSeasonMapper.toPersistence(season),
    });
  }

  async findLatestByFederation(federationId: string): Promise<Season | null> {
    const raw = await this.prismaService.season.findFirst({
      where: { federationId },
      orderBy: { number: 'desc' },
    });

    if (!raw) {
      return null;
    }

    return PrismaSeasonMapper.toDomain(raw);
  }

  async findLatestByFederationIds(
    federationIds: string[],
  ): Promise<Map<string, Season>> {
    const map = new Map<string, Season>();
    if (federationIds.length === 0) {
      return map;
    }

    const rows = await this.prismaService.season.findMany({
      where: { federationId: { in: federationIds } },
      orderBy: [{ federationId: 'asc' }, { number: 'desc' }],
    });

    for (const row of rows) {
      if (!map.has(row.federationId)) {
        map.set(row.federationId, PrismaSeasonMapper.toDomain(row));
      }
    }

    return map;
  }
}
