import { FederationMemberRole } from '../enums/federation-member-role.enum';
import {
  deriveIsLiveDraftPending,
  shouldMaskClubRoster,
} from './federation-visibility.policy';

describe('federation-visibility.policy (FED-MEM-02)', () => {
  it('FED-MEM-02: mascara apenas clubes rivais em self_pick com hidePreDrawnRoster=true e elenco pré-sorteado', () => {
    expect(
      shouldMaskClubRoster({
        hidePreDrawnRoster: true,
        isPreDrawnRoster: true,
        assignmentMode: 'self_pick',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        clubId: 'club-2',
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
      }),
    ).toBe(false);

    // hidePreDrawnRoster=false ou draft ao vivo pendente -> não mascara
    expect(
      shouldMaskClubRoster({
        hidePreDrawnRoster: false,
        isPreDrawnRoster: true,
        assignmentMode: 'self_pick',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        clubId: 'club-2',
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
      }),
    ).toBe(false);
  });

  it('deriveIsLiveDraftPending retorna true apenas em status=draft com post_deploy ou draftMode != balanced_auto', () => {
    expect(deriveIsLiveDraftPending(null)).toBe(false);
    expect(
      deriveIsLiveDraftPending({
        status: 'active',
        draftConfig: {
          executionTiming: 'post_deploy',
          draftMode: 'turn_based',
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
        draftConfig: { executionTiming: 'pre_deploy', draftMode: 'turn_based' },
      }),
    ).toBe(true);
  });
});
