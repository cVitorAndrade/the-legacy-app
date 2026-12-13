import { Injectable } from '@nestjs/common';
import { ClubManagerTenureConflictError } from 'src/modules/club/application/errors/club-manager-tenure-conflict.error';
import { ClubManagerTenure } from 'src/modules/club/domain/entities/club-manager-tenure.entity';
import {
  CloseClubManagerTenureInput,
  ClubManagerTenureRepository,
} from 'src/modules/club/domain/repositories/club-manager-tenure.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaClubManagerTenureMapper } from '../mappers/prisma-club-manager-tenure.mapper';

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

@Injectable()
export class PrismaClubManagerTenureRepository
  implements ClubManagerTenureRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async create(tenure: ClubManagerTenure): Promise<void> {
    try {
      await this.prismaService.clubManagerTenure.create({
        data: PrismaClubManagerTenureMapper.toPersistence(tenure),
      });
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new ClubManagerTenureConflictError();
      }
      throw error;
    }
  }

  async closeActiveByClub(
    input: CloseClubManagerTenureInput & { clubId: string },
  ): Promise<number> {
    const result = await this.prismaService.clubManagerTenure.updateMany({
      where: {
        federationId: input.federationId,
        clubId: input.clubId,
        endedAt: null,
      },
      data: {
        endedAt: input.endedAt,
        endedSeasonId: input.endedSeasonId,
        endReason: input.endReason,
      },
    });
    return result.count;
  }

  async closeActiveByMember(
    input: CloseClubManagerTenureInput & { memberId: string },
  ): Promise<number> {
    const result = await this.prismaService.clubManagerTenure.updateMany({
      where: {
        federationId: input.federationId,
        memberId: input.memberId,
        endedAt: null,
      },
      data: {
        endedAt: input.endedAt,
        endedSeasonId: input.endedSeasonId,
        endReason: input.endReason,
      },
    });
    return result.count;
  }

  async findActiveByClub(
    federationId: string,
    clubId: string,
  ): Promise<ClubManagerTenure | null> {
    const raw = await this.prismaService.clubManagerTenure.findFirst({
      where: {
        federationId,
        clubId,
        endedAt: null,
      },
    });

    if (!raw) return null;
    return PrismaClubManagerTenureMapper.toDomain(raw);
  }

  async findActiveByMember(
    federationId: string,
    memberId: string,
  ): Promise<ClubManagerTenure | null> {
    const raw = await this.prismaService.clubManagerTenure.findFirst({
      where: {
        federationId,
        memberId,
        endedAt: null,
      },
    });

    if (!raw) return null;
    return PrismaClubManagerTenureMapper.toDomain(raw);
  }

  async findHistoryByClub(
    federationId: string,
    clubId: string,
  ): Promise<ClubManagerTenure[]> {
    const rows = await this.prismaService.clubManagerTenure.findMany({
      where: { federationId, clubId },
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
    });

    return rows.map((row) => PrismaClubManagerTenureMapper.toDomain(row));
  }

  async findHistoryByMember(
    federationId: string,
    memberId: string,
  ): Promise<ClubManagerTenure[]> {
    const rows = await this.prismaService.clubManagerTenure.findMany({
      where: { federationId, memberId },
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
    });

    return rows.map((row) => PrismaClubManagerTenureMapper.toDomain(row));
  }
}
