import {
  CLUB_ASSIGNMENT_MODES,
  SEASON_STATUSES,
  type ClubAssignmentMode,
  type SeasonStatus,
} from '@repo/contracts';
import { FederationMemberRole } from '../enums/federation-member-role.enum';

export { CLUB_ASSIGNMENT_MODES, SEASON_STATUSES };
export type SharedClubAssignmentMode = ClubAssignmentMode;
export type SharedSeasonStatus = SeasonStatus;

export interface ShouldMaskClubRosterInput {
  hidePreDrawnRoster: boolean;
  isPreDrawnRoster: boolean;
  assignmentMode: SharedClubAssignmentMode;
  viewerRole: FederationMemberRole | null;
  viewerClubId: string | null;
  clubId: string;
  /**
   * Regra: FED-MEM-02 (A12-02) — o mascaramento aplica-se exclusivamente a clubes vagos.
   * Assim que um clube é assumido (`isOccupied: true`), seu elenco torna-se visível.
   */
  isOccupied: boolean;
}

/**
 * Regra: FED-MEM-02 — fonte única para mascaramento server-side do elenco pré-sorteado
 * em federações no modo `self_pick` com `hidePreDrawnRoster = true` (`balanced_auto + pre_deploy`).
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

  if (input.isOccupied === true) {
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
 * Regra: FED-MEM-02 (A12-02) — determina se os elencos da temporada foram pré-sorteados no Deploy
 * (`balanced_auto + pre_deploy`). Nunca derivar via `!deriveIsLiveDraftPending(season)`,
 * pois temporadas ativas após draft ao vivo não são pré-sorteadas.
 */
export function deriveIsPreDrawnRoster(
  season: {
    draftConfig: Record<string, unknown>;
  } | null,
): boolean {
  if (!season) {
    return false;
  }
  return (
    season.draftConfig['draftMode'] === 'balanced_auto' &&
    season.draftConfig['executionTiming'] === 'pre_deploy'
  );
}

/**
 * Regra: DRF-CFG-01 / T05-07 — fonte única para determinar se a temporada ainda aguarda
 * execução do draft ao vivo (`status === 'draft'` com `post_deploy` ou modo interativo).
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

/**
 * Regra: CMP-TEM-01 / T05-07 — fonte única para selecionar a temporada corrente de uma federação
 * (lista ordenada por `number DESC`): prioriza sempre `status === 'active'` antes de `status === 'draft'`,
 * evitando que uma T2 em `draft` ofusque a T1 ainda `active`.
 */
export function selectActiveOrDraftSeason<T extends { status: string }>(
  seasons: readonly T[],
): T | null {
  if (seasons.length === 0) {
    return null;
  }
  return (
    seasons.find((season) => season.status === 'active') ??
    seasons.find((season) => season.status === 'draft') ??
    seasons[0] ??
    null
  );
}
