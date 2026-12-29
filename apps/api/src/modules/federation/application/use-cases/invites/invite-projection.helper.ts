import { AuditLogSummaryDto } from 'src/modules/audit/application/dtos/audit-log-summary.dto';
import { FederationInviteEffectiveStatus } from 'src/modules/federation/domain/entities/federation-invite.entity';
import { FederationInviteKind } from 'src/modules/federation/domain/enums/federation.enum';
import { FederationInviteWithDetails } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';

export interface InviteRedemptionResponseDto {
  id: string;
  memberId: string;
  memberName: string;
  memberUsername: string;
  redeemedAtIso: string;
  assignedClubId: string | null;
  assignedRole: FederationMemberRole;
}

export interface FederationInviteResponseDto {
  id: string;
  federationId: string;
  code: string;
  kind: FederationInviteKind;
  label: string;
  targetRole: FederationMemberRole;
  targetClubId: string | null;
  targetClubName: string | null;
  targetClubAbbreviation: string | null;
  targetDivisionName: string | null;
  maxUses: number | null;
  usedCount: number;
  effectiveStatus: FederationInviteEffectiveStatus;
  expiresAtIso: string | null;
  revokedAtIso: string | null;
  revokedBy: string | null;
  createdAtIso: string;
  createdBy: string;
  redemptions: InviteRedemptionResponseDto[];
  version: number;
}

export interface InviteAuditEntryResponseDto {
  id: string;
  action:
    | 'invite_created'
    | 'invite_revoked'
    | 'invite_rotated'
    | 'invite_redeemed';
  actorName: string;
  inviteCode: string;
  summary: string;
  timestampIso: string;
}

export interface InviteClubLookupItem {
  id: string;
  name: string;
  abbreviation: string;
  divisionName: string;
  isOccupied: boolean;
}

export function mapInviteWithDetailsToResponse(params: {
  record: FederationInviteWithDetails;
  clubLookup: ReadonlyMap<string, InviteClubLookupItem>;
  now: Date;
}): FederationInviteResponseDto {
  const { record, clubLookup, now } = params;
  const { invite } = record;
  const targetClub = invite.targetClubId
    ? (clubLookup.get(invite.targetClubId) ?? null)
    : null;

  const effectiveStatus = invite.getEffectiveStatus({
    now,
    targetClubOccupied:
      invite.kind === 'club_locked'
        ? !targetClub || targetClub.isOccupied
        : false,
  });

  return {
    id: invite.id,
    federationId: invite.federationId,
    code: invite.code,
    kind: invite.kind,
    label: invite.label,
    targetRole: invite.targetRole,
    targetClubId: invite.targetClubId,
    targetClubName: targetClub?.name ?? null,
    targetClubAbbreviation: targetClub?.abbreviation ?? null,
    targetDivisionName: targetClub?.divisionName ?? null,
    maxUses: invite.maxUses,
    usedCount: invite.usedCount,
    effectiveStatus,
    expiresAtIso: invite.expiresAt ? invite.expiresAt.toISOString() : null,
    revokedAtIso: invite.revokedAt ? invite.revokedAt.toISOString() : null,
    revokedBy: record.revokedByName,
    createdAtIso: invite.createdAt.toISOString(),
    createdBy: record.createdByName,
    redemptions: record.redemptions.map((entry) => ({
      id: entry.redemption.id,
      memberId: entry.redemption.memberId,
      memberName: entry.userName,
      memberUsername: entry.username,
      redeemedAtIso: entry.redemption.redeemedAt.toISOString(),
      assignedClubId: entry.redemption.assignedClubId,
      assignedRole: entry.redemption.assignedRole,
    })),
    version: invite.version,
  };
}

export const INVITE_AUDIT_ACTION_NAMES: readonly string[] = [
  'INVITE_CREATED',
  'INVITE_REVOKED',
  'INVITE_ROTATED',
  'INVITE_REDEEMED',
];

const INVITE_AUDIT_ACTIONS: Readonly<
  Record<string, InviteAuditEntryResponseDto['action']>
> = {
  INVITE_CREATED: 'invite_created',
  INVITE_REVOKED: 'invite_revoked',
  INVITE_ROTATED: 'invite_rotated',
  INVITE_REDEEMED: 'invite_redeemed',
};

export function mapAuditLogsToInviteAuditEntries(params: {
  auditLogs: readonly AuditLogSummaryDto[];
  userNameByUserId: ReadonlyMap<string, string>;
}): InviteAuditEntryResponseDto[] {
  const entries: InviteAuditEntryResponseDto[] = [];

  for (const log of params.auditLogs) {
    const mappedAction = INVITE_AUDIT_ACTIONS[log.action];
    if (!mappedAction) continue;

    const metadata = log.metadata ?? {};
    const after = log.after ?? {};
    const inviteCode =
      typeof metadata['code'] === 'string'
        ? metadata['code']
        : typeof after['code'] === 'string'
          ? after['code']
          : '—';
    const summary =
      typeof metadata['summary'] === 'string'
        ? metadata['summary']
        : `${log.action} (${inviteCode})`;
    const actorName =
      (log.actorUserId
        ? params.userNameByUserId.get(log.actorUserId)
        : undefined) ??
      (typeof metadata['actorName'] === 'string'
        ? metadata['actorName']
        : 'Sistema');

    entries.push({
      id: log.id,
      action: mappedAction,
      actorName,
      inviteCode,
      summary,
      timestampIso: log.createdAt.toISOString(),
    });
  }

  return entries;
}
