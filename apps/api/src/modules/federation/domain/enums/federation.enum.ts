import {
  CLUB_ASSIGNMENT_MODES,
  CLUB_DRAW_MODES,
  FEDERATION_INVITE_KINDS,
  FEDERATION_MEMBER_STATUSES,
  FEDERATION_PLAN_TIERS,
  FEDERATION_STATUSES,
  FEDERATION_VISIBILITIES,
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
import { FederationLaunchMode } from 'src/shared/domain/enums/federation-launch-mode.enum';

export {
  CLUB_ASSIGNMENT_MODES,
  CLUB_BINDING_ORIGINS,
  CLUB_DRAW_MODES,
  FEDERATION_INVITE_KINDS,
  FEDERATION_MEMBER_STATUSES,
  FEDERATION_PLAN_TIERS,
  FEDERATION_STATUSES,
  FEDERATION_VISIBILITIES,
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

// Regra: FED-CAD-01 / T05-09 — status canônicos: open | request | closed (sem 'pending' órfão)
export function deriveFederationStatus(
  visibility: FederationVisibility,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- parâmetro preservado até remoção de draft_only no Bloco 3B
  _launchMode: FederationLaunchMode,
): FederationStatus {
  if (visibility === 'private') {
    return 'closed';
  }
  if (visibility === 'request') {
    return 'request';
  }
  return 'open';
}
