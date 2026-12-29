import {
  Federation as PrismaFederation,
  FederationInvite as PrismaFederationInvite,
  FederationInviteRedemption as PrismaFederationInviteRedemption,
  FederationMember as PrismaFederationMember,
  Prisma,
} from '@repo/database';
import { FederationInviteRedemption } from 'src/modules/federation/domain/entities/federation-invite-redemption.entity';
import { FederationInvite } from 'src/modules/federation/domain/entities/federation-invite.entity';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import {
  CLUB_ASSIGNMENT_MODES,
  CLUB_BINDING_ORIGINS,
  CLUB_DRAW_MODES,
  ClubAssignmentMode,
  ClubAssignmentPolicy,
  ClubBindingOrigin,
  ClubDrawMode,
  FEDERATION_INVITE_KINDS,
  FEDERATION_MEMBER_STATUSES,
  FEDERATION_PLAN_TIERS,
  FEDERATION_STATUSES,
  FEDERATION_VISIBILITIES,
  FederationInviteKind,
  FederationMemberStatus,
  FederationPlanTier,
  FederationStatus,
  FederationVisibility,
} from 'src/modules/federation/domain/enums/federation.enum';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';

const VALID_VISIBILITIES = new Set<string>(FEDERATION_VISIBILITIES);
const VALID_STATUSES = new Set<string>(FEDERATION_STATUSES);
const VALID_PLANS = new Set<string>(FEDERATION_PLAN_TIERS);
const VALID_MODES = new Set<string>(CLUB_ASSIGNMENT_MODES);
const VALID_DRAW_MODES = new Set<string>(CLUB_DRAW_MODES);
const VALID_ROLES = new Set<string>(Object.values(FederationMemberRole));
const VALID_MEMBER_STATUSES = new Set<string>(FEDERATION_MEMBER_STATUSES);
const VALID_ORIGINS = new Set<string>(CLUB_BINDING_ORIGINS);
const VALID_INVITE_KINDS = new Set<string>(FEDERATION_INVITE_KINDS);

function toNullableJson(
  value: JsonObject | null,
): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (value === null) {
    return Prisma.DbNull;
  }
  return value as Prisma.InputJsonValue;
}

function parseNullableJsonObject(
  raw: Prisma.JsonValue | null,
  field: string,
): JsonObject | null {
  if (raw === null) {
    return null;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DomainError(
      `Campo JSON "${field}" da federação está corrompido no banco de dados.`,
      { code: 'INVALID_FEDERATION' },
    );
  }
  return raw as JsonObject;
}

function parseClubAssignmentPolicy(
  raw: Prisma.JsonValue,
  fallbackMode: ClubAssignmentMode,
): ClubAssignmentPolicy {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DomainError(
      'clubAssignmentPolicy corrompido no banco de dados.',
      { code: 'INVALID_FEDERATION' },
    );
  }
  const obj = raw as Record<string, unknown>;
  const mode =
    typeof obj.mode === 'string' && VALID_MODES.has(obj.mode)
      ? (obj.mode as ClubAssignmentMode)
      : fallbackMode;

  const drawMode =
    typeof obj.drawMode === 'string' && VALID_DRAW_MODES.has(obj.drawMode)
      ? (obj.drawMode as ClubDrawMode)
      : undefined;

  return {
    mode,
    allowPreferenceList: Boolean(obj.allowPreferenceList),
    hidePreDrawnRoster: Boolean(obj.hidePreDrawnRoster),
    respectDivisionsOnDraw: Boolean(obj.respectDivisionsOnDraw),
    allowWaitlistWhenFull: Boolean(obj.allowWaitlistWhenFull),
    allowSpectatorOrAdminWithoutClub: Boolean(
      obj.allowSpectatorOrAdminWithoutClub,
    ),
    ...(drawMode !== undefined ? { drawMode } : {}),
  };
}

