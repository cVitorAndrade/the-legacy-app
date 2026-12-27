import { Injectable } from '@nestjs/common';
import { SeasonConflictError } from 'src/modules/season/application/errors/season-conflict.error';
import { Season } from 'src/modules/season/domain/entities/season.entity';
import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';
import { selectActiveOrDraftSeason } from 'src/shared/domain/federation/federation-visibility.policy';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaSeasonMapper } from '../mappers/prisma-season.mapper';

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

@Injectable()
export class PrismaSeasonRepository implements SeasonRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async create(season: Season): Promise<void> {
    try {
      await this.prismaService.season.create({
        data: PrismaSeasonMapper.toPersistence(season),
      });
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new SeasonConflictError();
      }
      throw error;
    }
  }

  // Regra: CMP-TEM-01 / T05-07 — prioriza temporada active antes de draft quando há T1 ativa e T2 em rascunho
  async findLatestByFederation(federationId: string): Promise<Season | null> {
    const rows = await this.prismaService.season.findMany({
      where: { federationId },
      orderBy: { number: 'desc' },
    });

    const selected = selectActiveOrDraftSeason(rows);
    if (!selected) {
      return null;
    }

    return PrismaSeasonMapper.toDomain(selected);
  }

  async findManyByFederation(federationId: string): Promise<Season[]> {
    const rows = await this.prismaService.season.findMany({
      where: { federationId },
      orderBy: { number: 'desc' },
    });
    return rows.map((row) => PrismaSeasonMapper.toDomain(row));
  }

  // Regra: CMP-TEM-01 / T05-07 — seleção por federação priorizando status='active' antes de 'draft'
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

    const grouped = new Map<string, typeof rows>();
    for (const row of rows) {
      const list = grouped.get(row.federationId);
      if (list) {
        list.push(row);
      } else {
        grouped.set(row.federationId, [row]);
      }
    }

    for (const [fedId, fedRows] of grouped.entries()) {
      const selected = selectActiveOrDraftSeason(fedRows);
      if (selected) {
        map.set(fedId, PrismaSeasonMapper.toDomain(selected));
      }
    }

    return map;
  }
}
