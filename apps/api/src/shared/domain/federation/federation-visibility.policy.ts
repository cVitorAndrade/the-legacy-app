import { FederationMemberRole } from '../enums/federation-member-role.enum';

export const CLUB_ASSIGNMENT_MODES = [
  'self_pick',
  'admin_assign',
  'club_draw',
] as const;
export type SharedClubAssignmentMode = (typeof CLUB_ASSIGNMENT_MODES)[number];

export const SEASON_STATUSES = ['draft', 'active', 'finished'] as const;
export type SharedSeasonStatus = (typeof SEASON_STATUSES)[number];

export interface ShouldMaskClubRosterInput {
  hidePreDrawnRoster: boolean;
  isPreDrawnRoster: boolean;
  assignmentMode: SharedClubAssignmentMode;
  viewerRole: FederationMemberRole | null;
  viewerClubId: string | null;
  clubId: string;
}

/**
 * Regra: FED-MEM-02 — fonte única para mascaramento server-side do elenco pré-sorteado
 * em federações no modo `self_pick` com `hidePreDrawnRoster = true`.
 */
export function shouldMaskClubRoster(
  input: ShouldMaskClubRosterInput,
): boolean {
  if (!input.hidePreDrawnRoster || !input.isPreDrawnRoster) {
    return false;
  }

  if (input.assignmentMode !== 'self_pick') {
    return false;
  }

  if (
    input.viewerRole === FederationMemberRole.OWNER ||
    input.viewerRole === FederationMemberRole.ADMIN
  ) {
    return false;
  }

  if (input.viewerClubId !== null && input.viewerClubId === input.clubId) {
    return false;
  }

  return true;
}

/**
 * Fonte única para determinar se a temporada ainda aguarda execução do draft ao vivo.
 * Alinhada com `list-user-federations.use-case.ts` e `SeasonStatus` (`draft | active | finished`).
 */
export function deriveIsLiveDraftPending(
  season: {
    status: string;
    draftConfig: Record<string, unknown>;
  } | null,
): boolean {
  if (!season || season.status !== 'draft') {
    return false;
  }
  const executionTiming = season.draftConfig['executionTiming'];
  const draftMode = season.draftConfig['draftMode'];
  return (
    executionTiming === 'post_deploy' ||
    (typeof draftMode === 'string' && draftMode !== 'balanced_auto')
  );
}