export class PrismaFederationMapper {
  static toFederationPersistence(
    federation: Federation,
  ): Prisma.FederationUncheckedCreateInput {
    return {
      id: federation.id,
      ownerId: federation.ownerId,
      name: federation.name,
      slug: federation.slug,
      description: federation.description,
      logoUrl: federation.logoUrl,
      coverImageUrl: federation.coverImageUrl,
      planTier: federation.planTier,
      visibility: federation.visibility,
      isPublic: federation.isPublic,
      status: federation.status,
      verified: federation.verified,
      formatLabel: federation.formatLabel,
      connectionType: federation.connectionType,
      economyModel: federation.economyModel,
      scheduleCadence: federation.scheduleCadence,
      clubAssignmentMode: federation.clubAssignmentMode,
      clubAssignmentPolicy:
        federation.clubAssignmentPolicy as unknown as Prisma.InputJsonValue,
      patchUsed: federation.patchUsed,
      optSnapshotId: federation.optSnapshotId,
      baseOptPlatform: federation.baseOptPlatform,
      baseOptStorageKey: federation.baseOptStorageKey,
      baseOptSha256: federation.baseOptSha256,
      baseOptContainerMeta: toNullableJson(federation.baseOptContainerMeta),
      currencySymbol: federation.currencySymbol,
      currencyPreset: federation.currencyPreset,
      timezone: federation.timezone,
      manifestFingerprint: federation.manifestFingerprint,
      createdAt: federation.createdAt,
      updatedAt: federation.updatedAt,
    };
  }

