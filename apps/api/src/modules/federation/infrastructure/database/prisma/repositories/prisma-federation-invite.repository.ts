import { Injectable } from '@nestjs/common';
import { FederationInviteConflictError } from 'src/modules/federation/application/errors/federation-invite-conflict.error';
import { InviteAlreadyRedeemedError } from 'src/modules/federation/application/errors/federation-invite.errors';
import { FederationInviteRedemption } from 'src/modules/federation/domain/entities/federation-invite-redemption.entity';
import { FederationInvite } from 'src/modules/federation/domain/entities/federation-invite.entity';
import {
  FederationInviteRepository,
  FederationInviteWithDetails,
  IncrementInviteUsageInput,
  RevokeInviteWithVersionInput,
} from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationMapper } from '../mappers/prisma-federation.mapper';

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

const INVITE_DETAILS_INCLUDE = {
  createdBy: {
    select: { name: true },
  },
  revokedBy: {
    select: { name: true },
  },
  redemptions: {
    include: {
      user: {
        select: { name: true, username: true },
      },
    },
    orderBy: [{ redeemedAt: 'desc' as const }, { id: 'asc' as const }],
  },
};

@Injectable()
export class PrismaFederationInviteRepository
  implements FederationInviteRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async create(invite: FederationInvite): Promise<void> {
    try {
      await this.prismaService.federationInvite.create({
        data: PrismaFederationMapper.toInvitePersistence(invite),
      });
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new FederationInviteConflictError();
      }
      throw error;
    }
  }

  async findById(
    federationId: string,
    inviteId: string,
  ): Promise<FederationInvite | null> {
    const raw = await this.prismaService.federationInvite.findFirst({
      where: {
        id: inviteId,
        federationId,
      },
    });
    if (!raw) return null;
    return PrismaFederationMapper.toInviteDomain(raw);
  }

  async findByCode(code: string): Promise<FederationInvite | null> {
    const raw = await this.prismaService.federationInvite.findUnique({
      where: { code: code.trim().toUpperCase() },
    });

    if (!raw) return null;
    return PrismaFederationMapper.toInviteDomain(raw);
  }

  async findByCodeWithDetails(
    code: string,
  ): Promise<FederationInviteWithDetails | null> {
    const raw = await this.prismaService.federationInvite.findUnique({
      where: { code: code.trim().toUpperCase() },
      include: INVITE_DETAILS_INCLUDE,
    });

    if (!raw) return null;
    return {
      invite: PrismaFederationMapper.toInviteDomain(raw),
      createdByName: raw.createdBy.name,
      revokedByName: raw.revokedBy?.name ?? null,
      redemptions: raw.redemptions.map((entry) => ({
        redemption: PrismaFederationMapper.toInviteRedemptionDomain(entry),
        userName: entry.user.name,
        username: entry.user.username,
      })),
    };
  }

  async listByFederationWithDetails(
    federationId: string,
  ): Promise<FederationInviteWithDetails[]> {
    const rows = await this.prismaService.federationInvite.findMany({
      where: { federationId },
      include: INVITE_DETAILS_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });

    return rows.map((raw) => ({
      invite: PrismaFederationMapper.toInviteDomain(raw),
      createdByName: raw.createdBy.name,
      revokedByName: raw.revokedBy?.name ?? null,
      redemptions: raw.redemptions.map((entry) => ({
        redemption: PrismaFederationMapper.toInviteRedemptionDomain(entry),
        userName: entry.user.name,
        username: entry.user.username,
      })),
    }));
  }

  async findActiveClubLockedByClubId(
    federationId: string,
    clubId: string,
    now: Date,
  ): Promise<FederationInvite | null> {
    const raw = await this.prismaService.federationInvite.findFirst({
      where: {
        federationId,
        kind: 'club_locked',
        targetClubId: clubId,
        revokedAt: null,
        usedCount: { lt: 1 },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
    });
    if (!raw) return null;
    return PrismaFederationMapper.toInviteDomain(raw);
  }

  async revokeExpiredClubLockedByClubId(
    federationId: string,
    clubId: string,
    now: Date,
  ): Promise<number> {
    // Regra: FED-INV-01 — libera o índice único parcial quando um convite club_locked expirou naturalmente sem revogação
    const result = await this.prismaService.federationInvite.updateMany({
      where: {
        federationId,
        kind: 'club_locked',
        targetClubId: clubId,
        revokedAt: null,
        usedCount: { lt: 1 },
        expiresAt: { lte: now },
      },
      data: {
        revokedAt: now,
        version: { increment: 1 },
        updatedAt: now,
      },
    });
    return result.count;
  }

  async revokeWithVersion(
    input: RevokeInviteWithVersionInput,
  ): Promise<boolean> {
    // Regra: FED-INV-04, FED-INV-05 — atualização otimista com version + tenant isolation
    const result = await this.prismaService.federationInvite.updateMany({
      where: {
        id: input.inviteId,
        federationId: input.federationId,
        version: input.expectedVersion,
        revokedAt: null,
      },
      data: {
        revokedAt: input.revokedAt,
        revokedByUserId: input.revokedByUserId,
        version: { increment: 1 },
        updatedAt: input.revokedAt,
      },
    });

    return result.count === 1;
  }

  async incrementUsedCountAtomically(
    input: IncrementInviteUsageInput,
  ): Promise<boolean> {
    // Regra: FED-INV-02, FED-INV-05 — incremento condicional atômico sem version no WHERE para permitir resgates simultâneos em convites multi-uso/ilimitados
    const result = await this.prismaService.federationInvite.updateMany({
      where: {
        id: input.inviteId,
        federationId: input.federationId,
        revokedAt: null,
        ...(input.maxUses !== null ? { usedCount: { lt: input.maxUses } } : {}),
        OR: [{ expiresAt: null }, { expiresAt: { gt: input.now } }],
      },
      data: {
        usedCount: { increment: 1 },
        version: { increment: 1 },
        updatedAt: input.now,
      },
    });

    return result.count === 1;
  }

  async createRedemption(
    redemption: FederationInviteRedemption,
  ): Promise<void> {
    try {
      await this.prismaService.federationInviteRedemption.create({
        data: PrismaFederationMapper.toInviteRedemptionPersistence(redemption),
      });
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new InviteAlreadyRedeemedError();
      }
      throw error;
    }
  }

  async hasUserRedeemedInvite(
    inviteId: string,
    userId: string,
  ): Promise<boolean> {
    const existing =
      await this.prismaService.federationInviteRedemption.findUnique({
        where: {
          inviteId_userId: {
            inviteId,
            userId,
          },
        },
        select: { id: true },
      });

    return existing !== null;
  }
}
