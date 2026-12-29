import type { ClubAssignmentMode, ClubDrawMode } from "../enums";

export interface ClubAssignmentPolicyShape {
  mode: ClubAssignmentMode;
  allowPreferenceList: boolean;
  hidePreDrawnRoster: boolean;
  respectDivisionsOnDraw: boolean;
  allowWaitlistWhenFull: boolean;
  allowSpectatorOrAdminWithoutClub: boolean;
  drawMode?: ClubDrawMode;
}

export interface NormalizeClubAssignmentContext {
  leaguesCount: number;
  hasPreDeployAutoRoster: boolean;
}

/**
 * Regra: FED-MEM-02, FED-MEM-05, A11-10 (Premissa #5) — fonte única de normalização
 * da política de vínculo de clubes conforme nº de divisões e existência de sorteio pré-deploy.
 * Compartilhada entre API (`deploy-manifest.service.ts`) e Web (`club-assignment.ts`).
 */
export function normalizeClubAssignmentPolicy(
  policy: ClubAssignmentPolicyShape,
  context: NormalizeClubAssignmentContext,
): ClubAssignmentPolicyShape {
  const hasMultipleDivisions = context.leaguesCount > 1;
  const isClubDraw = policy.mode === "club_draw";
  const isSelfPick = policy.mode === "self_pick";
  const isAdminAssign = policy.mode === "admin_assign";

  let drawMode: ClubDrawMode | undefined;
  let respectDivisionsOnDraw = false;

  if (isClubDraw) {
    if (!hasMultipleDivisions) {
      drawMode = "random_all";
      respectDivisionsOnDraw = false;
    } else {
      drawMode =
        policy.drawMode === "division_pots" ||
        policy.drawMode === "top_down_divisions"
          ? policy.drawMode
          : policy.respectDivisionsOnDraw
            ? "division_pots"
            : "top_down_divisions";
      // Nota de compatibilidade (Onda 3 -> Onda 4):
      // `ClubAssignmentPolicy.respectDivisionsOnDraw` preserva o semântico legado do Wizard
      // (`true` apenas para `division_pots`), enquanto o campo canônico `drawMode` governa
      // `ClubDrawSession.drawMode` (onde `ClubDrawSession.respectDivisions = drawMode !== 'random_all'`).
      respectDivisionsOnDraw = drawMode === "division_pots";
    }
  }

  return {
    mode: policy.mode,
    allowPreferenceList: isAdminAssign ? policy.allowPreferenceList : false,
    hidePreDrawnRoster:
      isSelfPick && context.hasPreDeployAutoRoster
        ? policy.hidePreDrawnRoster
        : false,
    respectDivisionsOnDraw,
    allowWaitlistWhenFull: policy.allowWaitlistWhenFull,
    allowSpectatorOrAdminWithoutClub: policy.allowSpectatorOrAdminWithoutClub,
    ...(drawMode !== undefined ? { drawMode } : {}),
  };
}
