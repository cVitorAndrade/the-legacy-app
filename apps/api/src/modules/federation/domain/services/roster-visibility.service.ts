import { ClubAssignmentMode } from 'src/modules/federation/domain/enums/federation.enum';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';

export interface ShouldMaskClubRosterInput {
  hidePreDrawnRoster: boolean;
  isPreDrawnRoster: boolean;
  assignmentMode: ClubAssignmentMode;
  viewerRole: FederationMemberRole | null;
  viewerClubId: string | null;
  clubId: string;
}

// Regra: FED-MEM-02 — mascaramento server-side do elenco pré-sorteado em modo self_pick cego
export function shouldMaskClubRoster(
  input: ShouldMaskClubRosterInput,
): boolean {
  if (!input.hidePreDrawnRoster || !input.isPreDrawnRoster) {
    return false;
  }

  if (input.assignmentMode !== 'self_pick') {
    return false;
  }

  // Apenas owner e admin da federação visualizam elencos ocultos antes da escolha
  if (
    input.viewerRole === FederationMemberRole.OWNER ||
    input.viewerRole === FederationMemberRole.ADMIN
  ) {
    return false;
  }

  // O técnico que já assumiu o clube visualiza o próprio elenco normalmente
  if (input.viewerClubId !== null && input.viewerClubId === input.clubId) {
    return false;
  }

  return true;
}
