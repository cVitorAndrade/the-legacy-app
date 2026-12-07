import { Injectable } from '@nestjs/common';
import { FederationInvite } from 'src/modules/federation/domain/entities/federation-invite.entity';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationMapper } from '../mappers/prisma-federation.mapper';

@Injectable()
export class PrismaFederationInviteRepository
  implements FederationInviteRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async create(invite: FederationInvite): Promise<void> {
    await this.prismaService.federationInvite.create({
      data: PrismaFederationMapper.toInvitePersistence(invite),
    });
  }

  async findByCode(code: string): Promise<FederationInvite | null> {
    const raw = await this.prismaService.federationInvite.findUnique({
      where: { code: code.trim().toUpperCase() },
    });

    if (!raw) return null;
    return PrismaFederationMapper.toInviteDomain(raw);
  }
}
