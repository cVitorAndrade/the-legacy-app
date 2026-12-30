import {
  CLUB_ASSIGNMENT_MODES,
  CLUB_DRAW_MODES,
  FEDERATION_INVITE_KINDS,
  FEDERATION_MEMBER_STATUSES,
  FEDERATION_PLAN_TIERS,
  FEDERATION_STATUSES,
  FEDERATION_VISIBILITIES,
  deriveFederationStatus,
  type ClubAssignmentMode,
  type ClubDrawMode,
  type FederationInviteKind,
  type FederationMemberStatus,
  type FederationPlanTier,
  type FederationStatus,
  type FederationVisibility,
} from '@repo/contracts';
import {
  CLUB_BINDING_ORIGINS,
  ClubBindingOrigin,
} from 'src/shared/domain/enums/club-binding-origin.enum';

export {
  CLUB_ASSIGNMENT_MODES,
  CLUB_BINDING_ORIGINS,
  CLUB_DRAW_MODES,
  FEDERATION_INVITE_KINDS,
  FEDERATION_MEMBER_STATUSES,
  FEDERATION_PLAN_TIERS,
  FEDERATION_STATUSES,
  FEDERATION_VISIBILITIES,
  deriveFederationStatus,
};
export type {
  ClubAssignmentMode,
  ClubBindingOrigin,
  ClubDrawMode,
  FederationInviteKind,
  FederationMemberStatus,
  FederationPlanTier,
  FederationStatus,
  FederationVisibility,
};

// Regra: FED-MEM-12 (sem restrição de divisão para novatos)
export interface ClubAssignmentPolicy {
  mode: ClubAssignmentMode;
  allowPreferenceList: boolean;
  hidePreDrawnRoster: boolean;
  respectDivisionsOnDraw: boolean;
  allowWaitlistWhenFull: boolean;
  allowSpectatorOrAdminWithoutClub: boolean;
  drawMode?: ClubDrawMode;
}
