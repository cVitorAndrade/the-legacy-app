import {
  CLUB_BINDING_ORIGINS,
  ClubBindingOrigin,
} from 'src/shared/domain/enums/club-binding-origin.enum';
import { FederationLaunchMode } from 'src/shared/domain/enums/federation-launch-mode.enum';

export { CLUB_BINDING_ORIGINS };
export type { ClubBindingOrigin };

export const FEDERATION_VISIBILITIES = [
  'public',
  'request',
  'private',
] as const;
export type FederationVisibility = (typeof FEDERATION_VISIBILITIES)[number];

export const FEDERATION_STATUSES = [
  'open',
  'request',
  'pending',
  'closed',
] as const;
export type FederationStatus = (typeof FEDERATION_STATUSES)[number];

export const FEDERATION_PLAN_TIERS = ['free', 'pro', 'club'] as const;
export type FederationPlanTier = (typeof FEDERATION_PLAN_TIERS)[number];

export const CLUB_ASSIGNMENT_MODES = [
  'self_pick',
  'admin_assign',
  'club_draw',
] as const;
export type ClubAssignmentMode = (typeof CLUB_ASSIGNMENT_MODES)[number];

// Regra: FED-MEM-12 (sem restrição de divisão para novatos)
export interface ClubAssignmentPolicy {
  mode: ClubAssignmentMode;
  allowPreferenceList: boolean;
  hidePreDrawnRoster: boolean;
  respectDivisionsOnDraw: boolean;
  allowWaitlistWhenFull: boolean;
  allowSpectatorOrAdminWithoutClub: boolean;
}

export const FEDERATION_MEMBER_STATUSES = [
  'bound',
  'staff',
  'pending_request',
  'waitlist',
  'unassigned',
] as const;
export type FederationMemberStatus =
  (typeof FEDERATION_MEMBER_STATUSES)[number];

export const FEDERATION_INVITE_KINDS = [
  'general',
  'club_locked',
  'staff',
] as const;
export type FederationInviteKind = (typeof FEDERATION_INVITE_KINDS)[number];

export function deriveFederationStatus(
  visibility: FederationVisibility,
  launchMode: FederationLaunchMode,
): FederationStatus {
  if (visibility === 'private') {
    return 'closed';
  }
  if (visibility === 'request') {
    return 'request';
  }
  if (launchMode === 'draft_only') {
    return 'pending';
  }
  return 'open';
}
