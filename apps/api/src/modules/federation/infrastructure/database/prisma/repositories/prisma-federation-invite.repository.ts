import { Injectable } from '@nestjs/common';
import { FederationInviteConflictError } from 'src/modules/federation/application/errors/federation-invite-conflict.error';
import { FederationInvite } from 'src/modules/federation/domain/entities/federation-invite.entity';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationMapper } from '../mappers/prisma-federation.mapper';

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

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

  async findByCode(code: string): Promise<FederationInvite | null> {
    const raw = await this.prismaService.federationInvite.findUnique({
      where: { code: code.trim().toUpperCase() },
    });

    if (!raw) return null;
    return PrismaFederationMapper.toInviteDomain(raw);
  }
}
