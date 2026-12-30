import { Injectable } from '@nestjs/common';
import { ClubChangeRequestConflictError } from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { ClubChangeRequest } from 'src/modules/federation/domain/entities/club-change-request.entity';
import {
  ClubChangeRequestRepository,
  ClubChangeRequestWithUser,
} from 'src/modules/federation/domain/repositories/club-change-request.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationOnboardingMapper } from '../mappers/prisma-federation-onboarding.mapper';

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

@Injectable()
export class PrismaClubChangeRequestRepository
  implements ClubChangeRequestRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async create(request: ClubChangeRequest): Promise<void> {
    try {
      await this.prismaService.clubChangeRequest.create({
        data: PrismaFederationOnboardingMapper.toChangeRequestPersistence(
          request,
        ),
      });
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new ClubChangeRequestConflictError();
      }
      throw error;
    }
  }

  async update(request: ClubChangeRequest): Promise<boolean> {
    // Regra: FED-MEM-10 — transição condicional atômica a partir de pending
    const result = await this.prismaService.clubChangeRequest.updateMany({
      where: {
        id: request.id,
        federationId: request.federationId,
        status: 'pending',
      },
      data: {
        status: request.status,
        reviewedByUserId: request.reviewedByUserId,
        reviewedAt: request.reviewedAt,
        updatedAt: request.updatedAt,
      },
    });
    return result.count === 1;
  }

  async findById(
    federationId: string,
    requestId: string,
  ): Promise<ClubChangeRequest | null> {
    const raw = await this.prismaService.clubChangeRequest.findFirst({
      where: {
        id: requestId,
        federationId,
      },
    });
    if (!raw) return null;
    return PrismaFederationOnboardingMapper.toChangeRequestDomain(raw);
  }

  async findByIdWithUser(
    federationId: string,
    requestId: string,
  ): Promise<ClubChangeRequestWithUser | null> {
    const raw = await this.prismaService.clubChangeRequest.findFirst({
      where: {
        id: requestId,
        federationId,
      },
      include: {
        member: {
          include: {
            user: { select: { name: true, username: true } },
          },
        },
        reviewedBy: { select: { name: true } },
      },
    });
    if (!raw) return null;
    return {
      request: PrismaFederationOnboardingMapper.toChangeRequestDomain(raw),
      memberName: raw.member.user.name,
      memberUsername: raw.member.user.username,
      reviewedByName: raw.reviewedBy?.name ?? null,
    };
  }

  async findPendingByMember(
    federationId: string,
    seasonId: string,
    memberId: string,
  ): Promise<ClubChangeRequest | null> {
    const raw = await this.prismaService.clubChangeRequest.findFirst({
      where: {
        federationId,
        seasonId,
        memberId,
        status: 'pending',
      },
    });
    if (!raw) return null;
    return PrismaFederationOnboardingMapper.toChangeRequestDomain(raw);
  }

  // Regra: PLT-TEN-01, A02-07 — contagem de trocas/liberações de clube pendentes por federação na temporada ativa
  async countPendingByFederationSeasons(
    pairs: ReadonlyArray<{ federationId: string; seasonId: string }>,
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (pairs.length === 0) return map;

    const groups = await this.prismaService.clubChangeRequest.groupBy({
      by: ['federationId'],
      where: {
        status: 'pending',
        OR: pairs.map((pair) => ({
          federationId: pair.federationId,
          seasonId: pair.seasonId,
        })),
      },
      _count: { _all: true },
    });

    for (const group of groups) {
      map.set(group.federationId, group._count._all);
    }

    return map;
  }

  async listBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<ClubChangeRequestWithUser[]> {
    const rows = await this.prismaService.clubChangeRequest.findMany({
      where: { federationId, seasonId },
      include: {
        member: {
          include: {
            user: { select: { name: true, username: true } },
          },
        },
        reviewedBy: { select: { name: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });

    return rows.map((row) => ({
      request: PrismaFederationOnboardingMapper.toChangeRequestDomain(row),
      memberName: row.member.user.name,
      memberUsername: row.member.user.username,
      reviewedByName: row.reviewedBy?.name ?? null,
    }));
  }

  async cancelPendingByMember(
    federationId: string,
    seasonId: string,
    memberId: string,
    now: Date,
  ): Promise<number> {
    const result = await this.prismaService.clubChangeRequest.updateMany({
      where: {
        federationId,
        seasonId,
        memberId,
        status: 'pending',
      },
      data: {
        status: 'cancelled',
        reviewedByUserId: null,
        reviewedAt: null,
        updatedAt: now,
      },
    });
    return result.count;
  }
}
