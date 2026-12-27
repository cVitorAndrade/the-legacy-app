import { FederationMemberRole } from '../enums/federation-member-role.enum';
import {
  deriveIsLiveDraftPending,
  deriveIsPreDrawnRoster,
  selectActiveOrDraftSeason,
  shouldMaskClubRoster,
} from './federation-visibility.policy';

describe('federation-visibility.policy (FED-MEM-02, CMP-TEM-01)', () => {
  it('FED-MEM-02: mascara apenas clubes vagos em self_pick com hidePreDrawnRoster=true e elenco pré-sorteado', () => {
    // Clube vago para membro comum -> mascara (mesmo que o membro já tenha outro clube)
    expect(
      shouldMaskClubRoster({
        hidePreDrawnRoster: true,
        isPreDrawnRoster: true,
        assignmentMode: 'self_pick',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        clubId: 'club-2',
        isOccupied: false,
      }),
    ).toBe(true);

    // Clube vago para commissioner -> mascara (apenas owner e admin enxergam)
    expect(
      shouldMaskClubRoster({
        hidePreDrawnRoster: true,
        isPreDrawnRoster: true,
        assignmentMode: 'self_pick',
        viewerRole: FederationMemberRole.COMMISSIONER,
        viewerClubId: null,
        clubId: 'club-2',
        isOccupied: false,
      }),
    ).toBe(true);

    // Clube ocupado (assumido por um técnico) -> nunca mascara (FED-MEM-02)
    expect(
      shouldMaskClubRoster({
        hidePreDrawnRoster: true,
        isPreDrawnRoster: true,
        assignmentMode: 'self_pick',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        clubId: 'club-2',
        isOccupied: true,
      }),
    ).toBe(false);

    // Visitante sem papel (viewerRole: null) em clube vago -> mascara (FED-MEM-02)
    expect(
      shouldMaskClubRoster({
        hidePreDrawnRoster: true,
        isPreDrawnRoster: true,
        assignmentMode: 'self_pick',
        viewerRole: null,
        viewerClubId: null,
        clubId: 'club-2',
        isOccupied: false,
      }),
    ).toBe(true);

    // Próprio clube -> nunca mascara
    expect(
      shouldMaskClubRoster({
        hidePreDrawnRoster: true,
        isPreDrawnRoster: true,
        assignmentMode: 'self_pick',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        clubId: 'club-1',
        isOccupied: false,
      }),
    ).toBe(false);

    // Owner e Admin -> nunca mascaram
    expect(
      shouldMaskClubRoster({
        hidePreDrawnRoster: true,
        isPreDrawnRoster: true,
        assignmentMode: 'self_pick',
        viewerRole: FederationMemberRole.OWNER,
        viewerClubId: null,
        clubId: 'club-2',
        isOccupied: false,
      }),
    ).toBe(false);
    expect(
      shouldMaskClubRoster({
        hidePreDrawnRoster: true,
        isPreDrawnRoster: true,
        assignmentMode: 'self_pick',
        viewerRole: FederationMemberRole.ADMIN,
        viewerClubId: null,
        clubId: 'club-2',
        isOccupied: false,
      }),
    ).toBe(false);

    // Modos admin_assign e club_draw -> não mascaram
    expect(
      shouldMaskClubRoster({
        hidePreDrawnRoster: true,
        isPreDrawnRoster: true,
        assignmentMode: 'admin_assign',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        clubId: 'club-2',
        isOccupied: false,
      }),
    ).toBe(false);
    expect(
      shouldMaskClubRoster({
        hidePreDrawnRoster: true,
        isPreDrawnRoster: true,
        assignmentMode: 'club_draw',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        clubId: 'club-2',
        isOccupied: false,
      }),
    ).toBe(false);

    // hidePreDrawnRoster=false ou temporada sem pré-sorteio -> não mascara
    expect(
      shouldMaskClubRoster({
        hidePreDrawnRoster: false,
        isPreDrawnRoster: true,
        assignmentMode: 'self_pick',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        clubId: 'club-2',
        isOccupied: false,
      }),
    ).toBe(false);
    expect(
      shouldMaskClubRoster({
        hidePreDrawnRoster: true,
        isPreDrawnRoster: false,
        assignmentMode: 'self_pick',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        clubId: 'club-2',
        isOccupied: false,
      }),
    ).toBe(false);
  });

  it('FED-MEM-02: deriveIsPreDrawnRoster retorna true apenas para balanced_auto + pre_deploy (nunca pós-draft ao vivo)', () => {
    expect(deriveIsPreDrawnRoster(null)).toBe(false);
    expect(
      deriveIsPreDrawnRoster({
        draftConfig: {
          draftMode: 'balanced_auto',
          executionTiming: 'pre_deploy',
        },
      }),
    ).toBe(true);
    expect(
      deriveIsPreDrawnRoster({
        draftConfig: {
          draftMode: 'balanced_auto',
          executionTiming: 'post_deploy',
        },
      }),
    ).toBe(false);
    expect(
      deriveIsPreDrawnRoster({
        draftConfig: {
          draftMode: 'snake',
          executionTiming: 'post_deploy',
        },
      }),
    ).toBe(false);
    expect(
      deriveIsPreDrawnRoster({
        draftConfig: {
          draftMode: 'opening_auction',
          executionTiming: 'pre_deploy',
        },
      }),
    ).toBe(false);
    expect(deriveIsPreDrawnRoster({ draftConfig: {} })).toBe(false);
  });

  it('DRF-CFG-01: deriveIsLiveDraftPending retorna true apenas em status=draft com post_deploy ou draftMode != balanced_auto', () => {
    expect(deriveIsLiveDraftPending(null)).toBe(false);
    expect(
      deriveIsLiveDraftPending({
        status: 'active',
        draftConfig: {
          executionTiming: 'post_deploy',
          draftMode: 'snake',
        },
      }),
    ).toBe(false);
    expect(
      deriveIsLiveDraftPending({
        status: 'draft',
        draftConfig: {
          executionTiming: 'pre_deploy',
          draftMode: 'balanced_auto',
        },
      }),
    ).toBe(false);
    expect(
      deriveIsLiveDraftPending({
        status: 'draft',
        draftConfig: { executionTiming: 'post_deploy' },
      }),
    ).toBe(true);
    expect(
      deriveIsLiveDraftPending({
        status: 'draft',
        draftConfig: { executionTiming: 'pre_deploy', draftMode: 'snake' },
      }),
    ).toBe(true);
    // draftMode indefinido em pre_deploy não deve disparar falso positivo
    expect(
      deriveIsLiveDraftPending({
        status: 'draft',
        draftConfig: { executionTiming: 'pre_deploy' },
      }),
    ).toBe(false);
  });

  it('CMP-TEM-01: selectActiveOrDraftSeason prioriza temporada active antes de draft mesmo quando draft é mais recente', () => {
    expect(selectActiveOrDraftSeason([])).toBeNull();

    const t2Draft = { id: 's-2', number: 2, status: 'draft' };
    const t1Active = { id: 's-1', number: 1, status: 'active' };
    const t0Finished = { id: 's-0', number: 0, status: 'finished' };

    expect(selectActiveOrDraftSeason([t2Draft, t1Active, t0Finished])).toBe(
      t1Active,
    );
    expect(selectActiveOrDraftSeason([t2Draft, t0Finished])).toBe(t2Draft);
    expect(selectActiveOrDraftSeason([t0Finished])).toBe(t0Finished);
  });
});
