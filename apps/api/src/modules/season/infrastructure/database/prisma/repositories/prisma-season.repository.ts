import { Injectable } from '@nestjs/common';
import { Prisma, Season as PrismaSeason } from '@repo/database';
import { SeasonConflictError } from 'src/modules/season/application/errors/season-conflict.error';
import { Season } from 'src/modules/season/domain/entities/season.entity';
import {
  SeasonRepository,
  UpdateSeasonConfigsInput,
} from 'src/modules/season/domain/repositories/season.repository';
import { DomainError } from 'src/shared/domain/errors/domain.error';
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

  // Regra: PLT-TEN-01, A11-05 — atualização atômica dos JSONBs canônicos da temporada escopada por federationId
  async updateConfigs(input: UpdateSeasonConfigsInput): Promise<void> {
    const result = await this.prismaService.season.updateMany({
      where: {
        id: input.id,
        federationId: input.federationId,
      },
      data: {
        setupConfig: input.setupConfig as Prisma.InputJsonValue,
        financesConfig: input.financesConfig as Prisma.InputJsonValue,
        operationsConfig: input.operationsConfig as Prisma.InputJsonValue,
        draftConfig: input.draftConfig as Prisma.InputJsonValue,
        manifestSnapshot:
          input.manifestSnapshot === null
            ? Prisma.DbNull
            : (input.manifestSnapshot as Prisma.InputJsonValue),
        manifestFingerprint: input.manifestFingerprint,
        updatedAt: input.updatedAt,
      },
    });

    if (result.count !== 1) {
      throw new DomainError(
        'Temporada não encontrada nesta federação para atualização de configurações.',
        { code: 'INVALID_SEASON' },
      );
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

  // Regra: CMP-TEM-01 / T05-07 / A02-10 — seleção otimizada com DISTINCT ON no SQL priorizando active -> draft -> maior number
  async findLatestByFederationIds(
    federationIds: string[],
  ): Promise<Map<string, Season>> {
    const map = new Map<string, Season>();
    if (federationIds.length === 0) {
      return map;
    }

    const uniqueFederationIds = Array.from(new Set(federationIds));
    const rows = await this.prismaService.$queryRaw<PrismaSeason[]>`
      SELECT DISTINCT ON ("federationId")
        "id",
        "federationId",
        "number",
        "name",
        "status",
        "launchMode",
        "rulesVersion",
        "setupConfig",
        "financesConfig",
        "operationsConfig",
        "draftConfig",
        "manifestSnapshot",
        "manifestFingerprint",
        "createdAt",
        "updatedAt"
      FROM "seasons"
      WHERE "federationId" = ANY(${uniqueFederationIds}::text[])
      ORDER BY
        "federationId" ASC,
        CASE "status" WHEN 'active' THEN 0 WHEN 'draft' THEN 1 ELSE 2 END ASC,
        "number" DESC,
        "id" ASC
    `;

    for (const row of rows) {
      const normalized: PrismaSeason = {
        ...row,
        createdAt:
          row.createdAt instanceof Date
            ? row.createdAt
            : new Date(row.createdAt),
        updatedAt:
          row.updatedAt instanceof Date
            ? row.updatedAt
            : new Date(row.updatedAt),
      };
      map.set(normalized.federationId, PrismaSeasonMapper.toDomain(normalized));
    }

    return map;
  }
}