  static toFederationDomain(raw: PrismaFederation): Federation {
    if (!VALID_VISIBILITIES.has(raw.visibility)) {
      throw new DomainError(`visibility corrompida: "${raw.visibility}".`, {
        code: 'INVALID_FEDERATION',
      });
    }
    if (!VALID_STATUSES.has(raw.status)) {
      throw new DomainError(`status corrompido: "${raw.status}".`, {
        code: 'INVALID_FEDERATION',
      });
    }
    if (!VALID_PLANS.has(raw.planTier)) {
      throw new DomainError(`planTier corrompido: "${raw.planTier}".`, {
        code: 'INVALID_FEDERATION',
      });
    }
    if (!VALID_MODES.has(raw.clubAssignmentMode)) {
      throw new DomainError(
        `clubAssignmentMode corrompido: "${raw.clubAssignmentMode}".`,
        { code: 'INVALID_FEDERATION' },
      );
    }

    const mode = raw.clubAssignmentMode as ClubAssignmentMode;
    return new Federation(
      {
        ownerId: raw.ownerId,
        name: raw.name,
        slug: raw.slug,
        description: raw.description,
        logoUrl: raw.logoUrl,
        coverImageUrl: raw.coverImageUrl,
        planTier: raw.planTier as FederationPlanTier,
        visibility: raw.visibility as FederationVisibility,
        isPublic: raw.isPublic,
        status: raw.status as FederationStatus,
        verified: raw.verified,
        formatLabel: raw.formatLabel,
        connectionType: raw.connectionType,
        economyModel: raw.economyModel,
        scheduleCadence: raw.scheduleCadence,
        clubAssignmentMode: mode,
        clubAssignmentPolicy: parseClubAssignmentPolicy(
          raw.clubAssignmentPolicy,
          mode,
        ),
        patchUsed: raw.patchUsed,
        optSnapshotId: raw.optSnapshotId,
        baseOptPlatform: raw.baseOptPlatform,
        baseOptStorageKey: raw.baseOptStorageKey,
        baseOptSha256: raw.baseOptSha256,
        baseOptContainerMeta: parseNullableJsonObject(
          raw.baseOptContainerMeta,
          'baseOptContainerMeta',
        ),
        currencySymbol: raw.currencySymbol,
        currencyPreset: raw.currencyPreset,
        timezone: raw.timezone,
        manifestFingerprint: raw.manifestFingerprint,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toMemberPersistence(
    member: FederationMember,
  ): Prisma.FederationMemberUncheckedCreateInput {
    return {
      id: member.id,
      federationId: member.federationId,
      userId: member.userId,
      clubId: member.clubId,
      role: member.role,
      status: member.status,
      bindingOrigin: member.bindingOrigin,
      waitlistPosition: member.waitlistPosition,
      version: member.version,
      joinedAt: member.joinedAt,
      updatedAt: member.updatedAt,
    };
  }

  static toMemberDomain(raw: PrismaFederationMember): FederationMember {
    if (!VALID_ROLES.has(raw.role)) {
      throw new DomainError(`role de membro corrompido: "${raw.role}".`, {
        code: 'INVALID_FEDERATION_MEMBER',
      });
    }
    if (!VALID_MEMBER_STATUSES.has(raw.status)) {
      throw new DomainError(`status de membro corrompido: "${raw.status}".`, {
        code: 'INVALID_FEDERATION_MEMBER',
      });
    }
    if (raw.bindingOrigin !== null && !VALID_ORIGINS.has(raw.bindingOrigin)) {
      throw new DomainError(
        `bindingOrigin corrompido: "${raw.bindingOrigin}".`,
        { code: 'INVALID_FEDERATION_MEMBER' },
      );
    }

    return new FederationMember(
      {
        federationId: raw.federationId,
        userId: raw.userId,
        clubId: raw.clubId,
        role: raw.role as FederationMemberRole,
        status: raw.status as FederationMemberStatus,
        bindingOrigin: raw.bindingOrigin as ClubBindingOrigin | null,
        waitlistPosition: raw.waitlistPosition,
        version: raw.version,
        joinedAt: raw.joinedAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toInvitePersistence(
    invite: FederationInvite,
  ): Prisma.FederationInviteUncheckedCreateInput {
    return {
      id: invite.id,
      federationId: invite.federationId,
      createdByUserId: invite.createdByUserId,
      revokedByUserId: invite.revokedByUserId,
      kind: invite.kind,
      code: invite.code,
      label: invite.label,
      targetRole: invite.targetRole,
      targetClubId: invite.targetClubId,
      maxUses: invite.maxUses,
      usedCount: invite.usedCount,
      expiresAt: invite.expiresAt,
      revokedAt: invite.revokedAt,
      version: invite.version,
      createdAt: invite.createdAt,
      updatedAt: invite.updatedAt,
    };
  }

  static toInviteDomain(raw: PrismaFederationInvite): FederationInvite {
    if (!VALID_INVITE_KINDS.has(raw.kind)) {
      throw new DomainError(`kind de convite corrompido: "${raw.kind}".`, {
        code: 'INVALID_FEDERATION_INVITE',
      });
    }
    if (!VALID_ROLES.has(raw.targetRole)) {
      throw new DomainError(
        `targetRole de convite corrompido: "${raw.targetRole}".`,
        { code: 'INVALID_FEDERATION_INVITE' },
      );
    }

    return new FederationInvite(
      {
        federationId: raw.federationId,
        createdByUserId: raw.createdByUserId,
        revokedByUserId: raw.revokedByUserId,
        kind: raw.kind as FederationInviteKind,
        code: raw.code,
        label: raw.label,
        targetRole: raw.targetRole as FederationMemberRole,
        targetClubId: raw.targetClubId,
        maxUses: raw.maxUses,
        usedCount: raw.usedCount,
        expiresAt: raw.expiresAt,
        revokedAt: raw.revokedAt,
        version: raw.version,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toInviteRedemptionPersistence(
    redemption: FederationInviteRedemption,
  ): Prisma.FederationInviteRedemptionUncheckedCreateInput {
    return {
      id: redemption.id,
      federationId: redemption.federationId,
      inviteId: redemption.inviteId,
      userId: redemption.userId,
      memberId: redemption.memberId,
      assignedClubId: redemption.assignedClubId,
      assignedRole: redemption.assignedRole,
      redeemedAt: redemption.redeemedAt,
    };
  }

  static toInviteRedemptionDomain(
    raw: PrismaFederationInviteRedemption,
  ): FederationInviteRedemption {
    if (!VALID_ROLES.has(raw.assignedRole)) {
      throw new DomainError(
        `assignedRole corrompido no resgate de convite: "${raw.assignedRole}".`,
        { code: 'INVALID_INVITE_REDEMPTION' },
      );
    }

    return new FederationInviteRedemption(
      {
        federationId: raw.federationId,
        inviteId: raw.inviteId,
        userId: raw.userId,
        memberId: raw.memberId,
        assignedClubId: raw.assignedClubId,
        assignedRole: raw.assignedRole as FederationMemberRole,
        redeemedAt: raw.redeemedAt,
      },
      raw.id,
    );
  }
}
