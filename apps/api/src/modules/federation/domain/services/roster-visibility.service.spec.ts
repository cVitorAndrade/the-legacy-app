import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { shouldMaskClubRoster } from './roster-visibility.service';

describe('shouldMaskClubRoster (Domain Service)', () => {
  it('FED-MEM-02: mascara elenco pré-sorteado em self_pick para member, commissioner e visitante, mas revela para owner, admin e dono do clube', () => {
    const base = {
      hidePreDrawnRoster: true,
      isPreDrawnRoster: true,
      assignmentMode: 'self_pick' as const,
      clubId: 'club-1',
    };

    expect(
      shouldMaskClubRoster({
        ...base,
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: null,
      }),
    ).toBe(true);

    expect(
      shouldMaskClubRoster({
        ...base,
        viewerRole: FederationMemberRole.COMMISSIONER,
        viewerClubId: null,
      }),
    ).toBe(true);

    expect(
      shouldMaskClubRoster({
        ...base,
        viewerRole: null,
        viewerClubId: null,
      }),
    ).toBe(true);

    expect(
      shouldMaskClubRoster({
        ...base,
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
      }),
    ).toBe(false);

    expect(
      shouldMaskClubRoster({
        ...base,
        viewerRole: FederationMemberRole.OWNER,
        viewerClubId: null,
      }),
    ).toBe(false);

    expect(
      shouldMaskClubRoster({
        ...base,
        viewerRole: FederationMemberRole.ADMIN,
        viewerClubId: null,
      }),
    ).toBe(false);

    expect(
      shouldMaskClubRoster({
        ...base,
        assignmentMode: 'club_draw',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: null,
      }),
    ).toBe(false);

    expect(
      shouldMaskClubRoster({
        ...base,
        hidePreDrawnRoster: false,
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: null,
      }),
    ).toBe(false);
  });
});
