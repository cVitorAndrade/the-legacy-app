import { Injectable } from '@nestjs/common';
import {
  FEDERATION_MEMBER_STATUSES,
  type FederationMemberStatus,
} from '@repo/contracts';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import {
  FederationAccessChecker,
  FederationAccessContext,
} from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';

const VALID_ROLES = new Set<string>(Object.values(FederationMemberRole));
const VALID_MEMBER_STATUSES = new Set<string>(FEDERATION_MEMBER_STATUSES);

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
        status: true,
        clubId: true,
        user: {
          select: {
            status: true,
          },
        },
      },
    });

    // Regra: PLT-TEN-01 / IDN-DEL-01 / T05-09 — fail-closed se conta inativa, papel ou status inválido
    const activeUserStatus: string = UserStatus.ACTIVE;
    if (
      !raw ||
      raw.user.status !== activeUserStatus ||
      !VALID_ROLES.has(raw.role) ||
      !VALID_MEMBER_STATUSES.has(raw.status)
    ) {
      return null;
    }

    return {
      federationId: raw.federationId,
      memberId: raw.id,
      userId: raw.userId,
      role: raw.role as FederationMemberRole,
      memberStatus: raw.status as FederationMemberStatus,
      clubId: raw.clubId,
    };
  }
}
