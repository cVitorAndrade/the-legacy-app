import { Injectable } from '@nestjs/common';
import {
  FinanceClubManagerBinding,
  FinanceFederationMetaRecord,
  FinanceFederationReadPort,
} from 'src/modules/finance/application/ports/finance-federation-read.port';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  CLUB_ASSIGNMENT_MODES,
  SharedClubAssignmentMode,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';

const VALID_MEMBER_ROLES: ReadonlySet<string> = new Set(
  Object.values(FederationMemberRole),
);

const VALID_ASSIGNMENT_MODES: ReadonlySet<string> = new Set(
  CLUB_ASSIGNMENT_MODES,
);

function parseMemberRole(rawRole: string): FederationMemberRole {
  if (VALID_MEMBER_ROLES.has(rawRole)) {
    return rawRole as FederationMemberRole;
  }
  throw new DomainError(
    `Papel de membro persistido inválido em federation_members: "${rawRole}".`,
    { code: 'CORRUPTED_MEMBER_ROLE', kind: 'DOMAIN_RULE' },
  );
}

function parseClubAssignmentMode(rawMode: unknown): SharedClubAssignmentMode {
  if (typeof rawMode === 'string' && VALID_ASSIGNMENT_MODES.has(rawMode)) {
    return rawMode as SharedClubAssignmentMode;
  }
  return 'self_pick';
}

function parseHidePreDrawnRoster(rawPolicy: unknown): boolean {
  if (
    typeof rawPolicy === 'object' &&
    rawPolicy !== null &&
    !Array.isArray(rawPolicy)
  ) {
    return (
      (rawPolicy as Record<string, unknown>)['hidePreDrawnRoster'] === true
    );
  }
  return false;
}

@Injectable()
export class PrismaFinanceFederationReadAdapter
  implements FinanceFederationReadPort
{
  constructor(private readonly prismaService: PrismaService) {}

  async findFederationMeta(
    federationId: string,
  ): Promise<FinanceFederationMetaRecord | null> {
    const raw = await this.prismaService.federation.findUnique({
      where: {
        id: federationId,
      },
      include: {
        owner: {
          select: {
            name: true,
          },
        },
      },
    });
    if (!raw) return null;

    return {
      id: raw.id,
      name: raw.name,
      slug: raw.slug,
      logoUrl: raw.logoUrl,
      currencySymbol: raw.currencySymbol,
      currencyPreset: raw.currencyPreset,
      economyModel: raw.economyModel,
      patchUsed: raw.patchUsed,
      organizerName: raw.owner.name,
      timezone:
        typeof raw.timezone === 'string' && raw.timezone.trim().length > 0
          ? raw.timezone.trim()
          : 'America/Sao_Paulo',
      clubAssignmentMode: parseClubAssignmentMode(raw.clubAssignmentMode),
      hidePreDrawnRoster: parseHidePreDrawnRoster(raw.clubAssignmentPolicy),
    };
  }

  async listClubManagers(
    federationId: string,
  ): Promise<FinanceClubManagerBinding[]> {
    const rows = await this.prismaService.federationMember.findMany({
      where: {
        federationId,
        clubId: { not: null },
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

    return rows
      .filter(
        (row): row is typeof row & { clubId: string } => row.clubId !== null,
      )
      .map((row) => ({
        memberId: row.id,
        clubId: row.clubId,
        userId: row.userId,
        userName: row.user.name,
        username: row.user.username,
        role: parseMemberRole(row.role),
      }));
  }

  async findUserNamesByIds(userIds: string[]): Promise<Map<string, string>> {
    const uniqueIds = Array.from(new Set(userIds));
    if (uniqueIds.length === 0) return new Map();

    const rows = await this.prismaService.user.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, name: true },
    });

    return new Map(rows.map((row) => [row.id, row.name]));
  }
}
