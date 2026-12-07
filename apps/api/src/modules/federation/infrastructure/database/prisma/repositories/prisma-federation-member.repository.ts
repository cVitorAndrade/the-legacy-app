import { Injectable } from '@nestjs/common';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import {
  FederationMemberRepository,
  FederationMemberWithUser,
  UserFederationMembershipRecord,
} from 'src/modules/federation/domain/repositories/federation-member.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationMapper } from '../mappers/prisma-federation.mapper';

@Injectable()
export class PrismaFederationMemberRepository
  implements FederationMemberRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async create(member: FederationMember): Promise<void> {
    await this.prismaService.federationMember.create({
      data: PrismaFederationMapper.toMemberPersistence(member),
    });
  }

  async findByUserAndFederation(
    userId: string,
    federationId: string,
  ): Promise<FederationMember | null> {
    const raw = await this.prismaService.federationMember.findUnique({
      where: {
        federationId_userId: {
          federationId,
          userId,
        },
      },
    });

    if (!raw) return null;
    return PrismaFederationMapper.toMemberDomain(raw);
  }

  async findManyByUser(
    userId: string,
  ): Promise<UserFederationMembershipRecord[]> {
    const rows = await this.prismaService.federationMember.findMany({
      where: { userId },
      include: {
        federation: {
          include: {
            owner: {
              select: { name: true },
            },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });

    return rows.map((row) => ({
      member: PrismaFederationMapper.toMemberDomain(row),
      federation: PrismaFederationMapper.toFederationDomain(row.federation),
      ownerName: row.federation.owner.name,
    }));
  }

  async findManyByFederation(
    federationId: string,
  ): Promise<FederationMemberWithUser[]> {
    const rows = await this.prismaService.federationMember.findMany({
      where: { federationId },
      include: {
        user: {
          select: {
            name: true,
            username: true,
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });

    return rows.map((row) => ({
      member: PrismaFederationMapper.toMemberDomain(row),
      userName: row.user.name,
      username: row.user.username,
    }));
  }

  async countOccupiedClubsByFederationIds(
    federationIds: string[],
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (federationIds.length === 0) return map;

    const groups = await this.prismaService.federationMember.groupBy({
      by: ['federationId'],
      where: {
        federationId: { in: federationIds },
        clubId: { not: null },
      },
      _count: { _all: true },
    });

    for (const group of groups) {
      map.set(group.federationId, group._count._all);
    }

    return map;
  }
}
