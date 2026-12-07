import { Injectable } from '@nestjs/common';
import { Player } from 'src/modules/player/domain/entities/player.entity';
import { PlayerRepository } from 'src/modules/player/domain/repositories/player.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaPlayerMapper } from '../mappers/prisma-player.mapper';

const CREATE_MANY_CHUNK_SIZE = 500;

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

    for (let i = 0; i < rows.length; i += CREATE_MANY_CHUNK_SIZE) {
      await this.prismaService.player.createMany({
        data: rows.slice(i, i + CREATE_MANY_CHUNK_SIZE),
      });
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

  async findManyByFederation(federationId: string): Promise<Player[]> {
    const rows = await this.prismaService.player.findMany({
      where: { federationId },
      orderBy: [{ overall: 'desc' }, { name: 'asc' }],
    });

    return rows.map((row) => PrismaPlayerMapper.toDomain(row));
  }

  async countByFederation(federationId: string): Promise<number> {
    return this.prismaService.player.count({
      where: { federationId },
    });
  }
}
