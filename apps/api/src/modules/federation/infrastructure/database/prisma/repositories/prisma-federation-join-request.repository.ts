import { Injectable } from '@nestjs/common';
import { JoinRequestConflictError } from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { FederationJoinRequest } from 'src/modules/federation/domain/entities/federation-join-request.entity';
import {
  FederationJoinRequestRepository,
  FederationJoinRequestWithUser,
  UserPendingJoinRequestRecord,
} from 'src/modules/federation/domain/repositories/federation-join-request.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationMapper } from '../mappers/prisma-federation.mapper';
import { PrismaFederationOnboardingMapper } from '../mappers/prisma-federation-onboarding.mapper';

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

@Injectable()
export class PrismaFederationJoinRequestRepository
  implements FederationJoinRequestRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async create(request: FederationJoinRequest): Promise<void> {
    try {
      await this.prismaService.federationJoinRequest.create({
        data: PrismaFederationOnboardingMapper.toJoinRequestPersistence(
          request,
        ),
      });
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new JoinRequestConflictError();
      }
      throw error;
    }
  }

  async update(request: FederationJoinRequest): Promise<boolean> {
    // Regra: FED-MEM-12 — transição condicional atômica a partir de pending
    const result = await this.prismaService.federationJoinRequest.updateMany({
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
  ): Promise<FederationJoinRequest | null> {
    const raw = await this.prismaService.federationJoinRequest.findFirst({
      where: {
        id: requestId,
        federationId,
      },
    });
    if (!raw) return null;
    return PrismaFederationOnboardingMapper.toJoinRequestDomain(raw);
  }

  async findByIdWithUser(
    federationId: string,
    requestId: string,
  ): Promise<FederationJoinRequestWithUser | null> {
    const raw = await this.prismaService.federationJoinRequest.findFirst({
      where: {
        id: requestId,
        federationId,
      },
      include: {
        user: { select: { name: true, username: true } },
        reviewedBy: { select: { name: true } },
      },
    });
    if (!raw) return null;
    return {
      request: PrismaFederationOnboardingMapper.toJoinRequestDomain(raw),
      userName: raw.user.name,
      username: raw.user.username,
      reviewedByName: raw.reviewedBy?.name ?? null,
    };
  }

  async findPendingByUser(
    federationId: string,
    userId: string,
  ): Promise<FederationJoinRequest | null> {
    const raw = await this.prismaService.federationJoinRequest.findFirst({
      where: {
        federationId,
        userId,
        status: 'pending',
      },
    });
    if (!raw) return null;
    return PrismaFederationOnboardingMapper.toJoinRequestDomain(raw);
  }

  // Regra: FED-MEM-12 (A02-07) — retorna pedidos pendentes do usuário em todas as federações
  async findPendingByUserAcrossFederations(
    userId: string,
  ): Promise<UserPendingJoinRequestRecord[]> {
    const rows = await this.prismaService.federationJoinRequest.findMany({
      where: {
        userId,
        status: 'pending',
      },
      include: {
        federation: {
          include: {
            owner: { select: { name: true } },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });

    return rows.map((row) => ({
      request: PrismaFederationOnboardingMapper.toJoinRequestDomain(row),
      federation: PrismaFederationMapper.toFederationDomain(row.federation),
      ownerName: row.federation.owner.name,
    }));
  }

  // Regra: PLT-TEN-01, A02-07 — contagem de pedidos pendentes por federação para badge de gestão
  async countPendingByFederationIds(
    federationIds: string[],
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (federationIds.length === 0) return map;

    const groups = await this.prismaService.federationJoinRequest.groupBy({
      by: ['federationId'],
      where: {
        federationId: { in: federationIds },
        status: 'pending',
      },
      _count: { _all: true },
    });

    for (const group of groups) {
      map.set(group.federationId, group._count._all);
    }

    return map;
  }

  async listByFederation(
    federationId: string,
  ): Promise<FederationJoinRequestWithUser[]> {
    const rows = await this.prismaService.federationJoinRequest.findMany({
      where: { federationId },
      include: {
        user: { select: { name: true, username: true } },
        reviewedBy: { select: { name: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });

    return rows.map((row) => ({
      request: PrismaFederationOnboardingMapper.toJoinRequestDomain(row),
      userName: row.user.name,
      username: row.user.username,
      reviewedByName: row.reviewedBy?.name ?? null,
    }));
  }
}
