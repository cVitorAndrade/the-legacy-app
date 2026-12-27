import { Injectable } from '@nestjs/common';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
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
        user: {
          select: {
            status: true,
          },
        },
      },
    });

    // Regra: PLT-TEN-01 / IDN-DEL-01 — fail-closed se conta estiver suspensa/excluída ou papel inválido
    const activeUserStatus: string = UserStatus.ACTIVE;
    if (
      !raw ||
      raw.user.status !== activeUserStatus ||
      !VALID_ROLES.has(raw.role)
    ) {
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
