import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import { DuplicateFederationPlayerError } from 'src/modules/player/application/errors/duplicate-federation-player.error';
import { PlayerNotFoundError } from 'src/modules/player/application/errors/player-not-found.error';
import { Player } from 'src/modules/player/domain/entities/player.entity';
import {
  FindPlayersPageParams,
  PlayerRepository,
  PlayersPageResult,
} from 'src/modules/player/domain/repositories/player.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaPlayerMapper } from '../mappers/prisma-player.mapper';

const CREATE_MANY_CHUNK_SIZE = 500;
const QUERY_IN_CHUNK_SIZE = 500;
const MAX_PLAYERS_PAGE_LIMIT = 200;

function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

@Injectable()
export class PrismaPlayerRepository implements PlayerRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async createMany(players: Player[]): Promise<void> {
    if (players.length === 0) {
      return;
    }

    const rows = players.map((player) =>
      PrismaPlayerMapper.toPersistence(player),
    );

    try {
      for (let i = 0; i < rows.length; i += CREATE_MANY_CHUNK_SIZE) {
        await this.prismaService.player.createMany({
          data: rows.slice(i, i + CREATE_MANY_CHUNK_SIZE),
        });
      }
    } catch (error) {
      // Regra: FED-EXP-01, fonte-unica-de-regras §3 (A03-10) — traduz P2002 de (federationId, optPlayerId) para CONFLICT tipado
      if (isPrismaUniqueViolation(error)) {
        throw new DuplicateFederationPlayerError(players[0].federationId);
      }
      throw error;
    }
  }

  async findById(federationId: string, id: string): Promise<Player | null> {
    const raw = await this.prismaService.player.findFirst({
      where: {
        id,
        federationId,
      },
    });

    if (!raw) {
      return null;
    }

    return PrismaPlayerMapper.toDomain(raw);
  }

  // Regra: FED-EXP-01, PLT-TEN-01 (A03-10) — consulta optPlayerIds já provisionados por federação
  async findByOptPlayerIds(
    federationId: string,
    optPlayerIds: readonly number[],
  ): Promise<Player[]> {
    const uniqueIds = Array.from(new Set(optPlayerIds));
    if (uniqueIds.length === 0) {
      return [];
    }

    const found: Player[] = [];
    for (let i = 0; i < uniqueIds.length; i += QUERY_IN_CHUNK_SIZE) {
      const chunk = uniqueIds.slice(i, i + QUERY_IN_CHUNK_SIZE);
      const rows = await this.prismaService.player.findMany({
        where: {
          federationId,
          optPlayerId: { in: chunk },
        },
        orderBy: [{ optPlayerId: 'asc' }, { id: 'asc' }],
      });
      found.push(...rows.map((row) => PrismaPlayerMapper.toDomain(row)));
    }

    return found;
  }

  async findManyByFederation(federationId: string): Promise<Player[]> {
    const rows = await this.prismaService.player.findMany({
      where: { federationId },
      orderBy: [{ overall: 'desc' }, { name: 'asc' }, { id: 'asc' }],
    });

    return rows.map((row) => PrismaPlayerMapper.toDomain(row));
  }

  // Regra: PLT-TEN-01 (A03-10) — consulta paginada e filtrada com teto de limit imposto pelo servidor
  async findPageByFederation(
    params: FindPlayersPageParams,
  ): Promise<PlayersPageResult> {
    const rawLimit = Number.isFinite(params.limit)
      ? Math.trunc(params.limit)
      : MAX_PLAYERS_PAGE_LIMIT;
    const rawOffset =
      params.offset !== undefined && Number.isFinite(params.offset)
        ? Math.trunc(params.offset)
        : 0;
    const take = Math.max(1, Math.min(MAX_PLAYERS_PAGE_LIMIT, rawLimit));
    const skip = Math.max(0, rawOffset);

    const where: Prisma.PlayerWhereInput = {
      federationId: params.federationId,
      ...(params.position ? { registeredPosition: params.position } : {}),
      ...(params.includeRetired ? {} : { isRetired: false }),
      ...(params.minOverall !== undefined || params.maxOverall !== undefined
        ? {
            overall: {
              ...(params.minOverall !== undefined
                ? { gte: params.minOverall }
                : {}),
              ...(params.maxOverall !== undefined
                ? { lte: params.maxOverall }
                : {}),
            },
          }
        : {}),
      ...(params.search?.trim()
        ? {
            name: {
              contains: params.search.trim(),
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prismaService.player.findMany({
        where,
        orderBy: [{ overall: 'desc' }, { name: 'asc' }, { id: 'asc' }],
        take,
        skip,
      }),
      this.prismaService.player.count({ where }),
    ]);

    return {
      items: rows.map((row) => PrismaPlayerMapper.toDomain(row)),
      total,
    };
  }

  async countByFederation(federationId: string): Promise<number> {
    return this.prismaService.player.count({
      where: { federationId },
    });
  }

  // Regra: PLT-TEN-01, TRN-EVO-03 (A03-10) — atualização escopada estritamente por federationId sem falha silenciosa
  async save(player: Player): Promise<void> {
    const result = await this.prismaService.player.updateMany({
      where: {
        id: player.id,
        federationId: player.federationId,
      },
      data: PrismaPlayerMapper.toUpdateData(player),
    });

    if (result.count === 0) {
      throw new PlayerNotFoundError(player.id);
    }
  }

  async updateMany(players: Player[]): Promise<void> {
    if (players.length === 0) {
      return;
    }

    for (const player of players) {
      await this.save(player);
    }
  }
}
