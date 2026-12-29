import { Injectable } from '@nestjs/common';
import { PreferenceRequestConflictError } from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { ClubPreferenceRequest } from 'src/modules/federation/domain/entities/club-preference-request.entity';
import {
  ClubPreferenceRequestRepository,
  ClubPreferenceRequestWithUser,
} from 'src/modules/federation/domain/repositories/club-preference-request.repository';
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
export class PrismaClubPreferenceRequestRepository
  implements ClubPreferenceRequestRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async create(request: ClubPreferenceRequest): Promise<void> {
    try {
      await this.prismaService.clubPreferenceRequest.create({
        data: PrismaFederationOnboardingMapper.toPreferenceRequestPersistence(
          request,
        ),
      });
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new PreferenceRequestConflictError();
      }
      throw error;
    }
  }

  async update(request: ClubPreferenceRequest): Promise<boolean> {
    // Regra: FED-MEM-04 — transição condicional atômica a partir de pending
    const result = await this.prismaService.clubPreferenceRequest.updateMany({
      where: {
        id: request.id,
        federationId: request.federationId,
        status: 'pending',
      },
      data: {
        preferredClubIds: request.preferredClubIds,
        anyAvailableClub: request.anyAvailableClub,
        note: request.note,
        status: request.status,
        assignedClubId: request.assignedClubId,
        resolvedByUserId: request.resolvedByUserId,
        resolvedAt: request.resolvedAt,
        updatedAt: request.updatedAt,
      },
    });
    return result.count === 1;
  }

  async findById(
    federationId: string,
    requestId: string,
  ): Promise<ClubPreferenceRequest | null> {
    const raw = await this.prismaService.clubPreferenceRequest.findFirst({
      where: {
        id: requestId,
        federationId,
      },
    });
    if (!raw) return null;
    return PrismaFederationOnboardingMapper.toPreferenceRequestDomain(raw);
  }

  async findByIdWithUser(
    federationId: string,
    requestId: string,
  ): Promise<ClubPreferenceRequestWithUser | null> {
    const raw = await this.prismaService.clubPreferenceRequest.findFirst({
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
        resolvedBy: { select: { name: true } },
      },
    });
    if (!raw) return null;
    return {
      request: PrismaFederationOnboardingMapper.toPreferenceRequestDomain(raw),
      memberName: raw.member.user.name,
      memberUsername: raw.member.user.username,
      resolvedByName: raw.resolvedBy?.name ?? null,
    };
  }

  async findPendingByMember(
    federationId: string,
    seasonId: string,
    memberId: string,
  ): Promise<ClubPreferenceRequest | null> {
    const raw = await this.prismaService.clubPreferenceRequest.findFirst({
      where: {
        federationId,
        seasonId,
        memberId,
        status: 'pending',
      },
    });
    if (!raw) return null;
    return PrismaFederationOnboardingMapper.toPreferenceRequestDomain(raw);
  }

  async listBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<ClubPreferenceRequestWithUser[]> {
    const rows = await this.prismaService.clubPreferenceRequest.findMany({
      where: { federationId, seasonId },
      include: {
        member: {
          include: {
            user: { select: { name: true, username: true } },
          },
        },
        resolvedBy: { select: { name: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });

    return rows.map((row) => ({
      request: PrismaFederationOnboardingMapper.toPreferenceRequestDomain(row),
      memberName: row.member.user.name,
      memberUsername: row.member.user.username,
      resolvedByName: row.resolvedBy?.name ?? null,
    }));
  }

  async cancelPendingByMember(
    federationId: string,
    seasonId: string,
    memberId: string,
    now: Date,
  ): Promise<number> {
    const result = await this.prismaService.clubPreferenceRequest.updateMany({
      where: {
        federationId,
        seasonId,
        memberId,
        status: 'pending',
      },
      data: {
        status: 'cancelled',
        assignedClubId: null,
        resolvedByUserId: null,
        resolvedAt: null,
        updatedAt: now,
      },
    });
    return result.count;
  }
}
