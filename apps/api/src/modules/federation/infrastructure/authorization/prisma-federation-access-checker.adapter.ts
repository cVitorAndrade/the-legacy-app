import { Injectable } from '@nestjs/common';
import {
  FederationAccessChecker,
  FederationAccessContext,
} from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';

const VALID_ROLES = new Set<string>(Object.values(FederationMemberRole));

@Injectable()
export class PrismaFederationAccessChecker implements FederationAccessChecker {
  constructor(private readonly prismaService: PrismaService) {}

  async findMembership(
    userId: string,
    federationId: string,
  ): Promise<FederationAccessContext | null> {
    const raw = await this.prismaService.federationMember.findUnique({
      where: {
        federationId_userId: {
          federationId,
          userId,
        },
      },
      select: {
        id: true,
        federationId: true,
        userId: true,
        role: true,
        clubId: true,
      },
    });

    if (!raw || !VALID_ROLES.has(raw.role)) {
      return null;
    }

    return {
      federationId: raw.federationId,
      memberId: raw.id,
      userId: raw.userId,
      role: raw.role as FederationMemberRole,
      clubId: raw.clubId,
    };
  }
}
