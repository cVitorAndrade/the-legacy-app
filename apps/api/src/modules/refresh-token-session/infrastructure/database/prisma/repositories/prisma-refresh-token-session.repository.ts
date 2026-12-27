import { RefreshTokenSession } from 'src/modules/refresh-token-session/domain/entities/refresh-token-session.entity';
import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaRefreshTokenSessionMapper } from '../mappers/prisma-refresh-token-session.mapper';
import { Injectable } from '@nestjs/common';

@Injectable()
export class PrismaRefreshTokenSessionRepository
  implements RefreshTokenSessionRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async create(refreshTokenSession: RefreshTokenSession): Promise<void> {
    const prismaRefreshTokenSession =
      PrismaRefreshTokenSessionMapper.toPersistence(refreshTokenSession);
    await this.prismaService.refreshTokenSession.create({
      data: prismaRefreshTokenSession,
    });
  }

  async findByTokenHash(
    tokenHash: string,
  ): Promise<RefreshTokenSession | null> {
    const prismaRefreshTokenSession =
      await this.prismaService.refreshTokenSession.findUnique({
        where: { tokenHash },
      });
    if (!prismaRefreshTokenSession) return null;

    return PrismaRefreshTokenSessionMapper.toDomain(prismaRefreshTokenSession);
  }

  async findById(id: string): Promise<RefreshTokenSession | null> {
    const prismaRefreshTokenSession =
      await this.prismaService.refreshTokenSession.findUnique({
        where: { id },
      });
    if (!prismaRefreshTokenSession) return null;

    return PrismaRefreshTokenSessionMapper.toDomain(prismaRefreshTokenSession);
  }

  async save(refreshTokenSession: RefreshTokenSession): Promise<void> {
    const prismaRefreshTokenSession =
      PrismaRefreshTokenSessionMapper.toPersistence(refreshTokenSession);
    await this.prismaService.refreshTokenSession.update({
      data: prismaRefreshTokenSession,
      where: { id: prismaRefreshTokenSession.id },
    });
  }

  async revokeIfActive(id: string, revokedAt: Date): Promise<boolean> {
    const result = await this.prismaService.refreshTokenSession.updateMany({
      where: {
        id,
        revokedAt: null,
      },
      data: {
        revokedAt,
      },
    });

    return result.count === 1;
  }

  async revokeAllByFamilyId(familyId: string, revokedAt: Date): Promise<void> {
    // Regra: IDN-SES-01 — preserva revokedAt forense de sessões já rotacionadas/revogadas
    await this.prismaService.refreshTokenSession.updateMany({
      where: {
        familyId,
        revokedAt: null,
      },
      data: {
        revokedAt,
      },
    });
  }

  async revokeAllByUserId(userId: string, revokedAt: Date): Promise<void> {
    // Regra: IDN-DEL-01 — revoga todas as sessões ativas do usuário sem alterar revogações prévias
    await this.prismaService.refreshTokenSession.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt,
      },
    });
  }
}
