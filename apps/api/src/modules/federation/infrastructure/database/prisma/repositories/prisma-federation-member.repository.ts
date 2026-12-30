import { Injectable } from '@nestjs/common';
import {
  ClubAlreadyClaimedError,
  FederationJoinNotAllowedError,
  MemberNotFoundError,
  MemberVersionConflictError,
  WaitlistError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import {
  FederationMemberRepository,
  FederationMemberWithUser,
  UpdateFederationMemberOptions,
  UserFederationMembershipRecord,
} from 'src/modules/federation/domain/repositories/federation-member.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationMapper } from '../mappers/prisma-federation.mapper';

function extractUniqueConstraintHint(error: unknown): string {
  if (typeof error !== 'object' || error === null) {
    return '';
  }
  const err = error as {
    code?: unknown;
    message?: unknown;
    meta?: {
      target?: unknown;
      constraint?: unknown;
      driverAdapterError?: {
        cause?: {
          originalMessage?: unknown;
          constraint?: { fields?: unknown };
        };
      };
    };
  };
  if (err.code !== 'P2002') {
    return '';
  }
  const parts: string[] = [];
  if (Array.isArray(err.meta?.target)) {
    parts.push(err.meta.target.map(String).join(','));
  } else if (typeof err.meta?.target === 'string') {
    parts.push(err.meta.target);
  }
  const driverFields = err.meta?.driverAdapterError?.cause?.constraint?.fields;
  if (Array.isArray(driverFields)) {
    parts.push(driverFields.map(String).join(','));
  }
  const originalMsg = err.meta?.driverAdapterError?.cause?.originalMessage;
  if (typeof originalMsg === 'string') {
    parts.push(originalMsg);
  }
  if (typeof err.message === 'string') {
    parts.push(err.message);
  }
  return parts.join(' ').toLowerCase() || 'p2002';
}

@Injectable()
export class PrismaFederationMemberRepository
  implements FederationMemberRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async create(member: FederationMember): Promise<void> {
    try {
      await this.prismaService.federationMember.create({
        data: PrismaFederationMapper.toMemberPersistence(member),
      });
    } catch (error: unknown) {
      const hint = extractUniqueConstraintHint(error);
      if (hint) {
        if (hint.includes('clubid') || hint.includes('club_id')) {
          throw new ClubAlreadyClaimedError();
        }
        if (hint.includes('waitlist')) {
          throw new WaitlistError(
            'WAITLIST_POSITION_CONFLICT',
            'Conflito concorrente na posição da fila de espera. Tente novamente.',
            'CONFLICT',
          );
        }
        throw new FederationJoinNotAllowedError(
          'ALREADY_FEDERATION_MEMBER',
          'Você já é membro desta federação.',
          'CONFLICT',
        );
      }
      throw error;
    }
  }

  async update(
    member: FederationMember,
    options?: UpdateFederationMemberOptions,
  ): Promise<void> {
    const expectedVersion =
      options?.expectedVersion ?? Math.max(1, member.version - 1);

    try {
      // Regra: A12-04 — controle otimista de concorrência em federation_members.version
      const result = await this.prismaService.federationMember.updateMany({
        where: {
          id: member.id,
          federationId: member.federationId,
          version: expectedVersion,
        },
        data: {
          clubId: member.clubId,
          role: member.role,
          status: member.status,
          bindingOrigin: member.bindingOrigin,
          waitlistPosition: member.waitlistPosition,
          version: member.version,
          updatedAt: member.updatedAt,
        },
      });
      if (result.count !== 1) {
        const exists = await this.prismaService.federationMember.findFirst({
          where: {
            id: member.id,
            federationId: member.federationId,
          },
          select: { id: true },
        });
        if (exists) {
          throw new MemberVersionConflictError();
        }
        throw new MemberNotFoundError();
      }
    } catch (error: unknown) {
      const hint = extractUniqueConstraintHint(error);
      if (hint) {
        if (hint.includes('clubid') || hint.includes('club_id')) {
          throw new ClubAlreadyClaimedError();
        }
        if (hint.includes('waitlist')) {
          throw new WaitlistError(
            'WAITLIST_POSITION_CONFLICT',
            'Conflito concorrente na posição da fila de espera. Tente novamente.',
            'CONFLICT',
          );
        }
      }
      throw error;
    }
  }

  async findById(
    federationId: string,
    memberId: string,
  ): Promise<FederationMember | null> {
    const raw = await this.prismaService.federationMember.findFirst({
      where: {
        id: memberId,
        federationId,
      },
    });
    if (!raw) return null;
    return PrismaFederationMapper.toMemberDomain(raw);
  }

  async findByIdWithUser(
    federationId: string,
    memberId: string,
  ): Promise<FederationMemberWithUser | null> {
    const raw = await this.prismaService.federationMember.findFirst({
      where: {
        id: memberId,
        federationId,
      },
      include: {
        user: {
          select: {
            name: true,
            username: true,
          },
        },
      },
    });
    if (!raw) return null;
    return {
      member: PrismaFederationMapper.toMemberDomain(raw),
      userName: raw.user.name,
      username: raw.user.username,
    };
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

  async findByClubId(
    federationId: string,
    clubId: string,
  ): Promise<FederationMember | null> {
    const raw = await this.prismaService.federationMember.findUnique({
      where: {
        federationId_clubId: {
          federationId,
          clubId,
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
      orderBy: [{ joinedAt: 'desc' }, { id: 'asc' }],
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
      orderBy: [{ joinedAt: 'asc' }, { id: 'asc' }],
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

  async lockFederationForWaitlist(federationId: string): Promise<void> {
    // Regra: FED-MEM-06 — serializa alterações concorrentes de fila FIFO dentro da transação ativa
    await this.prismaService.$queryRaw`
      SELECT id FROM federations
      WHERE id = ${federationId}
      FOR UPDATE
    `;
  }

  async findMaxWaitlistPosition(federationId: string): Promise<number> {
    const agg = await this.prismaService.federationMember.aggregate({
      where: {
        federationId,
        status: 'waitlist',
        waitlistPosition: { not: null },
      },
      _max: {
        waitlistPosition: true,
      },
    });
    return agg._max.waitlistPosition ?? 0;
  }

  async compactWaitlistPositions(
    federationId: string,
    updatedAt: Date,
  ): Promise<void> {
    const entries = await this.prismaService.federationMember.findMany({
      where: {
        federationId,
        status: 'waitlist',
      },
      orderBy: [
        { waitlistPosition: 'asc' },
        { joinedAt: 'asc' },
        { id: 'asc' },
      ],
      select: { id: true, waitlistPosition: true },
    });

    for (let index = 0; index < entries.length; index += 1) {
      const expectedPosition = index + 1;
      if (entries[index].waitlistPosition !== expectedPosition) {
        await this.prismaService.federationMember.updateMany({
          where: {
            id: entries[index].id,
            federationId,
          },
          data: {
            waitlistPosition: expectedPosition,
            version: { increment: 1 },
            updatedAt,
          },
        });
      }
    }
  }
}
